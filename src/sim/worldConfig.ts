/**
 * World + tile geometry constants, shared by the sim worker and the main
 * thread. Vue-free and DOM-free so the worker can import it.
 *
 * Previously the world size and the render viewport were the same constants
 * (`GRID_WIDTH`/`GRID_HEIGHT`). They are now decoupled: the world is fixed here,
 * while the visible region is derived from the camera + canvas size at runtime.
 */

/** World size in tiles. Storage is sparse, so this is cheap to grow. */
export const WORLD_WIDTH = 256;
export const WORLD_HEIGHT = 256;

/** A single sprite/tile is 16 wide x 24 tall "sprite pixels" in the atlas. */
export const TILE_W = 16;
export const TILE_H = 24;

/** Camera zoom = screen (CSS) pixels per sprite pixel. */
export const DEFAULT_ZOOM = 1.5;
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 8;

/** A tile-space rectangle (inclusive bounds) used to cull to the viewport. */
export interface TileRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
