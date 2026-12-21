<script setup>
import { areas, sources } from '@/utils/trip'
defineProps({ place: Object, check: Object })
</script>
<template>
  <p class="reason">
    {{ place.area_note || areas[place.area] || '구역 미확인' }} ·
    {{ check?.reasons?.[0]?.text || '자료 기준으로 방문 가능한 시간이에요.' }}
  </p>
  <div class="fine">
    {{ sources[place.source] || place.source }} ·
    {{
      place.verified_at
        ? '팀 확인'
        : ['mfds_seoul', 'mfds_local'].includes(place.source)
          ? '목록 대조'
          : '자료 작성'
    }}
    {{ place.verified_at || place.source_written_at || '날짜 미상' }}
    <b v-for="badge in check?.badges" :key="badge" class="warn"> · {{ badge }}</b>
  </div>
</template>
