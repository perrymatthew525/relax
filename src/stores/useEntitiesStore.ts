import { defineStore } from "pinia";
import { computed, ref, shallowRef, type Ref } from "vue";
import barkeepUrl from "@/assets/Barkeep.png";
import drunkardUrl from "@/assets/Drunkard.png";
import catUrl from "@/assets/Cat.png";
import hearthUrl from "@/assets/Hearth.png";
import woodPlasterVUrl from "@/assets/WoodPlasterV.png";
import woodPlasterHUrl from "@/assets/WoodPlasterH.png";
import woodPlasterNEUrl from "@/assets/WoodPlasterNE.png";
import woodPlasterNWUrl from "@/assets/WoodPlasterNW.png";
import woodPlasterSEUrl from "@/assets/WoodPlasterSE.png";
import woodPlasterSWUrl from "@/assets/WoodPlasterSW.png";
import { useViewStore } from "./useViewStore";

export type Color = { R: number; G: number; B: number };
export type Vec2 = { x: number; y: number };

export function vecToKey(v: Vec2): string {
  return `${v.x},${v.y}`;
}

export type EntityList = "Barkeep" | "Drunkard" | "Cat" | "Hearth";

export type Entity = {
  id: string;
  oldPos?: Vec2;
  pos: Vec2;
  name: EntityList;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  tickCount: number;
  collisionLayer: number;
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
    Barkeep: barkeepUrl,
    Drunkard: drunkardUrl,
    Cat: catUrl,
    Hearth: hearthUrl,
    // Wood Plaster Wall Tiles
    WoodPlasterV: woodPlasterVUrl,
    WoodPlasterH: woodPlasterHUrl,
    WoodPlasterNE: woodPlasterNEUrl,
    WoodPlasterNW: woodPlasterNWUrl,
    WoodPlasterSE: woodPlasterSEUrl,
    WoodPlasterSW: woodPlasterSWUrl,
  };
  const spriteNames = Object.keys(spriteMap);
  const entities = ref<Entity[]>([]);
  const externalSources = shallowRef<Ref<Entity[]>[]>([]);

  const spriteSheet = ref<HTMLCanvasElement | undefined>(undefined);
  const spriteCount = ref(0);

  const allEntities = computed(() => {
    const all: Entity[] = [...entities.value];
    for (const source of externalSources.value) {
      all.push(...source.value);
    }
    return all;
  });

  const entityMap = computed(() => {
    const map = new Map<string, Entity>();
    for (const entity of allEntities.value) {
      map.set(entity.id, entity);
    }
    return map;
  });

  const occupiedSpaces = computed(() => {
    const map = new Map<string, Entity[]>();
    for (const entity of allEntities.value) {
      const key = vecToKey(entity.pos);
      const existing = map.get(key);
      if (existing) {
        existing.push(entity);
      } else {
        map.set(key, [entity]);
      }
    }
    return map;
  });

  function registerSource(source: Ref<Entity[]>): () => void {
    externalSources.value = [...externalSources.value, source];
    return () => {
      externalSources.value = externalSources.value.filter((s) => s !== source);
    };
  }

  const view = useViewStore();

  //#region Utility
  function get(id: string): Entity | undefined {
    return entityMap.value.get(id);
  }

  function getSpriteIndex(name: string) {
    return spriteNames.indexOf(name);
  }

  function checkSpace(pos: Vec2): boolean {
    return occupiedSpaces.value.has(vecToKey(pos));
  }

  function checkCollision(entity: Entity, intendedPos: Vec2): boolean {
    const entities = occupiedSpaces.value.get(vecToKey(intendedPos));
    if (!entities) return false;
    return entities.some((e) => e.collisionLayer === entity.collisionLayer);
  }
  //#endregion

  //#region Actions
  function drawEntity(entityid: string) {
    const entity = get(entityid);

    if (!entity) {
      console.warn("useEntitiesStore | drawEntity | No entity found.");
      return;
    }

    if (entity.oldPos) view.clearCell(entity.oldPos);
    entity.oldPos = { ...entity.pos };
    view.setCell(entity.pos, entity.id);
  }

  function drawEntities() {
    for (const id of entityMap.value.keys()) {
      drawEntity(id);
    }
  }
  //#endregion

  function $reset() {
    entities.value = [];
  }

  async function init() {
    $reset();
    const spriteImages = await Promise.all(
      spriteNames.map((k) => _loadImage(spriteMap[k]!)),
    );
    spriteCount.value = spriteImages.length;
    spriteSheet.value = _buildSpriteSheet(spriteImages);
  }

  return {
    init,
    $reset,
    get,
    getSpriteIndex,
    checkSpace,
    checkCollision,
    registerSource,
    drawEntity,
    drawEntities,
    occupiedSpaces,
    allEntities,
    spriteSheet,
    spriteCount,
  };
});
