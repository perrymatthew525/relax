<template>
  <div
    v-if="popup.showMenu"
    class="fixed inset-0 flex items-start justify-center pt-[33vh] z-50"
  >
    <div class="bg-zinc-950 px-3 pb-3 min-w-[25vw]">
      <ContainerBox
        v-if="popup.peakCommandList"
        :title="popup.peakCommandList.title"
      >
        <div class="w-full flex flex-col gap-2 items-start">
          <p
            v-for="(command, index) in popup.peakCommandList.commands"
            :key="command.title"
          >
            {{ index === popup.selectedIndex ? '>' : '&nbsp;' }} {{ command.title }}
          </p>
        </div>
      </ContainerBox>
    </div>
  </div>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { usePopupStore } from "@/stores/usePopupStore";

const popup = usePopupStore();
</script>
