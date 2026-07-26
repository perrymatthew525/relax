import { World } from "./world";
import { packInstances } from "./instancePack";
import { stepConditions } from "./systems/conditions";
import { stepMotivations } from "./systems/motivations";
import { stepMovement } from "./systems/movement";
import { stepActions } from "./systems/actions";
import { createWalls } from "./walls";
import { makeEntity } from "./entityFactory";
import type { Entity } from "./types";
import type { TileRect } from "./worldConfig";
import type { InspectTarget, MainToWorker } from "./protocol";

/**
 * The simulation worker owns the authoritative `World` and steps it on its own
 * timer, off the main thread. Each tick it packs the viewport into two RGBA
 * buffers and transfers them to the main thread for upload, plus a snapshot of
 * whatever tile/entity the UI is inspecting. It never touches the DOM, Vue, or
 * WebGL — only plain data crosses the boundary.
 *
 * `self` is typed structurally to avoid pulling the conflicting "webworker" lib
 * into a project compiled with the DOM lib.
 */
const ctx = self as unknown as {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent<MainToWorker>) => void) | null;
};

let world: World | null = null;
// The visible tile window to render; empty until the main thread sends a camera.
let cullRect: TileRect = { minX: 0, minY: 0, maxX: -1, maxY: -1 };
let paused = false;
let tickMs = 50;
let timer: ReturnType<typeof setInterval> | null = null;
let inspectTarget: InspectTarget = null;

function applyTimer(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  if (!paused && world) timer = setInterval(tick, tickMs);
}

function inspected(): Entity[] | null {
  if (!world || !inspectTarget) return null;
  if (inspectTarget.kind === "tile") return world.entitiesAt(inspectTarget.pos);
  const entity = world.get(inspectTarget.id);
  return entity ? [entity] : [];
}

function tick(): void {
  if (!world) return;
  stepConditions(world);
  stepMotivations(world);
  stepMovement(world);
  stepActions(world);

  // Build per-instance vertex data for the visible tiles only, and transfer it
  // (not copied) to the main thread. Bounded by the viewport, not world size.
  const { data, count } = packInstances(world, cullRect);

  ctx.postMessage(
    {
      type: "frame",
      instances: data.buffer,
      count,
      entityCount: world.size,
      selection: inspected(),
    },
    [data.buffer],
  );
}

ctx.onmessage = (event) => {
  const msg = event.data;
  switch (msg.type) {
    case "init":
      world = new World(msg.bounds);
      cullRect = { minX: 0, minY: 0, maxX: -1, maxY: -1 };
      tickMs = msg.tickMs;
      paused = false;
      inspectTarget = null;
      applyTimer();
      break;
    case "spawn":
      world?.add(makeEntity(msg.opts));
      break;
    case "createWalls":
      if (world) createWalls(world, msg.wallType, msg.specs);
      break;
    case "moveEntity": {
      world?.moveEntity(msg.id, msg.pos);
      // Direct moves (e.g. the mouse-dragged ghost) snap rather than glide.
      const moved = world?.get(msg.id);
      if (moved) moved.oldPos = { x: moved.pos.x, y: moved.pos.y };
      break;
    }
    case "remove":
      world?.remove(msg.id);
      break;
    case "setPaused":
      paused = msg.paused;
      applyTimer();
      break;
    case "setTickMs":
      tickMs = msg.tickMs;
      applyTimer();
      break;
    case "setCamera":
      cullRect = msg.rect;
      break;
    case "inspect":
      inspectTarget = msg.target;
      break;
    case "reset":
      world?.clear();
      break;
  }
};
