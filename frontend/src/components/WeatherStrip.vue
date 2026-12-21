<script setup>
import { computed, ref, watch } from 'vue'
const props = defineProps({
  weather: Object,
  times: Array,
  // 시각마다 들를 장소 종류(여행지·식당·카페). 없으면 시각만 보여 준다.
  labels: { type: Array, default: () => [] },
  place: String,
  busy: Boolean,
  animateChanges: Boolean,
})
const waiting = ref(false)
watch(
  () => props.busy,
  (busy, _, onCleanup) => {
    waiting.value = false
    if (!busy) return
    const timer = setTimeout(() => (waiting.value = true), 400)
    onCleanup(() => clearTimeout(timer))
  },
  { immediate: true },
)
const hours = computed(() =>
  (props.times ?? []).map((time, index) => {
    const weather = props.weather?.hours?.find((h) => h.time.slice(0, 2) === time.slice(0, 2))
    return {
      time,
      kind: props.labels[index],
      weather,
      label: weather && condition(weather),
      indoor: weather ? indoorReason(weather) : '',
    }
  }),
)
// 서버 추천 규칙(WEATHER_RULES)과 같은 기준: 강수형태, 강수확률 60% 이상, 0℃ 이하
function indoorReason(w) {
  if (w.pty) return condition(w) + ' 예보'
  if (w.pop >= 60) return '강수확률 ' + w.pop + '%'
  if (w.tmp <= 0) return '기온 ' + w.tmp + '℃'
  return ''
}
const known = computed(() => hours.value.filter((h) => h.weather).map((h) => h.weather))
const range = computed(() => {
  if (!known.value.length) return ''
  const temps = known.value.map((w) => w.tmp)
  const low = Math.min(...temps),
    high = Math.max(...temps)
  const pop = Math.max(...known.value.map((w) => w.pop))
  return `기온 ${low === high ? low : low + '~' + high}℃ · 강수확률 최고 ${pop}%`
})
const alerts = computed(() => hours.value.filter((h) => h.indoor))
const advice = computed(() =>
  alerts.value.length
    ? alerts.value.map((h) => `${h.time} ${h.indoor}`).join(', ') +
      '예요. 이 시각에는 실내 동반 장소를 우선해요.'
    : '방문 시각에 비·눈 예보가 없고 영하로 내려가지 않아요.',
)
function condition(w) {
  if (w.pty) return { 1: '비', 2: '비·눈', 3: '눈', 4: '소나기' }[w.pty] || '강수'
  return { 1: '맑음', 3: '구름 많음', 4: '흐림' }[w.sky] || '기온'
}
function useMotion() {
  return props.animateChanges && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
</script>
<template>
  <section class="forecast" aria-label="시간대별 예보" :aria-busy="busy">
    <div class="actions between forecast-head">
      <strong>{{ place }} · 방문 예보</strong>
      <span class="fine" v-if="weather?.available"
        >{{ weather.source }} {{ weather.base }}
        {{ weather.delayed ? '· 최신 발표 지연' : weather.cached ? '· 저장된 예보' : '' }}</span
      >
    </div>
    <p :class="waiting && !weather?.available ? 'fine' : 'sr-only'" role="status">
      {{ waiting ? '예보를 확인하고 있어요.' : '' }}
    </p>
    <p class="fine" v-if="!busy && !weather?.available">
      {{
        weather?.reason === 'OUT_OF_RANGE'
          ? '방문일이 단기예보 범위를 벗어났어요.'
          : '예보를 불러오지 못했어요.'
      }}
      날씨를 제외하고 추천해요.
    </p>
    <p
      v-if="weather?.available && known.length"
      class="forecast-summary"
      :class="{ alert: alerts.length }"
    >
      <span class="forecast-range">{{ range }}</span>
      {{ advice }}
    </p>
    <div :class="weather?.available ? 'hours' : 'sr-only'" aria-live="polite">
      <div
        v-for="{ time, kind, weather: w, label, indoor } in weather?.available ? hours : []"
        :key="time"
        :class="{ wet: !!indoor }"
      >
        <div class="hour-head">
          <strong>{{ time }}</strong>
          <span v-if="kind" class="hour-kind">{{ kind }}</span>
          <span v-if="indoor" class="hour-flag">실내 우선</span>
        </div>
        <template v-if="w">
          <span class="condition">
            <span class="weather-symbol">
              <Transition name="weather-icon" :css="useMotion()">
                <svg
                  :key="label"
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="26"
                  height="26"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <template v-if="label === '맑음'">
                    <circle cx="12" cy="12" r="4.5" />
                    <path
                      d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
                    />
                  </template>
                  <path
                    v-else-if="label === '기온'"
                    d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 10v8"
                  />
                  <template v-else>
                    <path v-if="label === '구름 많음'" d="M12 6a4.5 4.5 0 1 1 6 6" />
                    <path d="M6 16a4 4 0 0 1 0-8 5.7 5.7 0 0 1 11 1 3.5 3.5 0 0 1 1 7Z" />
                    <path v-if="label === '눈'" d="M7 19h.1M12 21h.1M17 19h.1" stroke-width="3" />
                    <path v-else-if="label === '비·눈'" d="m8 19-1 2m5-1h.2M17 19l-1 2" />
                    <path v-else-if="w.pty" d="m8 19-1 2m5-2-1 3m6-3-1 2" />
                  </template>
                </svg>
              </Transition>
            </span>
            <span class="condition-text"
              >{{ label }} <span class="temp">{{ w.tmp }}℃</span></span
            >
          </span>
          <span class="pop"
            >강수 {{ w.pop }}%<span class="pop-bar" aria-hidden="true"
              ><span :style="{ width: w.pop + '%' }"></span></span
          ></span>
          <small v-if="w.base && w.base !== weather.base" class="hour-source"
            >{{ w.base }} 발표</small
          >
        </template>
        <span v-else class="fine">예보 없음</span>
      </div>
    </div>
    <p class="fine" v-if="weather?.source === '시연용 예보'">
      시연용으로 설정한 날씨예요. 실제 방문 전에는 기상청 예보를 확인해 주세요.
    </p>
  </section>
</template>
