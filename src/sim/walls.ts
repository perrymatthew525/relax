import { vecToKey, type Color, type EntityTypes, type Vec2, type WallSuffix } from "./types";
import type { World } from "./world";

export type WallType = "WoodPlaster";

export interface WallSpec {
  pos: Vec2;
  primaryColor: Color;
  secondaryColor: Color;
}

/**
 * Pick the wall sprite suffix for `pos` from which orthogonal neighbours are
 * also walls. Unchanged from the previous reactive `useWalls.findSuffix`.
 */
function findSuffix(pos: Vec2, positions: Set<string>): WallSuffix {
  const hasNorth = positions.has(`${pos.x},${pos.y + 1}`);
  const hasSouth = positions.has(`${pos.x},${pos.y - 1}`);
  const hasEast = positions.has(`${pos.x + 1},${pos.y}`);
  const hasWest = positions.has(`${pos.x - 1},${pos.y}`);

  if (hasNorth && hasSouth) return "V";
  if (hasNorth && !hasSouth && !hasEast && !hasWest) return "V";
  if (hasSouth && !hasNorth && !hasEast && !hasWest) return "V";

  if (hasEast && hasWest) return "H";
  if (hasEast && !hasWest && !hasNorth && !hasSouth) return "H";
  if (hasWest && !hasEast && !hasNorth && !hasSouth) return "H";

  if (hasSouth && hasWest) return "NE";
  if (hasNorth && hasWest) return "SE";
  if (hasNorth && hasEast) return "SW";
  if (hasEast && hasSouth) return "NW";

  return "H";
}

/**
 * Create a batch of walls as static (non-actor) entities in the world. Suffixes
 * are resolved once against the full batch, so walls should be created together.
 * They join the spatial index (collision layer 0) so pathfinding routes around
 * them, but are never stepped by the tick systems.
 */
export function createWalls(
  world: World,
  type: WallType,
  specs: WallSpec[],
): string[] {
  const positions = new Set(specs.map((s) => vecToKey(s.pos)));
  const ids: string[] = [];

  for (const spec of specs) {
    const name = `${type}${findSuffix(spec.pos, positions)}` as EntityTypes;
    world.add(
      {
        id: crypto.randomUUID(),
        name,
        sprite: name,
        pos: { ...spec.pos },
        primaryColor: spec.primaryColor,
        secondaryColor: spec.secondaryColor,
        speed: 0,
        speedTick: 0,
        tickCount: 0,
        collisionLayer: 0,
        path: [],
        conditions: [],
        motivations: [],
        features: [],
        inventory: [],
        log: "",
      },
      { actor: false },
    );
    ids.push(name);
  }

  return ids;
}
