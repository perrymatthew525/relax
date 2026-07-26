import type { World } from "../world";

/** Decrement each actor's condition counters, decaying the value when they elapse. */
export function stepConditions(world: World): void {
  for (const entity of world.actors()) {
    for (const condition of entity.conditions) {
      condition.count -= 1;
      if (condition.count <= 0) {
        condition.value = Math.max(0, condition.value - 1);
        condition.count = condition.countStart;
      }
    }
  }
}
