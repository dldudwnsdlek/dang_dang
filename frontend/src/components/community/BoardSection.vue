<script setup>
// 커뮤니티 첫 화면의 한 묶음: 제목, 모두 보기, 앞부분만 추린 목록
import { boards } from '@/utils/community'
import LoadState from '@/components/common/LoadState.vue'
defineProps({ to: { type: String, required: true }, state: { type: Object, required: true } })
</script>
<template>
  <section class="section board-section" :aria-busy="state.busy">
    <div class="actions between nowrap">
      <h2>{{ boards[to] }}</h2>
      <RouterLink class="link more" :to="to" :aria-label="boards[to] + ' 모두 보기'"
        >모두 보기</RouterLink
      >
    </div>
    <slot name="lead" />
    <LoadState :state="state"><slot name="empty" /></LoadState>
    <slot v-if="state.result?.results.length" :rows="state.result.results" />
  </section>
</template>
