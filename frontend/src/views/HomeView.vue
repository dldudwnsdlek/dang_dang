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
import KindTile from '@/components/common/KindTile.vue'
import TripFilterBar from '@/components/TripFilterBar.vue'
import CourseSlot from '@/components/CourseSlot.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import { messageOf } from '@/utils/errors'
import { josa } from '@/utils/josa'
import { longDate } from '@/utils/date'
import { motionAllowed, playOnce, vUnfold } from '@/utils/motion'
import { kinds, regionLabel } from '@/utils/trip'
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
const words = computed(() => [
  '오늘',
  josa(companions.value, '와'),
  '함께',
  '어디로',
  '떠나볼까요?',
])
const headline = computed(() => words.value.join(' '))
// 제목은 새로고침한 뒤 한 번만 떠오른다. 이름이 늦게 와도 그 낱말만 제자리에서 바뀐다.
const rising = ref(playOnce('home-title'))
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
  hovered = ref(),
  resultHeading = ref(null),
  heroForm = ref(null)
const slotKinds = [kinds.attraction, kinds.restaurant, kinds.cafe]
const plan = computed(() => (shown.value ? course.draft?.result : null))
const planDate = computed(() => course.draft?.params.visit_date)
// 기다리는 동안에는 보낸 조건을, 도착하면 서버가 알아들은 지역까지 반영한 조건을 쓴다.
const asked = computed(() =>
  plan.value ? { ...plan.value, visit_date: planDate.value } : trip.form,
)
const resultVisible = computed(() => !!plan.value || course.waitingTimes.length > 0)
const resultMarkers = computed(
  () => plan.value?.items.map((i) => ({ ...i.place, order: i.order, leg_m: i.leg_m })) ?? [],
)
function select(placeId) {
  selected.value = placeId
  document.getElementById('slot-' + placeId)?.scrollIntoView?.({ block: 'nearest' })
}
const bringUp = (element, block) =>
  element?.scrollIntoView?.({ block, behavior: motionAllowed() ? 'smooth' : 'auto' })
// 기다리는 칸이 뜨면 그 자리로 내려가 일정이 놓이는 장면을 처음부터 보여 준다.
watch(
  () => course.waitingTimes.length > 0,
  (waiting) => waiting && bringUp(resultHeading.value, 'start'),
  { flush: 'post' },
)
async function generate(place = picked.value) {
  if (course.busy || course.saving) return
  const made = await course.recommend(trip.form, place, { showSlots: true })
  if (made) {
    selected.value = hovered.value = undefined
    shown.value = true
  }
  await nextTick()
  if (made) {
    resultHeading.value?.focus({ preventScroll: true })
    bringUp(resultHeading.value, 'start')
  } else if (course.error) bringUp(heroForm.value?.querySelector('[role=alert]'), 'center')
}
onBeforeUnmount(() => {
  course.cancel()
  // 나중에 댕댕 코스 화면을 열 때 홈에서 보여 준 전환을 반복하지 않는다.
  course.newPreview = null
})
</script>
<template>
  <section class="home-hero">
    <h1 class="home-title" :style="{ '--chars': headline.length }">
      <template v-if="rising">
        <template v-for="(word, i) in words" :key="i"
          ><span class="word"
            ><span
              :style="{ '--i': i }"
              @animationend="i === words.length - 1 && (rising = false)"
              >{{ word }}</span
            ></span
          >{{ ' ' }}</template
        >
      </template>
      <template v-else>{{ headline }}</template>
    </h1>
    <p class="sub">수도권에서 방문 시간과 동반 구역에 맞는 일정을 찾아보세요.</p>
    <div ref="heroForm" class="hero-form">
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
        <p class="fine">
          {{ longDate(asked.visit_date) }} · {{ regionLabel(asked.region) }} · 반경
          {{ asked.radius_km }}km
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
        <template v-if="!plan">
          <ol
            class="recommendation-slots stacked"
            aria-label="예정 시각과 장소 종류"
            aria-busy="true"
          >
            <li v-for="(time, index) in course.waitingTimes" :key="time">
              <time>{{ time }}</time> {{ slotKinds[index] }}
              <span class="place-name"><span></span></span>
            </li>
          </ol>
          <p class="plan-wait">조건을 확인하고 있어요.</p>
        </template>
        <!-- 일정은 기다리던 칸과 같은 자리에 놓는다. 이유와 예보는 아래에 이어 아무것도 밀지 않는다. -->
        <template v-else>
          <ol class="route" :class="{ fresh: course.newPreview }">
            <CourseSlot
              v-for="i in plan.items"
              :key="i.order"
              :item="i"
              :day="planDate"
              :selected="selected === i.place.id"
              @select="select(i.place.id)"
              @hover="hovered = $event"
            />
          </ol>
          <p v-for="n in plan.notices" :key="n.code" class="warn">{{ n.text }}</p>
          <p class="plan-reason">
            <strong>{{ plan.source === 'llm' ? 'AI 추천' : '조건별 점수순 추천' }}</strong>
            {{ plan.reason }}
          </p>
          <WeatherStrip
            :times="plan.items.map((i) => i.time)"
            :labels="plan.items.map((i) => kinds[i.place.kind])"
            :place="plan.base_place.name"
            :weather="plan.weather"
          />
        </template>
      </div>
      <aside class="stack">
        <KakaoMap
          :markers="resultMarkers"
          :selected="selected"
          :hovered="hovered"
          :fresh="!!course.newPreview"
          course
          @select="select"
        />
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
    >이전 초안 보기</RouterLink
  >
  <section class="section picks">
    <div>
      <h2>이번 주 추천 여행지</h2>
      <p class="sub">고르면 그곳에서 출발하는 하루 일정을 추천해요.</p>
      <RouterLink class="link" to="/places">장소 더 보기</RouterLink>
    </div>
    <div>
      <p role="alert" class="error" v-if="error">{{ error }}</p>
      <p class="note" v-else-if="!loading && !markers.length">
        조건에 맞는 여행지가 없어요. 지역을 넓히거나 방문 시각을 조정해 보세요.
        <span v-if="!trip.form.include_unverified"
          >‘오래된 자료도 포함’을 켜면 방문 전 확인이 필요한 여행지도 찾을 수 있어요.</span
        >
      </p>
      <ol :aria-busy="loading">
        <li v-for="(p, i) in markers" :key="p.id" v-unfold class="pick">
          <span class="pick-order" aria-hidden="true">{{ i + 1 }}</span>
          <div>
            <div class="place-title">
              <h3>
                <button
                  type="button"
                  :aria-disabled="loading || course.busy"
                  @click="!loading && generate(p)"
                >
                  {{ p.name }}
                </button>
              </h3>
              <StatusBadge :status="p.check?.status ?? 'check'" :check="p.check" />
            </div>
            <PlaceInfo :place="p" :check="p.check">
              <template #lead>
                <KindTile :kind="p.kind" size="icon" />
                {{ [p.sigungu, p.tags?.[0]].filter(Boolean).join(' · ') }} ·
              </template>
            </PlaceInfo>
          </div>
          <PlacePhoto
            :place="p"
            size="sm"
            :fallback="false"
            tilt
            @click="!loading && generate(p)"
          />
        </li>
      </ol>
    </div>
  </section>
  <RecentReviews class="section" />
</template>
