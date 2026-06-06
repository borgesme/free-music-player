import type { Playlist, Song } from "@/types/music";

export function normalizeSong(raw: Partial<Song>): Song {
  return {
    id: String(raw.id ?? ""),
    name: raw.name || "未知歌曲",
    artist: raw.artist || "未知歌手",
    album: raw.album || "未知专辑",
    album_id: raw.album_id,
    duration: Number(raw.duration || 0),
    size: Number(raw.size || 0),
    bitrate: Number(raw.bitrate || 0),
    source: raw.source || "kuwo",
    url: raw.url || "",
    ext: raw.ext || "",
    cover: raw.cover || "",
    link: raw.link || "",
    lyricText: raw.lyricText,
    storageId: raw.storageId,
    filePath: raw.filePath,
  };
}

export function normalizePlaylist(raw: Record<string, unknown>): Playlist {
  const id = String(raw.id ?? raw.playlist_id ?? "");
  return {
    id,
    playlist_id: String(raw.playlist_id ?? id),
    name: String(raw.name ?? "未命名歌单"),
    cover: String(raw.cover ?? raw.img ?? ""),
    img: String(raw.img ?? raw.cover ?? ""),
    track_count: toNumber(raw.track_count ?? raw.total),
    play_count: toNumber(raw.play_count ?? raw.listencnt),
    listencnt: raw.listencnt ? String(raw.listencnt) : undefined,
    total: raw.total ? String(raw.total) : undefined,
    creator: raw.creator ? String(raw.creator) : undefined,
    uname: raw.uname ? String(raw.uname) : undefined,
    recommender_name: raw.recommender_name ? String(raw.recommender_name) : undefined,
    recommender_avatar: raw.recommender_avatar ? normalizeUrl(String(raw.recommender_avatar)) : undefined,
    recommender_bio: raw.recommender_bio ? String(raw.recommender_bio) : undefined,
    description: raw.description ? String(raw.description) : undefined,
    desc: raw.desc ? String(raw.desc) : undefined,
    source: String(raw.source ?? "kuwo"),
    link: raw.link ? String(raw.link) : undefined,
  };
}

function normalizeUrl(url: string) {
  if (!url) return "";
  if (url.startsWith("http") || url.startsWith("data:") || url.startsWith("blob:")) return url;
  return url.startsWith("/") ? url : `/${url}`;
}

export function formatDuration(seconds?: number) {
  const value = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(value / 60);
  const rest = String(value % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

export function formatCount(count?: number) {
  if (!count) return "0";
  if (count >= 100000000) return `${(count / 100000000).toFixed(1)}亿`;
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
  return String(count);
}

function toNumber(value: unknown) {
  const numberValue = Number(value || 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}
