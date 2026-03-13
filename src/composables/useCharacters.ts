import type { Color, Entity, Vec2 } from "@/stores/useEntitiesStore";
import { useEntitiesStore } from "@/stores/useEntitiesStore";
import { GRID_HEIGHT, GRID_WIDTH } from "@/stores/useViewStore";
import { computed, ref } from "vue";

export function useCharacters() {
  const characters = ref<Entity[]>([]);

  const characterMap = computed(() => {
    const map = new Map<string, Entity>();
    for (const wall of characters.value) {
      map.set(wall.id, wall);
    }
    return map;
  });

  const entities = computed<Entity[]>(() => {
    return [...characterMap.value.values()];
  });

  function push(entity: Entity): string {
    characters.value.push(entity);
    return entity.id;
  }

  function get(id: string): Entity | undefined {
    return characterMap.value.get(id);
  }

  function createEntity(opts: {
    oldPos?: Vec2;
    pos?: Vec2;
    name: string;
    primaryColor: Color;
    secondaryColor: Color;
    speed: number;
  }): string {
    const entity: Entity = {
      ...opts,
      pos: opts.pos ?? { x: 0, y: 0 },
      id: crypto.randomUUID(),
      tickCount: 0,
      collisionLayer: 0,
    };
    return push(entity);
  }

  function entityReady(entityid: string): boolean {
    const entity = get(entityid);

    if (entity?.speed === 0) return false;

    if (!entity) {
      console.warn("useEntitiesStore | drawEntity | No entity found.");
      return false;
    }

    entity.tickCount++;
    if (entity.tickCount >= entity.speed) {
      entity.tickCount = 0;
      return true;
    }
    return false;
  }

  function wanderEntity(entityid: string) {
    const entity = get(entityid);
    const entitiesStore = useEntitiesStore();

    if (!entity) {
      console.warn("useEntitiesStore | drawEntity | No entity found.");
      return;
    }

    // Stay still 80% of the time
    const move = Math.random();
    if (move < 0.8) {
      return;
    }

    const offsets: Vec2[] = [
      { x: -1, y: -1 },
      { x: 0, y: -1 },
      { x: 1, y: -1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: -1, y: 1 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];

    // Shuffle offsets for random direction selection
    for (let i = offsets.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [offsets[i], offsets[j]] = [offsets[j]!, offsets[i]!];
    }

    for (const offset of offsets) {
      const intended: Vec2 = {
        x: entity.pos.x + offset.x,
        y: entity.pos.y + offset.y,
      };

      // Skip out-of-bounds positions
      if (intended.x < 0 || intended.x >= GRID_WIDTH) continue;
      if (intended.y < 0 || intended.y >= GRID_HEIGHT) continue;

      if (!entitiesStore.checkCollision(entity, intended)) {
        entity.pos.x = intended.x;
        entity.pos.y = intended.y;
        return;
      }
    }
  }

  function wanderEntities() {
    for (const characterid of characterMap.value.keys()) {
      if (entityReady(characterid)) {
        wanderEntity(characterid);
      }
    }
  }

  function tick() {
    wanderEntities();
  }

  function attachEntityToMouse(entityid: string, canvas?: HTMLCanvasElement) {
    const entity = get(entityid);
    if (!entity) return;

    canvas!.addEventListener("mousemove", (e) => {
      const rect = canvas!.getBoundingClientRect();
      const uvX = (e.clientX - rect.left) / rect.width;
      const uvY = 1.0 - (e.clientY - rect.top) / rect.height;
      const cellX = Math.floor(uvX * GRID_WIDTH);
      const cellY = Math.floor(uvY * GRID_HEIGHT);
      if (
        cellX >= 0 &&
        cellX < GRID_WIDTH &&
        cellY >= 0 &&
        cellY < GRID_HEIGHT
      ) {
        entity.pos.x = cellX;
        entity.pos.y = cellY;
      }
    });
  }

  //#region Specific entities
  function createBarkeep(): string {
    return createEntity({
      name: "Barkeep",
      pos: { x: 13, y: 5 },
      primaryColor: { R: 230, G: 150, B: 20 },
      secondaryColor: { R: 235, G: 198, B: 138 },
      speed: 2,
    });
  }

  function createGhost(): string {
    return createEntity({
      name: "Barkeep",
      primaryColor: { R: 102, G: 150, B: 217 },
      secondaryColor: { R: 198, G: 218, B: 247 },
      speed: 0,
    });
  }
  //#endregion

  return {
    tick,
    get,
    attachEntityToMouse,
    createBarkeep,
    createGhost,
    entities,
  };
}
