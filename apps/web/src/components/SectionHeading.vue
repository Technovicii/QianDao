<script setup lang="ts">
withDefaults(defineProps<{ title: string; eyebrow?: string; meta?: string }>(), {
  eyebrow: '',
  meta: '',
});
</script>

<template>
  <div class="section-heading">
    <div>
      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <h2>{{ title }}</h2>
    </div>
    <span v-if="meta" class="section-count">{{ meta }}</span>
    <slot name="aside" />
  </div>
</template>
