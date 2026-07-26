<template>
  <div class="canvas-wrapper">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useEntityStore } from "@/stores/useEntityStore";
import { useViewStore } from "@/stores/useViewStore";
import {
  usePopupStore,
  type Command,
  type CommandList,
} from "@/stores/usePopupStore";
import { useSnackbarStore } from "@/stores/useSnackbarStore";
import { useEntitySelectionStore } from "@/stores/useEntitySelectionStore";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/sim/worldConfig";
import * as colors from "@/composables/useColors";

const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

// Discrete speed steps in ticks/second. Arrow keys move between adjacent steps.
const TPS_STEPS = [5, 10, 20, 40, 80, 160];
let tpsIndex = TPS_STEPS.indexOf(20);
let TICK_MS = 1000 / (TPS_STEPS[tpsIndex] ?? 20);

const entityStore = useEntityStore();
const view = useViewStore();
const popup = usePopupStore();
const snackbar = useSnackbarStore();
const selection = useEntitySelectionStore();

//#region Commands
const commands: Command[] = [
  entityStore.placeCharactersCommand,
  {
    title: "Command B",
    callback: () => console.log("Command B"),
    disabled: false,
  },
  {
    title: "Command C",
    callback: () => console.log("Command C"),
    disabled: false,
  },
];
const commandList: CommandList = { title: "Test commands", commands };
//#endregion

/** Push the current visible tile window to the worker so it culls to it. */
function syncCamera() {
  entityStore.setCamera(view.getVisibleRect());
}

onMounted(async () => {
  await entityStore.init(canvasRef.value);
  await view.init(canvasRef.value);

  popup.pushCommandList(commandList);

  // MP | debug area start — cluster spawns around the world centre so the
  // initial view isn't empty in the large world.
  const cx = Math.floor(WORLD_WIDTH / 2);
  const cy = Math.floor(WORLD_HEIGHT / 2);
  const near = () => ({
    x: cx + Math.floor((Math.random() - 0.5) * 50),
    y: cy + Math.floor((Math.random() - 0.5) * 30),
  });
  for (let i = 0; i < 3; i++) entityStore.createEntity({ name: "Man", pos: near() });
  for (let i = 0; i < 3; i++) entityStore.createEntity({ name: "Bread", pos: near() });
  entityStore.createWalls(
    "WoodPlaster",
    Array.from({ length: 120 }, () => ({
      pos: near(),
      primaryColor: colors.br,
      secondaryColor: colors.w,
    })),
  );
  for (let i = 0; i < 10; i++) entityStore.createEntity({ name: "Water", pos: near() });
  // MP | debug area end

  // Responsive canvas + initial camera window.
  view.resize();
  syncCamera();
  resizeObserver = new ResizeObserver(() => {
    view.resize();
    syncCamera();
  });
  if (canvasRef.value) resizeObserver.observe(canvasRef.value);

  // Keyboard: pause + speed.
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

  // Mouse: left-drag pans; a click (no drag) selects; wheel zooms toward cursor.
  const DRAG_THRESHOLD = 4; // px before a press counts as a drag, not a click
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;

  onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    canvasRef.value?.setPointerCapture(e.pointerId);
  };
  onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    view.panByPixels(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > DRAG_THRESHOLD) {
      moved = true;
    }
    syncCamera();
  };
  onPointerUp = (e: PointerEvent) => {
    if (e.button !== 0 || !dragging) return;
    dragging = false;
    canvasRef.value?.releasePointerCapture(e.pointerId);
    if (moved) return; // it was a pan, not a selection
    const tile = view.screenToTile(e.clientX, e.clientY);
    if (tile.x >= 0 && tile.x < WORLD_WIDTH && tile.y >= 0 && tile.y < WORLD_HEIGHT) {
      selection.selectTile(tile);
    }
  };
  onWheel = (e: WheelEvent) => {
    e.preventDefault();
    view.zoomAt(e.clientX, e.clientY, e.deltaY);
    syncCamera();
  };

  const cvs = canvasRef.value!;
  cvs.addEventListener("pointerdown", onPointerDown);
  cvs.addEventListener("pointermove", onPointerMove);
  cvs.addEventListener("pointerup", onPointerUp);
  cvs.addEventListener("wheel", onWheel, { passive: false });

  requestAnimationFrame(view.render);
});

let onKeyDown: ((e: KeyboardEvent) => void) | null = null;
let onPointerDown: ((e: PointerEvent) => void) | null = null;
let onPointerMove: ((e: PointerEvent) => void) | null = null;
let onPointerUp: ((e: PointerEvent) => void) | null = null;
let onWheel: ((e: WheelEvent) => void) | null = null;
let resizeObserver: ResizeObserver | null = null;

onUnmounted(() => {
  if (onKeyDown) window.removeEventListener("keydown", onKeyDown);
  const cvs = canvasRef.value;
  if (cvs) {
    if (onPointerDown) cvs.removeEventListener("pointerdown", onPointerDown);
    if (onPointerMove) cvs.removeEventListener("pointermove", onPointerMove);
    if (onPointerUp) cvs.removeEventListener("pointerup", onPointerUp);
    if (onWheel) cvs.removeEventListener("wheel", onWheel);
  }
  resizeObserver?.disconnect();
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
}

canvas {
  display: block;
  width: 100%;
  height: 78vh;
  image-rendering: pixelated;
  cursor: grab;
  touch-action: none;
}
</style>
