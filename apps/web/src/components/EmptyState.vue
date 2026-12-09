<script setup lang="ts">
withDefaults(defineProps<{ message: string; hint?: string }>(), { hint: '' });
</script>

<template>
  <div class="empty-state">
    <span class="empty-mark" aria-hidden="true"></span>
    <p class="empty-title">{{ message }}</p>
    <p v-if="hint" class="muted small">{{ hint }}</p>
    <slot />
  </div>
</template>
