<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { User } from '@qiandao/contracts';
import { currentUser, request, errorText } from './api/client.ts';
const route = useRoute(), router = useRouter();
const loading = ref(true), busy = ref(false), error = ref(''), users = ref<User[]>([]);
const selected = ref('');
async function loadUsers() {
  try { users.value = await request<User[]>('/auth/demo-users'); }
  catch (e) { error.value = errorText(e); }
}
onMounted(async () => {
  try { currentUser.value = await request<User>('/auth/me'); }
  catch { await loadUsers(); }
  finally { loading.value = false; }
});
async function login() {
  busy.value = true; error.value = '';
  try {
    currentUser.value = await request<User>('/auth/demo-login', 'POST', { userId: selected.value });
    if (route.path !== '/check-in') await router.replace(currentUser.value.role === 'admin' ? '/admin' : '/');
  } catch (e) { error.value = errorText(e); }
  finally { busy.value = false; }
}
async function logout() {
  busy.value = true; error.value = '';
  try { await request('/auth/logout', 'POST'); currentUser.value = null; await loadUsers(); }
  catch (e) { error.value = errorText(e); }
  finally { busy.value = false; }
}
</script>

<template>
  <header class="topbar">
    <div class="brand"><span class="brandmark">Q</span><div>QianDao <small>自习签到</small></div></div>
    <nav v-if="currentUser">
      <RouterLink to="/">我的自习</RouterLink>
      <RouterLink to="/check-in">扫码签到</RouterLink>
      <RouterLink v-if="currentUser.role === 'admin'" to="/admin">管理中心</RouterLink>
      <button class="secondary" :disabled="busy" @click="logout">退出</button>
    </nav>
  </header>
  <main>
    <p class="notice">演示环境 · 所有数据仅在服务器内存中保存，重启后清空。请勿用于正式考勤。</p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="loading">正在加载…</p>
    <section v-else-if="!currentUser" class="panel login">
      <h1>选择演示身份</h1>
      <p>仅用于受控测试，不是真实身份认证。</p>
      <form v-if="users.length" @submit.prevent="login">
        <label>演示用户<select v-model="selected" required><option disabled value="">请选择</option><option v-for="user in users" :key="user.id" :value="user.id">{{ user.name }} · {{ user.role === 'admin' ? '管理员' : '学生' }}</option></select></label>
        <button :disabled="busy || !selected">进入系统</button>
      </form>
      <button v-else class="secondary" @click="loadUsers">重新加载身份</button>
    </section>
    <template v-else>
      <p class="muted">当前身份：{{ currentUser.name }} · {{ currentUser.role === 'admin' ? '管理员' : '学生' }}</p>
      <RouterView :key="currentUser.id + route.path" />
    </template>
  </main>
</template>
