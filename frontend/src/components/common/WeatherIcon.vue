<script setup>
// 날씨 기호. label은 utils/weather의 condition() 결과다. 뜻은 옆의 글자로 함께 적는다.
defineProps({
  label: String,
  night: Boolean,
  size: { type: Number, default: 20 },
})
const RAIN = ['비', '소나기', '강수']
</script>
<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path
      v-if="label === '맑음' && night"
      d="M20 14.3A8.4 8.4 0 0 1 9.7 4a8.4 8.4 0 1 0 10.3 10.3Z"
    />
    <template v-else-if="label === '맑음'">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </template>
    <path v-else-if="label === '기온'" d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 10v8" />
    <template v-else>
      <path v-if="label === '구름 많음'" d="M12 6a4.5 4.5 0 1 1 6 6" />
      <path d="M6 16a4 4 0 0 1 0-8 5.7 5.7 0 0 1 11 1 3.5 3.5 0 0 1 1 7Z" />
      <path v-if="label === '눈'" d="M7 19h.1M12 21h.1M17 19h.1" stroke-width="3" />
      <path v-else-if="label === '비·눈'" d="m8 19-1 2m5-1h.2M17 19l-1 2" />
      <path v-else-if="RAIN.includes(label)" d="m8 19-1 2m5-2-1 3m6-3-1 2" />
    </template>
  </svg>
</template>
