<script setup>
// 사진이 없는 장소의 대표 이미지 자리. 종류마다 무늬와 그림을 달리해 목록에서 한눈에 구분한다.
defineProps({
  kind: { type: String, default: 'attraction' },
  size: { type: String, default: 'md' }, // banner · tall · wide · md · sm · stop · icon
})
</script>
<template>
  <span class="kind-tile" :class="[kind, size]" aria-hidden="true">
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <template v-if="kind === 'restaurant'">
        <path d="M9 25h30a15 15 0 0 1-30 0Z" />
        <path d="M18 40h12" />
        <path d="M30 8 22 21M37 10 26 21" />
        <path d="M16 19q2-3 0-6M23 19q2-3 0-6" />
      </template>
      <template v-else-if="kind === 'cafe'">
        <path d="M10 20h24v9a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10Z" />
        <path d="M34 23h3a4.5 4.5 0 0 1 0 9h-4" />
        <path d="M17 14q-2-3 0-6M24 14q-2-3 0-6" />
        <path d="M8 42h28" />
      </template>
      <template v-else-if="kind === 'unknown'">
        <!-- 종류를 모를 때는 발자국 -->
        <path d="M24 40c-6 0-10-3-10-7 0-5 5-9 10-9s10 4 10 9c0 4-4 7-10 7Z" />
        <path d="M13 22a3.5 4.5 0 1 0 0-.1M35 22a3.5 4.5 0 1 0 0-.1" />
        <path d="M19 14a3.5 4.5 0 1 0 0-.1M29 14a3.5 4.5 0 1 0 0-.1" />
      </template>
      <template v-else>
        <path d="M17 39V26" />
        <path d="M17 8c-6 0-10 5-10 11 0 5 4 8 10 8s10-3 10-8c0-6-4-11-10-11Z" />
        <path d="M27 39c4-2 10-1 14 1" />
        <path d="M31 31a3 3 0 1 0 0-.1M37 25a2.4 2.4 0 1 0 0-.1M41 32a2.4 2.4 0 1 0 0-.1" />
      </template>
    </svg>
  </span>
</template>
