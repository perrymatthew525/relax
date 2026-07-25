<template>
  <div
    v-if="snackbar.visible"
    class="fixed bottom-4 right-4 z-50 cursor-pointer"
    @click="snackbar.hide()"
  >
    <div class="bg-zinc-950 px-3 pb-3 min-w-[25vw]">
      <ContainerBox>
        <p class="w-full">{{ snackbar.message }}</p>
      </ContainerBox>
    </div>
  </div>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import { useSnackbarStore } from "@/stores/useSnackbarStore";

const snackbar = useSnackbarStore();
</script>
