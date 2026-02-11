<template>
  <ContainerBox>
    <canvas ref="canvas" width="512" height="512"></canvas>
  </ContainerBox>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { ref, onMounted } from "vue";
import vertexShaderSource from "@/shaders/checker.vert?raw";
import fragmentShaderSource from "@/shaders/checker.frag?raw";

type Color = { R: number; G: number; B: number };

type Entity = {
  oldx?: number;
  oldy?: number;
  newx: number;
  newy: number;
  render: string;
  color: Color;
  speed: number;
  tickCount: number;
};

// 5x7 bitmap font, rows top-to-bottom, each value is a 5-bit row bitmask
// prettier-ignore
const glyphBitmaps: Record<string, number[]> = {
  A: [ 4, 10, 17, 17, 31, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14,  4,  4,  4,  4,  4, 14],
  J: [ 7,  2,  2,  2, 18, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 17, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [14, 17, 16, 14,  1, 17, 14],
  T: [31,  4,  4,  4,  4,  4,  4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 10, 10,  4],
  W: [17, 17, 17, 17, 21, 27, 17],
  X: [17, 17, 10,  4, 10, 17, 17],
  Y: [17, 17, 10,  4,  4,  4,  4],
  Z: [31,  1,  2,  4,  8, 16, 31],
  WALL: [31, 31, 31, 31, 31, 31, 31],
};

const glyphKeys = Object.keys(glyphBitmaps);
const glyphIndex: Record<string, number> = {};
glyphKeys.forEach((key, i) => {
  glyphIndex[key] = i;
});

const GRID_SIZE = 32;

const canvas = ref<HTMLCanvasElement | null>(null);

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function createProgram(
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

onMounted(() => {
  const gl = canvas.value!.getContext("webgl")!;

  const vs = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
  const program = createProgram(gl, vs, fs);

  const positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const a_position = gl.getAttribLocation(program, "a_position");
  gl.useProgram(program);
  gl.enableVertexAttribArray(a_position);
  gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(gl.getUniformLocation(program, "u_gridSize"), GRID_SIZE);

  // Font texture (glyphCount wide x 7 tall)
  const glyphCount = glyphKeys.length;
  const glyphValues = Object.values(glyphBitmaps);
  const fontData = new Uint8Array(glyphCount * 7);
  for (let i = 0; i < glyphCount; i++) {
    for (let j = 0; j < 7; j++) {
      const gvi = glyphValues[i];
      if (!gvi) continue;
      const gvij = gvi[j];
      if (gvij) fontData[j * glyphCount + i] = gvij;
    }
  }
  const fontTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, fontTexture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.LUMINANCE,
    glyphCount,
    7,
    0,
    gl.LUMINANCE,
    gl.UNSIGNED_BYTE,
    fontData,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, "u_font"), 1);
  gl.uniform1f(gl.getUniformLocation(program, "u_glyphCount"), glyphCount);

  // --- Grid texture (RGBA: letter index, R, G, B) ---
  const gridData = new Uint8Array(GRID_SIZE * GRID_SIZE * 4);
  const gridTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gridTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    GRID_SIZE,
    GRID_SIZE,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    gridData,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, "u_grid"), 0);

  let gridDirty = false;

  function setCell(
    x: number,
    y: number,
    letter: string,
    color: { R: number; G: number; B: number },
  ) {
    const offset = (y * GRID_SIZE + x) * 4;
    gridData[offset] = (glyphIndex[letter] ?? 0) + 1;
    gridData[offset + 1] = color.R;
    gridData[offset + 2] = color.G;
    gridData[offset + 3] = color.B;
    gridDirty = true;
  }

  function clearCell(x: number, y: number) {
    const offset = (y * GRID_SIZE + x) * 4;
    gridData[offset] = 0;
    gridData[offset + 1] = 0;
    gridData[offset + 2] = 0;
    gridData[offset + 3] = 0;
    gridDirty = true;
  }

  function drawEntity(entity: Entity) {
    if (entity.oldx !== undefined && entity.oldy !== undefined)
      clearCell(entity.oldx, entity.oldy);
    setCell(entity.newx, entity.newy, entity.render, entity.color);
  }

  // Game loop
  const barkeeper: Entity = {
    render: "B",
    newx: Math.floor(GRID_SIZE / 2),
    newy: Math.floor(GRID_SIZE / 2),
    color: {
      R: 235,
      G: 152,
      B: 52,
    },
    speed: 2,
    tickCount: 0,
  };

  function entityReady(entity: Entity): boolean {
    entity.tickCount++;
    if (entity.tickCount >= entity.speed) {
      entity.tickCount = 0;
      return true;
    }
    return false;
  }

  function wanderEntity(entity: Entity) {
    // Stay still 80% of the time
    const move = Math.random();
    if (move < 0.8) {
      return;
    }

    entity.oldx = entity.newx;
    entity.oldy = entity.newy;

    if (Math.random() < 0.5) {
      entity.newx += Math.random() < 0.5 ? -1 : 1;
    } else {
      entity.newy += Math.random() < 0.5 ? -1 : 1;
    }
    entity.newx = Math.max(0, Math.min(GRID_SIZE - 1, entity.newx));
    entity.newy = Math.max(0, Math.min(GRID_SIZE - 1, entity.newy));
  }

  function gameTick() {
    if (entityReady(barkeeper)) {
      wanderEntity(barkeeper);
    }
    drawEntity(barkeeper);
  }

  const TICK_MS = 50;
  setInterval(gameTick, TICK_MS);

  // Render loop
  function render() {
    if (gridDirty) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gridTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        GRID_SIZE,
        GRID_SIZE,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        gridData,
      );
      gridDirty = false;
    }

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
});
</script>
