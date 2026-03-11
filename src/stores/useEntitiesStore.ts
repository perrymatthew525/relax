import { defineStore } from "pinia";
import { computed, ref, shallowRef, type Ref } from "vue";
import barkeepUrl from "@/assets/Barkeep.png";
import woodPlasterEUrl from "@/assets/WoodPlasterE.png";
import woodPlasterNUrl from "@/assets/WoodPlasterN.png";
import woodPlasterNEUrl from "@/assets/WoodPlasterNE.png";
import woodPlasterNWUrl from "@/assets/WoodPlasterNW.png";
import woodPlasterSUrl from "@/assets/WoodPlasterS.png";
import woodPlasterSEUrl from "@/assets/WoodPlasterSE.png";
import woodPlasterSWUrl from "@/assets/WoodPlasterSW.png";
import woodPlasterWUrl from "@/assets/WoodPlasterW.png";
import { GRID_WIDTH, GRID_HEIGHT, useViewStore } from "./useViewStore";

export type Color = { R: number; G: number; B: number };

export type Entity = {
  id: string;
  oldx?: number;
  oldy?: number;
  x: number;
  y: number;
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
    Barkeep: barkeepUrl,
    // Wood Plaster Wall Tiles
    WoodPlasterE: woodPlasterEUrl,
    WoodPlasterN: woodPlasterNUrl,
    WoodPlasterNE: woodPlasterNEUrl,
    WoodPlasterNW: woodPlasterNWUrl,
    WoodPlasterS: woodPlasterSUrl,
    WoodPlasterSE: woodPlasterSEUrl,
    WoodPlasterSW: woodPlasterSWUrl,
    WoodPlasterW: woodPlasterWUrl,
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
    entity.oldx = entity.x;
    entity.oldy = entity.y;
    view.setCell(entity.x, entity.y, entity.id);
  }

  function drawEntities() {
    for (const id of entityMap.value.keys()) {
      drawEntity(id);
    }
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
    getSpriteIndex,
    registerSource,
    drawEntity,
    drawEntities,
    allEntities,
    spriteSheet,
    spriteCount,
  };
});
