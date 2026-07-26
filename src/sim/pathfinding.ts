import { vecToKey, type Vec2 } from "./types";
import type { World } from "./world";

/**
 * A* search over the tile grid. Every tile is a node and every step costs the
 * same, so we use Manhattan distance as an (admissible) heuristic and a uniform
 * edge weight of 1. Tiles occupied by another entity on the same
 * `collisionLayer` are treated as impassable.
 *
 * Moved out of the store unchanged in behaviour; it now reads blocked tiles and
 * bounds from the `World` instead of a Vue computed. (Rebuilding the blocked set
 * per call and the linear open-set scan are known future costs at world scale.)
 */
export function calculatePath(
  world: World,
  startPos: Vec2,
  endPos: Vec2,
  collisionLayer: number,
): Vec2[] {
  const { width, height } = world.bounds;
  const startKey = vecToKey(startPos);
  const endKey = vecToKey(endPos);

  const manhattan = (a: Vec2, b: Vec2) =>
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  const blocked = world.blockedKeys(collisionLayer);
  blocked.delete(startKey);

  const endIsCollision = blocked.has(endKey);
  const isGoal = (v: Vec2) =>
    endIsCollision ? manhattan(v, endPos) === 1 : vecToKey(v) === endKey;
  if (isGoal(startPos)) return [];

  const heuristic = (v: Vec2) =>
    endIsCollision
      ? Math.max(0, manhattan(v, endPos) - 1)
      : manhattan(v, endPos);

  const cameFrom = new Map<string, Vec2>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([[startKey, heuristic(startPos)]]);

  const open = new Set<string>([startKey]);
  const openPos = new Map<string, Vec2>([[startKey, startPos]]);

  while (open.size > 0) {
    let currentKey = "";
    let currentPos = startPos;
    let bestF = Infinity;
    for (const key of open) {
      const f = fScore.get(key) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentKey = key;
        currentPos = openPos.get(key)!;
      }
    }

    if (isGoal(currentPos)) {
      const path: Vec2[] = [];
      let key = currentKey;
      let pos = currentPos;
      while (key !== startKey) {
        path.push(pos);
        pos = cameFrom.get(key)!;
        key = vecToKey(pos);
      }
      return path;
    }

    open.delete(currentKey);
    openPos.delete(currentKey);

    const neighbors: Vec2[] = [
      { x: currentPos.x + 1, y: currentPos.y },
      { x: currentPos.x - 1, y: currentPos.y },
      { x: currentPos.x, y: currentPos.y + 1 },
      { x: currentPos.x, y: currentPos.y - 1 },
    ];

    for (const neighbor of neighbors) {
      if (
        neighbor.x < 0 ||
        neighbor.x >= width ||
        neighbor.y < 0 ||
        neighbor.y >= height
      ) {
        continue;
      }

      const neighborKey = vecToKey(neighbor);
      if (blocked.has(neighborKey)) continue;

      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1;
      if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
        cameFrom.set(neighborKey, currentPos);
        gScore.set(neighborKey, tentativeG);
        fScore.set(neighborKey, tentativeG + heuristic(neighbor));
        if (!open.has(neighborKey)) {
          open.add(neighborKey);
          openPos.set(neighborKey, neighbor);
        }
      }
    }
  }

  return [];
}
