<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type {
  StudySession,
  AttendanceRecord,
  LeaveRequest,
  MakeupRecord,
  User,
} from '@qiandao/contracts';
import { currentUser, dateTime, request, leaveStatusLabel, errorText } from '../api/client.ts';
import EmptyState from '../components/EmptyState.vue';
import PageIntro from '../components/PageIntro.vue';
import SectionHeading from '../components/SectionHeading.vue';
import StatGrid from '../components/StatGrid.vue';
import StateMessage from '../components/StateMessage.vue';
import StatusTag from '../components/StatusTag.vue';

const sessions = ref<StudySession[]>([]),
  attendance = ref<AttendanceRecord[]>([]),
  leaves = ref<LeaveRequest[]>([]),
  makeups = ref<MakeupRecord[]>([]);
const loading = ref(true),
  busy = ref(false),
  error = ref(''),
  feedback = ref('');
const leaveSession = ref(''),
  reason = ref(''),
  makeupSession = ref('');
const photos = ref<File[]>([]),
  previews = ref<string[]>([]);
const status = (id: string) => attendance.value.find((a) => a.sessionId === id)?.status;
const personalCounts = computed(() => ({
  present: attendance.value.filter((a) => a.status === 'present').length,
  leave: attendance.value.filter((a) => a.status === 'leave').length,
  absent: attendance.value.filter((a) => a.status === 'absent').length,
  pending: attendance.value.filter((a) => a.status === 'pending').length,
}));
const sessionTitle = (id: string) => sessions.value.find((s) => s.id === id)?.title ?? id;
const leaveOptions = computed(() =>
  sessions.value.filter(
    (s) =>
      s.participantIds.includes(currentUser.value?.id ?? '') &&
      Date.parse(s.endAt) > Date.now() &&
      status(s.id) === 'pending' &&
      !leaves.value.some((l) => l.sessionId === s.id && (l.status === 'pending' || l.effective)),
  ),
);
const makeupOptions = computed(() =>
  sessions.value.filter(
    (s) =>
      Date.parse(s.endAt) <= Date.now() &&
      status(s.id) === 'leave' &&
      leaves.value.some((l) => l.sessionId === s.id && l.effective) &&
      !makeups.value.some((m) => m.sessionId === s.id && m.effective),
  ),
);
async function refresh() {
  loading.value = true;
  error.value = '';
  try {
    const identity = await request<User>('/auth/me');
    if (currentUser.value?.id === identity.id) currentUser.value = identity;
    [sessions.value, attendance.value, leaves.value, makeups.value] = await Promise.all([
      request<StudySession[]>('/sessions'),
      request<AttendanceRecord[]>('/attendance/me'),
      request<LeaveRequest[]>('/leave-requests/me'),
      request<MakeupRecord[]>('/makeups/me'),
    ]);
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(refresh);
function clearPhotos() {
  previews.value.forEach((url) => URL.revokeObjectURL(url));
  previews.value = [];
  photos.value = [];
}
onUnmounted(clearPhotos);
function selectPhotos(event: Event) {
  clearPhotos();
  photos.value = Array.from((event.target as HTMLInputElement).files ?? []);
  previews.value = photos.value.map((file) => URL.createObjectURL(file));
}
async function submitLeave() {
  busy.value = true;
  error.value = '';
  feedback.value = '';
  try {
    await request('/leave-requests', 'POST', {
      sessionId: leaveSession.value,
      reason: reason.value,
    });
    reason.value = '';
    leaveSession.value = '';
    feedback.value = '请假申请已提交。';
    await refresh();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
async function submitMakeup() {
  busy.value = true;
  error.value = '';
  feedback.value = '';
  try {
    const form = new FormData();
    photos.value.forEach((photo) => form.append('photos', photo));
    await request('/makeups?sessionId=' + encodeURIComponent(makeupSession.value), 'POST', form);
    clearPhotos();
    makeupSession.value = '';
    feedback.value = '补自习凭证已收到，尚不代表实际完成已获核验。';
    await refresh();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <PageIntro eyebrow="01 / MY STUDY" title="我的自习" description="查看自习安排和个人记录">
    <template #actions>
      <RouterLink class="action" to="/check-in">扫码签到</RouterLink>
      <button class="secondary" :disabled="loading || busy" @click="refresh">刷新</button>
    </template>
    <template #aside>
      <StatGrid
        v-if="!loading && !error"
        class="personal-summary"
        label="个人考勤记录统计"
        :counts="personalCounts"
      />
    </template>
  </PageIntro>
  <StateMessage v-if="loading" kind="loading" message="正在加载…" />
  <StateMessage v-if="error" kind="error" :message="error" />
  <StateMessage v-if="feedback" kind="success" :message="feedback" />
  <section class="panel schedule-panel">
    <SectionHeading
      eyebrow="SCHEDULE"
      title="自习安排"
      :meta="loading ? '' : sessions.length + ' 场'"
    />
    <EmptyState
      v-if="!loading && !sessions.length"
      message="暂无自习安排。"
      hint="管理员创建自习后会显示在这里。"
    />
    <div v-else class="schedule-list">
      <article
        v-for="session in sessions"
        :key="session.id"
        class="record schedule-record"
        :data-status="status(session.id)"
      >
        <div class="heading">
          <strong>{{ session.title }}</strong>
          <StatusTag
            :status="status(session.id)"
            :label="status(session.id) ? undefined : '不参与'"
          />
        </div>
        <dl class="session-times">
          <div>
            <dt>自习时段</dt>
            <dd>
              <time :datetime="session.startAt">{{ dateTime(session.startAt) }}</time> 至
              <time :datetime="session.endAt">{{ dateTime(session.endAt) }}</time>
            </dd>
          </div>
          <div>
            <dt>签到时段</dt>
            <dd>
              <time :datetime="session.checkInStartAt">{{ dateTime(session.checkInStartAt) }}</time>
              至 <time :datetime="session.checkInEndAt">{{ dateTime(session.checkInEndAt) }}</time>
            </dd>
          </div>
        </dl>
        <p class="session-switch" :data-enabled="session.checkInEnabled">
          <span aria-hidden="true"></span>签到开关：{{
            session.checkInEnabled ? '已开启' : '未开启'
          }}
        </p>
      </article>
    </div>
  </section>
  <div class="columns">
    <section class="panel">
      <SectionHeading
        eyebrow="LEAVE"
        title="请假申请"
        :meta="leaves.length ? leaves.length + ' 条' : ''"
      />
      <EmptyState
        v-if="!loading && !leaveOptions.length"
        message="暂无可申请的自习。"
        hint="仅可对未结束、考勤待定且没有有效申请的自习请假。"
      />
      <form v-else-if="leaveOptions.length" @submit.prevent="submitLeave">
        <label
          >自习<select v-model="leaveSession" required>
            <option disabled value="">请选择</option>
            <option v-for="s in leaveOptions" :key="s.id" :value="s.id">{{ s.title }}</option>
          </select></label
        >
        <label
          >请假原因<textarea v-model="reason" maxlength="500" required rows="3"></textarea></label
        ><button :disabled="busy">提交请假</button>
      </form>
      <h3>申请记录</h3>
      <EmptyState v-if="!loading && !leaves.length" message="暂无申请。" />
      <article v-for="leave in leaves" :key="leave.id" class="record">
        <strong>{{ sessionTitle(leave.sessionId) }} · {{ leaveStatusLabel[leave.status] }}</strong>
        <p>{{ leave.reason }}</p>
        <p v-if="leave.reviewComment">审批意见：{{ leave.reviewComment }}</p>
        <p v-if="leave.status === 'approved' && !leave.effective">历史审批，当前已失效</p>
      </article>
    </section>
    <section class="panel">
      <SectionHeading
        eyebrow="MAKEUP"
        title="补自习"
        :meta="makeups.length ? makeups.length + ' 条' : ''"
      />
      <EmptyState
        v-if="!loading && !makeupOptions.length"
        message="暂无符合条件的自习。"
        hint="补自习凭证仅适用于已结束且请假获批的自习。"
      />
      <form v-else-if="makeupOptions.length" @submit.prevent="submitMakeup">
        <label
          >已结束且请假获批的自习<select v-model="makeupSession" required>
            <option disabled value="">请选择</option>
            <option v-for="s in makeupOptions" :key="s.id" :value="s.id">{{ s.title }}</option>
          </select></label
        >
        <label
          >照片（1–3 张，每张最多 5 MB）<input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            required
            @change="selectPhotos"
        /></label>
        <div class="photos">
          <img v-for="url in previews" :key="url" :src="url" alt="待上传照片预览" />
        </div>
        <button
          :disabled="
            busy ||
            !photos.length ||
            photos.length > 3 ||
            photos.some((p) => p.size > 5 * 1024 * 1024)
          "
        >
          提交凭证
        </button>
      </form>
      <h3>提交记录</h3>
      <EmptyState v-if="!loading && !makeups.length" message="暂无记录。" />
      <article v-for="makeup in makeups" :key="makeup.id" class="record">
        <strong>{{ sessionTitle(makeup.sessionId) }}</strong>
        <p>
          {{ dateTime(makeup.submittedAt) }} ·
          {{ makeup.effective ? '凭证已收到' : '历史凭证，当前失效' }}
        </p>
        <div class="photos">
          <img
            v-for="id in makeup.imageIds"
            :key="id"
            :src="'/api/v1/makeups/' + makeup.id + '/images/' + id"
            alt="补自习凭证"
          />
        </div>
      </article>
    </section>
  </div>
</template>
