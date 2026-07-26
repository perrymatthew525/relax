import type { Entity, Vec2 } from "./types";
import type { WorldBounds } from "./world";
import type { TileRect } from "./worldConfig";
import type { SpawnOpts } from "./entityFactory";
import type { WallSpec, WallType } from "./walls";

/**
 * What the simulation should stream back for the info panel: a specific tile's
 * occupants (the picker), or a single entity followed by id (so the panel keeps
 * tracking it as it moves), or nothing.
 */
export type InspectTarget =
  | { kind: "tile"; pos: Vec2 }
  | { kind: "entity"; id: string }
  | null;

/** Commands sent from the main thread to the simulation worker. */
export type MainToWorker =
  | { type: "init"; bounds: WorldBounds; tickMs: number }
  | { type: "spawn"; opts: SpawnOpts }
  | { type: "createWalls"; wallType: WallType; specs: WallSpec[] }
  | { type: "moveEntity"; id: string; pos: Vec2 }
  | { type: "remove"; id: string }
  | { type: "setPaused"; paused: boolean }
  | { type: "setTickMs"; tickMs: number }
  | { type: "setCamera"; rect: TileRect }
  | { type: "inspect"; target: InspectTarget }
  | { type: "reset" };

/**
 * A rendered frame. `instances` is a transferred interleaved Float32Array of the
 * visible entities' vertex data (see `INSTANCE_STRIDE` in `instancePack`);
 * `count` is the number of instances. `selection` carries the currently-inspected
 * entities (cloned by structured clone), or null when nothing is inspected.
 */
export type WorkerToMain = {
  type: "frame";
  instances: ArrayBuffer;
  count: number;
  entityCount: number;
  selection: Entity[] | null;
};
