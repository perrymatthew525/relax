<template>
  <div class="border border-gray-500 px-4 py-2">
    <div class="flex items-center gap-3">
      <template v-for="(item, index) in routes" :key="item.path">
        <router-link
          :to="item.path"
          :class="[
            'no-underline',
            route.path === item.path ? 'text-white font-medium' : 'tui-link',
          ]"
        >
          {{ item.name }}
        </router-link>
        <span
          v-if="index < routes.length - 1"
          class="text-gray-500 select-none cursor-default"
          >|</span
        >
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";

interface Route {
  path: string;
  name: string;
}

defineProps<{
  routes: Route[];
}>();

const route = useRoute();
</script>

<style scoped>
.tui-link {
  color: #508f50;
}

.tui-link:hover {
  color: #b5e7b5;
}
</style>
