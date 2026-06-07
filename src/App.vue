<script setup lang="ts">
import { onMounted } from "vue";
import PlayerBar from "@/components/PlayerBar.vue";
import SidebarNav from "@/components/SidebarNav.vue";
import TopToolbar from "@/components/TopToolbar.vue";
import HomePanel from "@/components/HomePanel.vue";
import LibraryPanel from "@/components/LibraryPanel.vue";
import SearchPanel from "@/components/SearchPanel.vue";
import PlaylistDetail from "@/components/PlaylistDetail.vue";
import SettingsPanel from "@/components/SettingsPanel.vue";
import LoginDialog from "@/components/LoginDialog.vue";
import FullPlayer from "@/components/FullPlayer.vue";
import LyricsPanel from "@/components/LyricsPanel.vue";
import { useAppStore } from "@/stores/app";
import { useCatalogStore } from "@/stores/catalog";
import { usePlayerStore } from "@/stores/player";

const app = useAppStore();
const catalog = useCatalogStore();
const player = usePlayerStore();

onMounted(() => {
  void catalog.bootstrap();
});
</script>

<template>
  <main class="music-app music-app--standalone" :class="{ 'has-player': player.current, 'sidebar-collapsed': app.sidebarCollapsed, 'mobile-sidebar-open': app.mobileSidebarOpen }">
    <div class="fm-body">
      <button v-if="app.mobileSidebarOpen" class="fm-sidebar-overlay" type="button" aria-label="关闭侧边栏" @click="app.closeMobileSidebar" />
      <SidebarNav v-if="!app.sidebarCollapsed || app.mobileSidebarOpen" />
      <section class="fm-main">
        <TopToolbar />
        <div class="fm-content">
          <HomePanel v-if="app.activeScene === 'home'" />
          <SearchPanel v-else-if="app.activeScene === 'search'" />
          <PlaylistDetail v-else-if="app.activeScene === 'playlist'" />
          <SettingsPanel v-else-if="app.activeScene === 'settings'" />
          <LibraryPanel v-else-if="['favorite', 'recent', 'rank', 'local', 'recommend'].includes(app.activeScene)" />
          <HomePanel v-else />
        </div>
      </section>
    </div>
    <LyricsPanel v-if="player.current" />
    <PlayerBar v-if="player.current" />
    <FullPlayer />
    <LoginDialog />
  </main>
</template>
