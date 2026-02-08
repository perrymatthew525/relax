<template>
  <div class="min-h-screen bg-zinc-950 font-mono py-4 text-white">
    <div class="w-3/4 mx-auto">
      <TopTaskbar :routes="navRoutes" />
      <router-view class="py-4" />
    </div>
  </div>
</template>

<script setup lang="ts">
import TopTaskbar from "@/components/TopTaskbar.vue";

const navRoutes = [
  { path: "/", name: "Home" },
  { path: "/dither", name: "Dithering" },
  { path: "/sim", name: "Sim" },
  { path: "/test", name: "Test Route" },
];
</script>

<style scoped></style>
