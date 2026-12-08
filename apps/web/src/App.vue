<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { User } from '@qiandao/contracts';
import { currentUser, request, errorText } from './api/client.ts';
import EmptyState from './components/EmptyState.vue';
import StateMessage from './components/StateMessage.vue';

const route = useRoute(),
  router = useRouter();
const loading = ref(true),
  busy = ref(false),
  error = ref(''),
  users = ref<User[]>([]);
const selected = ref('');
const theme = ref<'light' | 'dark'>(
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
);
function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
}
async function loadUsers() {
  error.value = '';
  try {
    users.value = await request<User[]>('/auth/demo-users');
  } catch (e) {
    error.value = errorText(e);
  }
}
onMounted(async () => {
  try {
    currentUser.value = await request<User>('/auth/me');
  } catch {
    await loadUsers();
  } finally {
    loading.value = false;
  }
});
async function login() {
  busy.value = true;
  error.value = '';
  try {
    currentUser.value = await request<User>('/auth/demo-login', 'POST', { userId: selected.value });
    if (route.path !== '/check-in')
      await router.replace(currentUser.value.role === 'admin' ? '/admin' : '/');
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
async function logout() {
  busy.value = true;
  error.value = '';
  try {
    await request('/auth/logout', 'POST');
    currentUser.value = null;
    await loadUsers();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="app-shell" :data-theme="theme">
    <a class="skip-link" href="#main-content">跳转到主要内容</a>
    <header class="topbar">
      <div class="brand">
        <span class="brandmark" aria-hidden="true"
          ><svg viewBox="0 0 40 40" fill="none">
            <path
              d="M8 15V9h6m12 0h6v6M8 25v6h6m12 0h6v-6"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <path
              d="m12 20 5 5 11-12"
              stroke="currentColor"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
        ></span>
        <div><span class="wordmark">QianDao</span><small>自习 · 签到</small></div>
      </div>
      <nav v-if="currentUser" class="primary-nav" aria-label="主要导航">
        <RouterLink to="/">我的自习</RouterLink>
        <RouterLink to="/check-in">扫码签到</RouterLink>
        <RouterLink v-if="currentUser.role === 'admin'" to="/admin">管理中心</RouterLink>
      </nav>
      <div class="header-actions">
        <button
          class="secondary theme-toggle"
          type="button"
          :aria-pressed="theme === 'dark'"
          aria-label="深色模式"
          @click="toggleTheme"
        >
          <svg v-if="theme === 'light'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.7" />
            <path
              d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </button>
        <button v-if="currentUser" class="secondary logout" :disabled="busy" @click="logout">
          退出
        </button>
      </div>
    </header>
    <main id="main-content">
      <p class="notice">演示环境 · 所有数据仅在服务器内存中保存，重启后清空。请勿用于正式考勤。</p>
      <StateMessage v-if="error" kind="error" :message="error" />
      <StateMessage v-if="loading" kind="loading" message="正在加载…" />
      <section v-else-if="!currentUser" class="panel login">
        <div class="login-art" aria-hidden="true">
          <span></span
          ><svg viewBox="0 0 120 120" fill="none">
            <path
              d="M22 47c15-5 27-1 38 8 11-9 23-13 38-8v41c-15-5-27-1-38 8-11-9-23-13-38-8V47Z"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <path
              d="M60 55v41M35 61l13 5m-13 8 13 5m24-13 13-5m-13 18 13-5M60 20v14m-24-6 7 11m41-11-7 11"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
            />
          </svg>
        </div>
        <p class="eyebrow">QIANDAO / STUDY</p>
        <h1>选择演示身份</h1>
        <p class="muted">仅用于受控测试，不是真实身份认证。</p>
        <form v-if="users.length" @submit.prevent="login">
          <label
            >演示用户<select v-model="selected" required>
              <option disabled value="">请选择</option>
              <option v-for="user in users" :key="user.id" :value="user.id">
                {{ user.name }} · {{ user.role === 'admin' ? '管理员' : '学生' }}
              </option>
            </select></label
          >
          <button :disabled="busy || !selected">进入系统</button>
        </form>
        <EmptyState v-else message="暂无可选演示身份。" hint="请确认演示模式已启用。"
          ><button class="secondary" :disabled="busy" @click="loadUsers">
            重新加载身份
          </button></EmptyState
        >
      </section>
      <template v-else>
        <p class="identity">
          <span class="identity-dot" aria-hidden="true"></span
          ><span
            >当前身份：{{ currentUser.name }} ·
            {{ currentUser.role === 'admin' ? '管理员' : '学生' }}</span
          >
        </p>
        <RouterView :key="currentUser.id + route.path" />
      </template>
    </main>
    <footer class="app-footer">
      <span>QianDao / 自习签到</span><span>演示环境 · Asia/Shanghai</span>
    </footer>
  </div>
</template>
