<script setup lang="ts">
import {
  Captions,
  ChevronDown,
  Copy,
  Disc3,
  Maximize,
  Heart,
  ListMusic,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-vue-next";
import { computed, nextTick, ref, watch } from "vue";
import { formatDuration } from "@/api/normalizers";
import pointerImage from "@/assets/images/pointer.png";
import { useAppStore } from "@/stores/app";
import { usePlayerStore } from "@/stores/player";
import { usePlayerSettingsStore } from "@/stores/playerSettings";

const app = useAppStore();
const player = usePlayerStore();
const settings = usePlayerSettingsStore();
const lyricsListRef = ref<HTMLElement | null>(null);
const lyricOffset = ref(0);
const controlsVisible = ref(false);

const coverStyle = computed(() => {
  const cover = player.current?.cover;
  return cover ? { backgroundImage: `url(${cover})` } : {};
});

const backgroundStyle = computed(() => {
  const cover = player.current?.cover;
  return cover ? { "--fp-cover-url": `url(${cover})` } : {};
});

const fullPlayerStyle = computed(() => {
  const colorIsGradient = settings.lyricsColor.startsWith("linear-gradient");
  return {
    ...backgroundStyle.value,
    "--fp-lyric-color": colorIsGradient ? "#ffffff" : settings.lyricsColor,
    "--fp-lyric-gradient": colorIsGradient ? settings.lyricsColor : "none",
    "--fp-lyric-fill": colorIsGradient ? "transparent" : "currentColor",
    "--fp-lyric-size": `${settings.lyricsSize}px`,
  };
});

const progressPercent = computed(() => `${Math.round(player.progress * 100)}%`);
const effectiveLyricTime = computed(() => Math.max(0, player.currentTime + lyricOffset.value));

const lyricLines = computed(() => {
  if (player.lyrics.length) return player.lyrics.map((line) => ({ time: line.time, text: line.text || "♪" }));
  const song = player.current;
  if (!song) return [];
  const artist = song.artist || "未知歌手";
  return [
    { time: 0, text: `${song.name} - ${artist}` },
    { time: Number.POSITIVE_INFINITY, text: `Lyrics by: ${artist}` },
    { time: Number.POSITIVE_INFINITY, text: `Composed by: ${artist}` },
  ];
});

const activeLyricIndex = computed(() => {
  if (!lyricLines.value.length) return -1;
  for (let index = lyricLines.value.length - 1; index >= 0; index -= 1) {
    if (lyricLines.value[index].time <= effectiveLyricTime.value) return index;
  }
  return 0;
});

const playModeIcon = computed(() => (player.playMode === "shuffle" ? Shuffle : Repeat));
const lyricOffsetLabel = computed(() => {
  if (lyricOffset.value === 0) return "0";
  const formatted = Math.abs(lyricOffset.value).toFixed(1).replace(/\.0$/, "");
  return `${lyricOffset.value > 0 ? "+" : "-"}${formatted}`;
});

function adjustLyricOffset(delta: number) {
  const nextOffset = Math.round((lyricOffset.value + delta) * 10) / 10;
  lyricOffset.value = Math.min(5, Math.max(-5, nextOffset));
}

function currentLyricText() {
  const activeLine = lyricLines.value[activeLyricIndex.value];
  if (activeLine?.text) return activeLine.text;
  const song = player.current;
  if (!song) return "";
  return `${song.name}${song.artist ? ` - ${song.artist}` : ""}`;
}

async function copyCurrentLyric() {
  const text = currentLyricText();
  if (!text || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard permissions vary by browser and protocol; the button should not break playback UI.
  }
}

function openFullSettings() {
  player.closeFullPlayer();
  app.showScene("settings");
}

async function toggleNativeFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
  } catch {
    // Native fullscreen can be denied by the host shell/browser.
  }
}

function seekFromProgress(event: MouseEvent) {
  const duration = player.duration || player.current?.duration || 0;
  if (!duration) return;
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  player.seek(duration * ratio);
}

function showControls() {
  controlsVisible.value = true;
}

watch(
  () => [activeLyricIndex.value, player.fullPlayerOpen, lyricLines.value.length, settings.fullPlayerType],
  () => {
    if (!player.fullPlayerOpen || activeLyricIndex.value < 0) return;
    void nextTick(() => {
      const item = lyricsListRef.value?.querySelector<HTMLElement>(`[data-lyric-index="${activeLyricIndex.value}"]`);
      item?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  },
  { immediate: true },
);

watch(
  () => player.fullPlayerOpen,
  (open) => {
    if (open) controlsVisible.value = false;
  },
);
</script>

<template>
  <transition name="full-player">
    <section
      v-if="player.fullPlayerOpen && player.current"
      class="full-player"
      :class="[`full-player--${settings.fullPlayerType}`, { 'full-player--controls-visible': controlsVisible }]"
      :style="fullPlayerStyle"
      @mousemove="showControls"
      @focusin="showControls"
    >
      <div class="fp-bg">
        <div class="fp-bg-canvas"></div>
        <div class="fp-bg-overlay"></div>
      </div>

      <header class="fp-header">
        <div class="fp-header-spacer"></div>
        <div class="fp-type-switch" aria-label="播放器展示模式">
          <button class="fp-type-btn" :class="{ active: settings.fullPlayerType === 'cover' }" type="button" aria-label="封面歌词" @click="settings.setFullPlayerType('cover')">
            <PictureInPicture2 :size="17" />
          </button>
          <button class="fp-type-btn" :class="{ active: settings.fullPlayerType === 'vinyl' }" type="button" aria-label="黑胶歌词" @click="settings.setFullPlayerType('vinyl')">
            <Disc3 :size="17" />
          </button>
          <button class="fp-type-btn" :class="{ active: settings.fullPlayerType === 'lyrics' }" type="button" aria-label="纯歌词" @click="settings.setFullPlayerType('lyrics')">
            <Captions :size="17" />
          </button>
        </div>
        <button class="fp-header-btn" type="button" aria-label="全屏" @click="toggleNativeFullscreen"><Maximize :size="20" /></button>
        <button class="fp-header-btn" type="button" aria-label="收起" @click="player.closeFullPlayer"><ChevronDown :size="24" /></button>
      </header>

      <main class="fp-body">
        <section v-if="settings.fullPlayerType !== 'lyrics'" class="fp-cover-side">
          <div class="fp-cover-wrap">
            <img
              v-if="settings.fullPlayerType === 'vinyl'"
              class="fp-vinyl-pointer"
              :class="{ 'is-playing': player.playing }"
              :src="pointerImage"
              alt=""
              aria-hidden="true"
            />
            <div class="fp-cover" :style="coverStyle">
              <ListMusic v-if="!player.current.cover" :size="48" />
            </div>
            <div class="fp-cover-info">
              <h2>{{ player.current.name }} <Heart :size="20" /></h2>
              <p>{{ player.current.artist || "未知歌手" }}</p>
            </div>
          </div>
        </section>

        <section class="fp-lyrics-side">
          <div v-if="settings.fullPlayerType === 'lyrics'" class="fp-lyrics-title">
            <h2>{{ player.current.name }}</h2>
            <p>{{ player.current.artist || "未知歌手" }}</p>
          </div>
          <div class="fp-lyrics-container">
            <div ref="lyricsListRef" class="fp-lyrics-list">
              <div class="fp-lyrics-spacer"></div>
              <p
                v-for="(line, index) in lyricLines"
                :key="`${line.time}-${line.text}-${index}`"
                class="lyric-line"
                :class="{ active: index === activeLyricIndex }"
                :data-lyric-index="index"
              >
                <span class="lyric-text">{{ line.text }}</span>
              </p>
              <div class="fp-lyrics-spacer"></div>
            </div>
          </div>
        </section>

        <aside class="fp-side-actions" aria-label="播放扩展操作">
          <button class="fp-btn" type="button" aria-label="复制当前歌词" @click="copyCurrentLyric"><Copy :size="20" /></button>
          <button class="fp-btn" type="button" aria-label="歌词延后" @click="adjustLyricOffset(-0.5)"><RotateCcw :size="20" /></button>
          <span class="fp-side-count" aria-label="歌词偏移秒数">{{ lyricOffsetLabel }}</span>
          <button class="fp-btn" type="button" aria-label="歌词提前" @click="adjustLyricOffset(0.5)"><RotateCw :size="20" /></button>
          <button class="fp-btn" type="button" aria-label="打开设置" @click="openFullSettings"><Settings :size="20" /></button>
        </aside>
      </main>

      <footer class="fp-footer">
        <div class="fp-progress">
          <span>{{ formatDuration(player.currentTime) }}</span>
          <button class="fp-progress-bar" type="button" aria-label="播放进度" @click="seekFromProgress">
            <span class="fp-progress-fill" :style="{ width: progressPercent }"></span>
          </button>
          <span>{{ formatDuration(player.duration || player.current.duration) }}</span>
        </div>

        <div class="fp-controls">
          <div class="fp-controls-left"></div>
          <div class="fp-controls-center">
            <button class="fp-btn" type="button" aria-label="上一首" @click="player.prev"><SkipBack :size="20" fill="currentColor" /></button>
            <button class="fp-btn fp-play-btn" type="button" aria-label="播放暂停" @click="player.toggle">
              <Pause v-if="player.playing" :size="24" fill="currentColor" />
              <Play v-else :size="24" fill="currentColor" />
            </button>
            <button class="fp-btn" type="button" aria-label="下一首" @click="player.next"><SkipForward :size="20" fill="currentColor" /></button>
          </div>
          <div class="fp-controls-right">
            <button class="fp-btn" type="button" aria-label="播放模式" @click="player.cyclePlayMode"><component :is="playModeIcon" :size="18" /></button>
            <button class="fp-btn fp-quality-btn active" type="button">极高</button>
            <button class="fp-btn" type="button" aria-label="音量"><Volume2 :size="18" /></button>
            <button class="fp-btn fp-playlist-toggle" type="button" aria-label="播放列表">
              <ListMusic :size="18" />
              <span class="fp-playlist-badge">{{ Math.min(player.queue.length, 99) }}</span>
            </button>
          </div>
        </div>
      </footer>
    </section>
  </transition>
</template>
