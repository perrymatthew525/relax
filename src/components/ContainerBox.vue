<template>
  <div class="border border-gray-500 relative mt-3">
    <div v-if="title" class="absolute -top-3 left-3 bg-zinc-950 px-2">
      {{ title }}
    </div>
    <div class="p-4 flex justify-center items-center">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
}>();
</script>
