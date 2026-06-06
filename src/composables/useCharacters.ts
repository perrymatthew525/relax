import type {
  Color,
  Entity,
  EntityList,
  Vec2,
} from "@/stores/useEntitiesStore";
import { useEntitiesStore } from "@/stores/useEntitiesStore";
import { GRID_HEIGHT, GRID_WIDTH } from "@/stores/useViewStore";
import { computed, ref, type Ref } from "vue";
import * as colors from "./useColors";
import {
  usePopupStore,
  type Command,
  type CommandList,
} from "@/stores/usePopupStore";

export function useCharacters(canvasRef: Ref<HTMLCanvasElement | undefined>) {
  const popup = usePopupStore();
  const entitiesStore = useEntitiesStore();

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

  function remove(id: string) {
    characters.value = characters.value.filter((c) => c.id !== id);
  }

  function getDefaultValues(name: EntityList): {
    primaryColor: Color;
    secondaryColor: Color;
    speed: number;
  } {
    switch (name) {
      case "Barkeep":
        return {
          primaryColor: colors.B,
          secondaryColor: colors.w,
          speed: 2,
        };
      case "Drunkard":
        return {
          primaryColor: colors.b,
          secondaryColor: colors.w,
          speed: 2,
        };
      case "Cat":
        return {
          primaryColor: colors.o,
          secondaryColor: colors.y,
          speed: 2,
        };
      case "Hearth":
        return {
          primaryColor: colors.P,
          secondaryColor: colors.B,
          speed: 0,
        };
    }
  }

  function createEntity(opts: {
    name: EntityList;
    oldPos?: Vec2;
    pos?: Vec2;
    primaryColor?: Color;
    secondaryColor?: Color;
    speed?: number;
  }): string {
    const { oldPos, pos, name, primaryColor, secondaryColor, speed } = opts;
    const defaults = getDefaultValues(opts.name);
    const entity: Entity = {
      oldPos: oldPos,
      name: name,
      pos: pos ?? { x: 0, y: 0 },
      id: crypto.randomUUID(),
      primaryColor: primaryColor ?? defaults.primaryColor,
      secondaryColor: secondaryColor ?? defaults.secondaryColor,
      speed: speed ?? defaults.speed,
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

      remove(entityid);

      createEntity({
        name,
        pos,
      });

      canvas!.removeEventListener("mousemove", onMouseMove);
      canvas!.removeEventListener("click", onClick);
    }

    canvas!.addEventListener("mousemove", onMouseMove);
    canvas!.addEventListener("click", onClick);
  }

  function $reset() {
    characters.value = [];
  }

  function spawnEntity(
    name: EntityList,
    primaryColor?: Color,
    secondaryColor?: Color,
  ): string | undefined {
    const maxAttempts = 100;

    for (let i = 0; i < maxAttempts; i++) {
      const pos: Vec2 = {
        x: Math.floor(Math.random() * GRID_WIDTH),
        y: Math.floor(Math.random() * GRID_HEIGHT),
      };
      if (!entitiesStore.checkSpace(pos)) {
        return createEntity({ name, pos, primaryColor, secondaryColor });
      }
    }

    console.warn("useCharacters | spawnEntity | No free space found.");
    return undefined;
  }

  function createGhost(name: EntityList, pos?: Vec2): string {
    return createEntity({
      name: name,
      pos: pos,
      primaryColor: colors.gr,
      secondaryColor: colors.w,
      speed: 0,
    });
  }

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

  return {
    tick,
    get,
    $reset,
    attachEntityToMouse,
    createGhost,
    spawnEntity,
    placeCharactersCommand,
    entities,
  };
}
