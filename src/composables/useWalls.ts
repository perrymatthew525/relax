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

  // MP | TODO: This function should figure out which wall tile to return
  // based on this walls neighbors
  const entities = computed<Entity[]>(() => {
    return [...wallMap.value.values()].map((wall) => ({
      ...wall,
      name: `${wallType.value}S`,
      speed: 0,
      tickCount: 0,
    }));
  });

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

  return { get, entities, createWall };
}
