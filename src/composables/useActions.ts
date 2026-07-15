import {
  _logMessage,
  useEntityStore,
  type Entity,
  type Vec2,
} from "@/stores/useEntityStore";

export function useActions() {
  const entityStore = useEntityStore();

  function eatFood(entity: Entity, food: Entity) {
    if (!food.features.some((f) => f.name === "food")) return;
    const sustenance = entity.conditions.find((c) => c.name === "Sustenance");
    if (!sustenance || !food.value) return;
    _logMessage(entity, `Ate ${food.name} for ${food.value} sustenance`);
    sustenance.value += Math.min(sustenance.value + food.value, 100);
  }

  function isAdjacent(a: Vec2, b: Vec2) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
  }

  function addToInventory(entity: Entity, item: Entity) {
    entityStore.pop(item.id);
    entity.inventory.push(item);
    _logMessage(entity, `Picked up ${item.name}`);
  }

  // MP | TODO: Add food ranking system
  function getOwnedFood(entity: Entity) {
    const index = entity.inventory.findIndex((e) => {
      return e.features.some((f) => f.name === "food");
    });
    if (index === -1) return undefined;
    const [food] = entity.inventory.splice(index, 1);
    return food;
  }

  function actionEntity(entity: Entity) {
    // Execute the top motivation
    // MP | TODO: Add a motivation ranking system, then don't just pop the motivations once they're dealt with
    const topMotivation = entity.motivations[entity.motivations.length - 1];
    if (topMotivation) {
      switch (topMotivation.name) {
        case "get-food":
          const nearestFood = entityStore.findWorldFood(entity);
          if (!nearestFood) break;
          if (isAdjacent(entity.pos, nearestFood.pos)) {
            addToInventory(entity, nearestFood);
            entity.motivations.pop();
            break;
          }
          const path = entityStore.calculatePath(
            entity.pos,
            nearestFood?.pos,
            entity.collisionLayer,
          );
          _logMessage(entity, `Looking for a path to food.`);
          entity.path = path;
          entity.motivations.pop();
          break;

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

  return { actionEntity };
}
