<script setup lang="ts">
import { Download, Heart, MoreHorizontal, Pause, Play, Plus, X } from "lucide-vue-next";
import { ref } from "vue";
import { formatDuration } from "@/api/normalizers";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import { usePlayerStore } from "@/stores/player";
import type { Song } from "@/types/music";

const catalog = useCatalogStore();
const library = useLibraryStore();
const player = usePlayerStore();
const mobileActionSong = ref<Song | null>(null);

function playAll() {
  if (catalog.playlistSongs[0]) void player.playSong(catalog.playlistSongs[0], catalog.playlistSongs);
}

function playSong(song: Song) {
  void player.playSong(song, catalog.playlistSongs);
}

function toggleFavorite(event: MouseEvent, song: Song) {
  event.stopPropagation();
  library.toggleFavoriteSong(song);
}

function openMobileActions(event: MouseEvent, song: Song) {
  event.stopPropagation();
  mobileActionSong.value = song;
}

function closeMobileActions() {
  mobileActionSong.value = null;
}

function toggleMobileFavorite() {
  if (!mobileActionSong.value) return;
  library.toggleFavoriteSong(mobileActionSong.value);
}
</script>

<template>
  <div class="playlist-detail-wrap">
    <section v-if="catalog.playlistDetail" class="playlist-detail-header">
      <h3>{{ catalog.playlistDetail.name }}</h3>
    </section>

    <div class="sl search-body">
      <div class="sl-header">
        <div class="sl-header-left">
          <button class="sl-play-all" type="button" @click="playAll"><Play :size="13" fill="currentColor" /> 播放全部</button>
          <span class="sl-count">共 {{ catalog.playlistSongs.length }} 首</span>
        </div>
      </div>
      <div
        v-for="(song, index) in catalog.playlistSongs"
        :key="song.id + song.source"
        class="sl-row"
        :class="{ 'sl-row--active': player.current?.id === song.id && player.current?.source === song.source }"
        role="button"
        tabindex="0"
        @click="playSong(song)"
        @keydown.enter.prevent="playSong(song)"
        @keydown.space.prevent="playSong(song)"
      >
        <span class="sl-idx">
          <Pause v-if="player.current?.id === song.id && player.current?.source === song.source && player.playing" class="sl-playing" :size="14" fill="currentColor" />
          <Play v-else-if="player.current?.id === song.id && player.current?.source === song.source" class="sl-playing" :size="14" fill="currentColor" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span class="sl-cover"><img v-if="song.cover" :src="song.cover" :alt="song.name" /></span>
        <span class="sl-info"><strong class="sl-name">{{ song.name }}</strong><small class="sl-artist">{{ song.artist }} · {{ song.album }}</small></span>
        <span class="sl-trailing hide-m">
          <span class="sl-dur">{{ formatDuration(song.duration) }}</span>
          <span class="sl-btns">
            <button class="sl-btn" :class="{ active: library.isFavoriteSong(song) }" type="button" title="收藏" aria-label="收藏" @click="toggleFavorite($event, song)">
              <Heart :size="15" :fill="library.isFavoriteSong(song) ? 'currentColor' : 'none'" />
            </button>
            <a class="sl-btn" :href="player.downloadUrl(song)" target="_blank" rel="noreferrer" title="下载" aria-label="下载" @click.stop>
              <Download :size="15" />
            </a>
            <button class="sl-btn" type="button" title="添加到歌单" aria-label="添加到歌单" @click.stop>
              <Plus :size="15" />
            </button>
          </span>
        </span>
        <button class="sl-mobile-action-trigger" type="button" aria-label="更多操作" @click="openMobileActions($event, song)">
          <MoreHorizontal :size="18" />
        </button>
      </div>
    </div>

    <p v-if="catalog.loading" class="search-loading">正在加载歌单...</p>
    <p v-if="catalog.error" class="fm-error">{{ catalog.error }}</p>

    <Teleport to="body">
      <div v-if="mobileActionSong" class="song-action-overlay" @click="closeMobileActions">
        <section class="song-action-sheet" role="dialog" aria-modal="true" aria-label="歌曲操作" @click.stop>
          <header class="song-action-head">
            <span class="song-action-cover"><img v-if="mobileActionSong.cover" :src="mobileActionSong.cover" :alt="mobileActionSong.name" /></span>
            <span class="song-action-info">
              <strong>{{ mobileActionSong.name }}</strong>
              <small>{{ mobileActionSong.artist }} 路 {{ mobileActionSong.album }}</small>
            </span>
            <button class="song-action-close" type="button" aria-label="关闭" @click="closeMobileActions"><X :size="18" /></button>
          </header>
          <div class="song-action-list">
            <button class="song-action-item" :class="{ active: library.isFavoriteSong(mobileActionSong) }" type="button" @click="toggleMobileFavorite">
              <Heart :size="18" :fill="library.isFavoriteSong(mobileActionSong) ? 'currentColor' : 'none'" />
              <span>{{ library.isFavoriteSong(mobileActionSong) ? '取消收藏' : '收藏' }}</span>
            </button>
            <a class="song-action-item" :href="player.downloadUrl(mobileActionSong)" target="_blank" rel="noreferrer" @click="closeMobileActions">
              <Download :size="18" />
              <span>下载</span>
            </a>
            <button class="song-action-item" type="button" @click="closeMobileActions">
              <Plus :size="18" />
              <span>添加到歌单</span>
            </button>
          </div>
        </section>
      </div>
    </Teleport>
  </div>
</template>
