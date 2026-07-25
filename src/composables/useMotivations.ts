import { _logMessage, type Entity } from "@/stores/useEntityStore";

export function useMotivations() {
  function motivateEntity(entity: Entity) {
    // Given current conditions, add any new motivations
    for (const condition of entity.conditions) {
      switch (condition.name) {
        case "sustenance":
          if (
            condition.value < 50 &&
            !entity.motivations.some((m) => m.name === "get-food")
          ) {
            const anyFood = entity.inventory.some((e) => {
              return e.features.some((f) => f.name === "food");
            });
            if (anyFood) {
              _logMessage(entity, `Eating food.`);
              entity.motivations.push({ name: "eat-food" });
            } else {
              _logMessage(entity, `Looking for food.`);
              entity.motivations.push({ name: "get-food" });
            }
          }
      }
    }
  }

  return { motivateEntity };
}
