<script setup lang="ts">
import { statusLabel } from '../api/client.ts';

const props = withDefaults(
  defineProps<{
    counts: Record<string, number>;
    statuses?: readonly string[];
    label?: string;
  }>(),
  {
    statuses: () => ['present', 'leave', 'absent', 'pending'],
    label: '',
  },
);
</script>

<template>
  <div class="stats" :aria-label="props.label || undefined">
    <div v-for="key in props.statuses" :key="key" :data-status="key">
      <strong>{{ props.counts[key] ?? 0 }}</strong>{{ statusLabel[key] ?? key }}
    </div>
  </div>
</template>
