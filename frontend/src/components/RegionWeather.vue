<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { regionForecast } from '@/api/weather'
import WeatherIcon from '@/components/common/WeatherIcon.vue'
import { seoulHour } from '@/utils/date'
import { motionAllowed, useSlidingPill } from '@/utils/motion'
import { today } from '@/utils/trip'
import { hoursAhead } from '@/utils/weather'
// 여행지를 정하기 전에는 오늘의 서울·인천·경기 날씨를 차례로 돌아가며 보여 준다.
const names = ['서울', '인천', '경기']
const TURN = 5000
// 지역 이름 → 앞으로 남은 시각의 예보. 아직 답이 오지 않은 지역은 비어 있다.
const forecasts = ref({})
const current = ref(names[0])
const settled = computed(() => Object.keys(forecasts.value).length === names.length)
const regions = computed(() =>
  settled.value ? names.filter((name) => forecasts.value[name].length) : names,
)
const hours = computed(() => forecasts.value[current.value] ?? [])
const switcher = ref(null)
useSlidingPill(switcher, '[aria-pressed="true"]', current)

onMounted(() => {
  const day = today(),
    from = seoulHour()
  names.forEach(async (name) => {
    const data = await regionForecast(name, day).catch(() => null)
    const ahead = data?.available ? hoursAhead(data.hours, from) : []
    forecasts.value = { ...forecasts.value, [name]: ahead }
  })
})

// 보고 있거나 만지는 동안에는 넘기지 않고, 지역을 직접 고르면 자동으로 넘기기를 그만둔다.
const auto = ref(true)
let timer,
  held = false
watch(settled, () => {
  if (!regions.value.includes(current.value)) current.value = regions.value[0]
  if (auto.value && regions.value.length > 1 && motionAllowed()) timer = setInterval(turn, TURN)
})
function turn() {
  if (held || document.hidden) return
  const list = regions.value
  current.value = list[(list.indexOf(current.value) + 1) % list.length]
}
function pick(name) {
  clearInterval(timer)
  auto.value = false
  current.value = name
}
onBeforeUnmount(() => clearInterval(timer))
</script>
<template>
  <section
    class="today-weather"
    aria-labelledby="today-weather-title"
    :aria-busy="!settled"
    @pointerenter="held = true"
    @pointerleave="held = false"
    @focusin="held = true"
    @focusout="held = false"
  >
    <div>
      <h2 id="today-weather-title">오늘 날씨</h2>
      <div
        v-show="regions.length"
        ref="switcher"
        class="region-switch"
        role="group"
        aria-label="날씨를 볼 지역"
      >
        <button
          v-for="name in regions"
          :key="name"
          type="button"
          :aria-pressed="name === current"
          @click="pick(name)"
        >
          {{ name }}
        </button>
      </div>
    </div>
    <div class="today-panel" :aria-live="auto ? 'off' : 'polite'">
      <Transition name="region" mode="out-in" :css="motionAllowed()">
        <ol v-if="hours.length" :key="current" class="today-hours">
          <li v-for="hour in hours" :key="hour.time" :class="{ rainy: hour.rainy }">
            <span class="hour-name">{{ hour.name }}</span>
            <span class="hour-sky"
              ><WeatherIcon :label="hour.label" :night="hour.night" :size="24" />
              <span class="temp">{{ hour.tmp }}℃</span></span
            >
            <span class="hour-note"
              ><span class="hour-label">{{ hour.label }}</span> 강수 {{ hour.pop }}%</span
            >
          </li>
        </ol>
        <p v-else-if="settled" class="fine">오늘 예보를 불러오지 못했어요.</p>
      </Transition>
    </div>
  </section>
</template>
