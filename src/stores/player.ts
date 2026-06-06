import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { freeMusicApi } from "@/api/freemusic";
import { useLibraryStore } from "@/stores/library";
import { usePlayerSettingsStore } from "@/stores/playerSettings";
import type { LyricLine, Song } from "@/types/music";

const audio = new Audio();
audio.preload = "auto";
const storageKey = "player:queue:v1";

interface PlayerQueueSnapshot {
  version: number;
  updatedAt: number;
  data: {
    queue: Song[];
    currentIndex: number;
    currentTime: number;
    duration: number;
  };
}

export const usePlayerStore = defineStore("player", () => {
  const settings = usePlayerSettingsStore();
  const snapshot = loadQueueSnapshot();
  const queue = ref<Song[]>(snapshot.queue);
  const currentIndex = ref(snapshot.currentIndex);
  const playing = ref(false);
  const loading = ref(false);
  const currentTime = ref(snapshot.currentTime);
  const duration = ref(snapshot.duration);
  const lyrics = ref<LyricLine[]>([]);
  const fullPlayerOpen = ref(false);
  const error = ref("");

  audio.volume = settings.volume;
  bindAudioEvents();

  const current = computed(() => queue.value[currentIndex.value] ?? null);
  const progress = computed(() => (duration.value ? currentTime.value / duration.value : 0));
  const volume = computed(() => settings.volume);
  const playMode = computed(() => settings.playMode);
  const quality = computed(() => settings.quality);
  const lyricVisible = computed(() => settings.lyricVisible);
  const currentLyric = computed(() => {
    return [...lyrics.value].reverse().find((line) => line.time <= currentTime.value)?.text || "";
  });
  restoreCurrentSong();

  async function playSong(song: Song, list: Song[] = [song], options: { recordRecent?: boolean } = {}) {
    const nextQueue = list.length ? list : [song];
    queue.value = nextQueue;
    currentIndex.value = Math.max(0, nextQueue.findIndex((item) => sameSong(item, song)));
    currentTime.value = 0;
    duration.value = song.duration || 0;
    persistQueue();
    if (options.recordRecent !== false) useLibraryStore().addRecentSong(song);
    await loadAndPlay(song);
  }

  async function playQueueIndex(index: number) {
    const song = queue.value[index];
    if (!song) return;
    currentIndex.value = index;
    currentTime.value = 0;
    duration.value = song.duration || 0;
    persistQueue();
    useLibraryStore().addRecentSong(song);
    await loadAndPlay(song);
  }

  function removeFromQueue(index: number) {
    if (!queue.value[index]) return;
    const removingCurrent = index === currentIndex.value;
    queue.value.splice(index, 1);

    if (!queue.value.length) {
      resetPlayback();
      return;
    }

    if (index < currentIndex.value) currentIndex.value -= 1;
    else if (currentIndex.value >= queue.value.length) currentIndex.value = queue.value.length - 1;

    persistQueue();
    if (removingCurrent) void loadAndPlay(queue.value[currentIndex.value]);
  }

  function clearQueue() {
    queue.value = [];
    resetPlayback();
  }

  async function toggle() {
    if (!current.value) return;
    if (playing.value) audio.pause();
    else if (!audio.src) await loadAndPlay(current.value);
    else await audio.play();
  }

  async function next() {
    if (!queue.value.length) return;
    currentIndex.value = nextIndex();
    persistQueue();
    await loadAndPlay(queue.value[currentIndex.value]);
  }

  async function prev() {
    if (!queue.value.length) return;
    currentIndex.value = currentIndex.value <= 0 ? queue.value.length - 1 : currentIndex.value - 1;
    persistQueue();
    await loadAndPlay(queue.value[currentIndex.value]);
  }

  function seek(value: number) {
    audio.currentTime = value;
    currentTime.value = value;
    persistQueue();
  }

  function setVolume(value: number) {
    settings.setVolume(value);
    audio.volume = settings.volume;
  }

  function cyclePlayMode() {
    settings.cyclePlayMode();
  }

  function toggleLyrics() {
    settings.toggleLyricVisible();
  }

  function openFullPlayer() {
    if (current.value) fullPlayerOpen.value = true;
  }

  function closeFullPlayer() {
    fullPlayerOpen.value = false;
  }

  function setQuality(value: string) {
    settings.setQuality(value);
    if (current.value) void loadAndPlay(current.value);
  }

  function toggleFavorite() {
    if (current.value) useLibraryStore().toggleFavoriteSong(current.value);
  }

  function isFavorite(song = current.value) {
    return useLibraryStore().isFavoriteSong(song);
  }

  function downloadUrl(song = current.value) {
    if (!song) return "";
    return freeMusicApi.downloadUrl(song, settings.quality);
  }

  function resetPlayback() {
    audio.pause();
    audio.removeAttribute("src");
    currentIndex.value = -1;
    currentTime.value = 0;
    duration.value = 0;
    lyrics.value = [];
    playing.value = false;
    fullPlayerOpen.value = false;
    persistQueue();
  }

  async function loadAndPlay(song: Song) {
    loading.value = true;
    error.value = "";
    try {
      const url = await resolveUrl(song);
      if (!url) throw new Error("当前歌曲暂时无法播放");
      audio.src = url;
      await audio.play();
      loadLyrics(song);
      persistQueue();
    } catch (reason) {
      error.value = reason instanceof Error ? reason.message : "播放失败";
      playing.value = false;
    } finally {
      loading.value = false;
    }
  }

  async function resolveUrl(song: Song) {
    if (song.url || song.link) return song.url || song.link || "";
    const matched = await freeMusicApi.songUrl(song, settings.quality);
    return matched.url || "";
  }

  async function loadLyrics(song: Song) {
    lyrics.value = [];
    try {
      const text = song.lyricText || (await freeMusicApi.lyric(song.id, song.source, song.name, song.artist));
      lyrics.value = parseLyric(text);
    } catch {
      lyrics.value = [{ time: 0, text: `${song.name} - ${song.artist}` }];
    }
  }

  function nextIndex() {
    if (settings.playMode === "repeat-one") return currentIndex.value;
    if (settings.playMode === "shuffle") return Math.floor(Math.random() * queue.value.length);
    return currentIndex.value >= queue.value.length - 1 ? 0 : currentIndex.value + 1;
  }

  function bindAudioEvents() {
    audio.ontimeupdate = () => (currentTime.value = audio.currentTime || 0);
    audio.onloadedmetadata = () => {
      duration.value = audio.duration || current.value?.duration || 0;
      persistQueue();
    };
    audio.onplay = () => (playing.value = true);
    audio.onpause = () => {
      playing.value = false;
      persistQueue();
    };
    audio.onended = () => void next();
  }

  function restoreCurrentSong() {
    if (!current.value) return;
    duration.value = duration.value || current.value.duration || 0;
    if (!Number.isFinite(currentTime.value) || currentTime.value < 0) currentTime.value = 0;
    void loadLyrics(current.value);
  }

  function persistQueue() {
    const payload: PlayerQueueSnapshot = {
      version: 1,
      updatedAt: Date.now(),
      data: {
        queue: queue.value,
        currentIndex: currentIndex.value,
        currentTime: currentTime.value,
        duration: duration.value,
      },
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  }

  return {
    queue,
    currentIndex,
    current,
    playing,
    loading,
    currentTime,
    duration,
    progress,
    volume,
    playMode,
    quality,
    lyrics,
    lyricVisible,
    fullPlayerOpen,
    currentLyric,
    error,
    playSong,
    playQueueIndex,
    removeFromQueue,
    clearQueue,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    cyclePlayMode,
    toggleLyrics,
    openFullPlayer,
    closeFullPlayer,
    setQuality,
    toggleFavorite,
    isFavorite,
    downloadUrl,
  };
});

function loadQueueSnapshot() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null") as PlayerQueueSnapshot | null;
    if (stored?.version === 1) return normalizeQueueSnapshot(stored.data);
  } catch {}
  return normalizeQueueSnapshot({});
}

function normalizeQueueSnapshot(data: Partial<PlayerQueueSnapshot["data"]>) {
  const queue = Array.isArray(data.queue) ? data.queue.filter(isSongLike) : [];
  const currentIndex = Number.isInteger(data.currentIndex) && queue[data.currentIndex as number] ? data.currentIndex as number : queue.length ? 0 : -1;
  const currentTime = typeof data.currentTime === "number" && Number.isFinite(data.currentTime) ? Math.max(0, data.currentTime) : 0;
  const duration = typeof data.duration === "number" && Number.isFinite(data.duration) ? Math.max(0, data.duration) : queue[currentIndex]?.duration || 0;
  return { queue, currentIndex, currentTime, duration };
}

function isSongLike(value: unknown): value is Song {
  if (!value || typeof value !== "object") return false;
  const song = value as Partial<Song>;
  return typeof song.id === "string" && typeof song.name === "string" && typeof song.source === "string";
}

function sameSong(left: Song, right: Song) {
  return left.id === right.id && left.source === right.source;
}

function parseLyric(text: string) {
  return text
    .split("\n")
    .map((line) => {
      const match = line.match(/\[(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?]\s*(.*)/);
      if (!match) return null;
      const time = Number(match[1]) * 60 + Number(match[2]) + Number(`0.${match[3] || 0}`);
      return { time, text: match[4] || "♪" };
    })
    .filter((line): line is LyricLine => Boolean(line));
}
