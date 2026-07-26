import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { useEntityStore } from "./useEntityStore";
import type { Entity, Vec2 } from "@/sim/types";

type Mode = "closed" | "picking" | "viewing";

/**
 * Drives the entity info panel off the snapshot streamed by the sim worker.
 *
 * - "picking": a tile with several entities is being inspected; the panel shows
 *   a chooser built from the tile's occupants.
 * - "viewing": a single entity is followed by id, so the panel keeps tracking it
 *   as it moves (not locked to the tile it was clicked on).
 *
 * The worker streams `entityStore.selectionSnapshot` for whichever target is
 * active; `null` means "not inspecting yet / loading".
 */
export const useEntitySelectionStore = defineStore("entitySelection", () => {
  const entityStore = useEntityStore();

  const mode = ref<Mode>("closed");
  // Remembered so "Back" can return from a single entity to the tile's picker.
  const inspectedTile = ref<Vec2 | null>(null);
  // Whether the current entity was chosen from a multi-entity picker.
  const cameFromPicker = ref(false);

  const snapshot = computed(() => entityStore.selectionSnapshot);

  const candidates = computed<Entity[]>(() =>
    mode.value === "picking" ? (snapshot.value ?? []) : [],
  );
  const selected = computed<Entity | undefined>(() =>
    mode.value === "viewing" ? snapshot.value?.[0] : undefined,
  );
  // Hide the panel until the first snapshot for a new inspection arrives.
  const isOpen = computed(() => mode.value !== "closed" && snapshot.value !== null);
  const hasMultiple = computed(() => cameFromPicker.value);

  function selectTile(pos: Vec2) {
    inspectedTile.value = pos;
    cameFromPicker.value = false;
    mode.value = "picking";
    entityStore.inspect({ kind: "tile", pos });
  }

  function selectEntity(id: string) {
    cameFromPicker.value = true;
    mode.value = "viewing";
    entityStore.inspect({ kind: "entity", id });
  }

  function back() {
    if (!inspectedTile.value) return close();
    cameFromPicker.value = false;
    mode.value = "picking";
    entityStore.inspect({ kind: "tile", pos: inspectedTile.value });
  }

  function close() {
    mode.value = "closed";
    inspectedTile.value = null;
    cameFromPicker.value = false;
    entityStore.inspect(null);
  }

  // React to each streamed snapshot for the active inspection.
  watch(snapshot, (snap) => {
    if (snap === null) return; // still loading
    if (mode.value === "picking") {
      if (snap.length === 0) return close(); // clicked an empty tile
      // A single occupant skips the chooser and is followed directly.
      if (snap.length === 1) {
        cameFromPicker.value = false;
        mode.value = "viewing";
        entityStore.inspect({ kind: "entity", id: snap[0]!.id });
      }
    } else if (mode.value === "viewing") {
      if (snap.length === 0) close(); // followed entity was removed / consumed
    }
  });

  return {
    candidates,
    selected,
    isOpen,
    hasMultiple,
    selectTile,
    selectEntity,
    back,
    close,
  };
});
