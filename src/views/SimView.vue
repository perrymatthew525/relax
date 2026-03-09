<template>
  <ContainerBox>
    <canvas ref="canvasRef" width="512" height="768"></canvas>
  </ContainerBox>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { ref, onMounted } from "vue";
import { useEntitiesStore } from "@/stores/useEntitiesStore";
import { useViewStore } from "@/stores/useViewStore";
import { useWalls } from "@/composables/useWalls";

const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);
const entities = useEntitiesStore();
const view = useViewStore();
const woodPlasterWalls = useWalls("WoodPlaster");

onMounted(async () => {
  await entities.init();
  await view.init(canvasRef.value);

  const barkeeperid = entities.createBarkeep();
  const ghostid = entities.createGhost();

  function gameTick() {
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
