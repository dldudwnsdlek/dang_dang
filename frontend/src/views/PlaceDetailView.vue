<script setup>
import RecentReviews from '@/components/reviews/RecentReviews.vue'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { placesApi } from '@/api/places'
import { useTripStore } from '@/stores/trip'
import { useCourseStore } from '@/stores/course'
import { areas, districts, kinds, regionForPlace, today } from '@/utils/trip'
import { longDate } from '@/utils/date'
import { messageOf } from '@/utils/errors'
import StatusBadge from '@/components/common/StatusBadge.vue'
import PlaceInfo from '@/components/common/PlaceInfo.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import PlaceCard from '@/components/PlaceCard.vue'
import KindTile from '@/components/common/KindTile.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
const route = useRoute(),
  router = useRouter(),
  course = useCourseStore(),
  trip = useTripStore()
const place = ref(null),
  nearby = ref([]),
  error = ref(''),
  nearError = ref('')
const id = Number(route.params.placeId)
const params = {
  date: route.query.date || today(),
  time: route.query.time || '12:00',
  area: route.query.area || 'any',
}
onMounted(async () => {
  try {
    place.value = await placesApi.detail(id, params)
  } catch (e) {
    error.value = messageOf(e)
    return
  }
  try {
    nearby.value = (await placesApi.nearby(id, params)).results
  } catch (e) {
    nearError.value = messageOf(e)
  }
})
const inquiry = ref(''),
  copyResult = ref(''),
  copying = ref(false)
async function copyInquiry() {
  if (copying.value) return
  copying.value = true
  copyResult.value = ''
  try {
    if (!inquiry.value) inquiry.value = (await placesApi.inquiry(id, params)).text
    await navigator.clipboard.writeText(inquiry.value)
    copyResult.value = '문의 문구를 복사했어요.'
  } catch (e) {
    copyResult.value = inquiry.value ? '아래 문구를 직접 선택해 복사해 주세요.' : messageOf(e)
  } finally {
    copying.value = false
  }
}
const includeOld = ref(false)
async function start() {
  Object.assign(trip.form, {
    region: regionForPlace(place.value),
    visit_date: params.date,
    start_time: params.time,
    area: params.area,
    include_unverified: includeOld.value,
    message: '',
  })
  if (await course.recommend(trip.form, place.value)) router.push('/courses/new')
  else if (course.error) openForm.value = true
}
const openForm = ref(false)
onBeforeUnmount(course.cancel)
</script>
<template>
  <RouterLink class="link back" :to="{ path: '/places', query: route.query }"
    >← 장소 목록</RouterLink
  >
  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <div class="columns" v-if="place">
    <div class="stack">
      <PlacePhoto :place="place" size="banner" :fallback="false" tilt />
      <div class="heading">
        <span class="place-label"
          ><KindTile :kind="place.kind" size="icon" /> {{ kinds[place.kind] }} · {{ place.sido }}
          {{ place.sigungu }}</span
        >
        <h1>{{ place.name }}</h1>
        <p class="sub">{{ place.road_address || '도로명주소 미등록' }}</p>
      </div>
      <section class="card stack">
        <div class="actions between">
          <h2>{{ longDate(params.date) }} {{ params.time }}</h2>
          <StatusBadge :status="place.check.status" :check="place.check" />
        </div>
        <p>
          <template v-if="params.area !== 'any'">요청 구역 {{ areas[params.area] }} · </template
          >자료상 동반 구역 {{ areas[place.area] || '미확인' }}
        </p>
        <p>
          영업시간 {{ place.open_hours_raw || '미확인' }} · 휴무
          {{ place.closed_days_raw || '미확인' }}
        </p>
        <PlaceInfo :place="place" :check="place.check" :area="false" />
        <div v-if="place.check.status === 'check'" class="stack">
          <div class="actions">
            <button class="outline" :disabled="copying" @click="copyInquiry">문의 문구 복사</button>
            <span role="status" class="fine">{{ copyResult }}</span>
          </div>
          <textarea
            v-if="inquiry"
            aria-label="문의 문구"
            readonly
            :value="inquiry"
            rows="4"
            @focus="$event.target.select()"
          ></textarea>
        </div>
      </section>
      <section class="note stack">
        <h2>동반 규정 원문</h2>
        <p class="raw">{{ place.policy?.raw_policy || '등록된 규정 원문이 없어요.' }}</p>
        <small>자료 작성 후 변경됐을 수 있어요. 방문 전에 장소에 확인해 주세요.</small>
      </section>
      <h2>준비물</h2>
      <div class="actions">
        <span v-for="s in place.supplies" :key="s.code" class="tag">{{ s.name }}</span><span
          class="fine"
          v-if="!place.supplies.length"
          >등록된 준비물이 없어요.</span
        >
      </div>
      <h2>1km 안 다른 장소</h2>
      <p class="fine" v-if="!nearby.length">
        {{ nearError || '같은 시간과 구역 조건에 맞는 다른 종류의 장소가 없어요.' }}
      </p>
      <div v-else>
        <PlaceCard
          v-for="p in nearby"
          :key="p.id"
          :place="p"
          :to="{ path: '/places/' + p.id, query: route.query }"
          @select="router.push({ path: '/places/' + p.id, query: route.query })"
        />
      </div>
    </div>
    <aside class="stack">
      <KakaoMap :markers="[place]" :selected="place.id" />
      <template v-if="districts[place.sido] && place.kind === 'attraction'">
        <label class="inline" v-if="place.check.reasons.some((r) => r.code === 'STALE_DATA')">
          <input type="checkbox" v-model="includeOld" />오래된 자료도 포함
        </label>
        <button class="primary" :disabled="course.busy" @click="start">
          이 여행지에서 댕댕 코스 시작
        </button>
        <p v-if="openForm" class="error">
          {{ course.error }} <RouterLink class="link" to="/">조건 다시 고르기</RouterLink>
        </p>
      </template>
      <p v-else class="note">
        서울·경기·인천의 여행지에서 댕댕 코스를 시작할 수 있어요.
        <RouterLink to="/" class="link">코스 계획하기</RouterLink>
      </p>
      <RecentReviews :place-id="id" />
    </aside>
  </div>
</template>
