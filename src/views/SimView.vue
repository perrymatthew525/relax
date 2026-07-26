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
import {
  usePopupStore,
  type Command,
  type CommandList,
} from "@/stores/usePopupStore";
import { useSnackbarStore } from "@/stores/useSnackbarStore";
import { useEntitySelectionStore } from "@/stores/useEntitySelectionStore";
import { getRandomTile } from "@/sim/entityDefaults";
import * as colors from "@/composables/useColors";

const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

// Discrete speed steps in ticks/second. Arrow keys move between adjacent steps.
const TPS_STEPS = [5, 10, 20, 40, 80, 160];
let tpsIndex = TPS_STEPS.indexOf(20);
let TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);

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
const snackbar = useSnackbarStore();
const selection = useEntitySelectionStore();

const worldBounds = { width: GRID_WIDTH, height: GRID_HEIGHT };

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

  // MP | debug area start
  for (let i = 0; i < 3; i++) {
    entityStore.createEntity({ name: "Man", pos: getRandomTile(worldBounds) });
  }
  for (let i = 0; i < 3; i++) {
    entityStore.createEntity({ name: "Bread", pos: getRandomTile(worldBounds) });
  }

  entityStore.createWalls(
    "WoodPlaster",
    Array.from({ length: 120 }, () => ({
      pos: getRandomTile(worldBounds),
      primaryColor: colors.br,
      secondaryColor: colors.w,
    })),
  );

  for (let i = 0; i < 10; i++) {
    entityStore.createEntity({ name: "Water", pos: getRandomTile(worldBounds) });
  }
  // MP | debug area end

  // The simulation ticks inside the worker; the main thread only sends
  // pause/speed commands and renders whatever frames the worker streams back.
  let isPaused = false;

  onKeyDown = (e: KeyboardEvent) => {
    if (e.key === " ") {
      e.preventDefault();
      isPaused = !isPaused;
      entityStore.setPaused(isPaused);
      if (isPaused) snackbar.show("Paused");
      else snackbar.hide();
    } else if (e.key === "ArrowRight") {
      tpsIndex = Math.min(TPS_STEPS.length - 1, tpsIndex + 1);
      TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);
      console.log(`Sim speed: ${TPS_STEPS[tpsIndex]} ticks/second`);
      entityStore.setTickMs(TICK_MS);
    } else if (e.key === "ArrowLeft") {
      tpsIndex = Math.max(0, tpsIndex - 1);
      TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);
      console.log(`Sim speed: ${TPS_STEPS[tpsIndex]} ticks/second`);
      entityStore.setTickMs(TICK_MS);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  onCanvasClick = (e: MouseEvent) => {
    const canvas = canvasRef.value;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const fracX = (e.clientX - rect.left) / rect.width;
    const fracY = (e.clientY - rect.top) / rect.height;
    if (fracX < 0 || fracX >= 1 || fracY < 0 || fracY >= 1) return;
    // v_uv origin is bottom-left, so flip Y to match entity tile coordinates
    selection.selectTile({
      x: Math.min(GRID_WIDTH - 1, Math.floor(fracX * GRID_WIDTH)),
      y: Math.min(GRID_HEIGHT - 1, Math.floor((1 - fracY) * GRID_HEIGHT)),
    });
  };
  canvasRef.value?.addEventListener("click", onCanvasClick);

  requestAnimationFrame(view.render);
});

let onKeyDown: ((e: KeyboardEvent) => void) | null = null;
let onCanvasClick: ((e: MouseEvent) => void) | null = null;

onUnmounted(() => {
  if (onKeyDown) {
    window.removeEventListener("keydown", onKeyDown);
    onKeyDown = null;
  }
  if (onCanvasClick) {
    canvasRef.value?.removeEventListener("click", onCanvasClick);
    onCanvasClick = null;
  }
  selection.close();
  entityStore.teardown();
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
