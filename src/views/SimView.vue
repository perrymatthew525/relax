<template>
  <ContainerBox>
    <canvas ref="canvas" width="512" height="768"></canvas>
  </ContainerBox>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { ref, onMounted } from "vue";
import vertexShaderSource from "@/shaders/checker.vert?raw";
import fragmentShaderSource from "@/shaders/checker.frag?raw";
import barkeepUrl from "@/assets/DwarfBarkeep.png";
import type { Entity } from "@/composables/useEntities";

type Color = { R: number; G: number; B: number };

const spriteMap: Record<string, string> = {
  BARKEEP: barkeepUrl,
};

const spriteNames = Object.keys(spriteMap);

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function buildAtlas(images: HTMLImageElement[]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = images.length * 16;
  canvas.height = 24;
  const ctx = canvas.getContext("2d")!;
  images.forEach((img, i) => {
    ctx.drawImage(img, i * 16, 0, 16, 24);
  });
  return canvas;
}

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

onMounted(async () => {
  const gl = canvas.value!.getContext("webgl", { antialias: false })!;
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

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

  // Build sprite atlas from all sprite images
  const spriteImages = await Promise.all(
    spriteNames.map((k) => loadImage(spriteMap[k]!)),
  );
  const atlasCanvas = buildAtlas(spriteImages);
  const spriteCount = spriteImages.length;

  const atlasTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    atlasCanvas,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, "u_atlas"), 1);
  gl.uniform1f(gl.getUniformLocation(program, "u_atlasCount"), spriteCount);

  // --- Grid texture (R: sprite index + 1, GBA: primary color) ---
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

  // --- Color texture (RGB: secondary color) ---
  const colorData = new Uint8Array(GRID_SIZE * GRID_SIZE * 4);
  const colorTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, colorTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    GRID_SIZE,
    GRID_SIZE,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    colorData,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(program, "u_colors"), 2);

  let gridDirty = false;

  function setCell(
    x: number,
    y: number,
    sprite: string,
    primary: Color,
    secondary: Color,
  ) {
    const offset = (y * GRID_SIZE + x) * 4;
    gridData[offset] = spriteNames.indexOf(sprite) + 1;
    gridData[offset + 1] = primary.R;
    gridData[offset + 2] = primary.G;
    gridData[offset + 3] = primary.B;
    colorData[offset] = secondary.R;
    colorData[offset + 1] = secondary.G;
    colorData[offset + 2] = secondary.B;
    gridDirty = true;
  }

  function clearCell(x: number, y: number) {
    const offset = (y * GRID_SIZE + x) * 4;
    gridData[offset] = 0;
    gridData[offset + 1] = 0;
    gridData[offset + 2] = 0;
    gridData[offset + 3] = 0;
    colorData[offset] = 0;
    colorData[offset + 1] = 0;
    colorData[offset + 2] = 0;
    gridDirty = true;
  }

  function drawEntity(entity: Entity) {
    if (entity.oldx !== undefined && entity.oldy !== undefined)
      clearCell(entity.oldx, entity.oldy);
    entity.oldx = entity.newx;
    entity.oldy = entity.newy;
    setCell(
      entity.newx,
      entity.newy,
      entity.render,
      entity.primaryColor,
      entity.secondaryColor,
    );
  }

  // Game loop
  const barkeeper: Entity = {
    render: "BARKEEP",
    newx: Math.floor(GRID_SIZE / 2),
    newy: Math.floor(GRID_SIZE / 2),
    primaryColor: {
      R: 230,
      G: 30,
      B: 20,
    },
    secondaryColor: {
      R: 235,
      G: 198,
      B: 138,
    },
    speed: 2,
    tickCount: 0,
  };
  const ghost: Entity = {
    render: "BARKEEP",
    newx: 0,
    newy: 0,
    primaryColor: {
      R: 102,
      G: 150,
      B: 217,
    },
    secondaryColor: {
      R: 198,
      G: 218,
      B: 247,
    },
    speed: 0,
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
    drawEntity(ghost);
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
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, colorTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        GRID_SIZE,
        GRID_SIZE,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        colorData,
      );
      gridDirty = false;
    }

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);

  // Mouse hover listener
  canvas.value!.addEventListener("mousemove", (e) => {
    const rect = canvas.value!.getBoundingClientRect();
    const uvX = (e.clientX - rect.left) / rect.width;
    const uvY = 1.0 - (e.clientY - rect.top) / rect.height;
    const cellX = Math.floor(uvX * GRID_SIZE);
    const cellY = Math.floor(uvY * GRID_SIZE);
    if (cellX >= 0 && cellX < GRID_SIZE && cellY >= 0 && cellY < GRID_SIZE) {
      ghost.newx = cellX;
      ghost.newy = cellY;
      console.log(`Cell: (${cellX}, ${cellY})`);
    }
  });
});
</script>

<style scoped>
canvas {
  image-rendering: pixelated;
}
</style>
