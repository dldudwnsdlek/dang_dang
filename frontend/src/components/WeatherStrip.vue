<script setup>
import { computed, ref, watch } from 'vue'
import WeatherIcon from '@/components/common/WeatherIcon.vue'
import { issuedAt } from '@/utils/date'
import { motionAllowed } from '@/utils/motion'
import { condition, indoorReason } from '@/utils/weather'
const props = defineProps({
  weather: Object,
  times: Array,
  // 시각마다 들를 장소 종류(여행지·식당·카페). 없으면 시각만 보여 준다.
  labels: { type: Array, default: () => [] },
  place: String,
  busy: Boolean,
  animateChanges: Boolean,
  // 홈에서는 날씨만 보여 준다. 출처와 발표 시각, 시연 안내는 댕댕 코스 화면에 적는다.
  plain: Boolean,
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
const alert = computed(() => {
  const alerts = props.weather?.available ? hours.value.filter((h) => h.indoor) : []
  return alerts.length
    ? alerts.map((h) => `${h.time} ${h.indoor}`).join(', ') +
        '예요. 이 시각에는 실내 동반 장소를 우선해요.'
    : ''
})
const demo = computed(() => !props.plain && props.weather?.source === '시연용 예보')
</script>
<template>
  <section class="forecast" aria-label="시간대별 예보" :aria-busy="busy">
    <div class="forecast-head">
      <strong>{{ place }} {{ plain ? '날씨' : '예보' }}</strong>
      <span v-if="weather?.available && !plain"
        >{{ weather.source }} {{ issuedAt(weather.base) }}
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
        <div v-if="w" class="hour-now">
          <span class="weather-symbol">
            <Transition name="weather-icon" :css="animateChanges && motionAllowed()">
              <WeatherIcon :key="label" :label="label" />
            </Transition>
          </span>
          <span class="condition-text"
            >{{ label }} <span class="temp">{{ w.tmp }}℃</span></span
          >
          <span class="pop">강수 {{ w.pop }}%</span>
        </div>
        <small v-if="!plain && w?.base && w.base !== weather.base" class="hour-source">{{
          issuedAt(w.base)
        }}</small>
        <span v-if="!w" class="fine">예보 없음</span>
      </div>
    </div>
    <slot name="actions" :alert="alert">
      <p v-if="alert" class="forecast-summary">{{ alert }}</p>
    </slot>
    <p v-if="demo || (alert && $slots.note)" class="fine">
      <template v-if="demo"
        >시연용으로 설정한 날씨예요. 실제 방문 전에는 기상청 예보를 확인해 주세요.
      </template>
      <slot v-if="alert" name="note" />
    </p>
  </section>
</template>
