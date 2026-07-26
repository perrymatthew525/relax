import type { Entity, Vec2 } from "../types";
import type { World } from "../world";
import { logMessage } from "../entityLog";
import { calculatePath } from "../pathfinding";
import { getRandomTile } from "../entityDefaults";

function eatFood(entity: Entity, food: Entity): void {
  if (!food.features.some((f) => f.name === "food")) return;
  const sustenance = entity.conditions.find((c) => c.name === "sustenance");
  if (!sustenance || !food.value) return;
  logMessage(entity, `Ate ${food.name} for ${food.value} sustenance.`);
  sustenance.value = Math.min(sustenance.value + food.value, 100);
}

function isAdjacent(a: Vec2, b: Vec2): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
}

function addToInventory(world: World, entity: Entity, item: Entity): void {
  world.remove(item.id);
  entity.inventory.push(item);
  logMessage(entity, `Picked up ${item.name}.`);
}

// MP | TODO: Add food ranking system
function getOwnedFood(entity: Entity): Entity | undefined {
  const index = entity.inventory.findIndex((e) => {
    return e.features.some((f) => f.name === "food");
  });
  if (index === -1) return undefined;
  const [food] = entity.inventory.splice(index, 1);
  return food;
}

/**
 * Moves `entity` toward the nearest entity matching `matches`. If a match is
 * already adjacent it is returned so the caller can act on it. Otherwise a path
 * is set toward the match, or, if none is nearby, toward a random tile to keep
 * searching. `label` is used in the entity's log (e.g. "food").
 */
function wanderAndFind(
  world: World,
  entity: Entity,
  matches: (e: Entity) => boolean,
  label: string,
): Entity | undefined {
  const nearbyMatch = world.nearby(entity.pos, 3, entity.id).find(matches);

  if (nearbyMatch) {
    if (isAdjacent(entity.pos, nearbyMatch.pos)) return nearbyMatch;

    if (entity.path.length > 0) return undefined;

    entity.path = calculatePath(
      world,
      entity.pos,
      nearbyMatch.pos,
      entity.collisionLayer,
    );
    logMessage(entity, `Found a path to ${label}.`);
    return undefined;
  }

  if (entity.path.length > 0) return undefined;

  // Wander to keep searching
  entity.path = calculatePath(
    world,
    entity.pos,
    getRandomTile(world.bounds),
    entity.collisionLayer,
  );
  logMessage(entity, `Looking for a path to ${label}.`);
  return undefined;
}

function actionEntity(world: World, entity: Entity): void {
  // Execute the top motivation
  // MP | TODO: Add a motivation ranking system, then don't just pop the motivations once they're dealt with
  const topMotivation = entity.motivations[entity.motivations.length - 1];
  if (topMotivation) {
    switch (topMotivation.name) {
      case "get-food": {
        const food = wanderAndFind(
          world,
          entity,
          (e) => e.features.some((f) => f.name === "food"),
          "food",
        );
        if (food) {
          addToInventory(world, entity, food);
          entity.motivations.pop();
        }
        break;
      }

      case "source-food": {
        const foodSource = wanderAndFind(
          world,
          entity,
          (e) => e.features.some((f) => f.name.startsWith("food-source-")),
          "a food source",
        );
        if (foodSource) {
          // MP | TODO: Harvest food from the source
          // entity.motivations.pop();
        }
        break;
      }

      case "eat-food":
        const ownedFood = getOwnedFood(entity);
        if (!ownedFood) break;
        eatFood(entity, ownedFood);
        entity.motivations.pop();
        break;

      default:
        break;
    }
  }
}

/** Run the top-priority motivation for every actor. */
export function stepActions(world: World): void {
  for (const entity of world.actors()) {
    actionEntity(world, entity);
  }
}
