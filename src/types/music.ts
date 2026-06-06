export type MusicSource = "kuwo" | "netease" | "qq" | "migu" | "mounted-local" | string;

export type SearchType = "song" | "playlist" | "album" | "artist";

export interface Song {
  id: string;
  name: string;
  artist: string;
  album?: string;
  album_id?: string;
  duration?: number;
  size?: number;
  bitrate?: number;
  source: MusicSource;
  url?: string;
  ext?: string;
  cover?: string;
  link?: string;
  lyricText?: string;
  storageId?: number;
  filePath?: string;
}

export interface Playlist {
  id: string;
  playlist_id?: string;
  name: string;
  cover?: string;
  img?: string;
  track_count?: number;
  play_count?: number;
  listencnt?: string;
  total?: string;
  creator?: string;
  uname?: string;
  recommender_name?: string;
  recommender_avatar?: string;
  recommender_bio?: string;
  description?: string;
  desc?: string;
  source: MusicSource;
  link?: string;
}

export interface Album {
  id?: string;
  name: string;
  artist?: string;
  cover?: string;
  source?: MusicSource;
  songCount?: number;
}

export interface Artist {
  id?: string;
  name: string;
  pic?: string;
  source?: MusicSource;
  songCount?: number;
}

export interface SearchResponse {
  hasMore?: boolean;
  keyword?: string;
  page?: number;
  songs?: Song[];
  playlists?: Playlist[];
  albums?: Album[];
  artists?: Artist[];
}

export interface RecommendResponse {
  playlists?: Playlist[];
}

export interface PlaylistDetailResponse {
  info?: Playlist;
  songs?: Song[];
  hasMore?: boolean;
  total?: number;
}

export interface KuwoToplistItem {
  sourceid: string | number;
  name: string;
  pic?: string;
  cover?: string;
  pub?: string;
  songs?: Song[];
}

export interface KuwoToplistGroup {
  name: string;
  list?: KuwoToplistItem[];
}

export interface KuwoToplistSongsResponse {
  name?: string;
  pub?: string;
  songs?: Song[];
}

export interface KuwoPlaylistTag {
  id: string;
  name: string;
}

export interface KuwoPlaylistTagGroup {
  name: string;
  data: KuwoPlaylistTag[];
}

export interface HotKeywordsResponse {
  hot?: string[];
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface PlayUrlResponse {
  url?: string;
  source?: string;
}

export interface PlayerSnapshot {
  current: Song | null;
  currentTime: number;
  duration: number;
  playing: boolean;
  loading: boolean;
}
