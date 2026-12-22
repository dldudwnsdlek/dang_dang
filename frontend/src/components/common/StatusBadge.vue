<script setup>
import { badgeText } from '@/utils/place'
defineProps({
  status: { type: String, required: true },
  // 넘기면 확인하지 못한 항목(시간·구역)까지 배지 하나로 알린다.
  check: Object,
})
</script>
<template>
  <span class="badge" :class="status">{{ badgeText(status, check?.badges) }}</span>
</template>
