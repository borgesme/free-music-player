<script setup lang="ts">
import { Disc3, Download, Heart, List, ListMusic, Mic2, Pause, Play, Plus } from "lucide-vue-next";
import { formatDuration } from "@/api/normalizers";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import { usePlayerStore } from "@/stores/player";
import type { Album, Artist, Playlist, SearchType, Song } from "@/types/music";

const catalog = useCatalogStore();
const library = useLibraryStore();
const player = usePlayerStore();
const types = [
  { id: "song", label: "单曲", icon: ListMusic },
  { id: "album", label: "专辑", icon: Disc3 },
  { id: "artist", label: "歌手", icon: Mic2 },
  { id: "playlist", label: "歌单", icon: List },
];

const sourceTabs = [
  { id: "all", label: "全部", countKey: "all" },
  { id: "netease", label: "N", countKey: "netease" },
  { id: "kuwo", label: "K", countKey: "kuwo" },
] as const;

function switchType(type: SearchType) {
  void catalog.search(catalog.query, type);
}

function playSong(song: Song) {
  void player.playSong(song);
}

function playAll() {
  if (catalog.filteredSongs[0]) void player.playSong(catalog.filteredSongs[0], catalog.filteredSongs);
}

function openPlaylist(playlist: Playlist) {
  void catalog.openPlaylist(playlist);
}

function savePlaylist(event: MouseEvent, playlist: Playlist) {
  event.stopPropagation();
  library.savePlaylist(playlist);
}

function toggleFavorite(event: MouseEvent, song: Song) {
  event.stopPropagation();
  library.toggleFavoriteSong(song);
}

function sourceCount(key: "all" | "kuwo" | "netease") {
  return catalog.sourceCounts[key] || 0;
}

function totalLabel() {
  if (catalog.searchType === "playlist") return `找到 ${catalog.filteredPlaylists.length} 个歌单`;
  if (catalog.searchType === "album") return `找到 ${catalog.filteredAlbums.length} 张专辑`;
  if (catalog.searchType === "artist") return `找到 ${catalog.filteredArtists.length} 位歌手`;
  return `找到 ${catalog.filteredSongs.length} 首歌曲`;
}

function albumCover(album: Album) {
  return album.cover || "";
}

function artistCover(artist: Artist) {
  return artist.pic || "";
}
</script>

<template>
  <div class="search-panel">
    <div class="search-type-tabs">
      <button
        v-for="item in types"
        :key="item.id"
        class="search-type-tab"
        :class="{ active: catalog.searchType === item.id }"
        type="button"
        @click="switchType(item.id as SearchType)"
      >
        <component :is="item.icon" :size="13" />
        {{ item.label }}
      </button>
    </div>

    <div class="search-source-bar">
      <span class="search-result-info">{{ totalLabel() }}</span>
      <button
        v-for="item in sourceTabs"
        :key="item.id"
        class="source-tab"
        :class="{ active: catalog.sourceFilter === item.id }"
        type="button"
        @click="catalog.sourceFilter = item.id"
      >
        {{ item.label }} <span v-if="item.id !== 'all'">{{ sourceCount(item.countKey) }}</span>
      </button>
    </div>

    <div v-if="catalog.loading" class="search-loading"><Disc3 class="spinning" :size="22" /> 正在搜索...</div>

    <template v-else-if="catalog.searchType === 'playlist'">
      <div class="search-body search-card-grid">
        <button
          v-for="playlist in catalog.filteredPlaylists"
          :key="playlist.id + playlist.source"
          class="search-pl-card"
          type="button"
          @click="openPlaylist(playlist)"
        >
          <img v-if="playlist.cover" class="search-pl-cover" :src="playlist.cover" :alt="playlist.name" />
          <span v-else class="search-pl-cover search-pl-cover-ph"><ListMusic :size="24" /></span>
          <span class="search-pl-fav" :class="{ active: library.isSavedPlaylist(playlist) }" @click="savePlaylist($event, playlist)"><Heart :size="14" fill="currentColor" /></span>
          <strong>{{ playlist.name }}</strong>
          <small>{{ playlist.track_count || playlist.total || 0 }} 首</small>
        </button>
      </div>
    </template>

    <template v-else-if="catalog.searchType === 'album'">
      <div class="search-body search-card-grid">
        <button v-for="album in catalog.filteredAlbums" :key="album.id + album.name" class="search-pl-card" type="button">
          <img v-if="albumCover(album)" class="search-pl-cover" :src="albumCover(album)" :alt="album.name" />
          <span v-else class="search-pl-cover search-pl-cover-ph"><Disc3 :size="24" /></span>
          <strong>{{ album.name }}</strong>
          <small>{{ album.artist || album.source || '未知歌手' }} · {{ album.songCount || 0 }} 首</small>
        </button>
      </div>
    </template>

    <template v-else-if="catalog.searchType === 'artist'">
      <div class="search-body search-card-grid search-artist-grid">
        <button v-for="artist in catalog.filteredArtists" :key="artist.id + artist.name" class="search-pl-card search-artist-card" type="button">
          <img v-if="artistCover(artist)" class="search-pl-cover search-artist-avatar" :src="artistCover(artist)" :alt="artist.name" />
          <span v-else class="search-pl-cover search-pl-cover-ph search-artist-avatar"><Mic2 :size="24" /></span>
          <strong>{{ artist.name }}</strong>
          <small>{{ artist.songCount || 0 }} 首 · {{ artist.source || 'kuwo' }}</small>
        </button>
      </div>
    </template>

    <template v-else>
      <div class="sl-header search-action-row">
        <div class="sl-header-left">
          <button class="sl-play-all" type="button" :disabled="!catalog.filteredSongs.length" @click="playAll"><Play :size="13" fill="currentColor" /> 播放全部</button>
          <span class="sl-count">共 {{ catalog.filteredSongs.length }} 首</span>
        </div>
      </div>
      <div class="sl search-body">
        <div class="sl-header">
          <span></span>
        </div>
        <button
          v-for="(song, index) in catalog.filteredSongs"
          :key="song.id + song.source"
          class="sl-row"
          :class="{ 'sl-row--active': player.current?.id === song.id && player.current?.source === song.source }"
          type="button"
          @click="playSong(song)"
        >
          <span class="sl-idx">
            <Pause v-if="player.current?.id === song.id && player.current?.source === song.source && player.playing" class="sl-playing" :size="14" fill="currentColor" />
            <Play v-else-if="player.current?.id === song.id && player.current?.source === song.source" class="sl-playing" :size="14" fill="currentColor" />
            <template v-else>{{ index + 1 }}</template>
          </span>
          <span class="sl-title-cell">
            <span class="sl-cover"><img v-if="song.cover" :src="song.cover" :alt="song.name" /></span>
            <span class="sl-info"><strong class="sl-name">{{ song.name }}</strong><small class="sl-artist">{{ song.artist }} · {{ song.album }}</small></span>
          </span>
          <span class="sl-dur sl-actions">
            <button class="sl-icon-btn" :class="{ active: library.isFavoriteSong(song) }" type="button" aria-label="收藏" @click="toggleFavorite($event, song)">
              <Heart :size="14" fill="currentColor" />
            </button>
            <a class="sl-icon-btn" :href="player.downloadUrl(song)" target="_blank" rel="noreferrer" aria-label="下载" @click.stop>
              <Download :size="14" />
            </a>
            <button class="sl-icon-btn" type="button" aria-label="添加" @click.stop><Plus :size="14" /></button>
            {{ formatDuration(song.duration) }}
          </span>
        </button>
      </div>
    </template>

    <p v-if="catalog.error" class="fm-error">{{ catalog.error }}</p>
  </div>
</template>
