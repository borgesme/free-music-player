<script setup lang="ts">
import { ChevronLeft, ChevronRight, Moon, Search, Settings, Sun, ThumbsUp, UserRound, X } from "lucide-vue-next";
import { computed, ref } from "vue";
import { useAppStore } from "@/stores/app";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";

const app = useAppStore();
const catalog = useCatalogStore();
const library = useLibraryStore();
const focused = ref(false);
const dropdownOpen = computed(() => focused.value);
const sidebarToggleActive = computed(() => {
  const isMobile = window.matchMedia("(max-width: 860px)").matches;
  return isMobile ? app.mobileSidebarOpen : app.sidebarCollapsed;
});

function submit() {
  focused.value = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  void catalog.search(catalog.query, catalog.searchType);
}

function clear() {
  catalog.query = "";
}

function searchKeyword(keyword: string) {
  catalog.query = keyword;
  focused.value = false;
  void catalog.search(keyword, "song");
}
</script>

<template>
  <header class="fm-toolbar">
    <div class="fm-toolbar-left">
      <button
        class="fm-toolbar-btn fm-sidebar-toggle"
        :class="{ 'fm-toolbar-btn--active': sidebarToggleActive }"
        type="button"
        aria-label="侧边栏"
        @click="app.toggleNavigationPanel"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
        </svg>
      </button>
      <button class="fm-toolbar-btn fm-nav-btn" type="button" aria-label="返回" disabled><ChevronLeft :size="16" /></button>
      <button class="fm-toolbar-btn fm-nav-btn" type="button" aria-label="前进" disabled><ChevronRight :size="16" /></button>
      <form class="fm-search-wrap" @submit.prevent="submit">
        <div class="fm-search-bar">
          <Search :size="14" />
          <input v-model="catalog.query" placeholder="搜索歌曲、歌手、歌单..." @focus="focused = true" @blur="focused = false" @keydown.enter.prevent="submit" />
          <button v-if="catalog.query" class="fm-search-clear" type="button" aria-label="清空" @click="clear">
            <X :size="11" />
          </button>
        </div>
        <div v-if="dropdownOpen" class="fm-search-dropdown" @mousedown.prevent>
          <section v-if="catalog.query" class="fm-sd-section">
            <button class="fm-sd-item fm-sd-enter-hint" type="submit">
              <Search :size="14" /> 搜索 “{{ catalog.query }}”
            </button>
          </section>
          <section v-if="library.searchHistory.length" class="fm-sd-section">
            <div class="fm-sd-header">
              <span class="fm-sd-title">搜索历史</span>
              <button class="fm-sd-clear" type="button" @click="library.clearSearchHistory">清空</button>
            </div>
            <button v-for="item in library.searchHistory" :key="item" class="fm-sd-item" type="button" @click="searchKeyword(item)">
              {{ item }}
              <span class="fm-sd-item-del" @click.stop="library.removeSearchHistory(item)"><X :size="11" /></span>
            </button>
          </section>
          <section v-if="catalog.hotKeywords.length" class="fm-sd-section">
            <div class="fm-sd-title">热门搜索</div>
            <div class="fm-sd-hot-list">
              <button v-for="(item, index) in catalog.hotKeywords.slice(0, 10)" :key="item" class="fm-sd-hot-item" type="button" @click="searchKeyword(item)">
                <span class="fm-sd-hot-rank" :class="{ top: index < 3 }">{{ index + 1 }}</span>
                <span class="fm-sd-hot-text">{{ item }}</span>
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>

    <div class="fm-toolbar-right">
      <button class="fm-toolbar-btn" type="button" title="推荐歌单" aria-label="推荐歌单"><ThumbsUp :size="16" :stroke-width="1.8" /></button>
      <button class="fm-toolbar-btn" type="button" title="设置" aria-label="设置" @click="app.showScene('settings')"><Settings :size="16" :stroke-width="1.8" /></button>
      <button class="fm-toolbar-btn" type="button" title="切换主题" aria-label="切换主题" @click="app.toggleTheme">
        <component :is="app.theme === 'dark' ? Sun : Moon" :size="16" :stroke-width="1.8" />
      </button>
      <button class="fm-toolbar-btn" type="button" title="登录/注册" aria-label="登录/注册" @click="app.openLoginDialog"><UserRound :size="16" /></button>
    </div>
  </header>
</template>
