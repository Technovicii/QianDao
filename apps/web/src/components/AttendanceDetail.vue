<script setup lang="ts">
import type { AttendanceCorrection, AttendanceRecord } from '@qiandao/contracts';
import { computed } from 'vue';
import { dateTime } from '../api/client.ts';
import CorrectionTrail from './CorrectionTrail.vue';
import StatusTag from './StatusTag.vue';

const props = defineProps<{
  record: AttendanceRecord;
  names: Record<string, string>;
  historical: boolean;
  corrections: AttendanceCorrection[];
}>();

const emit = defineEmits<{ close: [] }>();

const who = (id?: string) => (id ? (props.names[id] ?? id) : '系统');
const title = computed(() => who(props.record.userId) + ' 的考勤详情');
</script>

<template>
  <section class="detail-panel" aria-label="考勤详情">
    <div class="section-heading">
      <div>
        <p class="eyebrow">RECORD DETAIL</p>
        <h3>{{ title }}</h3>
      </div>
      <button class="secondary compact" type="button" @click="emit('close')">关闭详情</button>
    </div>
    <dl class="detail-grid">
      <div>
        <dt>姓名</dt>
        <dd>{{ who(props.record.userId) }}</dd>
      </div>
      <div>
        <dt>当前状态</dt>
        <dd><StatusTag :status="props.record.status" /></dd>
      </div>
      <div>
        <dt>签到时间</dt>
        <dd>{{ dateTime(props.record.checkedInAt) }}</dd>
      </div>
      <div>
        <dt>最后更新</dt>
        <dd>{{ dateTime(props.record.updatedAt) }}</dd>
      </div>
      <div>
        <dt>最后操作人</dt>
        <dd>{{ who(props.record.updatedBy) }}</dd>
      </div>
    </dl>
    <p v-if="props.historical" class="muted small">
      该场次已结束，考勤为已结算的历史快照；签到时点与操作记录均已保留。
    </p>
    <h4>该参与者的更正历史</h4>
    <CorrectionTrail
      :corrections="props.corrections"
      :names="props.names"
      empty-message="该参与者暂无更正记录。"
    />
  </section>
</template>
