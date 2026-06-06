<script setup lang="ts">
import { ArrowLeft, Clock3, Heart, Music, Music2, Play, Settings, Trash2, Trophy, User } from "lucide-vue-next";
import { computed, onMounted, ref, watch } from "vue";
import { freeMusicApi } from "@/api/freemusic";
import { formatDuration } from "@/api/normalizers";
import { normalizeSong } from "@/api/normalizers";
import { useAppStore } from "@/stores/app";
import { useCatalogStore } from "@/stores/catalog";
import { useLibraryStore } from "@/stores/library";
import { usePlayerStore } from "@/stores/player";
import type { KuwoToplistItem, Song } from "@/types/music";

const app = useAppStore();
const catalog = useCatalogStore();
const library = useLibraryStore();
const player = usePlayerStore();

const scene = computed(() => app.activeScene);
const recommendLoading = ref(false);
const recommendError = ref("");
const rankSongs = ref<Song[]>([]);
const rankTitle = ref("");
const rankLoading = ref(false);
const rankError = ref("");

const songs = computed(() => {
  if (scene.value === "favorite") return library.favoriteSongs;
  if (scene.value === "recent") return library.recentSongs;
  return [];
});

const currentRankGroups = computed(() => catalog.rankGroups.slice(1).filter((group) => group.list?.length));
const recommendSong = computed(() => player.current);
const isCurrentFavorite = computed(() => player.isFavorite(recommendSong.value));

watch(scene, (value) => {
  if (value === "recommend") void loadRecommendation();
  if (value === "rank") void catalog.loadRankings();
}, { immediate: true });

onMounted(() => {
  if (scene.value === "rank") void catalog.loadRankings();
});

async function loadRecommendation() {
  if (recommendLoading.value || player.current) return;
  recommendLoading.value = true;
  recommendError.value = "";
  try {
    const data = await freeMusicApi.personalFM();
    const nextSong = (data.songs ?? []).map(normalizeSong)[0];
    if (nextSong) await player.playSong(nextSong, [nextSong], { recordRecent: false });
  } catch (reason) {
    recommendError.value = reason instanceof Error ? reason.message : "推荐歌曲加载失败";
  } finally {
    recommendLoading.value = false;
  }
}

async function openRank(item: KuwoToplistItem) {
  rankTitle.value = item.name;
  rankSongs.value = [];
  rankError.value = "";
  rankLoading.value = true;
  try {
    rankSongs.value = await catalog.loadRankingSongs(item);
  } catch (reason) {
    rankError.value = reason instanceof Error ? reason.message : "榜单加载失败";
  } finally {
    rankLoading.value = false;
  }
}

function playSong(song: Song, list = songs.value) {
  void player.playSong(song, list);
}

function playRankSong(song: Song) {
  void player.playSong(song, rankSongs.value);
}

function playRankAll() {
  if (rankSongs.value[0]) void player.playSong(rankSongs.value[0], rankSongs.value);
}

function closeRank() {
  rankSongs.value = [];
  rankTitle.value = "";
  rankError.value = "";
}
</script>

<template>
  <div v-if="scene === 'recommend'" class="fm-recommend-view">
    <div v-if="recommendLoading" class="fm-left-loading"><span class="fm-spinner" /> 正在获取推荐</div>
    <section v-else-if="recommendSong" class="fm-recommend-player">
      <div class="fm-recommend-cover-col">
        <img v-if="recommendSong.cover" class="fm-recommend-cover" :src="recommendSong.cover" :alt="recommendSong.name" />
        <div v-else class="fm-recommend-cover fm-recommend-cover--empty"><Music2 :size="82" /></div>
        <div class="fm-recommend-meta">
          <div class="fm-recommend-title-row">
            <strong>{{ recommendSong.name }}</strong>
            <button class="fm-recommend-fav" :class="{ active: isCurrentFavorite }" type="button" @click="player.toggleFavorite">
              <Heart :size="21" :fill="isCurrentFavorite ? 'currentColor' : 'none'" />
            </button>
          </div>
          <span><User :size="14" /> {{ recommendSong.artist }}</span>
        </div>
      </div>
      <div class="fm-recommend-lyrics">
        <p v-for="line in player.lyrics.slice(0, 14)" :key="line.time + line.text" :class="{ active: line.text === player.currentLyric }">
          {{ line.text }}
        </p>
        <p v-if="!player.lyrics.length" class="fm-recommend-lyric-empty">播放后加载同步歌词</p>
      </div>
    </section>
    <section v-else class="fm-left-empty">
      <Music2 :size="48" />
      <p>{{ recommendError || "暂无推荐歌曲" }}</p>
      <button class="fm-empty-action" type="button" @click="loadRecommendation">重新推荐</button>
    </section>
  </div>

  <div v-else-if="scene === 'rank'" class="fm-toplist-view">
    <section v-if="rankTitle" class="fm-rank-detail">
      <div class="fm-rank-detail-head">
        <button type="button" class="fm-rank-back" @click="closeRank"><ArrowLeft :size="18" /></button>
        <h2>{{ rankTitle }}</h2>
        <button class="fm-primary-btn" type="button" @click="playRankAll"><Play :size="14" fill="currentColor" /> 播放全部</button>
      </div>
      <div v-if="rankLoading" class="fm-left-loading"><span class="fm-spinner" /> 正在加载榜单</div>
      <div v-else-if="rankError" class="fm-left-error">{{ rankError }}</div>
      <div v-else class="sl">
        <button v-for="(song, index) in rankSongs" :key="song.id + song.source" class="sl-row" type="button" @click="playRankSong(song)">
          <span class="sl-idx">{{ index + 1 }}</span>
          <span class="sl-title-cell">
            <span class="sl-cover"><img v-if="song.cover" :src="song.cover" :alt="song.name" /></span>
            <span class="sl-info"><strong>{{ song.name }}</strong><small>{{ song.artist }}</small></span>
          </span>
          <span class="sl-album hide-m">{{ song.album }}</span>
          <span class="sl-source hide-m">{{ song.source }}</span>
          <span class="sl-dur">{{ formatDuration(song.duration) }}</span>
        </button>
      </div>
    </section>

    <section v-else>
      <header class="fm-toplist-head">
        <h2><Trophy :size="22" /> 排行榜</h2>
        <div class="fm-toplist-tabs"><button class="active" type="button">小酷</button><button type="button">小易</button></div>
      </header>
      <div v-if="catalog.rankLoading" class="fm-left-loading"><span class="fm-spinner" /> 正在加载榜单</div>
      <div v-else-if="catalog.rankError" class="fm-left-error">{{ catalog.rankError }}</div>
      <div v-else class="fm-toplist-body">
        <section v-if="catalog.rankOfficialItems.length" class="fm-toplist-section">
          <h3>官方</h3>
          <div class="fm-official-grid">
            <button v-for="item in catalog.rankOfficialItems" :key="item.sourceid" class="fm-official-card" type="button" @click="openRank(item)">
              <img v-if="item.cover" :src="item.cover" :alt="item.name" />
              <div class="fm-official-info">
                <strong>{{ item.name }}</strong>
                <span>{{ item.pub }}</span>
                <ol>
                  <li v-for="(song, index) in item.songs.slice(0, 3)" :key="song.id + song.source">
                    <span>{{ index + 1 }}</span> {{ song.name }} <em>- {{ song.artist }}</em>
                  </li>
                </ol>
              </div>
            </button>
          </div>
        </section>
        <section v-for="group in currentRankGroups" :key="group.name" class="fm-toplist-section">
          <h3>{{ group.name }}</h3>
          <div class="fm-cover-grid">
            <button v-for="item in group.list" :key="item.sourceid" class="fm-cover-card" type="button" @click="openRank(item)">
              <img v-if="item.pic || item.cover" :src="item.pic || item.cover" :alt="item.name" />
              <span v-else class="fm-cover-ph"><Trophy :size="28" /></span>
              <strong>{{ item.name }}</strong>
            </button>
          </div>
        </section>
      </div>
    </section>
  </div>

  <div v-else-if="scene === 'local'" class="fm-local-view">
    <header class="fm-local-head">
      <div>
        <h2><Music :size="21" /> 本地音乐</h2>
        <p>选择并保存网盘/挂载目录，直接播放目录中的音乐文件，同时自动补全封面、歌手与歌词。</p>
      </div>
      <div class="fm-local-actions">
        <button type="button">选择目录</button>
        <button type="button" aria-label="本地音乐设置"><Settings :size="16" /></button>
      </div>
    </header>
    <div class="fm-local-token">未提供认证令牌</div>
    <section class="fm-local-empty">
      <span class="fm-local-empty-mark" aria-hidden="true"></span>
      <strong>还没有保存任何挂载目录</strong>
      <p>先选择一个已挂载目录，目录中的音频文件会自动出现在这里。</p>
      <button type="button">选择目录</button>
    </section>
  </div>

  <div v-else class="fm-simple-list-view" :class="`fm-simple-list-view--${scene}`">
    <header class="fm-simple-head">
      <h2 v-if="scene === 'recent'"><Clock3 :size="18" /> 最近播放</h2>
      <h2 v-else><Heart :size="18" :fill="scene === 'favorite' ? '#ff3b30' : 'none'" /> 我喜欢的音乐</h2>
      <button v-if="scene === 'recent' && songs.length" class="fm-clear-btn" type="button"><Trash2 :size="14" /> 清空</button>
    </header>

    <div v-if="songs.length" class="sl">
      <div class="sl-header">
        <span class="sl-idx">#</span>
        <span>歌曲</span>
        <span class="hide-m">专辑</span>
        <span class="hide-m">来源</span>
        <span>时长</span>
      </div>
      <button v-for="(song, index) in songs" :key="song.id + song.source" class="sl-row" type="button" @click="playSong(song)">
        <span class="sl-idx">{{ index + 1 }}</span>
        <span class="sl-title-cell">
          <span class="sl-cover"><img v-if="song.cover" :src="song.cover" :alt="song.name" /></span>
          <span class="sl-info"><strong>{{ song.name }}</strong><small>{{ song.artist }}</small></span>
          <Play class="sl-playing" :size="16" fill="currentColor" />
        </span>
        <span class="sl-album hide-m">{{ song.album }}</span>
        <span class="sl-source hide-m">{{ song.source }}</span>
        <span class="sl-dur">{{ formatDuration(song.duration) }}</span>
      </button>
    </div>
    <section v-else class="fm-left-empty">
      <Heart v-if="scene === 'favorite'" :size="48" />
      <Music2 v-else :size="48" />
      <p>{{ scene === 'favorite' ? '还没有喜欢的歌曲' : '还没有播放记录' }}</p>
      <span>{{ scene === 'favorite' ? '播放时点击爱心收藏歌曲' : '去搜索发现音乐吧' }}</span>
    </section>
  </div>
</template>
