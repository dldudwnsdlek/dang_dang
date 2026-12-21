<script setup>
import WeatherStrip from '@/components/WeatherStrip.vue'
import RecentReviews from '@/components/reviews/RecentReviews.vue'
import { forecast } from '@/api/weather'
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { placesApi } from '@/api/places'
import { courseTimes, useCourseStore } from '@/stores/course'
import { useTripStore } from '@/stores/trip'
import StatusBadge from '@/components/common/StatusBadge.vue'
import PlaceInfo from '@/components/common/PlaceInfo.vue'
import TripFilterBar from '@/components/TripFilterBar.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import { messageOf } from '@/utils/errors'
const trip = useTripStore(),
  course = useCourseStore(),
  router = useRouter()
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
  picked.value = { ...base, day: form.visit_date, time: form.start_time }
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
      (region !== '서울 ' + picked.value.sigungu ||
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
async function generate(place = picked.value) {
  if (course.busy || course.saving) return
  await course.recommend(trip.form, place, {
    showSlots: true,
    onReady: () => router.push('/courses/new'),
  })
}
onBeforeUnmount(course.cancel)
</script>
<template>
  <section class="hero">
    <div class="hero-form">
      <h1>우리 강아지와 <em>어디 갈까요?</em></h1>
      <p class="sub">방문 시간과 동반 구역에 맞춰 서울 나들이를 계획해 보세요.</p>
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
      <TripFilterBar @generate="generate" />
    </div>
    <KakaoMap
      :markers="markers"
      :selected="picked?.id"
      home
      @select="(id) => generate(markers.find((p) => p.id === id))"
    />
  </section>
  <WeatherStrip
    class="strip"
    v-if="forecastPlace && !loading && !error"
    :place="forecastPlace.name"
    :times="times"
    :busy="fetching"
    :weather="weather"
  />
  <RouterLink v-if="course.draft" class="link" to="/courses/new">이전 초안 보기 →</RouterLink>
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
        <div class="actions between">
          <span class="place-label">{{ i + 1 }} · {{ p.sigungu }} {{ p.tags?.[0] }}</span
          ><StatusBadge :status="p.check?.status ?? 'check'" />
        </div>
        <h3>{{ p.name }} <span aria-hidden="true">↗</span></h3>
        <PlaceInfo :place="p" :check="p.check" />
      </button>
    </div>
  </section>
  <RecentReviews class="section" />
</template>
