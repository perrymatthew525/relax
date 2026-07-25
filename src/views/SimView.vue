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
import { useSnackbarStore } from "@/stores/useSnackbarStore";
import { getRandomTile } from "@/utility";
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
  for (let i = 0; i < 3; i++) {
    const randomTile = getRandomTile();
    entityStore.createEntity({
      name: "Man",
      pos: randomTile,
    });
  }
  for (let i = 0; i < 3; i++) {
    const randomTile = getRandomTile();
    entityStore.createEntity({
      name: "Bread",
      pos: randomTile,
    });
  }

  for (let i = 0; i < 120; i++) {
    const randomTile = getRandomTile();
    woodPlasterWalls.createWall({
      pos: randomTile,
      primaryColor: colors.br,
      secondaryColor: colors.w,
    });
  }

  for (let i = 0; i < 10; i++) {
    const randomTile = getRandomTile();
    entityStore.createEntity({
      name: "Water",
      pos: randomTile,
    });
  }
  // MP | debug area end

  function gameTick() {
    entityStore.tick();
  }

  function restartTick() {
    if (tickIntervalId !== null) clearInterval(tickIntervalId);
    tickIntervalId = setInterval(gameTick, TICK_MS);
  }

  let isPaused = false;
  let prepauseTickMs = TICK_MS;

  onKeyDown = (e: KeyboardEvent) => {
    if (e.key === " ") {
      e.preventDefault();
      if (!isPaused) {
        isPaused = true;
        prepauseTickMs = TICK_MS;
        if (tickIntervalId !== null) {
          clearInterval(tickIntervalId);
          tickIntervalId = null;
        }
        snackbar.show("Paused");
      } else {
        isPaused = false;
        TICK_MS = prepauseTickMs;
        restartTick();
        snackbar.hide();
      }
    } else if (e.key === "ArrowRight" && !isPaused) {
      tpsIndex = Math.min(TPS_STEPS.length - 1, tpsIndex + 1);
      TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);
      console.log(`Sim speed: ${TPS_STEPS[tpsIndex]} ticks/second`);
      restartTick();
    } else if (e.key === "ArrowLeft" && !isPaused) {
      tpsIndex = Math.max(0, tpsIndex - 1);
      TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);
      console.log(`Sim speed: ${TPS_STEPS[tpsIndex]} ticks/second`);
      restartTick();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  restartTick();

  requestAnimationFrame(view.render);
});

let tickIntervalId: ReturnType<typeof setInterval> | null = null;
let unregisterWalls: (() => void) | null = null;
let onKeyDown: ((e: KeyboardEvent) => void) | null = null;

onUnmounted(() => {
  if (tickIntervalId !== null) {
    clearInterval(tickIntervalId);
    tickIntervalId = null;
  }
  if (onKeyDown) {
    window.removeEventListener("keydown", onKeyDown);
    onKeyDown = null;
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
