<script setup lang="ts">
import { Maximize2, LocateFixed, ListMusic, Loader2, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Trash2, Volume2, VolumeX, X } from "lucide-vue-next";
import { computed, ref } from "vue";
import { formatDuration } from "@/api/normalizers";
import { usePlayerStore } from "@/stores/player";

const player = usePlayerStore();
const playlistOpen = ref(false);
const playlistPanelRef = ref<HTMLElement | null>(null);
const lastVolume = ref(player.volume || 0.72);

const qualities = [
  { value: "standard", label: "标准", detail: "" },
  { value: "128kmp3", label: "较高", detail: "128K" },
  { value: "320kmp3", label: "极高", detail: "320K" },
  { value: "2000kflac", label: "无损", detail: "FLAC" },
];

const playModeIcon = computed(() => {
  if (player.playMode === "shuffle") return Shuffle;
  return Repeat;
});

const coverStyle = computed(() => {
  const cover = player.current?.cover;
  return cover ? { backgroundImage: `url(${cover})` } : {};
});

const qualityLabel = computed(() => qualities.find((item) => item.value === player.quality)?.label || "标准");
const displayQuality = computed(() => player.quality === "standard" ? "128kmp3" : player.quality);
const playModeTitle = computed(() => {
  if (player.playMode === "shuffle") return "随机播放";
  if (player.playMode === "repeat-one") return "单曲循环";
  return "列表循环";
});
const playerSubText = computed(() => {
  if (player.currentLyric) return player.currentLyric;
  if (!player.current) return "从搜索或歌单开始播放";
  return `${player.current.name} - ${player.current.artist || "未知歌手"}`;
});
const progressStyle = computed(() => {
  const duration = player.duration || player.current?.duration || 0;
  const progress = duration > 0 ? Math.min(100, Math.max(0, (player.currentTime / duration) * 100)) : 0;
  return { "--player-progress": `${progress}%` };
});
const volumePercent = computed(() => Math.round(player.volume * 100));
const volumeStyle = computed(() => ({ "--volume-progress": `${volumePercent.value}%` }));

function scrollCurrentIntoView() {
  requestAnimationFrame(() => {
    const items = playlistPanelRef.value?.querySelectorAll<HTMLElement>(".pl-item");
    items?.[player.currentIndex]?.scrollIntoView({ block: "center" });
  });
}

function togglePlaylist() {
  playlistOpen.value = !playlistOpen.value;
  if (playlistOpen.value) scrollCurrentIntoView();
}

function toggleMute() {
  if (player.volume > 0) {
    lastVolume.value = player.volume;
    player.setVolume(0);
    return;
  }
  player.setVolume(lastVolume.value || 0.72);
}

function startVolumeDrag(event: PointerEvent) {
  const track = event.currentTarget as HTMLElement;
  const rect = track.getBoundingClientRect();
  const update = (clientY: number) => {
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const nextVolume = Math.min(1, Math.max(0, ratio));
    if (nextVolume > 0) lastVolume.value = nextVolume;
    player.setVolume(nextVolume);
  };
  const onMove = (moveEvent: PointerEvent) => update(moveEvent.clientY);
  const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  };
  update(event.clientY);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp, { once: true });
}

function handleVolumeKeydown(event: KeyboardEvent) {
  if (!["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(event.key)) return;
  event.preventDefault();
  const step = event.key === "ArrowUp" || event.key === "ArrowRight" ? 0.05 : -0.05;
  const nextVolume = Math.min(1, Math.max(0, player.volume + step));
  if (nextVolume > 0) lastVolume.value = nextVolume;
  player.setVolume(nextVolume);
}
</script>

<template>
  <footer class="fm-player-bar player-bar">
    <div class="fm-player-progress">
      <input
        class="music-progress-bar"
        :style="progressStyle"
        type="range"
        min="0"
        :max="player.duration || player.current?.duration || 0"
        step="1"
        :value="player.currentTime"
        aria-label="播放进度"
        @input="player.seek(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <div class="fm-player-song player-left player-left--desktop">
      <button class="fm-player-cover player-cover" type="button" aria-label="打开全屏播放器" :style="coverStyle" @click="player.openFullPlayer">
        <ListMusic v-if="!player.current?.cover" :size="22" />
        <span class="player-cover-expand" aria-hidden="true"><Maximize2 :size="18" /></span>
      </button>
      <div class="fm-player-info player-meta">
        <strong>{{ player.current?.name || '选择一首歌曲' }}</strong>
        <small class="player-lyric">{{ playerSubText }}</small>
      </div>
    </div>

    <div class="fm-player-center player-center player-center--desktop">
      <div class="fm-player-controls">
        <span class="music-time-label music-time-label--combined">{{ formatDuration(player.currentTime) }} / {{ formatDuration(player.duration || player.current?.duration) }}</span>
        <button class="music-btn" type="button" aria-label="上一首" @click="player.prev"><SkipBack :size="22" fill="currentColor" /></button>
        <button class="music-btn music-btn-play" :class="{ active: player.current }" type="button" aria-label="播放暂停" @click="player.toggle">
          <Loader2 v-if="player.loading" class="spinning" :size="25" />
          <Pause v-else-if="player.playing" :size="25" fill="currentColor" />
          <Play v-else :size="25" fill="currentColor" />
        </button>
        <button class="music-btn" type="button" aria-label="下一首" @click="player.next"><SkipForward :size="22" fill="currentColor" /></button>
      </div>
    </div>

    <div class="fm-player-actions player-right">
      <button class="ctrl-btn music-btn" :class="{ active: player.playMode !== 'list' }" type="button" :title="playModeTitle" @click="player.cyclePlayMode">
        <svg v-if="player.playMode === 'repeat-one'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="17 1 21 5 17 9" />
          <path d="M3 11V9a4 4 0 0 1 4-4h14" />
          <polyline points="7 23 3 19 7 15" />
          <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          <text x="10" y="15" font-size="8" fill="currentColor" stroke="none" font-weight="bold">1</text>
        </svg>
        <component :is="playModeIcon" v-else :size="17" />
      </button>
      <div class="quality-wrap">
        <button class="ctrl-btn quality-btn active" type="button">{{ qualityLabel }}</button>
        <div class="quality-popup">
          <button
            v-for="item in qualities"
            :key="item.value"
            class="quality-option"
            :class="{ active: displayQuality === (item.value === 'standard' ? '128kmp3' : item.value) && item.value !== 'standard' }"
            type="button"
            @click="player.setQuality(item.value === 'standard' ? '128kmp3' : item.value)"
          >
            <span>{{ item.label }}</span><small v-if="item.detail">{{ item.detail }}</small>
          </button>
        </div>
      </div>
      <button class="ctrl-btn lyric-btn fm-lyric-btn" :class="{ active: player.lyricVisible }" type="button" title="桌面歌词" @click="player.toggleLyrics">词</button>
      <div class="vol-wrap">
        <button class="ctrl-btn music-btn" type="button" :title="player.volume > 0 ? '静音' : '取消静音'" :aria-label="player.volume > 0 ? '静音' : '取消静音'" @click="toggleMute">
          <VolumeX v-if="player.volume <= 0" :size="16" />
          <Volume2 v-else :size="16" />
        </button>
        <div class="vol-popup" :style="volumeStyle">
          <div class="vol-value">{{ volumePercent }}</div>
          <div
            class="vol-track"
            role="slider"
            aria-label="音量"
            :aria-valuenow="volumePercent"
            aria-valuemin="0"
            aria-valuemax="100"
            tabindex="0"
            @pointerdown.stop.prevent="startVolumeDrag"
            @keydown="handleVolumeKeydown"
          >
            <div class="vol-fill"></div>
            <div class="vol-dot"></div>
          </div>
        </div>
      </div>
      <button class="ctrl-btn music-btn playlist-btn" :class="{ active: playlistOpen }" type="button" title="播放列表" @click="togglePlaylist">
        <ListMusic :size="17" />
        <span v-if="player.queue.length" class="playlist-badge">{{ player.queue.length > 99 ? '99+' : player.queue.length }}</span>
      </button>
    </div>

    <transition name="slide-up">
      <aside v-if="playlistOpen" class="playlist-panel" ref="playlistPanelRef">
        <header class="playlist-panel-head playlist-panel-header">
          <strong>播放列表 ({{ player.queue.length }})</strong>
          <span class="panel-actions">
            <button class="panel-action-btn" type="button" title="定位当前" aria-label="定位当前" @click="scrollCurrentIntoView">
              <LocateFixed :size="15" />
            </button>
            <button class="panel-action-btn panel-action-btn--danger" type="button" title="清空列表" aria-label="清空列表" @click="player.clearQueue">
              <Trash2 :size="15" />
            </button>
            <button class="panel-close" type="button" aria-label="关闭播放列表" @click="playlistOpen = false">
              <X :size="16" />
            </button>
          </span>
        </header>
        <div class="playlist-panel-body">
          <div
            v-for="(song, index) in player.queue"
            :key="song.id + song.source"
            class="pl-item"
            :class="{ active: index === player.currentIndex }"
            role="button"
            tabindex="0"
            @click="player.playQueueIndex(index)"
            @keydown.enter="player.playQueueIndex(index)"
            @keydown.space.prevent="player.playQueueIndex(index)"
          >
            <span class="pl-cover-wrap">
              <img v-if="song.cover" class="pl-cover" :src="song.cover" :alt="song.name" />
              <span v-else class="pl-cover pl-cover--empty"><ListMusic :size="14" /></span>
              <span v-if="index === player.currentIndex && player.playing" class="pl-playing-icon"><Pause :size="14" fill="currentColor" /></span>
            </span>
            <span class="pl-info"><strong class="pl-name">{{ song.name }}</strong><small class="pl-artist">{{ song.artist || '未知歌手' }}</small></span>
            <button v-if="player.queue.length > 1" class="pl-remove" type="button" aria-label="从播放列表移除" @click.stop="player.removeFromQueue(index)">
              <X :size="14" />
            </button>
          </div>
        </div>
      </aside>
    </transition>
  </footer>
</template>
