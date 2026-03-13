import type { Color, Entity, Vec2 } from "@/stores/useEntitiesStore";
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

    if (!entity) {
      console.warn("useEntitiesStore | drawEntity | No entity found.");
      return;
    }

    // Stay still 80% of the time
    const move = Math.random();
    if (move < 0.8) {
      return;
    }

    if (Math.random() < 0.5) {
      entity.pos.x += Math.random() < 0.5 ? -1 : 1;
    } else {
      entity.pos.y += Math.random() < 0.5 ? -1 : 1;
    }
    entity.pos.x = Math.max(0, Math.min(GRID_WIDTH - 1, entity.pos.x));
    entity.pos.y = Math.max(0, Math.min(GRID_HEIGHT - 1, entity.pos.y));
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
      pos: { x: Math.floor(GRID_WIDTH / 2), y: Math.floor(GRID_HEIGHT / 2) },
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
