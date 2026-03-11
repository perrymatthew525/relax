<template>
  <ContainerBox>
    <canvas
      ref="canvasRef"
      :width="canvasWidth"
      :height="canvasHeight"
      :style="{ width: cssWidth, height: cssHeight }"
    ></canvas>
  </ContainerBox>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { ref, onMounted } from "vue";
import { useEntitiesStore } from "@/stores/useEntitiesStore";
import {
  GRID_WIDTH,
  GRID_HEIGHT,
  CELL_MULTIPLIER,
  useViewStore,
} from "@/stores/useViewStore";
import { useWalls } from "@/composables/useWalls";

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

onMounted(async () => {
  await entities.init();
  await view.init(canvasRef.value);

  // MP | TODO: use the composable + registerSource pattern for characters
  const barkeeperid = entities.createBarkeep();
  const ghostid = entities.createGhost();

  entities.registerSource(woodPlasterWalls.entities);

  // MP | TODO: this createWall is only a test
  woodPlasterWalls.createWall({
    x: 1,
    y: 1,
    primaryColor: { R: 100, G: 150, B: 20 },
    secondaryColor: { R: 150, G: 80, B: 200 },
  });

  function gameTick() {
    // MP | TODO: this should happen in a characters composable
    if (entities.entityReady(barkeeperid)) {
      entities.wanderEntity(barkeeperid);
    }
    entities.drawEntities();
  }
  const TICK_MS = 50;
  setInterval(gameTick, TICK_MS);

  requestAnimationFrame(view.render);

  view.attachEntityToMouse(ghostid);
});
</script>

<style scoped>
canvas {
  image-rendering: pixelated;
}
</style>
