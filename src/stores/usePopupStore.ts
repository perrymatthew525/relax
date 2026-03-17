import { defineStore } from "pinia";
import { computed, ref } from "vue";

export interface Command {
  title: string;
  callback: () => void;
  disabled?: boolean;
}

export interface CommandList {
  title: string;
  commands: Command[];
}

export const usePopupStore = defineStore("popup", () => {
  const showMenu = ref(false);
  const commandStack = ref<CommandList[]>([]);
  const selectedIndex = ref<number | undefined>(undefined);

  const peakCommandList = computed(() => {
    return commandStack.value[commandStack.value.length - 1];
  });

  function show() {
    selectedIndex.value = undefined;
    showMenu.value = true;
  }

  function hide() {
    selectedIndex.value = undefined;
    showMenu.value = false;
  }

  function selectNext() {
    const commands = peakCommandList.value?.commands;
    if (!commands || commands.length === 0) return;
    if (
      selectedIndex.value === undefined ||
      selectedIndex.value === commands.length - 1
    ) {
      selectedIndex.value = 0;
    } else {
      selectedIndex.value++;
    }
  }

  function selectPrev() {
    const commands = peakCommandList.value?.commands;
    if (!commands || commands.length === 0) return;
    if (selectedIndex.value === undefined || selectedIndex.value === 0) {
      selectedIndex.value = commands.length - 1;
    } else {
      selectedIndex.value--;
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "m") {
      show();
    } else if (e.key === "Escape") {
      hide();
    } else if (showMenu.value && e.key === "ArrowDown") {
      e.preventDefault();
      selectNext();
    } else if (showMenu.value && e.key === "ArrowUp") {
      e.preventDefault();
      selectPrev();
    } else if (showMenu.value && e.key === "ArrowLeft") {
      e.preventDefault();
      popCommandList();
      selectedIndex.value = undefined;
    } else if (showMenu.value && e.key === "Enter") {
      e.preventDefault();
      const commands = peakCommandList.value?.commands;
      if (commands && selectedIndex.value !== undefined) {
        const command = commands[selectedIndex.value];
        if (!command) return;
        command.callback();
      }
    }
  }

  function pushCommandList(commandList: CommandList) {
    const existing = commandStack.value.find(
      (cl) => cl.title === commandList.title,
    );
    if (existing) {
      existing.commands = commandList.commands;
    } else {
      commandStack.value.push(commandList);
    }
  }

  function popCommandList() {
    return commandStack.value.pop();
  }

  function init() {
    showMenu.value = false;
    window.addEventListener("keydown", onKeyDown);
  }

  return {
    showMenu,
    selectedIndex,
    peakCommandList,
    pushCommandList,
    popCommandList,
    show,
    hide,
    init,
  };
});
