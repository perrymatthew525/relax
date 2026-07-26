import { spriteIndexOf } from "./spriteRegistry";
import type { TileRect } from "./worldConfig";
import type { World } from "./world";

/**
 * Floats per rendered instance, in this order:
 *   oldX, oldY, x, y, spriteIndex, primaryR,G,B, secondaryR,G,B
 * `oldPos`/`pos` are tile coordinates (the vertex shader lerps between them for
 * smooth movement); colors are 0-255 and normalized in the shader.
 */
export const INSTANCE_STRIDE = 11;

/**
 * Build the per-instance vertex data for every entity inside `rect`. The buffer
 * is viewport-sized (visible entities only) and transferred to the main thread
 * each tick.
 */
export function packInstances(
  world: World,
  rect: TileRect,
): { data: Float32Array; count: number } {
  const entities = world.entitiesInRect(rect.minX, rect.minY, rect.maxX, rect.maxY);
  const count = entities.length;
  const data = new Float32Array(count * INSTANCE_STRIDE);

  let o = 0;
  for (const entity of entities) {
    const old = entity.oldPos ?? entity.pos;
    data[o++] = old.x;
    data[o++] = old.y;
    data[o++] = entity.pos.x;
    data[o++] = entity.pos.y;
    data[o++] = spriteIndexOf(entity.sprite);
    data[o++] = entity.primaryColor.R;
    data[o++] = entity.primaryColor.G;
    data[o++] = entity.primaryColor.B;
    data[o++] = entity.secondaryColor.R;
    data[o++] = entity.secondaryColor.G;
    data[o++] = entity.secondaryColor.B;
  }

  return { data, count };
}
