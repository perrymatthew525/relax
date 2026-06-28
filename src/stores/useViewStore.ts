import { defineStore } from "pinia";
import vertexShaderSource from "@/shaders/checker.vert?raw";
import fragmentShaderSource from "@/shaders/checker.frag?raw";
import { ref } from "vue";
import { useEntityStore, type Vec2 } from "./useEntityStore";
import * as colors from "@/composables/useColors";

export const GRID_WIDTH = 50;
export const GRID_HEIGHT = 16;
export const CELL_MULTIPLIER = 1.5;
const BACKGROUND_COLOR = colors.bl;

enum TextureUnit {
  Grid = 0,
  SpriteSheet = 1,
  Colors = 2,
}

function _createShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function _createProgram(
  gl: WebGLRenderingContext,
  vs: WebGLShader,
  fs: WebGLShader,
) {
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return program;
}

export const useViewStore = defineStore("view", () => {
  const canvas = ref<HTMLCanvasElement | undefined>(undefined);
  const gl = ref<WebGLRenderingContext | undefined>(undefined);
  const vs = ref<WebGLShader | undefined>(undefined);
  const fs = ref<WebGLShader | undefined>(undefined);
  const program = ref<WebGLProgram | undefined>(undefined);

  const gridDirty = ref<boolean>(false);
  let renderFrameId: number | null = null;

  const gridData = ref<Uint8Array<ArrayBuffer> | undefined>(undefined);
  const gridTexture = ref<WebGLTexture | undefined>(undefined);
  const colorData = ref<Uint8Array<ArrayBuffer> | undefined>(undefined);
  const colorTexture = ref<WebGLTexture | undefined>(undefined);

  const entityStore = useEntityStore();

  function initializeWebGL() {
    gl.value = canvas.value!.getContext("webgl", { antialias: false })!;
    gl.value.viewport(
      0,
      0,
      gl.value.drawingBufferWidth,
      gl.value.drawingBufferHeight,
    );

    vs.value = _createShader(
      gl.value,
      gl.value.VERTEX_SHADER,
      vertexShaderSource,
    );
    fs.value = _createShader(
      gl.value,
      gl.value.FRAGMENT_SHADER,
      fragmentShaderSource,
    );
    program.value = _createProgram(gl.value, vs.value, fs.value);

    const positionBuffer = gl.value.createBuffer();
    gl.value.bindBuffer(gl.value.ARRAY_BUFFER, positionBuffer);
    gl.value.bufferData(
      gl.value.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.value.STATIC_DRAW,
    );

    const a_position = gl.value.getAttribLocation(program.value, "a_position");
    gl.value.useProgram(program.value);
    gl.value.enableVertexAttribArray(a_position);
    gl.value.vertexAttribPointer(a_position, 2, gl.value.FLOAT, false, 0, 0);
    gl.value.uniform1f(
      gl.value.getUniformLocation(program.value, "u_gridWidth"),
      GRID_WIDTH,
    );
    gl.value.uniform1f(
      gl.value.getUniformLocation(program.value, "u_gridHeight"),
      GRID_HEIGHT,
    );
  }

  function createGridTexture() {
    if (!gl.value || !program.value) {
      console.error("useViewStore | createSpriteTexture | Not ready.");
      return;
    }

    gridData.value = new Uint8Array(GRID_WIDTH * GRID_HEIGHT * 4);
    gridTexture.value = gl.value.createTexture();
    gl.value.activeTexture(gl.value.TEXTURE0 + TextureUnit.Grid);
    gl.value.bindTexture(gl.value.TEXTURE_2D, gridTexture.value);
    gl.value.texImage2D(
      gl.value.TEXTURE_2D,
      0,
      gl.value.RGBA,
      GRID_WIDTH,
      GRID_HEIGHT,
      0,
      gl.value.RGBA,
      gl.value.UNSIGNED_BYTE,
      gridData.value,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MIN_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MAG_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_S,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_T,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.uniform1i(
      gl.value.getUniformLocation(program.value, "u_grid"),
      TextureUnit.Grid,
    );
  }

  function createSpritesTexture() {
    if (!gl.value || !program.value) {
      console.error("useViewStore | createSpriteTexture | Not ready.");
      return;
    }

    const spritesTexture = gl.value.createTexture();
    gl.value.activeTexture(gl.value.TEXTURE0 + TextureUnit.SpriteSheet);
    gl.value.bindTexture(gl.value.TEXTURE_2D, spritesTexture);
    if (entityStore.spriteSheet)
      gl.value.texImage2D(
        gl.value.TEXTURE_2D,
        0,
        gl.value.RGBA,
        gl.value.RGBA,
        gl.value.UNSIGNED_BYTE,
        entityStore.spriteSheet,
      );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MIN_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MAG_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_S,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_T,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.uniform1i(
      gl.value.getUniformLocation(program.value, "u_spriteSheet"),
      TextureUnit.SpriteSheet,
    );
    gl.value.uniform1f(
      gl.value.getUniformLocation(program.value, "u_spriteCount"),
      entityStore.spriteCount,
    );
    gl.value.uniform3f(
      gl.value.getUniformLocation(program.value, "u_bgColor"),
      BACKGROUND_COLOR.R / 255,
      BACKGROUND_COLOR.G / 255,
      BACKGROUND_COLOR.B / 255,
    );
  }

  function createColorTexture() {
    if (!gl.value || !program.value) {
      console.error("useViewStore | createSpriteTexture | Not ready.");
      return;
    }

    colorData.value = new Uint8Array(GRID_WIDTH * GRID_HEIGHT * 4);
    colorTexture.value = gl.value.createTexture();
    gl.value.activeTexture(gl.value.TEXTURE0 + TextureUnit.Colors);
    gl.value.bindTexture(gl.value.TEXTURE_2D, colorTexture.value);
    gl.value.texImage2D(
      gl.value.TEXTURE_2D,
      0,
      gl.value.RGBA,
      GRID_WIDTH,
      GRID_HEIGHT,
      0,
      gl.value.RGBA,
      gl.value.UNSIGNED_BYTE,
      colorData.value,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MIN_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_MAG_FILTER,
      gl.value.NEAREST,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_S,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.texParameteri(
      gl.value.TEXTURE_2D,
      gl.value.TEXTURE_WRAP_T,
      gl.value.CLAMP_TO_EDGE,
    );
    gl.value.uniform1i(
      gl.value.getUniformLocation(program.value, "u_colors"),
      TextureUnit.Colors,
    );
  }

  function setCell(pos: Vec2, spriteid: string) {
    const sprite = entityStore.get(spriteid);
    if (!gridData.value || !colorData.value) {
      console.error(
        "useViewStore | setCell | gridData or colorData is undefined.",
      );
      return;
    }
    if (!sprite) {
      console.error("useViewStore | setCell | No sprite found.");
      return;
    }

    const spriteIndex = entityStore.getSpriteIndex(sprite.sprite) + 1;
    const offset = (pos.y * GRID_WIDTH + pos.x) * 4;
    gridData.value[offset] = spriteIndex;
    gridData.value[offset + 1] = sprite.primaryColor.R;
    gridData.value[offset + 2] = sprite.primaryColor.G;
    gridData.value[offset + 3] = sprite.primaryColor.B;
    colorData.value[offset] = sprite.secondaryColor.R;
    colorData.value[offset + 1] = sprite.secondaryColor.G;
    colorData.value[offset + 2] = sprite.secondaryColor.B;
    gridDirty.value = true;
  }

  function clearCell(pos: Vec2) {
    if (!gridData.value || !colorData.value) {
      console.error(
        "useViewStore | clearCell | gridData or colorData is undefined.",
      );
      return;
    }

    const offset = (pos.y * GRID_WIDTH + pos.x) * 4;
    gridData.value[offset] = 0;
    gridData.value[offset + 1] = 0;
    gridData.value[offset + 2] = 0;
    gridData.value[offset + 3] = 0;
    colorData.value[offset] = 0;
    colorData.value[offset + 1] = 0;
    colorData.value[offset + 2] = 0;
    gridDirty.value = true;
  }

  function clearAll() {
    if (!gridData.value || !colorData.value) {
      console.error(
        "useViewStore | clearAll | gridData or colorData is undefined.",
      );
      return;
    }
    gridData.value.fill(0);
    colorData.value.fill(0);
    gridDirty.value = true;
  }

  function render() {
    if (
      !gl.value ||
      !gridData.value ||
      !colorData.value ||
      !gridTexture.value ||
      !colorTexture.value
    ) {
      console.error("useViewStore | createSpriteTexture | Not ready.");
      return;
    }

    if (gridDirty.value) {
      gl.value.activeTexture(gl.value.TEXTURE0);
      gl.value.bindTexture(gl.value.TEXTURE_2D, gridTexture.value);
      gl.value.texImage2D(
        gl.value.TEXTURE_2D,
        0,
        gl.value.RGBA,
        GRID_WIDTH,
        GRID_HEIGHT,
        0,
        gl.value.RGBA,
        gl.value.UNSIGNED_BYTE,
        gridData.value,
      );
      gl.value.activeTexture(gl.value.TEXTURE2);
      gl.value.bindTexture(gl.value.TEXTURE_2D, colorTexture.value);
      gl.value.texImage2D(
        gl.value.TEXTURE_2D,
        0,
        gl.value.RGBA,
        GRID_WIDTH,
        GRID_HEIGHT,
        0,
        gl.value.RGBA,
        gl.value.UNSIGNED_BYTE,
        colorData.value,
      );
      gridDirty.value = false;
    }

    gl.value.drawArrays(gl.value.TRIANGLES, 0, 6);
    renderFrameId = requestAnimationFrame(render);
  }

  function teardown() {
    if (renderFrameId !== null) {
      cancelAnimationFrame(renderFrameId);
      renderFrameId = null;
    }

    if (gl.value) {
      if (gridTexture.value) gl.value.deleteTexture(gridTexture.value);
      if (colorTexture.value) gl.value.deleteTexture(colorTexture.value);
      if (program.value) gl.value.deleteProgram(program.value);
      if (vs.value) gl.value.deleteShader(vs.value);
      if (fs.value) gl.value.deleteShader(fs.value);
    }

    gridData.value = undefined;
    colorData.value = undefined;
    gridTexture.value = undefined;
    colorTexture.value = undefined;
    program.value = undefined;
    vs.value = undefined;
    fs.value = undefined;
    gl.value = undefined;
  }

  function init(cvs?: HTMLCanvasElement) {
    teardown();

    if (!cvs) {
      console.error("useViewStore | init | No HTMLCanvasElement found.");
      return;
    }
    canvas.value = cvs;

    initializeWebGL();
    createGridTexture();
    createSpritesTexture();
    createColorTexture();
  }

  return { init, teardown, setCell, clearCell, clearAll, render, canvas };
});
