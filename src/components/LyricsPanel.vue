<script setup lang="ts">
import { computed } from "vue";
import { usePlayerStore } from "@/stores/player";
import { usePlayerSettingsStore } from "@/stores/playerSettings";

const player = usePlayerStore();
const settings = usePlayerSettingsStore();
const lyricColorIsGradient = computed(() => settings.lyricsColor.startsWith("linear-gradient"));
const lyricColorStyle = computed(() => ({
  "--floating-lyrics-color": lyricColorIsGradient.value ? "#ffffff" : settings.lyricsColor,
  "--floating-lyrics-gradient": lyricColorIsGradient.value ? settings.lyricsColor : "none",
}));

const activeLyricIndex = computed(() => {
  for (let index = player.lyrics.length - 1; index >= 0; index -= 1) {
    if (player.lyrics[index].time <= player.currentTime) return index;
  }
  return 0;
});

const floatingLyricLines = computed(() => {
  if (!player.current) return [];
  if (!player.lyrics.length) {
    return [player.current.artist || "未知歌手", `${player.current.name} - ${player.current.artist || "未知歌手"}`];
  }

  const active = player.lyrics[activeLyricIndex.value];
  if (!active) return [];

  const sameTimeLines = player.lyrics
    .filter((line) => Math.abs(line.time - active.time) < 0.05)
    .map((line) => line.text)
    .filter(Boolean);

  if (sameTimeLines.length > 1) return sameTimeLines.slice(-2).reverse();

  const next = player.lyrics[activeLyricIndex.value + 1]?.text;
  return [active.text, next].filter(Boolean).slice(0, 2);
});
</script>

<template>
  <aside
    class="fm-lyrics-panel floating-lyrics"
    :class="{ visible: player.lyricVisible && player.current, bilingual: floatingLyricLines.length > 1 }"
    :style="lyricColorStyle"
    aria-live="polite"
  >
    <div class="lyrics-content">
      <div class="lyric-text" :class="{ bilingual: floatingLyricLines.length > 1, gradient: lyricColorIsGradient }">
        <div v-if="floatingLyricLines[0]" class="lyric-primary">{{ floatingLyricLines[0] }}</div>
        <div v-if="floatingLyricLines[1]" class="lyric-secondary">{{ floatingLyricLines[1] }}</div>
      </div>
    </div>
  </aside>
</template>
