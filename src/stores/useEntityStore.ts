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
import { usePopupStore, type Command, type CommandList } from "./usePopupStore";
import * as colors from "@/composables/useColors";
import { GRID_HEIGHT, GRID_WIDTH } from "@/stores/useViewStore";
import { getDefaultEntityValues } from "@/utility";

export type Color = { R: number; G: number; B: number };
export type Vec2 = { x: number; y: number };

export function vecToKey(v: Vec2): string {
  return `${v.x},${v.y}`;
}

export type WallSuffix = "V" | "H" | "NE" | "NW" | "SE" | "SW";

export type EntityTypes =
  | "Barkeep"
  | "Man"
  | "Drunkard"
  | "Cat"
  | "Hearth"
  | "Bread"
  | `WoodPlaster${WallSuffix}`;

export type ConditionTypes = "Sustenance";

export type MotivationTypes = "Hunger";

export type Condition = {
  name: ConditionTypes;
  /** Value between 0 and 100 denoting the level of the condition */
  value: number;
  /** Starting value for the counter, this counter will reach 0 in (countStart / (1000 / TICK_MS)) seconds */
  countStart: number;
  /** Counter that decrements once per tick */
  count: number;
};

export type Motivation = {
  name: MotivationTypes;
};

export type Entity = {
  id: string;
  name: EntityTypes;
  /** The sprite used to render this entity. Defaults to `name` but can differ. */
  sprite: EntityTypes;
  oldPos?: Vec2;
  pos: Vec2;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  tickCount: number;
  collisionLayer: number;
  /** Features internal to this entity */
  conditions: Condition[];
  /** Features that encourage this entity to do something */
  motivations: Motivation[];
};

const popup = usePopupStore();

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

export const useEntityStore = defineStore("entity", () => {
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

  const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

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

  function push(entity: Entity): string {
    entities.value.push(entity);
    return entity.id;
  }

  function pop(id: string) {
    entities.value = entities.value.filter((c) => c.id !== id);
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
      console.warn("useEntityStore | drawEntity | No entity found.");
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

  // MP | TODO: Place in a utility file, when you do that, pull the canvas code out of useEntityStore
  function attachEntityToMouse(entityid: string, canvas?: HTMLCanvasElement) {
    const entity = get(entityid);
    if (!entity) return;

    function onMouseMove(e: MouseEvent) {
      if (!entity) return;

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
    }

    function onClick() {
      const pos = { ...entity!.pos };
      const name = entity!.name;
      const sprite = entity!.sprite;

      pop(entityid);

      createEntity({
        name,
        sprite,
        pos,
      });

      canvas!.removeEventListener("mousemove", onMouseMove);
      canvas!.removeEventListener("click", onClick);
    }

    canvas!.addEventListener("mousemove", onMouseMove);
    canvas!.addEventListener("click", onClick);
  }

  function createEntity(opts: {
    name: EntityTypes;
    sprite?: EntityTypes;
    oldPos?: Vec2;
    pos?: Vec2;
    primaryColor?: Color;
    secondaryColor?: Color;
    speed?: number;
  }): string {
    const { oldPos, pos, name, sprite, primaryColor, secondaryColor, speed } =
      opts;
    const defaults = getDefaultEntityValues(opts.name);
    const entity: Entity = {
      oldPos: oldPos,
      name: name,
      sprite: sprite ?? defaults.sprite ?? name,
      pos: pos ?? { x: 0, y: 0 },
      id: crypto.randomUUID(),
      primaryColor: primaryColor ?? defaults.primaryColor,
      secondaryColor: secondaryColor ?? defaults.secondaryColor,
      speed: speed ?? defaults.speed,
      tickCount: 0,
      collisionLayer: 0,
      conditions: defaults.conditions,
      motivations: [],
    };
    return push(entity);
  }

  function createGhost(name: EntityTypes, pos?: Vec2): string {
    return createEntity({
      name: name,
      pos: pos,
      primaryColor: colors.gr,
      secondaryColor: colors.w,
      speed: 0,
    });
  }
  //#endregion

  //#region Game loop
  function conditionAll() {
    for (const entity of entities.value) {
      for (const condition of entity.conditions) {
        condition.count -= 1;
        if (condition.count <= 0) {
          condition.value = Math.max(0, condition.value - 1);
          condition.count = condition.countStart;
        }
      }
    }
  }

  function motivateAll() {
    for (const entity of entities.value) {
      for (const condition of entity.conditions) {
        switch (condition.name) {
          case "Sustenance":
            if (
              condition.value < 50 &&
              !entity.motivations.some((m) => m.name === "Hunger")
            ) {
              entity.motivations.push({ name: "Hunger" });
            }
        }
      }
    }
  }

  function moveAll() {
    // MP | TODO
  }

  function actionAll() {
    // MP | TODO
  }

  function tick() {
    conditionAll();
    motivateAll();
    moveAll();
    actionAll();
    drawEntities();
  }
  //#endregion

  //#region Commands
  const charactersCommands: Command[] = [
    {
      title: "Barkeep",
      callback: () => {
        const ghostid = createGhost("Barkeep");
        attachEntityToMouse(ghostid, canvasRef.value);
        popup.hide();
      },
      disabled: false,
    },
    {
      title: "Drunkard",
      callback: () => {
        const ghostid = createGhost("Drunkard");
        attachEntityToMouse(ghostid, canvasRef.value);
        popup.hide();
      },
      disabled: false,
    },
    {
      title: "Cat",
      callback: () => {
        const ghostid = createGhost("Cat");
        attachEntityToMouse(ghostid, canvasRef.value);
        popup.hide();
      },
      disabled: false,
    },
  ];
  const charactersCommandList: CommandList = {
    title: "Place characters",
    commands: charactersCommands,
  };

  const placeCharactersCommand: Command = {
    title: "Characters",
    callback: () => {
      popup.pushCommandList(charactersCommandList);
    },
    disabled: false,
  };
  //#endregion

  function $reset() {
    entities.value = [];
  }

  async function init(canvas?: HTMLCanvasElement) {
    $reset();
    const spriteImages = await Promise.all(
      spriteNames.map((k) => _loadImage(spriteMap[k]!)),
    );
    spriteCount.value = spriteImages.length;
    spriteSheet.value = _buildSpriteSheet(spriteImages);
    canvasRef.value = canvas;
  }

  return {
    init,
    tick,
    $reset,
    get,
    getSpriteIndex,
    registerSource,
    createEntity,
    spriteSheet,
    spriteCount,
    placeCharactersCommand,
  };
});
