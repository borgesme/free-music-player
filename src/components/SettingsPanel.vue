<script setup lang="ts">
import { Captions, MessageSquare, Music2, Settings } from "lucide-vue-next";
import { computed, ref } from "vue";
import { usePlayerStore } from "@/stores/player";
import { usePlayerSettingsStore } from "@/stores/playerSettings";

const player = usePlayerStore();
const settings = usePlayerSettingsStore();
const activeTab = ref("desktop-lyric");
const desktopLyricEnabled = computed({ get: () => settings.desktopLyricEnabled, set: () => settings.toggleDesktopLyric() });
const doubleLine = computed({ get: () => settings.dualLine, set: (value: boolean) => settings.setDualLine(value) });
const fontSize = computed({ get: () => settings.lyricsSize, set: (value: number) => settings.setLyricsSize(value) });
const activeColor = computed({ get: () => settings.lyricsColor, set: (value: string) => settings.setLyricsColor(value) });

const tabs = [
  { id: "desktop-lyric", label: "桌面歌词", icon: Captions },
  { id: "word-lyric", label: "逐字歌词", icon: MessageSquare },
  { id: "quality", label: "音质", icon: Music2 },
  { id: "player-bg", label: "播放器背景", icon: Settings },
];
const sizes = [
  { label: "小", value: 14 },
  { label: "较小", value: 16 },
  { label: "标准", value: 18 },
  { label: "较大", value: 22 },
  { label: "大", value: 26 },
  { label: "超大", value: 32 },
];
const colors = ["#ffffff", "#0a84ff", "#6d7cff", "#ff6b70", "#4ecdc4", "#45b7d1", "#f9ca24", "#ff5e57", "#6c5ce7", "linear-gradient(135deg,#0a84ff,#f9ca24)"];
const qualityOptions = [
  { value: "", label: "标准" },
  { value: "128kmp3", label: "较高 128K" },
  { value: "320kmp3", label: "极高 320K" },
  { value: "2000kflac", label: "无损 FLAC" },
];

</script>

<template>
  <section class="fm-settings-page">
    <header class="fm-settings-header">
      <Settings :size="20" />
      <h2>设置</h2>
    </header>

    <nav class="fm-settings-nav" aria-label="设置分类">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="fm-nav-item"
        :class="{ active: activeTab === tab.id }"
        type="button"
        @click="activeTab = tab.id"
      >
        <component :is="tab.icon" :size="13" />
        {{ tab.label }}
      </button>
    </nav>

    <div class="fm-settings-body">
      <template v-if="activeTab === 'desktop-lyric'">
        <section class="fm-section">
          <h3 class="fm-section-title"><Captions :size="16" /> 桌面歌词</h3>
          <div class="fm-setting-item">
            <div class="fm-setting-label">启用桌面歌词</div>
            <label class="fm-toggle">
              <input v-model="desktopLyricEnabled" type="checkbox" />
              <span class="fm-toggle-slider"></span>
            </label>
          </div>
          <div class="fm-lyrics-settings-panel">
            <div class="fm-lyrics-setting-item fm-lyrics-setting-item--column">
              <div class="fm-lyrics-label">字体大小</div>
              <div class="fm-lyrics-slider-wrap">
                <input v-model.number="fontSize" class="fm-lyrics-slider" type="range" min="12" max="40" />
                <span class="fm-lyrics-size-display"><input v-model.number="fontSize" class="fm-lyrics-size-input" type="number" min="12" max="40" /> px</span>
              </div>
              <div class="fm-lyrics-chip-list">
                <button v-for="item in sizes" :key="item.label" class="fm-lyrics-chip" :class="{ active: fontSize === item.value }" type="button" @click="fontSize = item.value">{{ item.label }}</button>
              </div>
            </div>
            <div class="fm-lyrics-setting-item fm-lyrics-setting-item--column">
              <div class="fm-lyrics-label">字体颜色</div>
              <div class="fm-lyrics-color-row">
                <input v-if="activeColor.startsWith('#')" v-model="activeColor" class="fm-lyrics-color-input" type="color" />
                <span class="fm-lyrics-color-value">{{ activeColor.startsWith('#') ? activeColor : '渐变' }}</span>
              </div>
              <div class="fm-lyrics-color-grid">
                <button
                  v-for="color in colors"
                  :key="color"
                  class="fm-lyrics-color-chip"
                  :class="{ active: activeColor === color, rainbow: color.startsWith('linear-gradient') }"
                  :style="{ background: color }"
                  type="button"
                  @click="activeColor = color"
                ></button>
              </div>
            </div>
            <div class="fm-lyrics-setting-item">
              <div class="fm-lyrics-label">双排歌词</div>
              <label class="fm-toggle">
                <input v-model="doubleLine" type="checkbox" />
                <span class="fm-toggle-slider"></span>
              </label>
            </div>
            <div class="fm-lyrics-preview" :style="{ color: activeColor.startsWith('#') ? activeColor : '#ffffff', fontSize: `${fontSize}px` }">预览歌词效果</div>
          </div>
        </section>
      </template>

      <section v-else-if="activeTab === 'word-lyric'" class="fm-section">
        <h3 class="fm-section-title"><MessageSquare :size="16" /> 逐字歌词</h3>
        <div class="fm-setting-item">
          <div class="fm-setting-label">
            <div>逐字歌词</div>
            <div class="fm-setting-desc">开启后显示逐字歌词，关闭则使用逐行歌词</div>
            <div class="fm-setting-desc fm-setting-desc--warn">⚠ 测试阶段：可能存在歌词错误或逐字歌词加载失败</div>
          </div>
          <label class="fm-toggle">
            <input :checked="settings.wordLyric" type="checkbox" @change="settings.toggleWordLyric" />
            <span class="fm-toggle-slider"></span>
          </label>
        </div>
      </section>

      <section v-else-if="activeTab === 'quality'" class="fm-section">
        <h3 class="fm-section-title"><Music2 :size="16" /> 音质</h3>
        <div class="fm-setting-item fm-setting-item--col">
          <div class="fm-setting-label">默认音质</div>
          <div class="fm-quality-tabs">
            <button
              v-for="item in qualityOptions"
              :key="item.value || 'standard'"
              :class="{ active: settings.quality === item.value }"
              type="button"
              @click="player.setQuality(item.value)"
            >
              {{ item.label }}
            </button>
          </div>
        </div>
      </section>

      <section v-else class="fm-section">
        <h3 class="fm-section-title"><Settings :size="16" /> 播放器背景</h3>
        <div class="fm-setting-item">
          <div class="fm-setting-label">
            <div>流体动画</div>
            <div class="fm-setting-desc">全屏播放器使用流动光斑动画背景，关闭则使用静态渐变取色</div>
          </div>
          <label class="fm-toggle">
            <input :checked="settings.fluidAnimation" type="checkbox" @change="settings.toggleFluidAnimation" />
            <span class="fm-toggle-slider"></span>
          </label>
        </div>
      </section>
    </div>
  </section>
</template>
