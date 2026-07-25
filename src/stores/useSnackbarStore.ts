import { defineStore } from "pinia";
import { ref } from "vue";

export const useSnackbarStore = defineStore("snackbar", () => {
  const message = ref("");
  const visible = ref(false);

  function show(text: string) {
    message.value = text;
    visible.value = true;
  }

  function hide() {
    visible.value = false;
  }

  return { message, visible, show, hide };
});
