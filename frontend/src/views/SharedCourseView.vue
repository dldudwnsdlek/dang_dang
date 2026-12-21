<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { coursesApi } from '@/api/courses'
import { messageOf } from '@/utils/errors'
import { kinds, areas, sources } from '@/utils/trip'
import KakaoMap from '@/components/map/KakaoMap.vue'
const route = useRoute()
const plan = ref(null),
  error = ref(''),
  selected = ref()
const markers = computed(() =>
  plan.value?.items.map((i) => ({ ...i.place, order: i.order, leg_m: i.leg_m })),
)
function select(id) {
  selected.value = id
  document.getElementById('shared-' + id)?.scrollIntoView?.({ block: 'nearest' })
}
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
    <h1>공유받은 하루 코스</h1>
    <span class="tag">읽기 전용</span>
  </div>
  <div v-if="error" class="note" role="alert">
    {{ error }} <RouterLink class="link" to="/">홈으로 →</RouterLink>
  </div>
  <div v-else-if="plan" class="columns">
    <section class="stack">
      <h2>{{ plan.visit_date }} 나들이</h2>
      <p class="fine">방문 전 장소 상세에서 영업시간과 최신 동반 규정을 확인해 주세요.</p>
      <article
        v-for="i in plan.items"
        :key="i.order"
        class="card slot stack"
        :class="{ selected: i.place.id === selected }"
        :id="'shared-' + i.place.id"
      >
        <div class="actions between">
          <button class="link" :aria-pressed="i.place.id === selected" @click="select(i.place.id)">
            <span class="pin number">{{ i.order }}</span>{{ i.time }} · {{ kinds[i.place.kind] }}
          </button>
          <span class="tag">{{ areas[i.place.area] || '구역 미확인' }}</span>
        </div>
        <h3>
          <RouterLink
            :to="{ path: '/places/' + i.place.id, query: { date: plan.visit_date, time: i.time } }"
            >{{ i.place.name }} ↗</RouterLink
          >
        </h3>
        <p class="fine">
          {{ i.place.road_address }} · {{ sources[i.place.source] }} ·
          {{ i.place.verified_at || i.place.source_written_at || '날짜 미상' }}
        </p>
      </article>
    </section>
    <aside class="stack">
      <KakaoMap :markers="markers" :selected="selected" course @select="select" />
      <RouterLink class="outline" to="/">내 나들이 계획하기</RouterLink>
    </aside>
  </div>
  <p v-else role="status">공유된 일정을 불러오고 있어요.</p>
</template>
