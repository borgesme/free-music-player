import { defineStore } from "pinia";
import { ref } from "vue";

export type AppScene = "home" | "search" | "playlist" | "favorite" | "recent" | "rank" | "local" | "recommend" | "settings";

interface AppPrefsSnapshot {
  version: number;
  updatedAt: number;
  data: {
    theme: "dark" | "light";
    locale: string;
    sidebarCollapsed: boolean;
  };
}

const storageKey = "app:prefs:v1";

export const useAppStore = defineStore("app", () => {
  const snapshot = loadSnapshot();
  const theme = ref<"dark" | "light">(snapshot.theme);
  const locale = ref(snapshot.locale);
  const sidebarCollapsed = ref(snapshot.sidebarCollapsed);
  const mobileSidebarOpen = ref(false);
  const activeScene = ref<AppScene>("home");
  const loginDialogOpen = ref(false);

  applyTheme();

  function setTheme(value: "dark" | "light") {
    theme.value = value;
    applyTheme();
    persist();
  }

  function toggleTheme() {
    setTheme(theme.value === "dark" ? "light" : "dark");
  }

  function setLocale(value: string) {
    locale.value = value;
    document.documentElement.lang = value;
    persist();
  }

  function showScene(scene: AppScene) {
    activeScene.value = scene;
    closeMobileSidebar();
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
    persist();
  }

  function toggleNavigationPanel() {
    if (isMobileViewport()) {
      mobileSidebarOpen.value = !mobileSidebarOpen.value;
      return;
    }
    toggleSidebar();
  }

  function closeMobileSidebar() {
    mobileSidebarOpen.value = false;
  }

  function openLoginDialog() {
    loginDialogOpen.value = true;
  }

  function closeLoginDialog() {
    loginDialogOpen.value = false;
  }

  function applyTheme() {
    document.documentElement.classList.toggle("dark", theme.value === "dark");
    document.documentElement.dataset.theme = theme.value;
    document.documentElement.lang = locale.value;
    localStorage.setItem("theme", theme.value);
    localStorage.setItem("vueuse-color-scheme", theme.value);
    localStorage.setItem("locale", locale.value);
  }

  function persist() {
    const payload: AppPrefsSnapshot = {
      version: 1,
      updatedAt: Date.now(),
      data: {
        theme: theme.value,
        locale: locale.value,
        sidebarCollapsed: sidebarCollapsed.value,
      },
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  }

  return {
    theme,
    locale,
    sidebarCollapsed,
    mobileSidebarOpen,
    activeScene,
    loginDialogOpen,
    setTheme,
    toggleTheme,
    setLocale,
    showScene,
    toggleSidebar,
    toggleNavigationPanel,
    closeMobileSidebar,
    openLoginDialog,
    closeLoginDialog,
    applyTheme,
  };
});

function loadSnapshot() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null") as AppPrefsSnapshot | null;
    if (stored?.version === 1) return stored.data;
  } catch {}
  return {
    theme: localStorage.getItem("theme") === "light" ? "light" : "dark",
    locale: localStorage.getItem("locale") || "zh-CN",
    sidebarCollapsed: false,
  } as AppPrefsSnapshot["data"];
}

function isMobileViewport() {
  return window.matchMedia("(max-width: 860px)").matches;
}
