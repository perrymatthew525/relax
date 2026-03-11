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

  const positionSet = computed(() => {
    const set = new Set<string>();
    for (const wall of walls.value) {
      set.add(`${wall.x},${wall.y}`);
    }
    return set;
  });

  function get(id: string): Wall | undefined {
    return wallMap.value.get(id);
  }

  function findSuffix(wall: Wall): string {
    const hasNorth = positionSet.value.has(`${wall.x},${wall.y + 1}`);
    const hasSouth = positionSet.value.has(`${wall.x},${wall.y - 1}`);
    const hasEast = positionSet.value.has(`${wall.x + 1},${wall.y}`);
    const hasWest = positionSet.value.has(`${wall.x - 1},${wall.y}`);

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

  const entities = computed<Entity[]>(() => {
    return [...wallMap.value.values()].map((wall) => ({
      ...wall,
      name: `${wallType.value}${findSuffix(wall)}`,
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
