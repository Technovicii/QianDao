<script setup lang="ts">
import { computed } from 'vue';
import { statusLabel } from '../api/client.ts';

const props = withDefaults(defineProps<{ status?: string; label?: string }>(), {
  status: '',
  label: '',
});

const text = computed(() => props.label || statusLabel[props.status] || props.status || '—');
const dataStatus = computed(() =>
  props.status && statusLabel[props.status] ? props.status : undefined,
);
</script>

<template>
  <span class="tag" :data-status="dataStatus">{{ text }}</span>
</template>
