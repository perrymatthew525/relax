import type { Color, Entity, Vec2, WallSuffix } from "@/stores/useEntityStore";
import { computed, ref } from "vue";

type WallTypes = "WoodPlaster";

type Wall = {
  id: string;
  pos: Vec2;
  primaryColor: Color;
  secondaryColor: Color;
};

export function useWalls(type: WallTypes) {
  const wallType = ref<WallTypes>(type);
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
      set.add(`${wall.pos.x},${wall.pos.y}`);
    }
    return set;
  });

  function get(id: string): Wall | undefined {
    return wallMap.value.get(id);
  }

  function findSuffix(wall: Wall): WallSuffix {
    const hasNorth = positionSet.value.has(`${wall.pos.x},${wall.pos.y + 1}`);
    const hasSouth = positionSet.value.has(`${wall.pos.x},${wall.pos.y - 1}`);
    const hasEast = positionSet.value.has(`${wall.pos.x + 1},${wall.pos.y}`);
    const hasWest = positionSet.value.has(`${wall.pos.x - 1},${wall.pos.y}`);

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
    return [...wallMap.value.values()].map((wall) => {
      const name = `${wallType.value}${findSuffix(wall)}` as const;
      return {
        ...wall,
        name,
        sprite: name,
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
      };
    });
  });

  function createWall(opts: {
    pos: Vec2;
    primaryColor: Color;
    secondaryColor: Color;
  }) {
    const wall: Wall = {
      ...opts,
      id: crypto.randomUUID(),
    };
    walls.value.push(wall);
  }

  function $reset() {
    walls.value = [];
  }

  return { get, createWall, $reset, entities };
}
