import type { World } from "../world";

/**
 * Advance each actor along its path when its speed counter elapses. Movement
 * goes through `world.moveEntity` so the spatial index stays consistent.
 */
export function stepMovement(world: World): void {
  for (const entity of world.actors()) {
    // Snapshot the pre-tick position so the renderer can interpolate this step
    // (oldPos == pos for anything that doesn't move this tick).
    entity.oldPos = { x: entity.pos.x, y: entity.pos.y };
    entity.speedTick -= 1;
    if (entity.speedTick <= 0 && entity.path.length > 0) {
      const next = entity.path.pop();
      if (next) world.moveEntity(entity.id, next);
      entity.speedTick = entity.speed;
    }
  }
}
