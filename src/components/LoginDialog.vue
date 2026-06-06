<script setup lang="ts">
import { Eye, Lock, User, X } from "lucide-vue-next";
import { ref } from "vue";
import { useAppStore } from "@/stores/app";

const app = useAppStore();
const mode = ref("password");
const username = ref("");
const password = ref("");
</script>

<template>
  <div v-if="app.loginDialogOpen" class="login-overlay" @click.self="app.closeLoginDialog">
    <section class="login-dialog" role="dialog" aria-modal="true" aria-label="登录 Tabos">
      <header class="dialog-header">
        <div>
          <h2>登录 Tabos</h2>
          <p>登录后即可使用完整功能</p>
        </div>
        <button class="dialog-close" type="button" aria-label="关闭" @click="app.closeLoginDialog"><X :size="20" /></button>
      </header>

      <div class="login-body">
        <div class="login-tabs">
          <button type="button" :class="{ active: mode === 'password' }" @click="mode = 'password'">密码登录</button>
          <button type="button" :class="{ active: mode === 'code' }" @click="mode = 'code'">验证码登录</button>
        </div>

        <label class="login-field">
          <span>用户名</span>
          <div class="login-input-row">
            <User :size="16" />
            <input v-model="username" placeholder="请输入用户名" />
          </div>
        </label>

        <label class="login-field">
          <span>{{ mode === 'password' ? '密码' : '验证码' }}</span>
          <div class="login-input-row">
            <Lock :size="16" />
            <input v-model="password" :type="mode === 'password' ? 'password' : 'text'" :placeholder="mode === 'password' ? '请输入密码' : '请输入验证码'" />
            <Eye :size="16" />
          </div>
        </label>

        <button class="login-forgot" type="button">忘记密码？</button>
        <button class="login-button" type="button">登录</button>
      </div>

      <footer class="login-footer">还没有账号？ <button type="button">立即注册</button></footer>
    </section>
  </div>
</template>
