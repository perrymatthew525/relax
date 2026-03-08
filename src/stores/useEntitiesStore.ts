import { defineStore } from "pinia";
import { computed, ref } from "vue";
import barkeepUrl from "@/assets/DwarfBarkeep.png";
import { GRID_SIZE, useViewStore } from "./useViewStore";

export type Color = { R: number; G: number; B: number };

export type Entity = {
  id: string;
  oldx?: number;
  oldy?: number;
  newx: number;
  newy: number;
  // MP | TODO: Call this name
  name: string;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  tickCount: number;
};

function _buildSpriteSheet(images: HTMLImageElement[]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = images.length * 16;
  canvas.height = 24;
  const ctx = canvas.getContext("2d")!;
  images.forEach((img, i) => {
    ctx.drawImage(img, i * 16, 0, 16, 24);
  });
  return canvas;
}

async function _loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export const useEntitiesStore = defineStore("entities", () => {
  const spriteMap: Record<string, string> = {
    BARKEEP: barkeepUrl,
  };
  const spriteNames = Object.keys(spriteMap);
  const entities = ref<Entity[]>([]);

  const spriteSheet = ref<HTMLCanvasElement | undefined>(undefined);
  const spriteCount = ref(0);

  const entityMap = computed(() => {
    const map = new Map<string, Entity>();
    for (const entity of entities.value) {
      map.set(entity.id, entity);
    }
    return map;
  });

  const view = useViewStore();

  //#region Utility
  function get(id: string): Entity | undefined {
    return entityMap.value.get(id);
  }

  function set(entity: Entity): string {
    entities.value.push(entity);
    return entity.id;
  }

  function getSpriteIndex(name: string) {
    return spriteNames.indexOf(name);
  }

  function createEntity(opts: {
    oldx?: number;
    oldy?: number;
    newx?: number;
    newy?: number;
    name: string;
    primaryColor: Color;
    secondaryColor: Color;
    speed: number;
  }): string {
    const entity: Entity = {
      ...opts,
      newx: opts.newx ?? 0,
      newy: opts.newy ?? 0,
      id: crypto.randomUUID(),
      tickCount: 0,
    };
    return set(entity);
  }
  //#endregion

  //#region Specific entities
  function createBarkeep(): string {
    return createEntity({
      name: "BARKEEP",
      newx: Math.floor(GRID_SIZE / 2),
      newy: Math.floor(GRID_SIZE / 2),
      primaryColor: { R: 230, G: 150, B: 20 },
      secondaryColor: { R: 235, G: 198, B: 138 },
      speed: 2,
    });
  }

  function createGhost(): string {
    return createEntity({
      name: "BARKEEP",
      primaryColor: { R: 102, G: 150, B: 217 },
      secondaryColor: { R: 198, G: 218, B: 247 },
      speed: 0,
    });
  }
  //#endregion

  //#region Actions
  function drawEntity(entityid: string) {
    const entity = get(entityid);

    if (!entity) {
      console.warn("useEntitiesStore | drawEntity | No entity found.");
      return;
    }

    if (entity.oldx !== undefined && entity.oldy !== undefined)
      view.clearCell(entity.oldx, entity.oldy);
    entity.oldx = entity.newx;
    entity.oldy = entity.newy;
    view.setCell(entity.newx, entity.newy, entity.id);
  }

  function entityReady(entityid: string): boolean {
    const entity = get(entityid);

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
      entity.newx += Math.random() < 0.5 ? -1 : 1;
    } else {
      entity.newy += Math.random() < 0.5 ? -1 : 1;
    }
    entity.newx = Math.max(0, Math.min(GRID_SIZE - 1, entity.newx));
    entity.newy = Math.max(0, Math.min(GRID_SIZE - 1, entity.newy));
  }
  //#endregion
  async function init() {
    const spriteImages = await Promise.all(
      spriteNames.map((k) => _loadImage(spriteMap[k]!)),
    );
    spriteCount.value = spriteImages.length;
    spriteSheet.value = _buildSpriteSheet(spriteImages);
  }

  return {
    init,
    get,
    set,
    getSpriteIndex,
    createEntity,
    createBarkeep,
    createGhost,
    drawEntity,
    entityReady,
    wanderEntity,
    entities,
    spriteSheet,
    spriteCount,
  };
});
