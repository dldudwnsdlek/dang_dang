<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { coursesApi } from '@/api/courses'
import { longDate } from '@/utils/date'
import { messageOf } from '@/utils/errors'
import { areaText, sourceParts } from '@/utils/place'
import { kinds } from '@/utils/trip'
import KakaoMap from '@/components/map/KakaoMap.vue'
import KindTile from '@/components/common/KindTile.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
const route = useRoute()
const plan = ref(null),
  error = ref(''),
  selected = ref(),
  hovered = ref()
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
      <ol class="route">
        <li
          v-for="i in plan.items"
          :id="'shared-' + i.place.id"
          :key="i.order"
          class="slot-group"
          @mouseenter="hovered = i.place.id"
          @mouseleave="hovered = undefined"
          @focusin="hovered = i.place.id"
          @focusout="hovered = undefined"
        >
          <article class="slot" :class="{ selected: i.place.id === selected }">
            <div class="slot-side">
              <button
                type="button"
                class="slot-when"
                :aria-pressed="i.place.id === selected"
                @click="select(i.place.id)"
              >
                <time>{{ i.time }}</time>
                <span class="slot-kind"
                  ><KindTile :kind="i.place.kind" size="icon" />{{ kinds[i.place.kind] }}</span
                >
                <span class="pin number">{{ i.order }}</span>
              </button>
            </div>
            <div class="slot-main">
              <PlacePhoto :place="i.place" size="sm" :fallback="false" tilt />
              <h3>
                <RouterLink
                  :to="{
                    path: '/places/' + i.place.id,
                    query: { date: plan.visit_date, time: i.time },
                  }"
                  >{{ i.place.name }}</RouterLink
                >
              </h3>
              <p class="reason">
                {{ areaText(i.place) }} ·
                {{ i.place.road_address || i.place.sido + ' ' + i.place.sigungu }}
              </p>
              <p class="fine">
                {{ sourceParts(i.place)[0] }} ·
                <span class="unbroken">{{ sourceParts(i.place)[1] }}</span>
              </p>
            </div>
          </article>
        </li>
      </ol>
    </section>
    <aside class="stack">
      <KakaoMap
        :markers="markers"
        :selected="selected"
        :hovered="hovered"
        course
        @select="select"
      />
      <RouterLink class="outline" to="/">내 나들이 계획하기</RouterLink>
    </aside>
  </div>
  <p v-else role="status">공유된 일정을 불러오고 있어요.</p>
</template>
