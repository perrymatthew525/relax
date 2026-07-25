<template>
  <div
    v-if="selection.isOpen"
    class="fixed top-24 right-4 z-50 w-160 max-w-[90vw] max-h-[75vh] overflow-auto bg-zinc-950 px-3 pb-3"
  >
    <!-- Picker: shown when several entities share the clicked tile -->
    <ContainerBox v-if="!selection.selected" title="Select entity">
      <div class="w-full flex flex-col gap-2 items-start text-sm">
        <button
          v-for="entity in selection.candidates"
          :key="entity.id"
          class="cursor-pointer hover:text-gray-300 text-left"
          @click="selection.selectEntity(entity.id)"
        >
          {{ entity.name }} ({{ entity.pos.x }}, {{ entity.pos.y }})
        </button>
        <button
          class="cursor-pointer text-gray-400 hover:text-white mt-1"
          @click="selection.close()"
        >
          Close
        </button>
      </div>
    </ContainerBox>

    <!-- Info: a single entity's details -->
    <ContainerBox v-else :title="selection.selected.name">
      <div class="w-full flex flex-col gap-3 text-sm">
        <div class="flex gap-4 w-full items-start">
          <!-- Left half: entity info -->
          <div class="flex-1 flex flex-col gap-2 items-start">
            <div>
              <span class="text-gray-400">Position:</span>
              ({{ selection.selected.pos.x }}, {{ selection.selected.pos.y }})
            </div>
            <div>
              <span class="text-gray-400">Speed:</span>
              {{ selection.selected.speed }}
            </div>
            <div v-if="selection.selected.value !== undefined">
              <span class="text-gray-400">Value:</span>
              {{ selection.selected.value }}
            </div>

            <div class="w-full">
              <span class="text-gray-400">Conditions:</span>
              <ul v-if="selection.selected.conditions.length" class="pl-3">
                <li v-for="c in selection.selected.conditions" :key="c.name">
                  {{ c.name }}: {{ c.value }}
                </li>
              </ul>
              <span v-else> none</span>
            </div>

            <div class="w-full">
              <span class="text-gray-400">Motivations:</span>
              <ul v-if="reversedMotivations.length" class="pl-3">
                <li v-for="(m, i) in reversedMotivations" :key="i">
                  {{ m.name }} ({{ m.lifetime }})
                </li>
              </ul>
              <span v-else> none</span>
            </div>

            <div class="w-full">
              <span class="text-gray-400">Features:</span>
              <ul v-if="selection.selected.features.length" class="pl-3">
                <li v-for="(f, i) in selection.selected.features" :key="i">
                  {{ f.name }}
                </li>
              </ul>
              <span v-else> none</span>
            </div>

            <div class="w-full">
              <span class="text-gray-400">Inventory:</span>
              <ul v-if="selection.selected.inventory.length" class="pl-3">
                <li v-for="item in selection.selected.inventory" :key="item.id">
                  {{ item.name }}
                </li>
              </ul>
              <span v-else> empty</span>
            </div>
          </div>

          <!-- Right half: log -->
          <div class="flex-1">
            <span class="text-gray-400">Log:</span>
            <pre
              class="whitespace-pre-wrap wrap-break-word mt-1 max-h-[60vh] overflow-auto font-mono"
              >{{ selection.selected.log || "—" }}</pre
            >
          </div>
        </div>

        <div class="flex gap-4">
          <button
            v-if="selection.hasMultiple"
            class="cursor-pointer text-gray-400 hover:text-white"
            @click="selection.back()"
          >
            &lt; Back
          </button>
          <button
            class="cursor-pointer text-gray-400 hover:text-white"
            @click="selection.close()"
          >
            Close
          </button>
        </div>
      </div>
    </ContainerBox>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from "vue";
import ContainerBox from "@/components/ContainerBox.vue";
import { useEntitySelectionStore } from "@/stores/useEntitySelectionStore";

const selection = useEntitySelectionStore();

const reversedMotivations = computed(() =>
  selection.selected ? [...selection.selected.motivations].reverse() : [],
);

function onKeyDown(e: KeyboardEvent) {
  if (e.key === "Escape" && selection.isOpen) selection.close();
}

onMounted(() => window.addEventListener("keydown", onKeyDown));
onUnmounted(() => window.removeEventListener("keydown", onKeyDown));
</script>
