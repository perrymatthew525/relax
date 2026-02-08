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

// 5x7 bitmap font, rows top-to-bottom, each value is a 5-bit row bitmask
// prettier-ignore
const fontBitmaps: number[][] = [
  [ 4, 10, 17, 17, 31, 17, 17], // A
  [30, 17, 17, 30, 17, 17, 30], // B
  [14, 17, 16, 16, 16, 17, 14], // C
  [30, 17, 17, 17, 17, 17, 30], // D
  [31, 16, 16, 30, 16, 16, 31], // E
  [31, 16, 16, 30, 16, 16, 16], // F
  [14, 17, 16, 23, 17, 17, 15], // G
  [17, 17, 17, 31, 17, 17, 17], // H
  [14,  4,  4,  4,  4,  4, 14], // I
  [ 7,  2,  2,  2, 18, 18, 12], // J
  [17, 18, 20, 24, 20, 18, 17], // K
  [16, 16, 16, 16, 16, 16, 31], // L
  [17, 27, 21, 17, 17, 17, 17], // M
  [17, 25, 21, 19, 17, 17, 17], // N
  [14, 17, 17, 17, 17, 17, 14], // O
  [30, 17, 17, 30, 16, 16, 16], // P
  [14, 17, 17, 17, 21, 18, 13], // Q
  [30, 17, 17, 30, 20, 18, 17], // R
  [14, 17, 16, 14,  1, 17, 14], // S
  [31,  4,  4,  4,  4,  4,  4], // T
  [17, 17, 17, 17, 17, 17, 14], // U
  [17, 17, 17, 17, 10, 10,  4], // V
  [17, 17, 17, 17, 21, 27, 17], // W
  [17, 17, 10,  4, 10, 17, 17], // X
  [17, 17, 10,  4,  4,  4,  4], // Y
  [31,  1,  2,  4,  8, 16, 31], // Z
];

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

  // --- Font texture (26 wide x 7 tall) ---
  const fontData = new Uint8Array(26 * 7);
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 7; j++) {
      const row = fontBitmaps[i];
      if (!row) continue;
      const val = row[j];
      if (!val) continue;
      fontData[j * 26 + i] = val;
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
    26,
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
    gridData[offset] = letter.charCodeAt(0) - 64; // A=1, B=2, ... Z=26
    gridData[offset + 1] = color.R;
    gridData[offset + 2] = color.G;
    gridData[offset + 3] = color.B;
    gridDirty = true;
  }

  // Demo: place a random letter in a random cell every 2 seconds
  let lastSwap = 0;

  function render(time: number) {
    if (time - lastSwap >= 20) {
      const x = Math.floor(Math.random() * GRID_SIZE);
      const y = Math.floor(Math.random() * GRID_SIZE);
      const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
      const color = {
        R: Math.floor(Math.random() * 256),
        G: Math.floor(Math.random() * 256),
        B: Math.floor(Math.random() * 256),
      };
      setCell(x, y, letter, color);
      lastSwap = time;
    }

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
