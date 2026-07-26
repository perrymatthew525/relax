import { defineStore } from "pinia";
import { ref } from "vue";
import barkeepUrl from "@/assets/Barkeep.png";
import drunkardUrl from "@/assets/Drunkard.png";
import catUrl from "@/assets/Cat.png";
import hearthUrl from "@/assets/Hearth.png";
import barrelUrl from "@/assets/Barrel.png";
import breadUrl from "@/assets/Bread.png";
import fishUrl from "@/assets/Fish.png";
import man1Url from "@/assets/Man1.png";
import treeUrl from "@/assets/Tree.png";
import waterUrl from "@/assets/Water.png";
import woodUrl from "@/assets/Wood.png";
import woodPlasterVUrl from "@/assets/WoodPlasterV.png";
import woodPlasterHUrl from "@/assets/WoodPlasterH.png";
import woodPlasterNEUrl from "@/assets/WoodPlasterNE.png";
import woodPlasterNWUrl from "@/assets/WoodPlasterNW.png";
import woodPlasterSEUrl from "@/assets/WoodPlasterSE.png";
import woodPlasterSWUrl from "@/assets/WoodPlasterSW.png";
import { useViewStore } from "./useViewStore";
import { usePopupStore, type Command, type CommandList } from "./usePopupStore";
import * as colors from "@/composables/useColors";
import { WORLD_HEIGHT, WORLD_WIDTH, type TileRect } from "@/sim/worldConfig";
import { SPRITE_NAMES } from "@/sim/spriteRegistry";
import type { Color, Vec2, Entity, EntityTypes } from "@/sim/types";
import type { WallSpec, WallType } from "@/sim/walls";
import type { InspectTarget, MainToWorker, WorkerToMain } from "@/sim/protocol";

// Core simulation types now live in the Vue-free sim core. They are re-exported
// here so existing importers of `@/stores/useEntityStore` keep working.
export type {
  Color,
  Vec2,
  WallSuffix,
  EntityTypes,
  ConditionTypes,
  MotivationTypes,
  FeatureTypes,
  Condition,
  Motivation,
  Feature,
  Entity,
} from "@/sim/types";
export { vecToKey } from "@/sim/types";

/** Default simulation speed in ms/tick (20 ticks/second). */
const DEFAULT_TICK_MS = 50;

/** Build the sprite atlas canvas from images given in `SPRITE_NAMES` order. */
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

/**
 * Main-thread client for the simulation Worker. It owns no world state — the
 * `World` lives in `sim.worker.ts`. This store posts commands to the worker and
 * exposes the latest streamed frame data reactively: `frameCount` (bumped per
 * received frame), `entityCount`, and `selectionSnapshot` (the inspected
 * tile/entity). Rendering and the sprite sheet stay on the main thread.
 */
export const useEntityStore = defineStore("entity", () => {
  // Sprite name -> image URL. The atlas is built in SPRITE_NAMES order so the
  // columns line up with `spriteIndexOf` in the worker.
  const spriteUrls: Record<string, string> = {
    Barkeep: barkeepUrl,
    Drunkard: drunkardUrl,
    Cat: catUrl,
    Hearth: hearthUrl,
    Barrel: barrelUrl,
    Bread: breadUrl,
    Fish: fishUrl,
    Man1: man1Url,
    Tree: treeUrl,
    Water: waterUrl,
    Wood: woodUrl,
    WoodPlasterV: woodPlasterVUrl,
    WoodPlasterH: woodPlasterHUrl,
    WoodPlasterNE: woodPlasterNEUrl,
    WoodPlasterNW: woodPlasterNWUrl,
    WoodPlasterSE: woodPlasterSEUrl,
    WoodPlasterSW: woodPlasterSWUrl,
  };

  const spriteSheet = ref<HTMLCanvasElement | undefined>(undefined);
  const spriteCount = ref(0);
  const canvasRef = ref<HTMLCanvasElement | undefined>(undefined);

  // Advanced once per frame received from the worker; UI observing the
  // (plain) snapshot depends on this to refresh. `selectionSnapshot` is null
  // while nothing is inspected or a fresh inspection is still loading.
  const frameCount = ref(0);
  const entityCount = ref(0);
  const selectionSnapshot = ref<Entity[] | null>(null);

  const view = useViewStore();
  const popup = usePopupStore();

  let worker: Worker | null = null;

  function post(msg: MainToWorker, transfer: Transferable[] = []) {
    worker?.postMessage(msg, transfer);
  }

  function handleMessage(event: MessageEvent<WorkerToMain>) {
    const msg = event.data;
    if (msg.type === "frame") {
      view.setInstances(new Float32Array(msg.instances), msg.count);
      entityCount.value = msg.entityCount;
      // null means "not inspecting"; keep the loading state until real data.
      if (msg.selection !== null) selectionSnapshot.value = msg.selection;
      frameCount.value++;
    }
  }

  //#region Commands to the sim worker
  function createEntity(opts: {
    name: EntityTypes;
    sprite?: EntityTypes;
    pos?: Vec2;
    primaryColor?: Color;
    secondaryColor?: Color;
    speed?: number;
    collisionLayer?: number;
  }): string {
    // The id is generated here so callers can reference the entity immediately.
    const id = crypto.randomUUID();
    post({ type: "spawn", opts: { id, ...opts } });
    return id;
  }

  function createGhost(name: EntityTypes, pos?: Vec2): string {
    return createEntity({
      name,
      pos,
      primaryColor: colors.gr,
      secondaryColor: colors.w,
      speed: 0,
    });
  }

  function createWalls(wallType: WallType, specs: WallSpec[]): void {
    post({ type: "createWalls", wallType, specs });
  }

  function setPaused(paused: boolean): void {
    post({ type: "setPaused", paused });
  }

  function setTickMs(tickMs: number): void {
    post({ type: "setTickMs", tickMs });
    view.setTickMs(tickMs); // keep render interpolation paced to the sim
  }

  /** Tell the worker which tile window to cull to (from the camera). */
  function setCamera(rect: TileRect): void {
    post({ type: "setCamera", rect });
  }

  /** Ask the worker to stream a tile/entity (or nothing) for the info panel. */
  function inspect(target: InspectTarget): void {
    selectionSnapshot.value = null; // loading until the next frame arrives
    post({ type: "inspect", target });
  }

  function $reset(): void {
    post({ type: "reset" });
  }

  // MP | TODO: pull this canvas/input code out of the store entirely.
  function attachEntityToMouse(
    ghostId: string,
    name: EntityTypes,
    canvas?: HTMLCanvasElement,
  ) {
    if (!canvas) return;

    function cellFromEvent(e: MouseEvent): Vec2 | null {
      const tile = view.screenToTile(e.clientX, e.clientY);
      if (
        tile.x < 0 ||
        tile.x >= WORLD_WIDTH ||
        tile.y < 0 ||
        tile.y >= WORLD_HEIGHT
      ) {
        return null;
      }
      return tile;
    }

    function onMouseMove(e: MouseEvent) {
      const cell = cellFromEvent(e);
      if (cell) post({ type: "moveEntity", id: ghostId, pos: cell });
    }

    function onClick(e: MouseEvent) {
      const cell = cellFromEvent(e);
      // Swap the gray ghost for a real entity of the same kind at the drop tile.
      post({ type: "remove", id: ghostId });
      if (cell) createEntity({ name, pos: cell });
      canvas!.removeEventListener("mousemove", onMouseMove);
      canvas!.removeEventListener("click", onClick);
    }

    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("click", onClick);
  }
  //#endregion

  //#region Commands (UI menu)
  const charactersCommands: Command[] = [
    {
      title: "Barkeep",
      callback: () => {
        attachEntityToMouse(createGhost("Barkeep"), "Barkeep", canvasRef.value);
        popup.hide();
      },
      disabled: false,
    },
    {
      title: "Drunkard",
      callback: () => {
        attachEntityToMouse(createGhost("Drunkard"), "Drunkard", canvasRef.value);
        popup.hide();
      },
      disabled: false,
    },
    {
      title: "Cat",
      callback: () => {
        attachEntityToMouse(createGhost("Cat"), "Cat", canvasRef.value);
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

  async function init(canvas?: HTMLCanvasElement) {
    const spriteImages = await Promise.all(
      SPRITE_NAMES.map((name) => _loadImage(spriteUrls[name]!)),
    );
    spriteCount.value = spriteImages.length;
    spriteSheet.value = _buildSpriteSheet(spriteImages);
    canvasRef.value = canvas;

    worker?.terminate();
    worker = new Worker(new URL("../sim/sim.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = handleMessage;
    view.setTickMs(DEFAULT_TICK_MS);
    post({
      type: "init",
      bounds: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      tickMs: DEFAULT_TICK_MS,
    });
  }

  function teardown() {
    worker?.terminate();
    worker = null;
    selectionSnapshot.value = null;
    entityCount.value = 0;
  }

  return {
    init,
    teardown,
    $reset,
    createEntity,
    createWalls,
    setPaused,
    setTickMs,
    setCamera,
    inspect,
    spriteSheet,
    spriteCount,
    frameCount,
    entityCount,
    selectionSnapshot,
    placeCharactersCommand,
  };
});
