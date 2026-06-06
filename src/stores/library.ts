import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { Playlist, Song } from "@/types/music";

interface LibrarySnapshot {
  favoriteSongs: Song[];
  recentSongs: Song[];
  savedPlaylists: Playlist[];
  createdPlaylists: Playlist[];
  searchHistory: string[];
}

const storageKey = "fm:library:v1";

export const useLibraryStore = defineStore("library", () => {
  const favoriteSongs = ref<Song[]>([]);
  const recentSongs = ref<Song[]>([]);
  const savedPlaylists = ref<Playlist[]>([]);
  const createdPlaylists = ref<Playlist[]>([]);
  const searchHistory = ref<string[]>([]);

  const favoriteSongKeys = computed(() => new Set(favoriteSongs.value.map(songKey)));
  const savedPlaylistKeys = computed(() => new Set(savedPlaylists.value.map(playlistKey)));

  load();

  function load() {
    try {
      const snapshot = JSON.parse(localStorage.getItem(storageKey) || "{}") as Partial<LibrarySnapshot>;
      favoriteSongs.value = Array.isArray(snapshot.favoriteSongs) ? snapshot.favoriteSongs : [];
      recentSongs.value = Array.isArray(snapshot.recentSongs) ? snapshot.recentSongs : [];
      savedPlaylists.value = Array.isArray(snapshot.savedPlaylists) ? snapshot.savedPlaylists : [];
      createdPlaylists.value = Array.isArray(snapshot.createdPlaylists) ? snapshot.createdPlaylists : [];
      searchHistory.value = Array.isArray(snapshot.searchHistory) ? snapshot.searchHistory : [];
    } catch {
      persist();
    }
  }

  function persist() {
    const snapshot: LibrarySnapshot = {
      favoriteSongs: favoriteSongs.value,
      recentSongs: recentSongs.value,
      savedPlaylists: savedPlaylists.value,
      createdPlaylists: createdPlaylists.value,
      searchHistory: searchHistory.value,
    };
    localStorage.setItem(storageKey, JSON.stringify(snapshot));
  }

  function addRecentSong(song: Song) {
    recentSongs.value = uniqueBySong([song, ...recentSongs.value]).slice(0, 100);
    persist();
  }

  function toggleFavoriteSong(song: Song) {
    const key = songKey(song);
    favoriteSongs.value = favoriteSongKeys.value.has(key)
      ? favoriteSongs.value.filter((item) => songKey(item) !== key)
      : [song, ...favoriteSongs.value];
    persist();
  }

  function isFavoriteSong(song?: Song | null) {
    return Boolean(song && favoriteSongKeys.value.has(songKey(song)));
  }

  function savePlaylist(playlist: Playlist) {
    savedPlaylists.value = uniqueByPlaylist([playlist, ...savedPlaylists.value]).slice(0, 80);
    persist();
  }

  function removeSavedPlaylist(playlist: Playlist) {
    const key = playlistKey(playlist);
    savedPlaylists.value = savedPlaylists.value.filter((item) => playlistKey(item) !== key);
    persist();
  }

  function isSavedPlaylist(playlist?: Playlist | null) {
    return Boolean(playlist && savedPlaylistKeys.value.has(playlistKey(playlist)));
  }

  function createPlaylist(name: string) {
    const title = name.trim();
    if (!title) return;
    createdPlaylists.value = [{ id: `local-${Date.now()}`, name: title, source: "local", track_count: 0 }, ...createdPlaylists.value];
    persist();
  }

  function addSearchHistory(keyword: string) {
    const value = keyword.trim();
    if (!value) return;
    searchHistory.value = [value, ...searchHistory.value.filter((item) => item !== value)].slice(0, 12);
    persist();
  }

  function removeSearchHistory(keyword: string) {
    searchHistory.value = searchHistory.value.filter((item) => item !== keyword);
    persist();
  }

  function clearSearchHistory() {
    searchHistory.value = [];
    persist();
  }

  return {
    favoriteSongs,
    recentSongs,
    savedPlaylists,
    createdPlaylists,
    searchHistory,
    addRecentSong,
    toggleFavoriteSong,
    isFavoriteSong,
    savePlaylist,
    removeSavedPlaylist,
    isSavedPlaylist,
    createPlaylist,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
  };
});

function songKey(song: Song) {
  return `${song.source}:${song.id}`;
}

function playlistKey(playlist: Playlist) {
  return `${playlist.source}:${playlist.id}`;
}

function uniqueBySong(songs: Song[]) {
  return songs.filter((song, index, list) => list.findIndex((item) => songKey(item) === songKey(song)) === index);
}

function uniqueByPlaylist(playlists: Playlist[]) {
  return playlists.filter((item, index, list) => list.findIndex((current) => playlistKey(current) === playlistKey(item)) === index);
}
