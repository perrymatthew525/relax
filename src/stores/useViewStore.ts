import { defineStore } from "pinia";
import spriteVertSource from "@/shaders/sprite.vert?raw";
import spriteFragSource from "@/shaders/sprite.frag?raw";
import bgVertSource from "@/shaders/background.vert?raw";
import bgFragSource from "@/shaders/background.frag?raw";
import { ref } from "vue";
import { useEntityStore } from "./useEntityStore";
import {
  DEFAULT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_H,
  TILE_W,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type TileRect,
} from "@/sim/worldConfig";
import { INSTANCE_STRIDE } from "@/sim/instancePack";
import type { Vec2 } from "@/sim/types";

const BACKGROUND_COLOR = { R: 9, G: 9, B: 11 };
const INSTANCE_BYTES = INSTANCE_STRIDE * 4;

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function _compileProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string,
  label: string,
): WebGLProgram {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(`useViewStore | ${label} shader:`, gl.getShaderInfoLog(shader));
    }
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(`useViewStore | ${label} link:`, gl.getProgramInfoLog(program));
  }
  return program;
}

/**
 * WebGL2 renderer. Two passes per frame: a camera-aware fullscreen background
 * (color + grid lines) and an instanced sprite pass (one quad per visible
 * entity). The camera (center in tiles + zoom) lives here; the simulation
 * streams per-instance vertex data via `setInstances`. The canvas is responsive
 * — its backing store follows its CSS size × dpr.
 */
export const useViewStore = defineStore("view", () => {
  const canvas = ref<HTMLCanvasElement | undefined>(undefined);
  let gl: WebGL2RenderingContext | undefined;

  let bgProgram: WebGLProgram | undefined;
  let spriteProgram: WebGLProgram | undefined;
  let quadBuffer: WebGLBuffer | undefined;
  let instanceBuffer: WebGLBuffer | undefined;
  let bgVao: WebGLVertexArrayObject | undefined;
  let spriteVao: WebGLVertexArrayObject | undefined;
  let atlasTexture: WebGLTexture | undefined;

  let spriteCount = 0;
  let instanceCount = 0;
  let renderFrameId: number | null = null;

  // Movement interpolation: each frame lerps oldPos->pos by how far we are
  // through the current tick interval (see u_alpha in sprite.vert). When the sim
  // pauses no new frames arrive, so alpha settles at 1 (final positions).
  let lastFrameTime = 0;
  let tickMs = 50;

  let dpr = 1;
  const camera = {
    centerX: WORLD_WIDTH / 2,
    centerY: WORLD_HEIGHT / 2,
    zoom: DEFAULT_ZOOM,
  };

  const bgU: Record<string, WebGLUniformLocation | null> = {};
  const spriteU: Record<string, WebGLUniformLocation | null> = {};

  const entityStore = useEntityStore();

  //#region Setup
  function initializeWebGL() {
    gl = canvas.value!.getContext("webgl2", { antialias: false })!;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    bgProgram = _compileProgram(gl, bgVertSource, bgFragSource, "background");
    spriteProgram = _compileProgram(gl, spriteVertSource, spriteFragSource, "sprite");

    // Shared unit quad ([0,1] corners) drawn as two triangles.
    quadBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW,
    );

    instanceBuffer = gl.createBuffer()!;

    // Background VAO: just the quad corners.
    bgVao = gl.createVertexArray()!;
    gl.bindVertexArray(bgVao);
    bindQuad(bgProgram);
    gl.bindVertexArray(null);

    // Sprite VAO: quad corners (per-vertex) + instance attributes (per-instance).
    spriteVao = gl.createVertexArray()!;
    gl.bindVertexArray(spriteVao);
    bindQuad(spriteProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    instanceAttr(spriteProgram, "a_oldPos", 2, 0);
    instanceAttr(spriteProgram, "a_pos", 2, 8);
    instanceAttr(spriteProgram, "a_sprite", 1, 16);
    instanceAttr(spriteProgram, "a_primary", 3, 20);
    instanceAttr(spriteProgram, "a_secondary", 3, 32);
    gl.bindVertexArray(null);

    cacheUniforms(bgProgram, bgU, [
      "u_viewCenterPx",
      "u_pxPerWorld",
      "u_canvasSize",
      "u_tileSize",
      "u_bgColor",
    ]);
    cacheUniforms(spriteProgram, spriteU, [
      "u_viewCenterPx",
      "u_pxPerWorld",
      "u_canvasSize",
      "u_tileSize",
      "u_alpha",
      "u_spriteSheet",
      "u_spriteCount",
    ]);
  }

  function bindQuad(program: WebGLProgram) {
    const loc = gl!.getAttribLocation(program, "a_corner");
    gl!.bindBuffer(gl!.ARRAY_BUFFER, quadBuffer!);
    gl!.enableVertexAttribArray(loc);
    gl!.vertexAttribPointer(loc, 2, gl!.FLOAT, false, 0, 0);
  }

  function instanceAttr(
    program: WebGLProgram,
    name: string,
    size: number,
    byteOffset: number,
  ) {
    const loc = gl!.getAttribLocation(program, name);
    gl!.enableVertexAttribArray(loc);
    gl!.vertexAttribPointer(loc, size, gl!.FLOAT, false, INSTANCE_BYTES, byteOffset);
    gl!.vertexAttribDivisor(loc, 1);
  }

  function cacheUniforms(
    program: WebGLProgram,
    into: Record<string, WebGLUniformLocation | null>,
    names: string[],
  ) {
    for (const n of names) into[n] = gl!.getUniformLocation(program, n);
  }

  function createAtlasTexture() {
    if (!gl || !entityStore.spriteSheet) return;
    spriteCount = entityStore.spriteCount;
    atlasTexture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      entityStore.spriteSheet,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  //#endregion

  //#region Frame data + rendering
  /** Upload the latest per-instance vertex data streamed from the simulation. */
  function setInstances(data: Float32Array, count: number) {
    if (!gl || !instanceBuffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    instanceCount = count;
    lastFrameTime = performance.now(); // start interpolating from this frame
  }

  /** Tell the renderer the sim's tick duration so it can pace interpolation. */
  function setTickMs(ms: number) {
    tickMs = Math.max(1, ms);
  }

  function render() {
    if (!gl || !bgProgram || !spriteProgram || !canvas.value) return;

    const canvasSize: [number, number] = [canvas.value.width, canvas.value.height];
    const viewCenterPx: [number, number] = [
      camera.centerX * TILE_W,
      camera.centerY * TILE_H,
    ];
    const pxPerWorld = camera.zoom * dpr;
    const tileSize: [number, number] = [TILE_W, TILE_H];

    gl.clearColor(
      BACKGROUND_COLOR.R / 255,
      BACKGROUND_COLOR.G / 255,
      BACKGROUND_COLOR.B / 255,
      1,
    );
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Background (color + grid).
    gl.useProgram(bgProgram);
    gl.bindVertexArray(bgVao!);
    gl.uniform2fv(bgU.u_viewCenterPx!, viewCenterPx);
    gl.uniform1f(bgU.u_pxPerWorld!, pxPerWorld);
    gl.uniform2fv(bgU.u_canvasSize!, canvasSize);
    gl.uniform2fv(bgU.u_tileSize!, tileSize);
    gl.uniform3f(
      bgU.u_bgColor!,
      BACKGROUND_COLOR.R / 255,
      BACKGROUND_COLOR.G / 255,
      BACKGROUND_COLOR.B / 255,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Sprites (instanced).
    if (instanceCount > 0 && atlasTexture) {
      const alpha = Math.min(1, (performance.now() - lastFrameTime) / tickMs);
      gl.useProgram(spriteProgram);
      gl.bindVertexArray(spriteVao!);
      gl.uniform2fv(spriteU.u_viewCenterPx!, viewCenterPx);
      gl.uniform1f(spriteU.u_pxPerWorld!, pxPerWorld);
      gl.uniform2fv(spriteU.u_canvasSize!, canvasSize);
      gl.uniform2fv(spriteU.u_tileSize!, tileSize);
      gl.uniform1f(spriteU.u_alpha!, alpha);
      gl.uniform1f(spriteU.u_spriteCount!, spriteCount);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.uniform1i(spriteU.u_spriteSheet!, 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, instanceCount);
    }

    gl.bindVertexArray(null);
    renderFrameId = requestAnimationFrame(render);
  }
  //#endregion

  //#region Camera
  function clampCenter() {
    camera.centerX = clamp(camera.centerX, 0, WORLD_WIDTH);
    camera.centerY = clamp(camera.centerY, 0, WORLD_HEIGHT);
  }

  /** Pan by a screen-space (CSS px) delta — used while dragging. */
  function panByPixels(dxCss: number, dyCss: number) {
    camera.centerX -= dxCss / (camera.zoom * TILE_W);
    camera.centerY += dyCss / (camera.zoom * TILE_H); // screen y down -> world y up
    clampCenter();
  }

  /** Zoom toward the cursor, keeping the world point under it fixed. */
  function zoomAt(clientX: number, clientY: number, deltaY: number) {
    if (!canvas.value) return;
    const rect = canvas.value.getBoundingClientRect();
    const ox = clientX - rect.left - rect.width / 2;
    const oy = clientY - rect.top - rect.height / 2;
    const worldX = camera.centerX * TILE_W + ox / camera.zoom;
    const worldY = camera.centerY * TILE_H - oy / camera.zoom;
    camera.zoom = clamp(camera.zoom * Math.exp(-deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM);
    camera.centerX = (worldX - ox / camera.zoom) / TILE_W;
    camera.centerY = (worldY + oy / camera.zoom) / TILE_H;
    clampCenter();
  }

  /** Screen (client) coordinates -> integer world tile. */
  function screenToTile(clientX: number, clientY: number): Vec2 {
    const rect = canvas.value!.getBoundingClientRect();
    const ox = clientX - rect.left - rect.width / 2;
    const oy = clientY - rect.top - rect.height / 2;
    const worldX = camera.centerX * TILE_W + ox / camera.zoom;
    const worldY = camera.centerY * TILE_H - oy / camera.zoom;
    return { x: Math.floor(worldX / TILE_W), y: Math.floor(worldY / TILE_H) };
  }

  /** The visible tile window (+1 margin), clamped to the world. */
  function getVisibleRect(): TileRect {
    const rect = canvas.value!.getBoundingClientRect();
    const halfTilesX = rect.width / 2 / camera.zoom / TILE_W;
    const halfTilesY = rect.height / 2 / camera.zoom / TILE_H;
    return {
      minX: Math.max(0, Math.floor(camera.centerX - halfTilesX) - 1),
      minY: Math.max(0, Math.floor(camera.centerY - halfTilesY) - 1),
      maxX: Math.min(WORLD_WIDTH - 1, Math.ceil(camera.centerX + halfTilesX) + 1),
      maxY: Math.min(WORLD_HEIGHT - 1, Math.ceil(camera.centerY + halfTilesY) + 1),
    };
  }
  //#endregion

  /** Resize the backing store to the canvas's CSS size × dpr. */
  function resize() {
    if (!gl || !canvas.value) return;
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.value.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.value.clientHeight * dpr));
    if (canvas.value.width !== w || canvas.value.height !== h) {
      canvas.value.width = w;
      canvas.value.height = h;
    }
    gl.viewport(0, 0, w, h);
  }

  function teardown() {
    if (renderFrameId !== null) {
      cancelAnimationFrame(renderFrameId);
      renderFrameId = null;
    }
    if (gl) {
      if (atlasTexture) gl.deleteTexture(atlasTexture);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      if (instanceBuffer) gl.deleteBuffer(instanceBuffer);
      if (bgVao) gl.deleteVertexArray(bgVao);
      if (spriteVao) gl.deleteVertexArray(spriteVao);
      if (bgProgram) gl.deleteProgram(bgProgram);
      if (spriteProgram) gl.deleteProgram(spriteProgram);
    }
    gl = undefined;
    bgProgram = spriteProgram = undefined;
    quadBuffer = instanceBuffer = undefined;
    bgVao = spriteVao = undefined;
    atlasTexture = undefined;
    instanceCount = 0;
  }

  function init(cvs?: HTMLCanvasElement) {
    teardown();
    if (!cvs) {
      console.error("useViewStore | init | No HTMLCanvasElement found.");
      return;
    }
    canvas.value = cvs;
    camera.centerX = WORLD_WIDTH / 2;
    camera.centerY = WORLD_HEIGHT / 2;
    camera.zoom = DEFAULT_ZOOM;
    lastFrameTime = performance.now();

    dpr = window.devicePixelRatio || 1;
    cvs.width = Math.max(1, Math.round(cvs.clientWidth * dpr));
    cvs.height = Math.max(1, Math.round(cvs.clientHeight * dpr));

    initializeWebGL();
    createAtlasTexture();
  }

  return {
    init,
    teardown,
    render,
    resize,
    setInstances,
    setTickMs,
    panByPixels,
    zoomAt,
    screenToTile,
    getVisibleRect,
    canvas,
  };
});
