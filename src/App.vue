<template>
  <div class="min-h-screen bg-zinc-950 font-mono py-4 text-white">
    <div class="w-3/4 mx-auto">
      <TopTaskbar :routes="navRoutes" />
      <router-view class="py-4" />
    </div>
    <PopupMenu />
    <SnackbarMenu />
    <EntityInfoMenu />
  </div>
</template>

<script setup lang="ts">
import TopTaskbar from "@/components/TopTaskbar.vue";
import PopupMenu from "@/components/PopupMenu.vue";
import SnackbarMenu from "@/components/SnackbarMenu.vue";
import EntityInfoMenu from "@/components/EntityInfoMenu.vue";
import { usePopupStore } from "@/stores/usePopupStore";

const popup = usePopupStore();
popup.init();

const navRoutes = [
  { path: "/", name: "Home" },
  { path: "/dither", name: "Dithering" },
  { path: "/sim", name: "Sim" },
  { path: "/palette", name: "Palette" },
];
</script>

<style scoped></style>
