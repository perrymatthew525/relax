<template>
  <div>
    <ContainerBox title="Palette">
      <div class="flex flex-col gap-1 w-full">
        <div
          v-for="color in colors"
          :key="color.code"
          class="flex items-center gap-3"
        >
          <div
            class="w-6 h-6 shrink-0"
            :style="{
              backgroundColor: `rgb(${color.color.R}, ${color.color.G}, ${color.color.B})`,
            }"
          />
          <span class="font-mono">{{ color.code }}</span>
          <span class="font-mono text-gray-500"
            >({{ color.color.R }}, {{ color.color.G }},
            {{ color.color.B }})</span
          >
        </div>
      </div>
    </ContainerBox>
  </div>
</template>

<script setup lang="ts">
import ContainerBox from "@/components/ContainerBox.vue";
import {
  r,
  R,
  o,
  br,
  cr,
  y,
  g,
  G,
  b,
  B,
  I,
  v,
  V,
  p,
  P,
  gr,
  bl,
  w,
} from "@/composables/useColors";

const colors = [
  { code: "r", color: r },
  { code: "R", color: R },
  { code: "o", color: o },
  { code: "br", color: br },
  { code: "cr", color: cr },
  { code: "y", color: y },
  { code: "g", color: g },
  { code: "G", color: G },
  { code: "b", color: b },
  { code: "B", color: B },
  { code: "I", color: I },
  { code: "v", color: v },
  { code: "V", color: V },
  { code: "p", color: p },
  { code: "P", color: P },
  { code: "gr", color: gr },
  { code: "bl", color: bl },
  { code: "w", color: w },
];
</script>
