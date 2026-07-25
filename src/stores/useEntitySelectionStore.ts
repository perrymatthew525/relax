import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useEntityStore, type Entity, type Vec2 } from "./useEntityStore";

export const useEntitySelectionStore = defineStore("entitySelection", () => {
  const entityStore = useEntityStore();

  const candidateIds = ref<string[]>([]);
  const selectedId = ref<string | null>(null);

  const isOpen = computed(() => candidateIds.value.length > 0);
  const hasMultiple = computed(() => candidateIds.value.length > 1);

  const candidates = computed<Entity[]>(() =>
    candidateIds.value
      .map((id) => entityStore.get(id))
      .filter((e): e is Entity => e !== undefined),
  );

  const selected = computed<Entity | undefined>(() =>
    selectedId.value ? entityStore.get(selectedId.value) : undefined,
  );

  function selectTile(pos: Vec2) {
    const entities = entityStore.getEntitiesPerTile(pos);
    if (entities.length === 0) {
      close();
      return;
    }
    candidateIds.value = entities.map((e) => e.id);
    selectedId.value = entities.length === 1 ? entities[0]!.id : null;
  }

  function selectEntity(id: string) {
    selectedId.value = id;
  }

  function back() {
    selectedId.value = null;
  }

  function close() {
    candidateIds.value = [];
    selectedId.value = null;
  }

  return {
    candidateIds,
    selectedId,
    isOpen,
    hasMultiple,
    candidates,
    selected,
    selectTile,
    selectEntity,
    back,
    close,
  };
});
