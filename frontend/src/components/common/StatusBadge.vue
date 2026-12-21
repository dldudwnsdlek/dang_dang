<script setup>
defineProps({ status: { type: String, required: true } })
const LABEL = { ok: '조건 충족', check: '확인 필요', no: '조건 불일치' }
</script>
<template>
  <span class="badge" :class="status">{{ LABEL[status] }}</span>
</template>
