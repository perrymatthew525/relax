import * as colors from "@/composables/useColors";
import type {
  Color,
  Condition,
  ConditionTypes,
  EntityTypes,
} from "@/stores/useEntityStore";

export type EntityDefaults = {
  /** Sprite to render with. When omitted, callers fall back to the entity name. */
  sprite?: EntityTypes;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  conditions: Condition[];
};

export type ConditionDefaults = {
  name: ConditionTypes;
  value: number;
  countStart: number;
  count: number;
};

const FALLBACK_ENTITY_DEFAULTS: EntityDefaults = {
  primaryColor: colors.w,
  secondaryColor: colors.w,
  speed: 0,
  conditions: [],
};

const CONDITION_DEFAULTS: Partial<Record<ConditionTypes, ConditionDefaults>> = {
  Sustenance: {
    name: "Sustenance",
    value: 100,
    countStart: 20,
    count: 20,
  },
};

const ENTITY_DEFAULTS: Partial<Record<EntityTypes, EntityDefaults>> = {
  Barkeep: {
    sprite: "Barkeep",
    primaryColor: colors.B,
    secondaryColor: colors.w,
    speed: 2,
    conditions: [],
  },
  Drunkard: {
    sprite: "Drunkard",
    primaryColor: colors.b,
    secondaryColor: colors.w,
    speed: 2,
    conditions: [],
  },
  Cat: {
    sprite: "Cat",
    primaryColor: colors.o,
    secondaryColor: colors.y,
    speed: 2,
    conditions: [],
  },
  Hearth: {
    sprite: "Hearth",
    primaryColor: colors.P,
    secondaryColor: colors.B,
    speed: 0,
    conditions: [],
  },
  Man: {
    sprite: "Drunkard",
    primaryColor: colors.w,
    secondaryColor: colors.w,
    speed: 2,
    conditions: getDefaultConditionValues(["Sustenance"]),
  },
  Bread: {
    sprite: "Hearth",
    primaryColor: colors.br,
    secondaryColor: colors.w,
    speed: 0,
    conditions: [],
  },
};

function getDefaultConditionValues(names: ConditionTypes[]): Condition[] {
  const conditions: Condition[] = [];

  for (const conditionName of names) {
    const condition = CONDITION_DEFAULTS[conditionName];
    if (condition) conditions.push(condition);
  }

  return conditions;
}

export function getDefaultEntityValues(name: EntityTypes): EntityDefaults {
  return ENTITY_DEFAULTS[name] ?? FALLBACK_ENTITY_DEFAULTS;
}
