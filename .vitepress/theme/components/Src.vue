<script setup lang="ts">
// 原课件/真题来源标签；ignore-header 让它不进入右侧目录
withDefaults(defineProps<{ p: string; prefix?: string }>(), { prefix: 'P' })
</script>

<template>
  <span class="src ignore-header">{{ prefix }}{{ p }}</span>
</template>
