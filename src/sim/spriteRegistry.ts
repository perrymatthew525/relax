import type { EntityTypes } from "./types";

/**
 * The canonical order of sprites in the sprite sheet. The index of a name here
 * is its column in the atlas, so this list is the single source of truth shared
 * by the renderer's packing (`instancePack`) and the main thread that builds the
 * sheet image. Keep the order stable — changing it renumbers every sprite.
 *
 * The name -> image-URL mapping (and the actual image loading) stays on the main
 * thread, since it needs DOM/asset imports; only this ordering is portable.
 */
export const SPRITE_NAMES: EntityTypes[] = [
  "Barkeep",
  "Drunkard",
  "Cat",
  "Hearth",
  "Barrel",
  "Bread",
  "Fish",
  "Man1",
  "Tree",
  "Water",
  "Wood",
  "WoodPlasterV",
  "WoodPlasterH",
  "WoodPlasterNE",
  "WoodPlasterNW",
  "WoodPlasterSE",
  "WoodPlasterSW",
];

const INDEX = new Map<string, number>(SPRITE_NAMES.map((n, i) => [n, i]));

/** Column of a sprite in the atlas, or -1 if unknown. */
export function spriteIndexOf(name: string): number {
  return INDEX.get(name) ?? -1;
}

export const SPRITE_COUNT = SPRITE_NAMES.length;
