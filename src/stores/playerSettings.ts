import { defineStore } from "pinia";
import { ref } from "vue";

export type PlayMode = "list" | "shuffle" | "repeat-one";
export type FullPlayerType = "cover" | "vinyl" | "lyrics";

interface FloatingLyricsPosition {
  x: number;
  y: number;
}

interface PlayerSettingsSnapshot {
  version: number;
  updatedAt: number;
  data: PlayerSettingsState;
}

interface PlayerSettingsState {
  volume: number;
  playMode: PlayMode;
  quality: string;
  lyricVisible: boolean;
  wordLyric: boolean;
  desktopLyricEnabled: boolean;
  fluidAnimation: boolean;
  lyricsSize: number;
  lyricsColor: string;
  dualLine: boolean;
  fullPlayerType: FullPlayerType;
  floatingLyricsPosition: FloatingLyricsPosition | null;
}

const storageKey = "player:settings:v1";

export const usePlayerSettingsStore = defineStore("playerSettings", () => {
  const snapshot = loadSnapshot();
  const volume = ref(snapshot.volume);
  const playMode = ref<PlayMode>(snapshot.playMode);
  const quality = ref(snapshot.quality);
  const lyricVisible = ref(snapshot.lyricVisible);
  const wordLyric = ref(snapshot.wordLyric);
  const desktopLyricEnabled = ref(snapshot.desktopLyricEnabled);
  const fluidAnimation = ref(snapshot.fluidAnimation);
  const lyricsSize = ref(snapshot.lyricsSize);
  const lyricsColor = ref(snapshot.lyricsColor);
  const dualLine = ref(snapshot.dualLine);
  const fullPlayerType = ref<FullPlayerType>(snapshot.fullPlayerType);
  const floatingLyricsPosition = ref<FloatingLyricsPosition | null>(snapshot.floatingLyricsPosition);

  function setVolume(value: number) {
    volume.value = Math.min(1, Math.max(0, value));
    persist();
  }

  function setPlayMode(value: PlayMode) {
    playMode.value = value;
    persist();
  }

  function cyclePlayMode() {
    setPlayMode(playMode.value === "list" ? "shuffle" : playMode.value === "shuffle" ? "repeat-one" : "list");
  }

  function setQuality(value: string) {
    quality.value = value;
    persist();
  }

  function toggleLyricVisible() {
    lyricVisible.value = !lyricVisible.value;
    persist();
  }

  function toggleWordLyric() {
    wordLyric.value = !wordLyric.value;
    persist();
  }

  function toggleDesktopLyric() {
    desktopLyricEnabled.value = !desktopLyricEnabled.value;
    persist();
  }

  function toggleFluidAnimation() {
    fluidAnimation.value = !fluidAnimation.value;
    persist();
  }

  function setLyricsSize(value: number) {
    lyricsSize.value = Math.min(54, Math.max(12, value));
    persist();
  }

  function setLyricsColor(value: string) {
    lyricsColor.value = value || defaultLyricsColor();
    persist();
  }

  function toggleDualLine() {
    dualLine.value = !dualLine.value;
    persist();
  }

  function setDualLine(value: boolean) {
    dualLine.value = value;
    persist();
  }

  function setFullPlayerType(value: FullPlayerType) {
    fullPlayerType.value = value;
    persist();
  }

  function setFloatingLyricsPosition(value: FloatingLyricsPosition | null) {
    floatingLyricsPosition.value = value;
    persist();
  }

  function persist() {
    const payload: PlayerSettingsSnapshot = {
      version: 1,
      updatedAt: Date.now(),
      data: {
        volume: volume.value,
        playMode: playMode.value,
        quality: quality.value,
        lyricVisible: lyricVisible.value,
        wordLyric: wordLyric.value,
        desktopLyricEnabled: desktopLyricEnabled.value,
        fluidAnimation: fluidAnimation.value,
        lyricsSize: lyricsSize.value,
        lyricsColor: lyricsColor.value,
        dualLine: dualLine.value,
        fullPlayerType: fullPlayerType.value,
        floatingLyricsPosition: floatingLyricsPosition.value,
      },
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
    mirrorLegacyKeys(payload.data);
  }

  return {
    volume,
    playMode,
    quality,
    lyricVisible,
    wordLyric,
    desktopLyricEnabled,
    fluidAnimation,
    lyricsSize,
    lyricsColor,
    dualLine,
    fullPlayerType,
    floatingLyricsPosition,
    setVolume,
    setPlayMode,
    cyclePlayMode,
    setQuality,
    toggleLyricVisible,
    toggleWordLyric,
    toggleDesktopLyric,
    toggleFluidAnimation,
    setLyricsSize,
    setLyricsColor,
    toggleDualLine,
    setDualLine,
    setFullPlayerType,
    setFloatingLyricsPosition,
  };
});

function loadSnapshot(): PlayerSettingsState {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null") as PlayerSettingsSnapshot | null;
    if (stored?.version === 1) return normalizeState(stored.data);
  } catch {}
  return normalizeState({
    volume: Number(localStorage.getItem("fm:volume") ?? "0.72"),
    playMode: localStorage.getItem("fm:playMode") as PlayMode,
    quality: localStorage.getItem("fm:quality") || "320kmp3",
    lyricVisible: localStorage.getItem("fm:lyricVisible") !== "false",
    wordLyric: localStorage.getItem("fm:wordLyric") === "true",
    desktopLyricEnabled: false,
    fluidAnimation: localStorage.getItem("fm:fluidAnimation") !== "false",
    ...loadReferenceMusicSettings(),
    fullPlayerType: normalizeFullPlayerType(localStorage.getItem("fm_full_player_type")),
    floatingLyricsPosition: loadFloatingLyricsPosition(),
  });
}

function normalizeState(state: Partial<PlayerSettingsState>): PlayerSettingsState {
  const playMode = ["list", "shuffle", "repeat-one"].includes(state.playMode || "") ? state.playMode : "list";
  const fullPlayerType = normalizeFullPlayerType(state.fullPlayerType);
  return {
    volume: Number.isFinite(state.volume) ? Math.min(1, Math.max(0, Number(state.volume))) : 0.72,
    playMode: playMode as PlayMode,
    quality: state.quality ?? "320kmp3",
    lyricVisible: state.lyricVisible ?? true,
    wordLyric: state.wordLyric ?? false,
    desktopLyricEnabled: state.desktopLyricEnabled ?? false,
    fluidAnimation: state.fluidAnimation ?? true,
    lyricsSize: normalizeLyricsSize(state.lyricsSize),
    lyricsColor: state.lyricsColor || defaultLyricsColor(),
    dualLine: state.dualLine ?? false,
    fullPlayerType,
    floatingLyricsPosition: normalizePosition(state.floatingLyricsPosition),
  };
}

function mirrorLegacyKeys(state: PlayerSettingsState) {
  localStorage.setItem("fm:volume", String(state.volume));
  localStorage.setItem("fm:playMode", state.playMode);
  localStorage.setItem("fm:quality", state.quality);
  localStorage.setItem("fm:lyricVisible", String(state.lyricVisible));
  localStorage.setItem("fm:wordLyric", String(state.wordLyric));
  localStorage.setItem("fm:fluidAnimation", String(state.fluidAnimation));
  localStorage.setItem("fm_full_player_type", state.fullPlayerType);
  localStorage.setItem("music-settings-config", JSON.stringify({
    lyricsSize: state.lyricsSize,
    lyricsColor: state.lyricsColor,
    dualLine: state.dualLine,
  }));
  if (state.floatingLyricsPosition) {
    localStorage.setItem("floating-lyrics-position", JSON.stringify(state.floatingLyricsPosition));
  }
}

function loadReferenceMusicSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem("music-settings-config") || "{}") as Partial<PlayerSettingsState>;
    return {
      lyricsSize: stored.lyricsSize,
      lyricsColor: stored.lyricsColor,
      dualLine: stored.dualLine,
    };
  } catch {
    return {};
  }
}

function loadFloatingLyricsPosition() {
  try {
    return normalizePosition(JSON.parse(localStorage.getItem("floating-lyrics-position") || "null"));
  } catch {
    return null;
  }
}

function normalizeLyricsSize(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(54, Math.max(12, value)) : 18;
}

function normalizeFullPlayerType(value: unknown): FullPlayerType {
  if (value === "vinyl" || value === "lyrics") return value;
  return "cover";
}

function normalizePosition(value: unknown): FloatingLyricsPosition | null {
  if (!value || typeof value !== "object") return null;
  const position = value as Partial<FloatingLyricsPosition>;
  if (typeof position.x !== "number" || typeof position.y !== "number") return null;
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;
  return { x: position.x, y: position.y };
}

function defaultLyricsColor() {
  return document.documentElement.dataset.theme === "light" ? "#000000" : "#ffffff";
}
