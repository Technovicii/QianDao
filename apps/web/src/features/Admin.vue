<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { motionTrack as vMotionTrack } from '../motion/track.ts';
import type {
  AttendanceCorrection,
  AttendanceRecord,
  LeaveRequest,
  MakeupRecord,
  StudySession,
  User,
} from '@qiandao/contracts';
import {
  currentUser,
  dateTime,
  downloadReport,
  errorText,
  leaveStatusLabel,
  request,
} from '../api/client.ts';
import AttendanceDetail from '../components/AttendanceDetail.vue';
import CorrectionTrail from '../components/CorrectionTrail.vue';
import EmptyState from '../components/EmptyState.vue';
import PageIntro from '../components/PageIntro.vue';
import SectionHeading from '../components/SectionHeading.vue';
import StatGrid from '../components/StatGrid.vue';
import StateMessage from '../components/StateMessage.vue';
import StatusTag from '../components/StatusTag.vue';

const sessions = ref<StudySession[]>([]),
  users = ref<User[]>([]),
  leaves = ref<LeaveRequest[]>([]),
  makeups = ref<MakeupRecord[]>([]),
  records = ref<AttendanceRecord[]>([]),
  corrections = ref<AttendanceCorrection[]>([]);
const selected = ref(''),
  reportIds = ref<string[]>([]),
  error = ref(''),
  feedback = ref(''),
  loading = ref(true),
  busy = ref(false);
const qr = ref(''),
  qrLink = ref(''),
  countdown = ref(0),
  selectedTab = ref('sessions');
const presentation = ref<HTMLDialogElement | null>(null);
const showPresentation = () => presentation.value?.showModal();
const closePresentation = () => presentation.value?.close();
let rotationDeadline = 0;
let clock: ReturnType<typeof setInterval> | undefined;
function tickRotation() {
  countdown.value = Math.max(0, Math.ceil((rotationDeadline - performance.now()) / 1000));
}
const form = ref({ title: '', startAt: '', endAt: '', checkInStartAt: '', checkInEndAt: '' });
const correction = ref<{ userId: string; status: 'present' | 'leave' | 'absent'; reason: string }>({
  userId: '',
  status: 'present',
  reason: '',
});
const comments = ref<Record<string, string>>({});
const recordsLoading = ref(false),
  recordsError = ref('');
const correctionsLoading = ref(false),
  correctionsError = ref('');
const qrLoading = ref(false),
  qrError = ref('');
const detailUserId = ref('');
const session = computed(() => sessions.value.find((s) => s.id === selected.value));
const counts = computed(() =>
  Object.fromEntries(
    ['present', 'leave', 'absent', 'pending'].map((status) => [
      status,
      records.value.filter((r) => r.status === status).length,
    ]),
  ),
);
const pendingLeaves = computed(
  () => leaves.value.filter((leave) => leave.status === 'pending').length,
);
const name = (id: string) => users.value.find((u) => u.id === id)?.name ?? id;
const title = (id: string) => sessions.value.find((s) => s.id === id)?.title ?? id;
const names = computed(() => Object.fromEntries(users.value.map((user) => [user.id, user.name])));
const detailRecord = computed(
  () => records.value.find((record) => record.userId === detailUserId.value) ?? null,
);
const detailCorrections = computed(() =>
  corrections.value.filter((item) => item.userId === detailUserId.value),
);
const isEnded = (value?: StudySession) => !!value && Date.parse(value.endAt) <= Date.now();
let timer: ReturnType<typeof setInterval> | undefined,
  disposed = false,
  polling = false,
  qrGeneration = 0;
async function refresh() {
  if (disposed) return;
  const data = await Promise.all([
    request<StudySession[]>('/sessions'),
    request<User[]>('/users'),
    request<LeaveRequest[]>('/leave-requests'),
    request<MakeupRecord[]>('/makeups'),
  ]);
  if (disposed) return;
  [sessions.value, users.value, leaves.value, makeups.value] = data;
  if (!selected.value && sessions.value.length) selected.value = sessions.value[0].id;
}
async function refreshAttendance() {
  const id = selected.value;
  recordsError.value = '';
  if (!id) {
    records.value = [];
    recordsLoading.value = false;
    return;
  }
  if (!records.value.length) recordsLoading.value = true;
  try {
    const data = await request<AttendanceRecord[]>('/sessions/' + id + '/attendance');
    if (id === selected.value && !disposed) records.value = data;
  } catch (e) {
    if (id === selected.value && !disposed) recordsError.value = errorText(e);
  } finally {
    if (id === selected.value && !disposed) recordsLoading.value = false;
  }
}
async function refreshCorrections() {
  const id = selected.value;
  correctionsError.value = '';
  if (!id) {
    corrections.value = [];
    correctionsLoading.value = false;
    return;
  }
  if (!corrections.value.length) correctionsLoading.value = true;
  try {
    const data = await request<AttendanceCorrection[]>('/sessions/' + id + '/corrections');
    if (id === selected.value && !disposed) corrections.value = data;
  } catch (e) {
    if (id === selected.value && !disposed) correctionsError.value = errorText(e);
  } finally {
    if (id === selected.value && !disposed) correctionsLoading.value = false;
  }
}
async function refreshQr() {
  const id = selected.value;
  if (!id || !session.value?.checkInEnabled || selectedTab.value !== 'sessions') {
    qr.value = '';
    qrLink.value = '';
    qrError.value = '';
    qrLoading.value = false;
    return;
  }
  if (!qr.value) qrLoading.value = true;
  qrError.value = '';
  const generation = ++qrGeneration;
  const requestedAt = performance.now();
  try {
    const token = await request<{
      token: string;
      rotateAt: string;
      serverNow: string;
      publicOrigin: string | null;
    }>('/sessions/' + id + '/check-in/token');
    const link =
      (token.publicOrigin ?? location.origin) + '/check-in#session=' + id + '&token=' + token.token;
    const data =
      link === qrLink.value
        ? qr.value
        : await QRCode.toDataURL(link, { width: 720, margin: 4, errorCorrectionLevel: 'M' });
    if (
      disposed ||
      generation !== qrGeneration ||
      id !== selected.value ||
      selectedTab.value !== 'sessions'
    )
      return;
    qrLink.value = link;
    qr.value = data;
    rotationDeadline =
      requestedAt + Math.max(0, Date.parse(token.rotateAt) - Date.parse(token.serverNow));
    tickRotation();
  } catch (e) {
    if (!disposed && generation === qrGeneration && id === selected.value)
      qrError.value = errorText(e);
  } finally {
    if (generation === qrGeneration) qrLoading.value = false;
  }
}
async function loadWorkspace() {
  await Promise.all([refreshAttendance(), refreshCorrections(), refreshQr()]);
}
async function poll() {
  if (polling || busy.value || disposed || currentUser.value?.role !== 'admin') return;
  polling = true;
  try {
    await refresh();
    if (selectedTab.value === 'sessions') await loadWorkspace();
  } catch (e) {
    if (!disposed) {
      error.value = errorText(e);
      qr.value = '';
      qrLink.value = '';
    }
  } finally {
    polling = false;
    loading.value = false;
  }
}
onMounted(() => {
  void poll();
  timer = setInterval(() => void poll(), 3000);
  clock = setInterval(tickRotation, 250);
});
onUnmounted(() => {
  disposed = true;
  if (timer) clearInterval(timer);
  if (clock) clearInterval(clock);
  qrGeneration++;
});
watch([selected, selectedTab], () => {
  closePresentation();
  qr.value = '';
  qrLink.value = '';
  qrError.value = '';
  records.value = [];
  corrections.value = [];
  recordsError.value = '';
  correctionsError.value = '';
  detailUserId.value = '';
  recordsLoading.value = selectedTab.value === 'sessions';
  correctionsLoading.value = selectedTab.value === 'sessions';
  qrGeneration++;
  void poll();
});
async function action(task: () => Promise<unknown>, message: string) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  feedback.value = '';
  try {
    await task();
    feedback.value = message;
    await refresh();
    if (selectedTab.value === 'sessions') await loadWorkspace();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
const utc = (value: string) => new Date(value + ':00+08:00').toISOString();
async function createSession() {
  await action(async () => {
    const { title, startAt, endAt, checkInStartAt, checkInEndAt } = form.value;
    const created = await request<StudySession>('/sessions', 'POST', {
      title,
      startAt: utc(startAt),
      endAt: utc(endAt),
      checkInStartAt: utc(checkInStartAt),
      checkInEndAt: utc(checkInEndAt),
    });
    selected.value = created.id;
    form.value = { title: '', startAt: '', endAt: '', checkInStartAt: '', checkInEndAt: '' };
  }, '自习已创建。');
}
async function toggle() {
  if (!session.value) return;
  const id = session.value.id,
    open = !session.value.checkInEnabled;
  if (!open && !confirm('关闭后当前二维码立即失效。确认关闭？')) return;
  await action(
    () => request('/sessions/' + id + '/check-in/' + (open ? 'open' : 'close'), 'POST'),
    open ? '已开启签到。' : '已关闭签到。',
  );
}
async function correct() {
  if (!selected.value || !confirm('确认修改该参与者的考勤状态？')) return;
  const { userId, status, reason } = correction.value;
  await action(
    () =>
      request('/sessions/' + selected.value + '/attendance/' + userId, 'PATCH', { status, reason }),
    '考勤已更正。',
  );
}
async function review(leave: LeaveRequest, decision: 'approved' | 'rejected') {
  if (!confirm('确认提交审批结果？')) return;
  await action(
    () =>
      request('/leave-requests/' + leave.id + '/review', 'POST', {
        decision,
        comment: comments.value[leave.id] ?? '',
      }),
    '审批已完成。',
  );
}
async function promote(user: User) {
  if (!confirm('确认授予 ' + user.name + ' 管理员权限？')) return;
  await action(
    () => request('/users/' + user.id + '/role', 'PATCH', { role: 'admin' }),
    '已授予管理员权限。',
  );
}
const tabs = [
  { id: 'sessions', label: '自习与考勤' },
  { id: 'leave', label: '请假审批' },
  { id: 'makeup', label: '补自习记录' },
  { id: 'users', label: '用户管理' },
  { id: 'reports', label: '历史与导出' },
];
</script>
<template>
  <section v-if="currentUser?.role !== 'admin'" class="panel">
    <h1>没有管理权限</h1>
    <RouterLink to="/">返回我的自习</RouterLink>
  </section>
  <template v-else>
    <PageIntro eyebrow="02 / ADMINISTRATION" title="管理中心" description="自习安排、考勤与审批">
      <template #actions>
        <button class="secondary" :disabled="busy || loading" @click="poll">刷新</button>
      </template>
      <template #aside>
        <div v-if="!loading && !error" class="admin-overview">
          <div>
            <strong>{{ sessions.length }}</strong><span>自习场次</span>
          </div>
          <div>
            <strong>{{ pendingLeaves }}</strong><span>待审批</span>
          </div>
        </div>
      </template>
    </PageIntro>
    <nav v-motion-track class="tabs motion-track" aria-label="管理功能">
      <span class="motion-indicator" aria-hidden="true"></span
      ><button
        v-for="tab in tabs"
        :key="tab.id"
        :class="{ active: selectedTab === tab.id }"
        :aria-pressed="selectedTab === tab.id"
        class="secondary"
        @click="selectedTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </nav>
    <StateMessage v-if="loading" kind="loading" message="正在加载…" />
    <StateMessage v-if="error" kind="error" :message="error" />
    <StateMessage v-if="feedback" kind="success" :message="feedback" />
    <template v-if="selectedTab === 'sessions'">
      <div class="columns admin-workspace">
        <section class="panel motion-tab planning-panel">
          <SectionHeading eyebrow="PLAN" title="新建自习" />
          <form @submit.prevent="createSession">
            <label>名称<input v-model="form.title" required maxlength="100" /></label>
            <fieldset class="time-group">
              <legend>01 / 自习时间</legend>
              <label
                >开始时间（北京时间）<input v-model="form.startAt" type="datetime-local" required
              /></label>
              <label
                >结束时间（北京时间）<input v-model="form.endAt" type="datetime-local" required
              /></label>
            </fieldset>
            <fieldset class="time-group">
              <legend>02 / 签到窗口</legend>
              <label
                >签到开始<input v-model="form.checkInStartAt" type="datetime-local" required
              /></label>
              <label
                >签到截止<input v-model="form.checkInEndAt" type="datetime-local" required
              /></label>
            </fieldset>
            <button :disabled="busy">创建自习</button>
          </form>
        </section>
        <section class="panel qr-panel">
          <SectionHeading eyebrow="LIVE CHECK-IN" title="动态二维码">
            <template #aside>
              <span v-if="session" class="session-switch" :data-enabled="session.checkInEnabled"
                ><span aria-hidden="true"></span
                >{{ session.checkInEnabled ? '签到开关已开启' : '签到开关未开启' }}</span
              >
            </template>
          </SectionHeading>
          <label
            >自习<select v-model="selected">
              <option v-if="!sessions.length" value="">暂无自习</option>
              <option v-for="s in sessions" :key="s.id" :value="s.id">
                {{ s.title }} · {{ dateTime(s.startAt) }}
              </option>
            </select></label
          >
          <template v-if="session"
            ><div class="qr-control">
              <div>
                <span class="muted">签到截止</span>
                <p>
                  <time :datetime="session.checkInEndAt">{{ dateTime(session.checkInEndAt) }}</time>
                </p>
              </div>
              <button
                :class="{ secondary: session.checkInEnabled }"
                :disabled="busy"
                @click="toggle"
              >
                {{ session.checkInEnabled ? '关闭签到' : '开启签到' }}
              </button>
            </div>
            <StateMessage v-if="qrLoading && !qr" kind="loading" message="正在生成动态二维码…" />
            <StateMessage v-if="qrError" kind="error" :message="qrError" />
            <div v-if="qr" class="qr">
              <div class="qr-paper"><img :src="qr" alt="动态签到二维码" /></div>
              <p class="qr-meta">
                {{ countdown }} 秒内刷新 · {{ counts.present ?? 0 }}/{{
                  session.participantIds.length
                }}
                已到
              </p>
              <div class="qr-metrics">
                <div>
                  <span>二维码轮换</span
                  ><strong>{{ countdown > 0 ? countdown + ' 秒' : '等待刷新' }}</strong>
                </div>
                <div>
                  <span>已到 / 应到</span
                  ><strong>{{ counts.present ?? 0 }}/{{ session.participantIds.length }}</strong>
                </div>
              </div>
              <div class="qr-attendance-track" aria-hidden="true">
                <span
                  :style="{
                    transform:
                      'scaleX(' +
                      Math.min(
                        1,
                        (counts.present ?? 0) / Math.max(1, session.participantIds.length),
                      ) +
                      ')',
                  }"
                ></span>
              </div>
              <div class="actions qr-actions">
                <button type="button" class="secondary" @click="showPresentation">投影模式</button
                ><a :href="qrLink" target="_blank" rel="noreferrer">签到链接</a>
              </div>
            </div>
            <div v-else-if="!qrLoading" class="qr-placeholder">
              <span class="scan-symbol" aria-hidden="true"></span>
              <p class="muted">
                {{
                  session.checkInEnabled
                    ? '二维码暂不可用，等待刷新。'
                    : '签到开启后显示动态二维码。'
                }}
              </p>
            </div>
          </template>
          <div v-else class="qr-placeholder">
            <span class="scan-symbol" aria-hidden="true"></span>
            <p class="muted">创建或选择自习后开启签到。</p>
          </div>
          <dialog ref="presentation" class="projection" aria-labelledby="projection-title">
            <div v-if="session" class="projection-layout">
              <header class="projection-header">
                <div>
                  <p class="eyebrow">QIANDAO / LIVE CHECK-IN</p>
                  <h2 id="projection-title">{{ session.title }}</h2>
                  <p class="projection-deadline">签到截止：{{ dateTime(session.checkInEndAt) }}</p>
                </div>
                <button type="button" class="secondary" autofocus @click="closePresentation">
                  退出投影
                </button>
              </header>
              <div class="projection-body">
                <div v-if="qr" class="projection-code"><img :src="qr" alt="投影签到二维码" /></div>
                <div v-else class="projection-code projection-empty" role="status">
                  <p>{{ session.checkInEnabled ? '二维码暂不可用' : '签到已关闭' }}</p>
                </div>
                <div class="projection-details">
                  <p class="eyebrow">ATTENDANCE / 实时考勤</p>
                  <div class="projection-number">
                    {{ counts.present ?? 0 }}<span> / {{ session.participantIds.length }}</span>
                  </div>
                  <p>已到人数 / 应到人数</p>
                  <div class="attendance-meter" aria-hidden="true">
                    <span
                      :style="{
                        transform:
                          'scaleX(' +
                          Math.min(
                            1,
                            (counts.present ?? 0) / Math.max(1, session.participantIds.length),
                          ) +
                          ')',
                      }"
                    ></span>
                  </div>
                  <div v-if="qr" class="projection-countdown">
                    <strong>{{ countdown }}</strong><span>{{
                      countdown > 0 ? '秒后轮换' : '等待刷新'
                    }}</span>
                  </div>
                  <p v-if="qr" class="projection-instruction">请使用手机相机或站内扫码功能签到。</p>
                  <p v-if="error" role="alert" class="error">{{ error }}</p>
                  <button
                    v-if="session.checkInEnabled"
                    type="button"
                    :disabled="busy"
                    class="secondary"
                    @click="toggle"
                  >
                    关闭签到
                  </button>
                </div>
              </div>
            </div>
          </dialog>
        </section>
      </div>
      <section v-if="session" class="panel motion-tab" aria-label="考勤记录与更正">
        <SectionHeading eyebrow="ATTENDANCE" title="考勤记录">
          <template #aside>
            <span v-if="isEnded(session)" class="tag historical">已结束 · 历史快照</span>
            <span v-else class="section-count">实时</span>
          </template>
        </SectionHeading>
        <p class="muted small">
          {{ session.title }} · {{ dateTime(session.startAt) }} 至
          {{ dateTime(session.endAt) }}（北京时间）
        </p>
        <StatGrid :counts="counts" />
        <StateMessage v-if="recordsLoading" kind="loading" message="正在加载考勤…" />
        <StateMessage v-if="recordsError" kind="error" :message="recordsError" />
        <EmptyState
          v-if="!recordsLoading && !recordsError && !records.length"
          message="暂无考勤记录。"
          hint="场次创建后会自动为参与者生成待定考勤记录。"
        />
        <div v-else-if="records.length" class="table-wrap">
          <table>
            <caption class="sr-only">
              {{
                session.title
              }}
              考勤记录（北京时间）
            </caption>
            <thead>
              <tr>
                <th scope="col">姓名</th>
                <th scope="col">状态</th>
                <th scope="col">签到时间</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="record in records" :key="record.id">
                <td>{{ name(record.userId) }}</td>
                <td>
                  <StatusTag :status="record.status" />
                </td>
                <td>{{ dateTime(record.checkedInAt) }}</td>
                <td>
                  <button
                    class="secondary compact"
                    type="button"
                    :aria-label="'查看 ' + name(record.userId) + ' 的考勤详情'"
                    @click="detailUserId = record.userId"
                  >
                    查看详情
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AttendanceDetail
          v-if="detailRecord"
          :record="detailRecord"
          :names="names"
          :historical="isEnded(session)"
          :corrections="detailCorrections"
          @close="detailUserId = ''"
        />
        <h3>人工更正</h3>
        <form class="inline-form" @submit.prevent="correct">
          <label
            >参与者<select v-model="correction.userId" required>
              <option value="">请选择</option>
              <option
                v-for="record in records.filter((r) => r.userId !== currentUser?.id)"
                :key="record.userId"
                :value="record.userId"
              >
                {{ name(record.userId) }}
              </option>
            </select></label
          ><label
            >状态<select v-model="correction.status">
              <option value="present">已到</option>
              <option value="leave">请假</option>
              <option value="absent">缺勤</option>
            </select></label
          ><label>原因<input v-model="correction.reason" required maxlength="500" /></label
          ><button :disabled="busy">更正</button>
        </form>
      </section>
      <section v-if="session" class="panel motion-tab" aria-label="更正审计">
        <SectionHeading
          eyebrow="AUDIT"
          title="更正审计"
          :meta="corrections.length ? corrections.length + ' 条' : ''"
        />
        <p class="muted small">
          管理员更正会记录操作人、变更前后的状态、原因与时间（北京时间），按时间倒序展示。
        </p>
        <StateMessage v-if="correctionsLoading" kind="loading" message="正在加载更正记录…" />
        <StateMessage v-if="correctionsError" kind="error" :message="correctionsError" />
        <button
          v-if="correctionsError"
          class="secondary compact"
          type="button"
          @click="refreshCorrections"
        >
          重新加载更正记录
        </button>
        <CorrectionTrail
          v-if="!correctionsLoading && !correctionsError"
          :corrections="corrections"
          :names="names"
        />
      </section>
    </template>
    <section v-if="selectedTab === 'leave'" class="panel motion-tab">
      <SectionHeading
        eyebrow="LEAVE"
        title="请假审批"
        :meta="leaves.length ? leaves.length + ' 条' : ''"
      />
      <EmptyState
        v-if="!loading && !leaves.length"
        message="暂无申请。"
        hint="学生提交请假申请后会显示在这里。"
      />
      <article v-for="leave in leaves" :key="leave.id" class="record">
        <strong
          >{{ name(leave.userId) }} · {{ title(leave.sessionId) }} ·
          {{ leaveStatusLabel[leave.status] }}</strong
        >
        <p>
          {{ users.find((u) => u.id === leave.userId)?.studentNo }} ·
          {{ dateTime(leave.submittedAt) }}
        </p>
        <p>{{ leave.reason }}</p>
        <p v-if="leave.reviewComment">审批意见：{{ leave.reviewComment }}</p>
        <p v-if="leave.status === 'approved' && !leave.effective">当前已失效，保留历史审批。</p>
        <div
          v-if="leave.status === 'pending' && leave.userId !== currentUser?.id"
          class="inline-form"
        >
          <label>审批意见（驳回必填）<input v-model="comments[leave.id]" maxlength="500" /></label
          ><button :disabled="busy" @click="review(leave, 'approved')">批准</button
          ><button
            class="secondary"
            :disabled="busy || !comments[leave.id]?.trim()"
            @click="review(leave, 'rejected')"
          >
            驳回
          </button>
        </div>
      </article>
    </section>
    <section v-if="selectedTab === 'makeup'" class="panel motion-tab">
      <SectionHeading
        eyebrow="MAKEUP"
        title="补自习记录"
        :meta="makeups.length ? makeups.length + ' 条' : ''"
      />
      <EmptyState
        v-if="!loading && !makeups.length"
        message="暂无凭证。"
        hint="学生提交补自习凭证后会显示在这里。"
      />
      <article v-for="m in makeups" :key="m.id" class="record">
        <strong>{{ name(m.userId) }} · {{ title(m.sessionId) }}</strong>
        <p>
          {{ dateTime(m.submittedAt) }} ·
          {{ m.effective ? '凭证已收到（未经核验）' : '历史凭证，当前失效' }}
        </p>
        <div class="photos">
          <a
            v-for="id in m.imageIds"
            :key="id"
            :href="'/api/v1/makeups/' + m.id + '/images/' + id"
            target="_blank"
            rel="noreferrer"
            ><img :src="'/api/v1/makeups/' + m.id + '/images/' + id" alt="查看补自习照片"
          /></a>
        </div>
      </article>
    </section>
    <section v-if="selectedTab === 'users'" class="panel motion-tab">
      <SectionHeading
        eyebrow="PEOPLE"
        title="用户管理"
        :meta="users.length ? users.length + ' 人' : ''"
      />
      <p class="muted">授予管理权限不会变更参与自习的义务或历史记录。</p>
      <EmptyState v-if="!loading && !users.length" message="暂无用户。" />
      <div v-for="u in users" :key="u.id" class="record heading">
        <div>
          <strong>{{ u.name }}</strong>
          <p>{{ u.studentNo }} · {{ u.role === 'admin' ? '管理员' : '学生' }}</p>
        </div>
        <button v-if="u.role === 'student'" :disabled="busy" @click="promote(u)">授予管理员</button>
      </div>
    </section>
    <section v-if="selectedTab === 'reports'" class="panel motion-tab">
      <SectionHeading
        eyebrow="HISTORY"
        title="历史与导出"
        :meta="sessions.length ? sessions.length + ' 场' : ''"
      />
      <EmptyState
        v-if="!loading && !sessions.length"
        message="暂无自习。"
        hint="创建自习后可按场次选择并导出考勤。"
      />
      <form
        v-else-if="sessions.length"
        @submit.prevent="action(() => downloadReport(reportIds), '报表已下载。')"
      >
        <label v-for="s in sessions" :key="s.id" class="check"
          ><input v-model="reportIds" type="checkbox" :value="s.id" />{{ s.title }} ·
          {{ dateTime(s.startAt)
          }}<button
            type="button"
            class="secondary"
            @click="
              selected = s.id;
              selectedTab = 'sessions';
            "
          >
            查看考勤
          </button></label
        ><button :disabled="busy || !reportIds.length">
          下载 XLSX（{{ reportIds.length }} 场）
        </button>
      </form>
    </section>
  </template>
</template>
