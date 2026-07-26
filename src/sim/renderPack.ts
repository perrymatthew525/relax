import { spriteIndexOf } from "./spriteRegistry";
import type { World } from "./world";

/**
 * A rectangular window of the world to render, in world-tile coordinates. For
 * Phase 1 this is always the whole (small) grid, but keeping the camera explicit
 * means viewport culling for huge worlds drops in later with no core change.
 */
export interface Camera {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Pack the entities inside `camera` into the two RGBA buffers the shader reads:
 * `gridBuf` holds sprite index (byte 0, +1 so 0 means empty) plus primary color;
 * `colorBuf` holds the secondary color. Buffers are viewport-sized
 * (`camera.width * camera.height * 4`) and fully rewritten each call, so no
 * per-cell clearing / oldPos bookkeeping is needed. Stacked entities resolve
 * last-writer-wins, matching the previous one-sprite-per-cell renderer.
 */
export function packRegion(
  world: World,
  camera: Camera,
  gridBuf: Uint8Array,
  colorBuf: Uint8Array,
): void {
  gridBuf.fill(0);
  colorBuf.fill(0);

  for (const entity of world.all()) {
    const vx = entity.pos.x - camera.x;
    const vy = entity.pos.y - camera.y;
    if (vx < 0 || vx >= camera.width || vy < 0 || vy >= camera.height) continue;

    const offset = (vy * camera.width + vx) * 4;
    gridBuf[offset] = spriteIndexOf(entity.sprite) + 1;
    gridBuf[offset + 1] = entity.primaryColor.R;
    gridBuf[offset + 2] = entity.primaryColor.G;
    gridBuf[offset + 3] = entity.primaryColor.B;
    colorBuf[offset] = entity.secondaryColor.R;
    colorBuf[offset + 1] = entity.secondaryColor.G;
    colorBuf[offset + 2] = entity.secondaryColor.B;
  }
}
