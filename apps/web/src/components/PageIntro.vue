<script setup lang="ts">
withDefaults(defineProps<{ eyebrow: string; title: string; description?: string }>(), {
  description: '',
});
</script>

<template>
  <section class="page-intro">
    <div class="intro-content">
      <p class="eyebrow">{{ eyebrow }}</p>
      <h1>{{ title }}</h1>
      <p v-if="description" class="muted">{{ description }}</p>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </div>
    <div v-if="$slots.aside" class="intro-aside"><slot name="aside" /></div>
  </section>
</template>
