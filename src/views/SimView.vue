<template>
  <div class="canvas-wrapper">
    <canvas
      ref="canvasRef"
      :width="canvasWidth"
      :height="canvasHeight"
      :style="{ width: cssWidth, height: cssHeight }"
    ></canvas>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useEntitiesStore, type Color } from "@/stores/useEntitiesStore";
import {
  GRID_WIDTH,
  GRID_HEIGHT,
  CELL_MULTIPLIER,
  useViewStore,
} from "@/stores/useViewStore";
import { useWalls } from "@/composables/useWalls";
import { useCharacters } from "@/composables/useCharacters";

const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

// Handle uneven device pixel ratios to get pixel-perfect results
const dpr = window.devicePixelRatio || 1;
const physicalScale = Math.round(CELL_MULTIPLIER * dpr);
const canvasWidth = GRID_WIDTH * 16 * physicalScale;
const canvasHeight = GRID_HEIGHT * 24 * physicalScale;
const cssWidth = canvasWidth / dpr + "px";
const cssHeight = canvasHeight / dpr + "px";

const entities = useEntitiesStore();
const view = useViewStore();
const woodPlasterWalls = useWalls("WoodPlaster");
const characters = useCharacters();

// MP | TODO: This is just a test
function createWalls() {
  const priColor: Color = { R: 105, G: 87, B: 62 };
  const secColor: Color = { R: 214, G: 208, B: 199 };
  const originx = 10;
  const originy = 2;

  // Top/Bottom walls
  for (let i = 0; i < 7; i++) {
    woodPlasterWalls.createWall({
      pos: { x: originx + i, y: originy + 6 },
      primaryColor: priColor,
      secondaryColor: secColor,
    });

    // if (i === 3) continue;
    woodPlasterWalls.createWall({
      pos: { x: originx + i, y: originy },
      primaryColor: priColor,
      secondaryColor: secColor,
    });
  }

  // Left/Right walls
  for (let i = 0; i < 7; i++) {
    woodPlasterWalls.createWall({
      pos: { x: originx + 7, y: originy + i },
      primaryColor: priColor,
      secondaryColor: secColor,
    });

    woodPlasterWalls.createWall({
      pos: { x: originx - 1, y: originy + i },
      primaryColor: priColor,
      secondaryColor: secColor,
    });
  }
}

onMounted(async () => {
  await entities.init();
  await view.init(canvasRef.value);

  characters.createBarkeep();
  // const ghostid = characters.createGhost();
  // characters.attachEntityToMouse(ghostid, canvasRef.value);

  unregisterWalls = entities.registerSource(woodPlasterWalls.entities);
  unregisterCharacters = entities.registerSource(characters.entities);

  createWalls();

  function gameTick() {
    characters.tick();
    entities.drawEntities();
  }

  const TICK_MS = 50;
  tickIntervalId = setInterval(gameTick, TICK_MS);

  requestAnimationFrame(view.render);
});

let tickIntervalId: ReturnType<typeof setInterval> | null = null;
let unregisterWalls: (() => void) | null = null;
let unregisterCharacters: (() => void) | null = null;
onUnmounted(() => {
  if (tickIntervalId !== null) {
    clearInterval(tickIntervalId);
    tickIntervalId = null;
  }
  unregisterWalls?.();
  unregisterCharacters?.();
  view.teardown();
});
</script>

<style scoped>
.canvas-wrapper {
  width: 100vw;
  position: relative;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  justify-content: center;
}

canvas {
  image-rendering: pixelated;
}
</style>
