import type { Entity } from "../types";
import type { World } from "../world";
import { logMessage } from "../entityLog";

/** Number of ticks an entity will search for food before trying to get it from a food source */
const MAX_GET_FOOD_TICKS = 100;

function motivateEntity(entity: Entity): void {
  // Given current conditions, add any new motivations
  for (const condition of entity.conditions) {
    switch (condition.name) {
      case "sustenance":
        if (condition.value < 50) {
          const anyFood = entity.inventory.some((e) => {
            return e.features.some((f) => f.name === "food");
          });

          // If entity has food and no eat-food motivation, eat food
          if (
            anyFood &&
            !entity.motivations.some((m) => m.name === "eat-food")
          ) {
            logMessage(entity, `Eating food.`);
            entity.motivations.push({ name: "eat-food", lifetime: 0 });
            continue;
          }

          // If entity has no food and no get-food motivation, get food
          const getFoodMotivation = entity.motivations.find(
            (m) => m.name === "get-food",
          );
          if (!getFoodMotivation) {
            logMessage(entity, `Looking for food.`);
            entity.motivations.push({ name: "get-food", lifetime: 0 });
            continue;
          }

          // If entity has no food and get-food is an old motivation, get food from a source
          if (
            getFoodMotivation.lifetime > MAX_GET_FOOD_TICKS &&
            !entity.motivations.some((m) => m.name === "source-food")
          ) {
            logMessage(entity, `Getting food from a source.`);
            entity.motivations.push({ name: "source-food", lifetime: 0 });
          }
        }
    }
  }
}

function incrementLifetimes(entity: Entity): void {
  for (const motivation of entity.motivations) {
    motivation.lifetime += 1;
  }
}

/** Update every actor's motivation stack from its current conditions, then age motivations. */
export function stepMotivations(world: World): void {
  for (const entity of world.actors()) {
    motivateEntity(entity);
    incrementLifetimes(entity);
  }
}
