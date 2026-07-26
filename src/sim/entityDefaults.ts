import * as colors from "@/composables/useColors";
import type {
  Color,
  Condition,
  ConditionTypes,
  EntityTypes,
  Feature,
  FeatureTypes,
  Motivation,
  Vec2,
} from "./types";
import type { WorldBounds } from "./world";

export type EntityDefaults = {
  /** Sprite to render with. When omitted, callers fall back to the entity name. */
  sprite?: EntityTypes;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  conditions: Condition[];
  motivations: Motivation[];
  features: Feature[];
  value?: number;
};

export type ConditionDefaults = {
  name: ConditionTypes;
  value: number;
  countStart: number;
  count: number;
};

export type FeatureDefaults = {
  name: FeatureTypes;
};

const FALLBACK_ENTITY_DEFAULTS: EntityDefaults = {
  primaryColor: colors.w,
  secondaryColor: colors.w,
  speed: 0,
  conditions: [],
  motivations: [],
  features: [],
};

const CONDITION_DEFAULTS: Partial<Record<ConditionTypes, ConditionDefaults>> = {
  sustenance: {
    name: "sustenance",
    value: 100,
    countStart: 20,
    count: 20,
  },
};

const FEATURE_DEFAULTS: Partial<Record<FeatureTypes, FeatureDefaults>> = {
  food: {
    name: "food",
  },
  "food-source-fish": {
    name: "food-source-fish",
  },
};

const ENTITY_DEFAULTS: Partial<Record<EntityTypes, EntityDefaults>> = {
  Barkeep: {
    sprite: "Barkeep",
    primaryColor: colors.B,
    secondaryColor: colors.w,
    speed: 20,
    conditions: [],
    motivations: [],
    features: [],
  },
  Drunkard: {
    sprite: "Drunkard",
    primaryColor: colors.b,
    secondaryColor: colors.w,
    speed: 20,
    conditions: [],
    motivations: [],
    features: [],
  },
  Cat: {
    sprite: "Cat",
    primaryColor: colors.o,
    secondaryColor: colors.y,
    speed: 20,
    conditions: [],
    motivations: [],
    features: [],
  },
  Hearth: {
    sprite: "Hearth",
    primaryColor: colors.P,
    secondaryColor: colors.B,
    speed: 0,
    conditions: [],
    motivations: [],
    features: [],
  },
  Man: {
    sprite: "Man1",
    primaryColor: colors.w,
    secondaryColor: colors.B,
    speed: 10,
    conditions: getDefaultConditionValues(["sustenance"]),
    motivations: [],
    features: [],
  },
  Bread: {
    sprite: "Bread",
    primaryColor: colors.cr,
    secondaryColor: colors.w,
    speed: 0,
    conditions: [],
    motivations: [],
    features: getDefaultFeatureValues(["food"]),
    value: 30,
  },
  Water: {
    sprite: "Water",
    primaryColor: colors.I,
    secondaryColor: colors.B,
    speed: 0,
    conditions: [],
    motivations: [],
    features: getDefaultFeatureValues(["food-source-fish"]),
  },
};

function getDefaultConditionValues(names: ConditionTypes[]): Condition[] {
  const conditions: Condition[] = [];

  for (const conditionName of names) {
    const condition = CONDITION_DEFAULTS[conditionName];
    // Copy so each entity owns its own mutable condition state.
    if (condition) conditions.push({ ...condition });
  }

  return conditions;
}

function getDefaultFeatureValues(names: FeatureTypes[]): Feature[] {
  const features: Feature[] = [];

  for (const featureName of names) {
    const feature = FEATURE_DEFAULTS[featureName];
    if (feature) features.push({ ...feature });
  }

  return features;
}

export function getDefaultEntityValues(name: EntityTypes): EntityDefaults {
  return ENTITY_DEFAULTS[name] ?? FALLBACK_ENTITY_DEFAULTS;
}

export function getRandomTile(bounds: WorldBounds): Vec2 {
  return {
    x: Math.floor(Math.random() * bounds.width),
    y: Math.floor(Math.random() * bounds.height),
  };
}
