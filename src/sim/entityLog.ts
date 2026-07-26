import type { Entity } from "./types";

/**
 * When a log grows past this many characters it is trimmed back to the most
 * recent `KEEP_LINES`. The length check is O(1) per append; the (rarer) trim
 * keeps `entity.log` bounded so it can't leak memory over a long simulation or
 * bloat the per-tick selection snapshot streamed to the UI.
 */
const MAX_LOG_CHARS = 4000;
const KEEP_LINES = 60;

export function logMessage(entity: Entity, message: string): void {
  entity.log += `${message}\n`;
  if (entity.log.length > MAX_LOG_CHARS) {
    entity.log = entity.log.split("\n").slice(-KEEP_LINES).join("\n");
  }
}
