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
import { useCharacters } from "@/composables/useCharacters";
import * as colors from "@/composables/useColors";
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
const characters = useCharacters(canvasRef);

// MP | TODO: This is only used for testing the pathfinding algo
function randomWalls(numWalls: number) {
  const priColor = colors.B;
  const secColor = colors.gr;

  for (let i = 0; i < numWalls; i++) {
    const xpos = Math.floor(Math.random() * GRID_WIDTH);
    const ypos = Math.floor(Math.random() * GRID_HEIGHT);

    woodPlasterWalls.createWall({
      pos: { x: xpos, y: ypos },
      primaryColor: priColor,
      secondaryColor: secColor,
    });
  }
}

// MP | TODO: This is just a test
function createWalls() {
  const priColor = colors.br;
  const secColor = colors.w;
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

// MP | TODO: Clean this up, put it in a SimStore
//#region Commands
const commands: Command[] = [
  characters.placeCharactersCommand,
  {
    title: "Test pathfinding",
    callback: () => {
      woodPlasterWalls.$reset();
      characters.$reset();
      entityStore.$reset();
      view.clearAll();

      randomWalls(50);
      characters.spawnEntity("Hearth", colors.g, colors.g);
      characters.spawnEntity("Hearth", colors.r, colors.r);
      popup.hide();
    },
    disabled: false,
  },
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
  await entityStore.init();
  await view.init(canvasRef.value);

  popup.pushCommandList(commandList);

  unregisterWalls = entityStore.registerSource(woodPlasterWalls.entities);
  unregisterCharacters = entityStore.registerSource(characters.entities);

  // createWalls();

  function gameTick() {
    characters.tick();
    entityStore.drawEntities();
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
