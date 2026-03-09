import type { Color, Entity } from "@/stores/useEntitiesStore";
import { computed, ref } from "vue";

type WallTypes = "WoodPlaster";

type Wall = {
  id: string;
  x: number;
  y: number;
  primaryColor: Color;
  secondaryColor: Color;
};

export function useWalls(type: WallTypes) {
  const wallType = ref<WallTypes | undefined>(type);
  const walls = ref<Wall[]>([]);

  const wallMap = computed(() => {
    const map = new Map<string, Wall>();
    for (const wall of walls.value) {
      map.set(wall.id, wall);
    }
    return map;
  });

  function get(id: string): Wall | undefined {
    return wallMap.value.get(id);
  }

  function getEntity(id: string): Entity | undefined {
    const wall = get(id);
    if (!wall) return undefined;

    // MP | TODO: This function should figure out which wall tile to return
    // based on this walls neighbors

    const entity: Entity = {
      ...wall,
      name: `${wallType.value}S`,
      speed: 0,
      tickCount: 0,
    };

    return entity;
  }

  function getEntities(): Entity[] {
    const entities: Entity[] = [];
    for (const id of wallMap.value.keys()) {
      const entity = getEntity(id);
      if (entity) entities.push(entity);
    }
    return entities;
  }

  function createWall(opts: {
    x: number;
    y: number;
    primaryColor: Color;
    secondaryColor: Color;
  }) {
    const wall: Wall = {
      ...opts,
      id: crypto.randomUUID(),
    };
    walls.value.push(wall);
  }

  return { get, getEntities, createWall };
}
