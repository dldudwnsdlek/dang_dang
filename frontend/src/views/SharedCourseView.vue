<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { coursesApi } from '@/api/courses'
import { longDate } from '@/utils/date'
import { messageOf } from '@/utils/errors'
import { markersOf } from '@/utils/place'
import CourseStops from '@/components/CourseStops.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
const route = useRoute()
const plan = ref(null),
  error = ref(''),
  selected = ref(),
  hovered = ref()
onMounted(async () => {
  try {
    plan.value = await coursesApi.shared(route.params.token)
  } catch (e) {
    error.value = messageOf(e)
  }
})
</script>
<template>
  <div class="actions between heading">
    <h1>공유받은 댕댕 코스</h1>
    <span class="tag">읽기 전용</span>
  </div>
  <div v-if="error" class="note" role="alert">
    {{ error }} <RouterLink class="link" to="/">홈으로</RouterLink>
  </div>
  <div v-else-if="plan" class="columns">
    <section class="stack">
      <h2>{{ longDate(plan.visit_date) }} 나들이</h2>
      <p class="fine">방문 전 장소 상세에서 영업시간과 최신 동반 규정을 확인해 주세요.</p>
      <CourseStops
        v-model:selected="selected"
        v-model:hovered="hovered"
        :items="plan.items"
        :date="plan.visit_date"
      />
    </section>
    <aside class="stack">
      <KakaoMap
        :markers="markersOf(plan.items)"
        :selected="selected"
        :hovered="hovered"
        course
        @select="selected = $event"
      />
      <RouterLink class="outline" to="/">내 나들이 계획하기</RouterLink>
    </aside>
  </div>
  <p v-else role="status">공유된 일정을 불러오고 있어요.</p>
</template>
