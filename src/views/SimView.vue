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

onMounted(async () => {
  await entities.init();
  await view.init(canvasRef.value);

  characters.createBarkeep();
  const ghostid = characters.createGhost();
  characters.attachEntityToMouse(ghostid, canvasRef.value);

  entities.registerSource(woodPlasterWalls.entities);
  entities.registerSource(characters.entities);

  // MP | TODO: this createWall is only a test, let's add the ability for the user to do this
  woodPlasterWalls.createWall({
    x: 1,
    y: 1,
    primaryColor: { R: 105, G: 87, B: 62 },
    secondaryColor: { R: 214, G: 208, B: 199 },
  });

  function gameTick() {
    characters.tick();
    entities.drawEntities();
  }

  const TICK_MS = 50;
  setInterval(gameTick, TICK_MS);

  requestAnimationFrame(view.render);
});
</script>

<style scoped>
canvas {
  image-rendering: pixelated;
}
</style>
