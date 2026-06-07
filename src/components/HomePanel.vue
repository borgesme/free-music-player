<script setup lang="ts">
import { ChevronDown, ChevronLeft, ChevronRight, Play, Radio } from "lucide-vue-next";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { formatCount } from "@/api/normalizers";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import { usePlayerStore } from "@/stores/player";
import type { Playlist } from "@/types/music";

const catalog = useCatalogStore();
const library = useLibraryStore();
const player = usePlayerStore();
const categories = ["精选", "抖音", "经典", "情歌", "BGM", "演唱会", "游戏", "歌手"];
const categoryTagIds: Record<string, string> = {
  精选: "",
  抖音: "140",
  经典: "211",
};
const tagGroups = [
  { name: "默认", tags: [{ id: "", name: "精选" }] },
  { name: "主题", tags: ["抖音", "经典", "情歌", "BGM", "演唱会", "游戏", "怀旧", "合唱", "网络", "儿童", "ACG", "影视", "网红", "春节", "翻唱", "轻音助眠"] },
  { name: "心情", tags: ["伤感", "解压", "励志", "开心", "甜蜜", "兴奋", "安静", "思念"] },
  { name: "场景", tags: ["开车", "运动", "睡眠", "跳舞", "学习", "清晨", "KTV", "店铺专用", "校园", "旅行", "工作", "广场舞", "通勤", "宅家", "Citywalk", "露营"] },
  { name: "年代", tags: ["70后", "80后", "90后", "00后"] },
  { name: "曲风流派", tags: ["流行", "DJ", "古风", "佛乐", "轻音乐", "纯音乐", "电子", "喊麦", "3D", "器乐", "摇滚", "民歌", "民谣", "古典", "嘻哈", "乡村", "爵士", "R&B"] },
  { name: "语言", tags: ["华语", "欧美", "韩语", "粤语", "日语", "小语种"] },
];
const activeCategory = ref("精选");
const activeOrder = ref("最新");
const activeHeroIndex = ref(0);
const carouselPaused = ref(false);
const moreOpen = ref(false);
const loadMoreTriggerRef = ref<HTMLElement | null>(null);
const heroCards = computed(() => catalog.recommendPlaylists.slice(0, 8));
const discoveryPlaylists = computed(() => catalog.homePlaylists);
const moreCategories = computed(() => tagGroups.map((group) => ({
  name: group.name,
  tags: group.tags.map((tag) => (typeof tag === "string" ? resolveTag(tag) : tag)),
})));
let heroTimer: ReturnType<typeof window.setInterval> | undefined;
let loadMoreObserver: IntersectionObserver | undefined;
let contentScroller: Element | null = null;

function openPlaylist(playlist: Playlist) {
  void catalog.openPlaylist(playlist);
}

function toggleSavedPlaylist(event: Event, playlist: Playlist) {
  event.stopPropagation();
  if (library.isSavedPlaylist(playlist)) library.removeSavedPlaylist(playlist);
  else library.savePlaylist(playlist);
}

function copyPlaylistId(event: Event, playlist: Playlist) {
  event.stopPropagation();
  void navigator.clipboard?.writeText(playlist.id);
}

async function playPlaylist(event: Event, playlist: Playlist) {
  event.stopPropagation();
  const songs = await catalog.loadPlaylistSongs(playlist);
  if (songs[0]) await player.playSong(songs[0], songs);
}

function selectCategory(name: string) {
  activeCategory.value = name;
  moreOpen.value = false;
  const tag = catalog.playlistTags.find((item) => item.name.includes(name));
  void catalog.loadPlaylistsByTag(categoryTagIds[name] ?? tag?.id ?? "", activeOrder.value === "最新" ? "new" : "hot");
}

function selectTag(id: string, name: string) {
  activeCategory.value = name;
  moreOpen.value = false;
  void catalog.loadPlaylistsByTag(id, activeOrder.value === "最新" ? "new" : "hot");
}

function resolveTag(name: string) {
  const matched = catalog.playlistTags.find((item) => item.name.includes(name));
  return { id: categoryTagIds[name] ?? matched?.id ?? name, name };
}

function selectOrder(order: string) {
  activeOrder.value = order;
  const tag = catalog.playlistTags.find((item) => item.name.includes(activeCategory.value));
  void catalog.loadPlaylistsByTag(categoryTagIds[activeCategory.value] ?? tag?.id ?? "", order === "最新" ? "new" : "hot");
}

function heroClass(index: number) {
  const total = heroCards.value.length || 1;
  const delta = (index - activeHeroIndex.value + total) % total;
  if (delta === 0) return "is-active";
  if (delta === 1) return "is-next";
  if (delta === total - 1) return "is-prev";
  if (delta === 2) return "is-far-next";
  if (delta === total - 2) return "is-far-prev";
  return "is-far-prev is-far-next";
}

function nextHero() {
  activeHeroIndex.value = (activeHeroIndex.value + 1) % (heroCards.value.length || 1);
}

function prevHero() {
  const total = heroCards.value.length || 1;
  activeHeroIndex.value = (activeHeroIndex.value - 1 + total) % total;
}

function pauseHeroAuto() {
  carouselPaused.value = true;
}

function resumeHeroAuto() {
  carouselPaused.value = false;
}


function restartHeroAuto() {
  window.clearInterval(heroTimer);
  if (heroCards.value.length <= 1) {
    heroTimer = undefined;
    return;
  }
  heroTimer = window.setInterval(() => {
    if (!carouselPaused.value) nextHero();
  }, 4000);
}

function loadMoreIfNeeded() {
  if (catalog.loading || catalog.homePlaylistsLoadingMore || !catalog.homePlaylistsHasMore) return;
  const trigger = loadMoreTriggerRef.value;
  const scroller = contentScroller ?? document.querySelector(".fm-content");
  if (!trigger || !scroller) return;
  const triggerRect = trigger.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  if (triggerRect.top <= scrollerRect.bottom + 120) void catalog.loadMoreHomePlaylists();
}

watch(
  () => heroCards.value.length,
  (length) => {
    if (activeHeroIndex.value >= length) activeHeroIndex.value = 0;
    restartHeroAuto();
  },
  { immediate: true },
);

watch(
  () => [catalog.loading, catalog.homePlaylists.length, catalog.homePlaylistsHasMore],
  () => {
    if (!catalog.loading) window.requestAnimationFrame(loadMoreIfNeeded);
  },
);

onBeforeUnmount(() => window.clearInterval(heroTimer));

onMounted(() => {
  contentScroller = document.querySelector(".fm-content");
  loadMoreObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) loadMoreIfNeeded();
    },
    { root: contentScroller, rootMargin: "120px 0px", threshold: 0 },
  );
  if (loadMoreTriggerRef.value) loadMoreObserver.observe(loadMoreTriggerRef.value);
  contentScroller?.addEventListener("scroll", loadMoreIfNeeded, { passive: true });
  window.requestAnimationFrame(loadMoreIfNeeded);
});

onBeforeUnmount(() => {
  loadMoreObserver?.disconnect();
  contentScroller?.removeEventListener("scroll", loadMoreIfNeeded);
});

</script>

<template>
  <div class="fm-page home-page">
    <section class="music-carousel" aria-label="推荐榜单轮播">
      <div
        class="music-carousel-viewport"
        @mouseenter="pauseHeroAuto"
        @mouseleave="resumeHeroAuto"
        @focusin="pauseHeroAuto"
        @focusout="resumeHeroAuto"
      >
        <article
          v-for="(card, index) in heroCards"
          :key="card.id + card.source"
          class="music-carousel-card"
          :class="heroClass(index)"
          @click="openPlaylist(card)"
        >
          <div class="carousel-card-inner">
            <img v-if="card.cover" class="carousel-card-cover" :src="card.cover" :alt="card.name" />
            <div v-else class="carousel-card-cover carousel-card-placeholder"><Radio :size="30" /></div>
            <button class="carousel-action-btn carousel-btn-tl" type="button" aria-label="收藏" @click.stop>♡</button>
            <span class="carousel-play-count"><Play :size="10" fill="currentColor" /> {{ formatCount(card.play_count) }}</span>
            <button class="carousel-action-btn carousel-btn-card-br" type="button" aria-label="播放歌单" @click="playPlaylist($event, card)"><Play :size="16" fill="currentColor" /></button>
            <div class="carousel-card-info">
              <div class="carousel-card-user">
                <span class="carousel-user-label">推荐人</span>
                <span class="carousel-user-main">
                  <img
                    v-if="card.recommender_avatar"
                    class="carousel-user-avatar"
                    :src="card.recommender_avatar"
                    :alt="card.recommender_name || '推荐人'"
                  />
                  <span v-else class="carousel-user-avatar">{{ (card.recommender_name || card.creator || '一').slice(0, 1) }}</span>
                  <span>
                    <strong class="carousel-user-name">{{ card.recommender_name || card.creator || '一只小绵羊' }}</strong>
                    <small class="carousel-user-bio">简介：{{ card.recommender_bio || '此项目仅学习使用,切勿商用' }}</small>
                  </span>
                </span>
              </div>
              <h3 class="carousel-card-title">{{ card.name }}</h3>
              <p class="carousel-card-sub">{{ card.description || '精选超好听歌单' }}</p>
            </div>
          </div>
          <div class="carousel-card-reflect"><img v-if="card.cover" :src="card.cover" :alt="card.name" /></div>
        </article>
        <button class="carousel-arrow carousel-arrow--left" type="button" aria-label="上一张" @click="prevHero">
          <ChevronLeft :size="18" />
        </button>
        <button class="carousel-arrow carousel-arrow--right" type="button" aria-label="下一张" @click="nextHero">
          <ChevronRight :size="18" />
        </button>
      </div>
      <div class="carousel-dots">
        <button
          v-for="(_, index) in heroCards"
          :key="index"
          class="carousel-dot"
          :class="{ active: index === activeHeroIndex }"
          type="button"
          :aria-label="`切换到第 ${index + 1} 张`"
          @click="activeHeroIndex = index"
        ></button>
      </div>
    </section>

    <section class="tag-bar" aria-label="歌单分类">
      <button
        v-for="category in categories"
        :key="category"
        class="tag-btn"
        :class="{ active: activeCategory === category }"
        type="button"
        @click="selectCategory(category)"
      >
        {{ category }}
      </button>
      <span class="tag-more-wrap">
        <button class="tag-btn tag-more" :class="{ active: moreOpen }" type="button" @click="moreOpen = !moreOpen">
          <ChevronDown class="tag-more-icon" :class="{ open: moreOpen }" :size="12" />更多
        </button>
      </span>
    </section>

    <section class="sub-tag-bar" aria-label="排序">
      <button class="sub-tag" :class="{ active: activeOrder === '最新' }" type="button" @click="selectOrder('最新')">最新</button>
      <button class="sub-tag" :class="{ active: activeOrder === '最热' }" type="button" @click="selectOrder('最热')">最热</button>
    </section>

    <section v-if="moreOpen" class="tag-panel" aria-label="更多歌单分类">
      <div v-for="group in moreCategories" :key="group.name" class="tag-group">
        <span class="tag-group-label">{{ group.name }}</span>
        <span class="tag-group-tags">
          <button
            v-for="tag in group.tags"
            :key="group.name + tag.name"
            class="tag-btn-sm"
            :class="{ active: activeCategory === tag.name }"
            type="button"
            @click="selectTag(tag.id, tag.name)"
          >
            {{ tag.name }}
          </button>
        </span>
      </div>
    </section>

    <section class="pl-grid" aria-label="精选歌单">
      <div
        v-for="playlist in discoveryPlaylists"
        :key="playlist.id + playlist.source"
        class="playlist-card"
        @click="openPlaylist(playlist)"
      >
        <div class="card-cover">
          <img v-if="playlist.cover" :src="playlist.cover" :alt="playlist.name" />
          <Radio v-else :size="24" />
          <span class="play-count"><Play :size="10" fill="currentColor" /> {{ formatCount(playlist.play_count) }}</span>
          <button class="fav-btn" :class="{ active: library.isSavedPlaylist(playlist) }" type="button" aria-label="收藏歌单" @click="toggleSavedPlaylist($event, playlist)">
            <svg width="14" height="14" viewBox="0 0 24 24" :fill="library.isSavedPlaylist(playlist) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
          <button class="copy-id-btn" type="button" title="复制歌单ID" aria-label="复制歌单ID" @click="copyPlaylistId($event, playlist)">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </button>
          <button class="card-play" type="button" aria-label="播放歌单" @click="playPlaylist($event, playlist)"><Play :size="14" fill="currentColor" /></button>
        </div>
        <div class="card-meta">
          <div class="card-title" :title="playlist.name">{{ playlist.name }}</div>
          <div class="card-info">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span class="card-author">{{ playlist.creator || playlist.uname || '热门音乐' }}</span>
            <span class="card-count">{{ playlist.track_count || playlist.total || 0 }} 首</span>
          </div>
        </div>
      </div>
    </section>

    <div
      ref="loadMoreTriggerRef"
      class="pl-load-more"
      :class="{ visible: catalog.homePlaylistsLoadingMore }"
      aria-hidden="true"
    >
      <span v-if="catalog.homePlaylistsLoadingMore" class="pl-load-spinner"></span>
    </div>

    <p v-if="catalog.error" class="fm-error">{{ catalog.error }}</p>
  </div>
</template>
