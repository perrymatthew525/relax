/**
 * Core simulation types. This module is intentionally Vue-free and DOM-free so
 * it can run unchanged on the main thread (Phase 1) or inside a Web Worker
 * (Phase 2). Nothing here may import from Vue, Pinia, or `@/stores/*`.
 */

export type Color = { R: number; G: number; B: number };
export type Vec2 = { x: number; y: number };

/** Stable string key for a tile coordinate, used by the spatial index. */
export function vecToKey(v: Vec2): string {
  return `${v.x},${v.y}`;
}

export type WallSuffix = "V" | "H" | "NE" | "NW" | "SE" | "SW";

export type EntityTypes =
  | "Barkeep"
  | "Man"
  | "Man1"
  | "Drunkard"
  | "Cat"
  | "Hearth"
  | "Bread"
  | "Barrel"
  | "Fish"
  | "Tree"
  | "Water"
  | "Wood"
  | `WoodPlaster${WallSuffix}`;

export type ConditionTypes = "sustenance";

export type MotivationTypes = "get-food" | "eat-food" | "source-food";

export type FeatureTypes = "food" | "food-source-fish";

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
  /** Denotes how long this motivation has existed in ticks */
  lifetime: number;
};

export type Feature = {
  name: FeatureTypes;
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
  /** The number of ticks before this entity can move */
  speed: number;
  /** The current tick counter for this entity's speed */
  speedTick: number;
  tickCount: number;
  collisionLayer: number;
  /** An array of locations for this entity to move to */
  path: Vec2[];
  /** Features internal to this entity */
  conditions: Condition[];
  /** Features that encourage this entity to do something */
  motivations: Motivation[];
  /** Features that describe this entity */
  features: Feature[];
  /** Any entities this entity is holding */
  inventory: Entity[];
  /** Action log to keep track of what the entity has been up to */
  log: string;
  /** An optional general numeric value used in different ways */
  value?: number;
};
