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
import { useEntityStore } from "@/stores/useEntityStore";
import {
  GRID_WIDTH,
  GRID_HEIGHT,
  CELL_MULTIPLIER,
  useViewStore,
} from "@/stores/useViewStore";
import { useWalls } from "@/composables/useWalls";
import {
  usePopupStore,
  type Command,
  type CommandList,
} from "@/stores/usePopupStore";

const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

// Handle uneven device pixel ratios to get pixel-perfect results
const dpr = window.devicePixelRatio || 1;
const physicalScale = Math.round(CELL_MULTIPLIER * dpr);
const canvasWidth = GRID_WIDTH * 16 * physicalScale;
const canvasHeight = GRID_HEIGHT * 24 * physicalScale;
const cssWidth = canvasWidth / dpr + "px";
const cssHeight = canvasHeight / dpr + "px";

const entityStore = useEntityStore();
const view = useViewStore();
const popup = usePopupStore();
const woodPlasterWalls = useWalls("WoodPlaster");

//#region Commands
const commands: Command[] = [
  entityStore.placeCharactersCommand,
  {
    title: "Command B",
    callback: () => {
      console.log("Command B");
    },
    disabled: false,
  },
  {
    title: "Command C",
    callback: () => {
      console.log("Command C");
    },
    disabled: false,
  },
];
const commandList: CommandList = {
  title: "Test commands",
  commands: commands,
};
//#endregion

onMounted(async () => {
  await entityStore.init(canvasRef.value);
  await view.init(canvasRef.value);

  popup.pushCommandList(commandList);

  unregisterWalls = entityStore.registerSource(woodPlasterWalls.entities);

  // MP | debug area start
  entityStore.createEntity({ name: "Man", pos: { x: 5, y: 5 } });
  entityStore.createEntity({ name: "Bread", pos: { x: 20, y: 10 } });
  // MP | debug area end

  function gameTick() {
    entityStore.tick();
  }

  // 20 ticks/second
  const TICK_MS = 50;
  tickIntervalId = setInterval(gameTick, TICK_MS);

  requestAnimationFrame(view.render);
});

let tickIntervalId: ReturnType<typeof setInterval> | null = null;
let unregisterWalls: (() => void) | null = null;
onUnmounted(() => {
  if (tickIntervalId !== null) {
    clearInterval(tickIntervalId);
    tickIntervalId = null;
  }
  unregisterWalls?.();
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
