<script setup lang="ts">
// 高质量静态图解包装组件：用于包裹内联 SVG 或结构示意图
defineProps<{
  title?: string
  cap?: string
  p?: string
  size?: 'sm' | 'md' | 'full'
  badge?: string
}>()
</script>

<template>
  <figure class="diagram" :class="size">
    <div v-if="title" class="diagram-h">
      <span class="diagram-badge">{{ badge || '图解' }}</span>
      <span class="diagram-title" v-html="title" />
      <span v-if="p && !cap" class="src diagram-src">P{{ p }}</span>
    </div>
    <div class="diagram-body">
      <slot />
    </div>
    <figcaption v-if="cap || (!title && p)" class="diagram-cap">
      <span v-if="cap" v-html="cap" />
      <span v-if="p" class="src">P{{ p }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.diagram {
  margin: 22px 0;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: var(--shadow);
  overflow: hidden;
}
.diagram-h {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--line);
  background: var(--bg2);
  font-weight: 700;
  font-size: 14.5px;
  color: var(--ink);
  flex-wrap: wrap;
}
.diagram-badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--prin);
  background: var(--prin-bg);
  border: 1px solid color-mix(in srgb, var(--prin) 32%, transparent);
  padding: 1px 8px;
  border-radius: 99px;
  letter-spacing: .04em;
  white-space: nowrap;
  flex-shrink: 0;
}
.diagram-title {
  flex: 1;
  min-width: 0;
}
.diagram-src {
  margin-left: auto;
}
.diagram-body {
  background: var(--diagram-bg);
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow-x: auto;
}
.diagram-body :deep(svg) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 0 auto;
}
.diagram-body :deep(svg text) {
  font-family: var(--vp-font-family-base);
  font-variant-numeric: tabular-nums;
}
.diagram.sm .diagram-body :deep(svg) {
  max-width: 440px;
  width: 100%;
}
.diagram.md .diagram-body :deep(svg) {
  max-width: 600px;
  width: 100%;
}
.diagram-cap {
  padding: 10px 18px;
  border-top: 1px solid var(--line-2);
  background: color-mix(in srgb, var(--bg2) 60%, var(--paper));
  font-size: 13.5px;
  color: var(--ink-2);
  text-align: center;
  line-height: 1.65;
}
@media (max-width: 640px) {
  .diagram-body {
    padding: 12px 10px;
  }
}
</style>
