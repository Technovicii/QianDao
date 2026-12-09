<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  kind: 'loading' | 'error' | 'success' | 'notice';
  message: string;
}>();

const variantClass = computed(() => (props.kind === 'loading' ? 'loading-state' : props.kind));
const role = computed(() => {
  if (props.kind === 'error') return 'alert';
  if (props.kind === 'loading' || props.kind === 'success') return 'status';
  return undefined;
});
</script>

<template>
  <p v-if="props.message" :class="variantClass" :role="role">{{ props.message }}</p>
</template>
