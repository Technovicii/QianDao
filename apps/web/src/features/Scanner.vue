<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { request, errorText } from '../api/client.ts';
import StateMessage from '../components/StateMessage.vue';

const router = useRouter();
const video = ref<HTMLVideoElement>(),
  input = ref(''),
  busy = ref(false),
  scanning = ref(false),
  error = ref(''),
  feedback = ref('');
let controls: IScannerControls | undefined,
  disposed = false;
function stop() {
  scanning.value = false;
  controls?.stop();
  controls = undefined;
  const stream = video.value?.srcObject;
  if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
  if (video.value) video.value.srcObject = null;
}
async function submit(value: string) {
  if (busy.value || disposed) return;
  busy.value = true;
  feedback.value = '';
  error.value = '';
  stop();
  try {
    const url = new URL(value, location.origin);
    const params = new URLSearchParams(url.hash.slice(1));
    const session = params.get('session'),
      token = params.get('token');
    if (
      url.origin !== location.origin ||
      url.pathname !== '/check-in' ||
      !session ||
      !/^[0-9a-f-]{36}$/i.test(session) ||
      !token ||
      !/^[a-f0-9]{64}$/.test(token)
    )
      throw new Error('不是有效的本站签到二维码。');
    await request('/sessions/' + encodeURIComponent(session) + '/check-in', 'POST', { token });
    feedback.value = '签到成功。';
    input.value = '';
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
    if (location.hash) void router.replace('/check-in');
  }
}
async function scan() {
  if (busy.value || scanning.value || !video.value) return;
  error.value = '';
  feedback.value = '';
  scanning.value = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error('摄像头需要 HTTPS 或 localhost 安全环境。');
    const reader = new BrowserQRCodeReader();
    const result = await reader.decodeFromConstraints(
      { video: { facingMode: { ideal: 'environment' } }, audio: false },
      video.value,
      (result, _error, scanner) => {
        if (result && !disposed && scanning.value && !busy.value) {
          scanner.stop();
          void submit(result.getText());
        }
      },
    );
    if (disposed || !scanning.value) result.stop();
    else controls = result;
  } catch (e) {
    if (!disposed) {
      error.value = '无法开启摄像头：' + errorText(e);
      stop();
    }
  }
}
onMounted(() => {
  if (location.hash) {
    input.value = location.href;
    void router.replace('/check-in');
  }
});
onUnmounted(() => {
  disposed = true;
  stop();
});
</script>
<template>
  <section class="panel scanner">
    <p class="eyebrow">03 / CHECK IN</p>
    <h1>扫码签到</h1>
    <p class="muted">扫描管理员展示的动态二维码。手机原生相机打开本站链接后，也可点击确认签到。</p>
    <StateMessage v-if="error" kind="error" :message="error" />
    <StateMessage v-if="feedback" kind="success" :message="feedback" />
    <div
      class="scan-stage"
      :data-scan-state="
        busy
          ? 'processing'
          : feedback
            ? 'success'
            : error
              ? 'error'
              : scanning
                ? 'scanning'
                : 'idle'
      "
    >
      <video ref="video" v-show="scanning" autoplay muted playsinline></video>
      <div v-if="!scanning" class="scan-idle">
        <svg v-if="feedback" class="scan-result" viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="35" />
          <path d="m24 40 11 11 22-23" />
        </svg>
        <span v-else class="scan-symbol" aria-hidden="true"></span>
        <p>
          {{
            busy
              ? '正在验证签到…'
              : feedback
                ? '签到已完成'
                : error
                  ? '请重试或使用签到链接'
                  : '将二维码对准摄像头'
          }}
        </p>
      </div>
      <div v-if="scanning" class="scan-overlay" aria-hidden="true">
        <span class="scan-symbol"><span class="scan-beam"></span></span>
      </div>
    </div>
    <p v-if="scanning" class="muted small scan-hint" role="status">
      摄像头已开启，正在识别二维码。
    </p>
    <div class="actions">
      <button v-if="!scanning" :disabled="busy" @click="scan">开启摄像头</button
      ><button v-else class="secondary" @click="stop">关闭摄像头</button>
    </div>
    <form @submit.prevent="submit(input)">
      <label>签到链接<input v-model="input" required placeholder="粘贴本站签到二维码链接" /></label
      ><button :disabled="busy">确认签到</button>
    </form>
  </section>
</template>
