<script setup>
import WeatherStrip from '@/components/WeatherStrip.vue'
import RecentReviews from '@/components/reviews/RecentReviews.vue'
import { forecast } from '@/api/weather'
import { computed, nextTick, ref, watch, onBeforeUnmount } from 'vue'
import { placesApi } from '@/api/places'
import { courseTimes, useCourseStore } from '@/stores/course'
import { useTripStore } from '@/stores/trip'
import { useAuthStore } from '@/stores/auth'
import { useDogsStore } from '@/stores/dogs'
import StatusBadge from '@/components/common/StatusBadge.vue'
import PlaceInfo from '@/components/common/PlaceInfo.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
import TripFilterBar from '@/components/TripFilterBar.vue'
import CourseSlot from '@/components/CourseSlot.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import { messageOf } from '@/utils/errors'
import { josa } from '@/utils/josa'
import { kinds } from '@/utils/trip'
const trip = useTripStore(),
  course = useCourseStore(),
  auth = useAuthStore(),
  dogs = useDogsStore()
// 제목의 '댕댕이'는 등록한 강아지 이름으로 바꾼다. 네 마리부터는 한 줄에 들어가게 줄여 쓴다.
watch(
  () => auth.isLoggedIn,
  (loggedIn) => loggedIn && dogs.load().catch(() => {}),
  { immediate: true },
)
const companions = computed(() => {
  const names = auth.isLoggedIn ? dogs.list.map((dog) => dog.name).filter(Boolean) : []
  if (!names.length) return '댕댕이'
  if (names.length > 3) return `${names.slice(0, 3).join(', ')} 외 ${names.length - 3}마리`
  return names.join(', ')
})
const headline = computed(() => `오늘 ${josa(companions.value, '와')} 함께 어디로 떠나볼까요?`)
const demo = ref(null),
  practice = ref(null),
  picked = ref(null)
const forecastPlace = computed(() => picked.value ?? places.value[0])
const markers = computed(() =>
  picked.value
    ? [
        places.value.find((p) => p.id === picked.value.id) ?? picked.value,
        ...places.value.filter((p) => p.id !== picked.value.id),
      ].slice(0, 3)
    : places.value,
)
function fillDemo({ base, form }) {
  trip.form = { ...form, tags: [...form.tags] }
  picked.value = { ...base, region: form.region, day: form.visit_date, time: form.start_time }
  course.error = ''
}
watch(
  () => [
    trip.form.region,
    trip.form.area,
    trip.form.include_unverified,
    trip.form.visit_date,
    trip.form.start_time,
  ],
  ([region, area, include, date, time]) => {
    if (
      picked.value &&
      (region !== picked.value.region ||
        area !== 'any' ||
        !include ||
        date !== picked.value.day ||
        time !== picked.value.time)
    )
      picked.value = null
  },
)
const places = ref([]),
  error = ref(''),
  loading = ref(false)
watch(
  () => [
    trip.form.visit_date,
    trip.form.start_time,
    trip.form.region,
    trip.form.area,
    trip.form.include_unverified,
    trip.form.tags.join(),
  ],
  async (_, __, cleanup) => {
    let ignore = false
    cleanup(() => (ignore = true))
    const f = trip.form
    if (!f.visit_date || !f.start_time) {
      loading.value = false
      return
    }
    loading.value = true
    error.value = ''
    try {
      const params = new URLSearchParams({
        date: f.visit_date,
        time: f.start_time,
        area: f.area,
        region: f.region,
        include_unverified: f.include_unverified,
      })
      f.tags.forEach((tag) => params.append('tag', tag))
      const data = await placesApi.top(params)
      if (!ignore) {
        places.value = data.results
        demo.value = data.demo ?? null
        practice.value = data.indoor_practice ?? null
        if (!demo.value && !practice.value) picked.value = null
      }
    } catch (e) {
      if (!ignore) error.value = messageOf(e)
    } finally {
      if (!ignore) loading.value = false
    }
  },
  { immediate: true },
)
const weather = ref(null),
  fetching = ref(false)
const times = computed(() => courseTimes(trip.form.start_time))
watch(
  [() => forecastPlace.value?.id, () => trip.form.visit_date],
  async ([place, date], _, cleanup) => {
    let active = true
    cleanup(() => (active = false))
    weather.value = null
    fetching.value = !!(place && date)
    if (!fetching.value) return
    try {
      const result = await forecast(place, date)
      if (active) weather.value = result
    } catch {
      if (active) weather.value = { available: false }
    } finally {
      if (active) fetching.value = false
    }
  },
)
// 처음 홈에는 지도를 두지 않는다. 추천을 받은 뒤에만 아래에 일정과 지도를 펼친다.
const shown = ref(false),
  selected = ref(),
  resultHeading = ref(null)
const slotKinds = [kinds.attraction, kinds.restaurant, kinds.cafe]
const plan = computed(() => (shown.value ? course.draft?.result : null))
const planDate = computed(() => course.draft?.params.visit_date)
const resultVisible = computed(() => !!plan.value || course.waitingTimes.length > 0)
const resultMarkers = computed(
  () => plan.value?.items.map((i) => ({ ...i.place, order: i.order, leg_m: i.leg_m })) ?? [],
)
function select(placeId) {
  selected.value = placeId
  document.getElementById('slot-' + placeId)?.scrollIntoView?.({ block: 'nearest' })
}
async function generate(place = picked.value) {
  if (course.busy || course.saving) return
  if (!(await course.recommend(trip.form, place, { showSlots: true }))) return
  selected.value = undefined
  shown.value = true
  await nextTick()
  resultHeading.value?.focus()
}
onBeforeUnmount(() => {
  course.cancel()
  // 나중에 댕댕 코스 화면을 열 때 홈에서 보여 준 전환을 반복하지 않는다.
  course.newPreview = null
})
</script>
<template>
  <section class="home-hero">
    <h1 class="home-title" :style="{ '--chars': headline.length }">{{ headline }}</h1>
    <p class="sub">수도권에서 방문 시간과 동반 구역에 맞는 일정을 찾아보세요.</p>
    <div class="hero-form">
      <div :class="{ 'demo-tools': demo || practice }">
        <div v-if="demo || practice" class="actions between">
          <strong>시연용 예보</strong>
          <span class="fine" v-if="!picked">오래된 자료를 포함해 조건만 채워요.</span>
          <button v-else class="link" :disabled="course.busy" @click="picked = null">
            기준지 해제 ×
          </button>
        </div>
        <div v-if="(demo || practice) && !picked" class="actions">
          <button
            v-if="demo"
            class="outline fill-demo"
            :disabled="course.busy"
            @click="fillDemo(demo)"
          >
            {{ demo.base.name }} · 야외 카페
          </button>
          <button
            v-if="practice"
            class="outline fill-practice"
            :disabled="course.busy"
            @click="fillDemo(practice)"
          >
            {{ practice.base.name }} · 실내 교체 연습
          </button>
        </div>
        <p role="status" :class="picked ? 'fine' : 'sr-only'">
          <template v-if="picked">
            기준 여행지 <strong>{{ picked.name }}</strong> · 방문 전 동반 규정을 확인해 주세요.
          </template>
        </p>
      </div>
      <TripFilterBar :preview="false" @generate="generate" />
    </div>
  </section>
  <section v-if="resultVisible" class="home-result section" aria-labelledby="home-result-title">
    <div class="actions between home-result-head">
      <div>
        <h2 id="home-result-title" ref="resultHeading" tabindex="-1">추천 일정</h2>
        <p v-if="plan" class="fine">
          {{ planDate }} · {{ plan.region }} · 반경 {{ plan.radius_km }}km
        </p>
      </div>
      <RouterLink v-if="plan" class="primary" to="/courses/new">자세히 보고 저장하기</RouterLink>
    </div>
    <div class="columns">
      <div
        class="stack home-result-list"
        :class="{
          refreshing: plan && course.busy,
          'recommendation-reveal': plan && course.newPreview?.reveal,
        }"
        :aria-busy="course.busy"
      >
        <ol
          v-if="!plan"
          class="recommendation-slots stacked"
          aria-label="예정 시각과 장소 종류"
          aria-busy="true"
        >
          <li v-for="(time, index) in course.waitingTimes" :key="time">
            <time>{{ time }}</time> {{ slotKinds[index] }}
            <span class="place-name"><span></span></span>
          </li>
        </ol>
        <template v-else>
          <div class="note">
            <strong>{{ plan.source === 'llm' ? 'AI 추천' : '조건별 점수순 추천' }}</strong>
            {{ plan.reason }}
          </div>
          <WeatherStrip
            :times="plan.items.map((i) => i.time)"
            :labels="plan.items.map((i) => kinds[i.place.kind])"
            :place="plan.base_place.name"
            :weather="plan.weather"
          />
          <p v-for="n in plan.notices" :key="n.code" class="warn">{{ n.text }}</p>
          <CourseSlot
            v-for="i in plan.items"
            :key="i.order"
            :item="i"
            :day="planDate"
            :selected="selected === i.place.id"
            @select="select(i.place.id)"
          />
        </template>
      </div>
      <aside class="stack">
        <KakaoMap :markers="resultMarkers" :selected="selected" course @select="select" />
      </aside>
    </div>
  </section>
  <WeatherStrip
    class="strip"
    v-if="!resultVisible && forecastPlace && !loading && !error"
    :place="forecastPlace.name"
    :times="times"
    :labels="slotKinds"
    :busy="fetching"
    :weather="weather"
  />
  <RouterLink v-if="course.draft && !resultVisible" class="link" to="/courses/new"
    >이전 초안 보기 →</RouterLink
  >
  <section class="section">
    <div class="actions between">
      <h2>이번 주 추천 여행지</h2>
      <RouterLink class="link" to="/places">장소 더 보기 →</RouterLink>
    </div>
    <p role="alert" class="error" v-if="error">{{ error }}</p>
    <p class="note" v-else-if="!loading && !markers.length">
      조건에 맞는 여행지가 없어요. 지역을 넓히거나 방문 시각을 조정해 보세요.
      <span v-if="!trip.form.include_unverified"
        >‘오래된 자료도 포함’을 켜면 방문 전 확인이 필요한 여행지도 찾을 수 있어요.</span
      >
    </p>
    <div class="suggestions" :aria-busy="loading">
      <button
        v-for="(p, i) in markers"
        :key="p.id"
        class="suggestion card"
        :disabled="loading || course.busy"
        @click="generate(p)"
      >
        <PlacePhoto :place="p" />
        <div class="actions between">
          <span class="place-label">{{ i + 1 }} · {{ p.sigungu }} {{ p.tags?.[0] }}</span
          ><StatusBadge :status="p.check?.status ?? 'check'" />
        </div>
        <h3>{{ p.name }}</h3>
        <PlaceInfo :place="p" :check="p.check" />
      </button>
    </div>
  </section>
  <RecentReviews class="section" />
</template>
