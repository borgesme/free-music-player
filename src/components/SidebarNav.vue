<script setup lang="ts">
import { Clock3, Crosshair, Heart, Music, Plus, Settings, Star, Trophy } from "lucide-vue-next";
import { useAppStore } from "@/stores/app";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import type { AppScene } from "@/stores/app";

const app = useAppStore();
const catalog = useCatalogStore();
const library = useLibraryStore();

const navItems = [
  { id: "home", label: "发现", icon: Crosshair },
  { id: "recommend", label: "推荐", icon: Star },
  { id: "rank", label: "排行榜", icon: Trophy },
  { id: "recent", label: "最近播放", icon: Clock3 },
  { id: "local", label: "本地音乐", icon: Music },
  { id: "favorite", label: "我喜欢的音乐", icon: Heart, heart: true },
];

function select(id: string) {
  app.showScene(id as AppScene);
}

function createPlaylist() {
  const name = window.prompt("输入歌单名称");
  if (name) library.createPlaylist(name);
}
</script>

<template>
  <aside class="fm-sidebar">
    <nav class="fm-sidebar-section">
      <div
        v-for="item in navItems"
        :key="item.id"
        class="fm-sidebar-item"
        :class="{ active: app.activeScene === item.id || (app.activeScene === 'home' && item.id === 'home') }"
        @click="select(item.id)"
      >
        <component :is="item.icon" class="fm-sidebar-icon" :class="{ 'fm-sidebar-icon--heart': item.heart }" :size="16" />
        <span class="fm-sidebar-text">{{ item.label }}</span>
      </div>
    </nav>

    <section class="fm-sidebar-section fm-sidebar-playlist-section">
      <div class="fm-sidebar-section-header">
        <span class="fm-sidebar-label">创建的歌单</span>
        <span class="fm-sidebar-section-actions">
          <button class="fm-sidebar-action-btn" type="button" title="管理创建的歌单" aria-label="管理创建的歌单"><Settings :size="13" /></button>
          <button class="fm-sidebar-action-btn" type="button" title="新建歌单" aria-label="新建歌单" @click="createPlaylist"><Plus :size="13" /></button>
        </span>
      </div>
      <div class="fm-sidebar-playlist-list">
        <button v-for="playlist in library.createdPlaylists" :key="playlist.id" class="fm-sidebar-playlist-item" type="button">
          <Music class="fm-sidebar-playlist-cover" :size="16" />
          <span class="fm-sidebar-playlist-name">{{ playlist.name }}</span>
          <span class="fm-sidebar-playlist-count">{{ playlist.track_count || 0 }}</span>
        </button>
      </div>
    </section>

    <section class="fm-sidebar-section fm-sidebar-saved-section">
      <div class="fm-sidebar-section-header">
        <span class="fm-sidebar-label">收藏的歌单</span>
        <span class="fm-sidebar-section-actions">
          <button class="fm-sidebar-action-btn" type="button" title="管理收藏的歌单" aria-label="管理收藏的歌单"><Settings :size="13" /></button>
          <button class="fm-sidebar-action-btn" type="button" title="添加歌单" aria-label="添加歌单"><Plus :size="13" /></button>
        </span>
      </div>
      <div class="fm-sidebar-playlist-list">
        <button
          v-for="playlist in library.savedPlaylists"
          :key="playlist.id + playlist.source"
          class="fm-sidebar-playlist-item"
          type="button"
          @click="catalog.openPlaylist(playlist)"
        >
          <img v-if="playlist.cover" class="fm-sidebar-playlist-cover" :src="playlist.cover" :alt="playlist.name" />
          <Music v-else class="fm-sidebar-playlist-cover" :size="16" />
          <span class="fm-sidebar-playlist-name">{{ playlist.name }}</span>
          <span class="fm-sidebar-playlist-count">{{ playlist.track_count || playlist.total || 0 }}</span>
        </button>
      </div>
    </section>
  </aside>
</template>
