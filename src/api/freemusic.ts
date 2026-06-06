import type {
  HotKeywordsResponse,
  KuwoPlaylistTagGroup,
  KuwoToplistGroup,
  KuwoToplistSongsResponse,
  MusicSource,
  PlayUrlResponse,
  PlaylistDetailResponse,
  RecommendResponse,
  SearchResponse,
  SearchType,
  Song,
} from "@/types/music";

const baseUrl = "/api/v1/freemusic";

export async function fetchJson<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const url = new URL(baseUrl + path, window.location.origin);
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) value.forEach((item) => url.searchParams.append(key, String(item)));
    else url.searchParams.set(key, String(value));
  });

  const response = await fetch(url, { credentials: "include" });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(data?.message || `请求失败：${response.status}`);
  if (data?.code === 0 && "data" in data) return normalizeAssets(data.data) as T;
  return normalizeAssets(data) as T;
}

export const freeMusicApi = {
  search(q: string, type: SearchType = "song", page = 0, sources?: string) {
    return fetchJson<SearchResponse>("/search", { q, type, page, sources });
  },

  recommend(sources?: string) {
    return fetchJson<RecommendResponse>("/recommend", { sources });
  },

  personalFM() {
    return fetchJson<{ songs?: Song[] }>("/personal_fm");
  },

  recommendPlaylists(page = 1, pageSize = 8) {
    return fetchJson<{ playlists?: unknown[]; hasMore?: boolean }>("/recommend-playlists", { page, pageSize });
  },

  playlist(id: string, source: MusicSource) {
    return fetchJson<PlaylistDetailResponse>("/playlist", { id, source });
  },

  playlistPage(id: string, source: MusicSource, offset = 0, size = 30) {
    return fetchJson<PlaylistDetailResponse>("/playlist/page", { id, source, offset, size });
  },

  searchHot() {
    return fetchJson<HotKeywordsResponse>("/search/hot");
  },

  searchSuggest(q: string) {
    return fetchJson<{ suggestions?: string[] }>("/search/suggest", { q });
  },

  lyric(id: string, source: MusicSource, name?: string, artist?: string) {
    return fetchText("/lyric", { id, source, name, artist });
  },

  yrc(id: string, source: MusicSource) {
    return fetchJson<{ lyric?: string }>("/yrc", { id, source });
  },

  playUrl(rid: string, br = "320kmp3") {
    return fetchJson<PlayUrlResponse>("/play_url", { rid, br });
  },

  songUrl(song: Song, br = "320kmp3") {
    return fetchJson<PlayUrlResponse>("/song_url", {
      id: song.id,
      source: song.source,
      name: song.name,
      artist: song.artist,
      duration: song.duration,
      br,
    });
  },

  downloadUrl(song: Song, br = "320kmp3") {
    const url = new URL(baseUrl + "/download", window.location.origin);
    url.searchParams.set("id", song.id);
    url.searchParams.set("source", song.source);
    url.searchParams.set("name", song.name);
    url.searchParams.set("artist", song.artist);
    url.searchParams.set("duration", String(song.duration || 0));
    url.searchParams.set("br", br);
    return url.toString();
  },

  sources() {
    return fetchJson<string[]>("/sources");
  },

  kuwoPlaylistTags() {
    return fetchJson<{ data?: KuwoPlaylistTagGroup[] }>("/kuwo/playlist/tags");
  },

  kuwoPlaylistByTag(id = "", pn = 1, rn = 18, order = "hot") {
    return fetchJson<{ data?: { total?: number; data?: unknown[] } }>("/kuwo/playlist/byTag", {
      id,
      pn,
      rn,
      order,
    });
  },

  toplistKuwoMenu() {
    return fetchJson<{ groups?: KuwoToplistGroup[] }>("/toplist/kuwo/menu");
  },

  toplistKuwoSongs(bangid: string, page = 0, size = 30) {
    return fetchJson<KuwoToplistSongsResponse>("/toplist/kuwo/songs", { bangid, page, size });
  },
};

async function fetchText(path: string, params?: Record<string, unknown>) {
  const url = new URL(baseUrl + path, window.location.origin);
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  });
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error(`请求失败：${response.status}`);
  return response.text();
}

function normalizeAssets<T>(data: T): T {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  const normalized = text
    .replace(/\.kwcdn\.kuwo\.cn/g, ".kuwo.cn")
    .replace(/http:\/\/img(\d+)\.kuwo\.cn/g, "https://img$1.kuwo.cn");
  return (typeof data === "string" ? normalized : JSON.parse(normalized)) as T;
}
