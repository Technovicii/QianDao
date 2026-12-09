<script setup lang="ts">
import { computed } from 'vue';
import type { AttendanceCorrection } from '@qiandao/contracts';
import { dateTime } from '../api/client.ts';
import EmptyState from './EmptyState.vue';
import StatusTag from './StatusTag.vue';

const props = withDefaults(
  defineProps<{
    corrections: AttendanceCorrection[];
    names: Record<string, string>;
    emptyMessage?: string;
  }>(),
  { emptyMessage: '暂无更正记录。' },
);

const ordered = computed(() => [...props.corrections].reverse());
const who = (id: string) => props.names[id] ?? id;
</script>

<template>
  <ol v-if="ordered.length" class="audit-list" aria-label="更正审计记录">
    <li v-for="item in ordered" :key="item.id" class="audit-item">
      <div class="audit-head">
        <strong class="audit-who">{{ who(item.userId) }}</strong>
        <span class="audit-transition">
          <StatusTag :status="item.previousStatus" />
          <span class="audit-arrow" aria-hidden="true">→</span>
          <span class="sr-only">变更为</span>
          <StatusTag :status="item.newStatus" />
        </span>
      </div>
      <p class="audit-meta">
        <span>操作人：{{ who(item.operatorId) }}</span>
        <span>{{ dateTime(item.createdAt) }}（北京时间）</span>
      </p>
      <p class="audit-reason">原因：{{ item.reason }}</p>
    </li>
  </ol>
  <EmptyState v-else :message="props.emptyMessage" />
</template>
