<template>
  <ContainerBox :title="title">
    <div class="whitespace-pre-line">
      {{ body }}
    </div>
  </ContainerBox>
</template>

<script setup lang="ts">
import ContainerBox from "./ContainerBox.vue";

defineProps<{
  title?: string;
  body: string;
}>();
</script>
