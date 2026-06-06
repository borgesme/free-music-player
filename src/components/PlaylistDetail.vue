<script setup lang="ts">
import { Download, Heart, Pause, Play, Plus } from "lucide-vue-next";
import { formatDuration } from "@/api/normalizers";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import { usePlayerStore } from "@/stores/player";
import type { Song } from "@/types/music";

const catalog = useCatalogStore();
const library = useLibraryStore();
const player = usePlayerStore();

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
      </div>
    </div>

    <p v-if="catalog.loading" class="search-loading">正在加载歌单...</p>
    <p v-if="catalog.error" class="fm-error">{{ catalog.error }}</p>
  </div>
</template>
