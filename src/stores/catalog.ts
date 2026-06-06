import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { freeMusicApi } from "@/api/freemusic";
import { normalizePlaylist, normalizeSong } from "@/api/normalizers";
import { useAppStore } from "@/stores/app";
import { useLibraryStore } from "@/stores/library";
import type { Album, Artist, KuwoToplistGroup, KuwoToplistItem, Playlist, SearchType, Song } from "@/types/music";

export interface RankOfficialItem extends KuwoToplistItem {
  cover?: string;
  songs: Song[];
}

export const useCatalogStore = defineStore("catalog", () => {
  const query = ref("");
  const searchType = ref<SearchType>("song");
  const sourceFilter = ref("all");
  const hotKeywords = ref<string[]>([]);
  const recommendPlaylists = ref<Playlist[]>([]);
  const homePlaylists = ref<Playlist[]>([]);
  const homePlaylistPage = ref(1);
  const homePlaylistPageSize = 18;
  const homePlaylistTagId = ref("");
  const homePlaylistOrder = ref("new");
  const homePlaylistsTotal = ref(0);
  const homePlaylistsLastPageSize = ref(0);
  const homePlaylistsLoadingMore = ref(false);
  const playlistTags = ref<{ id: string; name: string }[]>([]);
  const rankGroups = ref<KuwoToplistGroup[]>([]);
  const rankOfficialItems = ref<RankOfficialItem[]>([]);
  const rankLoading = ref(false);
  const rankError = ref("");
  const searchSongs = ref<Song[]>([]);
  const searchPlaylists = ref<Playlist[]>([]);
  const searchAlbums = ref<Album[]>([]);
  const searchArtists = ref<Artist[]>([]);
  const playlistDetail = ref<Playlist | null>(null);
  const playlistSongs = ref<Song[]>([]);
  const loading = ref(false);
  const error = ref("");
  const selectedPlaylistId = ref("");

  const filteredSongs = computed(() => {
    if (sourceFilter.value === "all") return searchSongs.value;
    return searchSongs.value.filter((song) => song.source === sourceFilter.value);
  });

  const filteredPlaylists = computed(() => {
    if (sourceFilter.value === "all") return searchPlaylists.value;
    return searchPlaylists.value.filter((item) => item.source === sourceFilter.value);
  });

  const filteredAlbums = computed(() => {
    if (sourceFilter.value === "all") return searchAlbums.value;
    return searchAlbums.value.filter((item) => item.source === sourceFilter.value);
  });

  const filteredArtists = computed(() => {
    if (sourceFilter.value === "all") return searchArtists.value;
    return searchArtists.value.filter((item) => item.source === sourceFilter.value);
  });

  const sourceCounts = computed(() => {
    const items = searchType.value === "playlist"
      ? searchPlaylists.value
      : searchType.value === "album"
        ? searchAlbums.value
        : searchType.value === "artist"
          ? searchArtists.value
          : searchSongs.value;
    return countSources(items);
  });
  const homePlaylistsHasMore = computed(() => {
    if (homePlaylistsTotal.value > 0) return homePlaylists.value.length < homePlaylistsTotal.value;
    return homePlaylistsLastPageSize.value >= homePlaylistPageSize;
  });

  async function bootstrap() {
    loading.value = true;
    error.value = "";
    try {
      await Promise.all([loadHotKeywords(), loadRecommend(), loadHomePlaylists()]);
      void loadPlaylistTags();
      useAppStore().showScene("home");
    } catch (reason) {
      error.value = getMessage(reason);
    } finally {
      loading.value = false;
    }
  }

  async function loadHotKeywords() {
    const data = await freeMusicApi.searchHot();
    hotKeywords.value = data.hot ?? [];
  }

  async function loadRecommend() {
    const data = await freeMusicApi.recommendPlaylists(1, 8);
    recommendPlaylists.value = (data.playlists ?? []).map((item) => normalizePlaylist(item as Record<string, unknown>));
  }

  async function loadHomePlaylists() {
    homePlaylistTagId.value = "";
    homePlaylistOrder.value = "new";
    await loadHomePlaylistPage(1, true);
  }

  async function loadPlaylistTags() {
    const data = await freeMusicApi.kuwoPlaylistTags();
    playlistTags.value = (data.data ?? []).flatMap((group) => group.data ?? []).slice(0, 24);
  }

  async function loadRankings() {
    if (rankGroups.value.length || rankLoading.value) return;
    rankLoading.value = true;
    rankError.value = "";
    try {
      const data = await freeMusicApi.toplistKuwoMenu();
      rankGroups.value = data.groups ?? [];
      rankOfficialItems.value = await loadOfficialRankItems(rankGroups.value[0]?.list ?? []);
    } catch (reason) {
      rankError.value = getMessage(reason);
    } finally {
      rankLoading.value = false;
    }
  }

  async function loadOfficialRankItems(items: KuwoToplistItem[]) {
    const officialItems = await Promise.all(items.slice(0, 4).map(loadRankCard));
    return officialItems.filter((item) => item.songs.length);
  }

  async function loadRankCard(item: KuwoToplistItem): Promise<RankOfficialItem> {
    const data = await freeMusicApi.toplistKuwoSongs(String(item.sourceid), 0, 5);
    const songs = (data.songs ?? []).map(normalizeSong);
    return {
      ...item,
      name: data.name || item.name,
      cover: normalizeCover(songs[0]?.cover || item.cover || item.pic),
      pub: data.pub || item.pub,
      songs,
    };
  }

  async function loadRankingSongs(item: KuwoToplistItem, size = 30) {
    const data = await freeMusicApi.toplistKuwoSongs(String(item.sourceid), 0, size);
    return (data.songs ?? []).map(normalizeSong);
  }

  async function loadPlaylistsByTag(id = "", order = "hot") {
    loading.value = true;
    error.value = "";
    try {
      homePlaylistTagId.value = id;
      homePlaylistOrder.value = order;
      await loadHomePlaylistPage(1, true);
    } catch (reason) {
      error.value = getMessage(reason);
    } finally {
      loading.value = false;
    }
  }

  async function loadMoreHomePlaylists() {
    if (loading.value || homePlaylistsLoadingMore.value || !homePlaylistsHasMore.value) return;
    homePlaylistsLoadingMore.value = true;
    error.value = "";
    try {
      await loadHomePlaylistPage(homePlaylistPage.value + 1, false);
    } catch (reason) {
      error.value = getMessage(reason);
    } finally {
      homePlaylistsLoadingMore.value = false;
    }
  }

  async function loadHomePlaylistPage(page: number, reset: boolean) {
    const data = await freeMusicApi.kuwoPlaylistByTag(homePlaylistTagId.value, page, homePlaylistPageSize, homePlaylistOrder.value);
    const nextItems = (data.data?.data ?? []).map((item) => normalizePlaylist(item as Record<string, unknown>));
    homePlaylistPage.value = page;
    homePlaylistsTotal.value = Number(data.data?.total || 0);
    homePlaylistsLastPageSize.value = nextItems.length;
    homePlaylists.value = reset ? nextItems : uniqueByPlaylist([...homePlaylists.value, ...nextItems]);
  }

  async function search(nextQuery = query.value, nextType = searchType.value) {
    const keyword = nextQuery.trim();
    if (!keyword) return;
    useLibraryStore().addSearchHistory(keyword);
    loading.value = true;
    error.value = "";
    query.value = keyword;
    searchType.value = nextType;
    useAppStore().showScene("search");
    try {
      const data = await freeMusicApi.search(keyword, nextType, 0, sourceParam());
      searchSongs.value = (data.songs ?? []).map(normalizeSong);
      searchPlaylists.value = (data.playlists ?? []).map((item) => normalizePlaylist(item as never));
      searchAlbums.value = data.albums ?? [];
      searchArtists.value = data.artists ?? [];
    } catch (reason) {
      error.value = getMessage(reason);
    } finally {
      loading.value = false;
    }
  }

  async function openPlaylist(playlist: Playlist) {
    selectedPlaylistId.value = playlist.id;
    playlistDetail.value = playlist;
    useAppStore().showScene("playlist");
    loading.value = true;
    error.value = "";
    try {
      const data = await freeMusicApi.playlistPage(playlist.id, playlist.source, 0, playlistSongCount(playlist));
      playlistSongs.value = (data.songs ?? []).map(normalizeSong);
      if (data.info) playlistDetail.value = normalizePlaylist(data.info as never);
    } catch (reason) {
      error.value = getMessage(reason);
      playlistSongs.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function loadPlaylistSongs(playlist: Playlist, size = 30) {
    const data = await freeMusicApi.playlistPage(playlist.id, playlist.source, 0, size);
    return (data.songs ?? []).map(normalizeSong);
  }

  function sourceParam() {
    return sourceFilter.value === "all" ? undefined : sourceFilter.value;
  }

  function getMessage(reason: unknown) {
    return reason instanceof Error ? reason.message : "请求失败";
  }

  return {
    query,
    searchType,
    sourceFilter,
    hotKeywords,
    recommendPlaylists,
    homePlaylists,
    homePlaylistsHasMore,
    homePlaylistsLoadingMore,
    playlistTags,
    rankGroups,
    rankOfficialItems,
    rankLoading,
    rankError,
    searchSongs,
    searchPlaylists,
    searchAlbums,
    searchArtists,
    filteredSongs,
    filteredPlaylists,
    filteredAlbums,
    filteredArtists,
    sourceCounts,
    playlistDetail,
    playlistSongs,
    loading,
    error,
    selectedPlaylistId,
    bootstrap,
    loadHomePlaylists,
    loadPlaylistsByTag,
    loadMoreHomePlaylists,
    loadRankings,
    loadRankingSongs,
    search,
    openPlaylist,
    loadPlaylistSongs,
  };
});

function countSources(items: Array<{ source?: string }>) {
  return items.reduce(
    (counts, item) => {
      if (item.source === "netease") counts.netease += 1;
      else if (item.source === "kuwo") counts.kuwo += 1;
      counts.all += 1;
      return counts;
    },
    { all: 0, kuwo: 0, netease: 0 },
  );
}

function normalizeCover(url?: string) {
  if (!url) return "";
  return url.startsWith("//") ? `https:${url}` : url;
}

function uniqueByPlaylist(playlists: Playlist[]) {
  return playlists.filter((item, index, list) => list.findIndex((current) => current.id === item.id && current.source === item.source) === index);
}

function playlistSongCount(playlist: Playlist) {
  return Math.max(30, Number(playlist.track_count || 0), Number(playlist.total || 0));
}

