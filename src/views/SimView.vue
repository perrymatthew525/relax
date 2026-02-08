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
  const u_gridSize = gl.getUniformLocation(program, "u_gridSize");
  const u_glyphCell = gl.getUniformLocation(program, "u_glyphCell");

  gl.useProgram(program);
  gl.enableVertexAttribArray(a_position);
  gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1f(u_gridSize, 32.0);

  const gridSize = 32;
  let cellX = Math.floor(Math.random() * gridSize);
  let cellY = Math.floor(Math.random() * gridSize);
  let lastSwap = 0;

  function render(time: number) {
    if (time - lastSwap >= 2000) {
      cellX = Math.floor(Math.random() * gridSize);
      cellY = Math.floor(Math.random() * gridSize);
      lastSwap = time;
    }

    gl.uniform2f(u_glyphCell, cellX, cellY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
});
</script>
