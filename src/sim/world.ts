import { vecToKey, type Entity, type Vec2 } from "./types";

export interface WorldBounds {
  width: number;
  height: number;
}

/**
 * The authoritative simulation state: a flat map of entities plus a spatial
 * index keyed by occupied tile. Unlike the old Vue `computed` maps, the index
 * is maintained **incrementally** on add/remove/move rather than rebuilt from
 * scratch every access — this is the core scaling change.
 *
 * The index is sparse (keyed only by occupied cells), so the world may be
 * arbitrarily large without paying for empty space. This class is Vue-free and
 * DOM-free so it can later run inside a Web Worker unchanged.
 */
export class World {
  readonly bounds: WorldBounds;

  private entities = new Map<string, Entity>();
  /** cellKey (see `vecToKey`) -> ids of entities standing on that tile */
  private tileIndex = new Map<string, Set<string>>();
  /** Subset of entities that should be stepped each tick (excludes static props like walls). */
  private actorIds = new Set<string>();

  constructor(bounds: WorldBounds) {
    this.bounds = bounds;
  }

  get size(): number {
    return this.entities.size;
  }

  /**
   * Register an entity. `actor` (default true) marks it for per-tick simulation;
   * pass `false` for static props (walls) that only need indexing/rendering.
   */
  add(entity: Entity, opts?: { actor?: boolean }): string {
    this.entities.set(entity.id, entity);
    this.indexAdd(entity.id, entity.pos);
    if (opts?.actor ?? true) this.actorIds.add(entity.id);
    return entity.id;
  }

  remove(id: string): Entity | undefined {
    const entity = this.entities.get(id);
    if (!entity) return undefined;
    this.indexRemove(id, entity.pos);
    this.entities.delete(id);
    this.actorIds.delete(id);
    return entity;
  }

  get(id: string): Entity | undefined {
    return this.entities.get(id);
  }

  has(id: string): boolean {
    return this.entities.has(id);
  }

  /** Move an entity to a new tile, keeping the spatial index in sync. */
  moveEntity(id: string, pos: Vec2): void {
    const entity = this.entities.get(id);
    if (!entity) return;
    if (entity.pos.x === pos.x && entity.pos.y === pos.y) return;
    this.indexRemove(id, entity.pos);
    entity.pos = pos;
    this.indexAdd(id, pos);
  }

  entitiesAt(pos: Vec2): Entity[] {
    return this.resolve(this.tileIndex.get(vecToKey(pos)));
  }

  occupied(pos: Vec2): boolean {
    return this.tileIndex.has(vecToKey(pos));
  }

  /** True if any entity on the given collision layer occupies `pos`. */
  hasBlocker(pos: Vec2, collisionLayer: number): boolean {
    const ids = this.tileIndex.get(vecToKey(pos));
    if (!ids) return false;
    for (const id of ids) {
      const entity = this.entities.get(id);
      if (entity && entity.collisionLayer === collisionLayer) return true;
    }
    return false;
  }

  /** All tile keys blocked for the given collision layer (used to seed pathfinding). */
  blockedKeys(collisionLayer: number): Set<string> {
    const blocked = new Set<string>();
    for (const [key, ids] of this.tileIndex) {
      for (const id of ids) {
        const entity = this.entities.get(id);
        if (entity && entity.collisionLayer === collisionLayer) {
          blocked.add(key);
          break;
        }
      }
    }
    return blocked;
  }

  /** Entities within a square of the given Chebyshev range, in-bounds, excluding `excludeId`. */
  nearby(pos: Vec2, range: number, excludeId?: string): Entity[] {
    const out: Entity[] = [];
    for (let dy = -range; dy <= range; dy++) {
      for (let dx = -range; dx <= range; dx++) {
        const x = pos.x + dx;
        const y = pos.y + dy;
        if (x < 0 || x >= this.bounds.width) continue;
        if (y < 0 || y >= this.bounds.height) continue;
        const ids = this.tileIndex.get(`${x},${y}`);
        if (!ids) continue;
        for (const id of ids) {
          if (id === excludeId) continue;
          const entity = this.entities.get(id);
          if (entity) out.push(entity);
        }
      }
    }
    return out;
  }

  /**
   * Entities within an inclusive tile rectangle. Scans the rect via the spatial
   * index, so cost is bounded by the viewport area, not the total entity count —
   * this is what keeps rendering cheap in a huge, sparsely-populated world.
   */
  entitiesInRect(minX: number, minY: number, maxX: number, maxY: number): Entity[] {
    const out: Entity[] = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const ids = this.tileIndex.get(`${x},${y}`);
        if (!ids) continue;
        for (const id of ids) {
          const entity = this.entities.get(id);
          if (entity) out.push(entity);
        }
      }
    }
    return out;
  }

  /** Entities that should be stepped each tick (excludes static props). */
  actors(): Entity[] {
    return this.resolve(this.actorIds);
  }

  /** Every entity, for rendering and full snapshots. */
  all(): IterableIterator<Entity> {
    return this.entities.values();
  }

  clear(): void {
    this.entities.clear();
    this.tileIndex.clear();
    this.actorIds.clear();
  }

  private resolve(ids: Iterable<string> | undefined): Entity[] {
    if (!ids) return [];
    const out: Entity[] = [];
    for (const id of ids) {
      const entity = this.entities.get(id);
      if (entity) out.push(entity);
    }
    return out;
  }

  private indexAdd(id: string, pos: Vec2): void {
    const key = vecToKey(pos);
    let set = this.tileIndex.get(key);
    if (!set) {
      set = new Set();
      this.tileIndex.set(key, set);
    }
    set.add(id);
  }

  private indexRemove(id: string, pos: Vec2): void {
    const key = vecToKey(pos);
    const set = this.tileIndex.get(key);
    if (!set) return;
    set.delete(id);
    if (set.size === 0) this.tileIndex.delete(key);
  }
}
