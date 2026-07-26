import { World } from "./world";
import { packRegion, type Camera } from "./renderPack";
import { stepConditions } from "./systems/conditions";
import { stepMotivations } from "./systems/motivations";
import { stepMovement } from "./systems/movement";
import { stepActions } from "./systems/actions";
import { createWalls } from "./walls";
import { makeEntity } from "./entityFactory";
import type { Entity } from "./types";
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
let camera: Camera = { x: 0, y: 0, width: 0, height: 0 };
let frameSize = 0;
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

  // Fresh buffers each tick, transferred (not copied) to the main thread. The
  // payload is viewport-sized, so this stays cheap regardless of world size.
  const grid = new Uint8Array(frameSize);
  const color = new Uint8Array(frameSize);
  packRegion(world, camera, grid, color);

  ctx.postMessage(
    {
      type: "frame",
      grid: grid.buffer,
      color: color.buffer,
      entityCount: world.size,
      selection: inspected(),
    },
    [grid.buffer, color.buffer],
  );
}

ctx.onmessage = (event) => {
  const msg = event.data;
  switch (msg.type) {
    case "init":
      world = new World(msg.bounds);
      camera = { x: 0, y: 0, width: msg.bounds.width, height: msg.bounds.height };
      frameSize = msg.bounds.width * msg.bounds.height * 4;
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
    case "moveEntity":
      world?.moveEntity(msg.id, msg.pos);
      break;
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
    case "inspect":
      inspectTarget = msg.target;
      break;
    case "reset":
      world?.clear();
      break;
  }
};
