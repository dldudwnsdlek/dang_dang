<script setup>
import { computed, useId } from 'vue'
import { today } from '@/utils/trip'
const model = defineModel({ type: String, default: '' })
const props = defineProps({
  legend: { type: String, default: '언제 떠나볼까요?' },
  hideLegend: Boolean,
  days: { type: Number, default: 7 },
})
const name = useId()
const DAY = 86400000
const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const seoul = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
// 한국 시각 정오로 계산하면 UTC 날짜와 요일이 서울 날짜와 같다.
const noon = (iso) => Date.parse(iso + 'T12:00:00+09:00')
const start = today()
function describe(iso) {
  const at = new Date(noon(iso))
  const offset = Math.round((noon(iso) - noon(start)) / DAY)
  return {
    iso,
    month: at.getUTCMonth() + 1,
    day: at.getUTCDate(),
    weekday: weekdays[at.getUTCDay()],
    offset,
  }
}
const relative = ({ offset }) =>
  ['오늘', '내일', '모레'][offset] ?? (offset > 0 ? `${offset}일 뒤` : `${-offset}일 전`)
const fullDate = (d) => `${d.month}월 ${d.day}일 ${d.weekday}요일`
const options = computed(() =>
  Array.from({ length: props.days }, (_, i) => describe(seoul.format(noon(start) + i * DAY))),
)
const valid = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(model.value ?? ''))
const outside = computed(() => valid.value && !options.value.some((o) => o.iso === model.value))
const summary = computed(() => {
  if (!valid.value) return '날짜를 골라 주세요.'
  const d = describe(model.value)
  return `${fullDate(d)} · ${relative(d)}`
})
</script>

<template>
  <fieldset class="date-picker">
    <legend :class="{ 'sr-only': hideLegend }">{{ legend }}</legend>
    <div class="date-chips">
      <label v-for="o in options" :key="o.iso" class="date-chip">
        <input
          v-model="model"
          class="sr-only"
          type="radio"
          :name="name"
          :value="o.iso"
          :aria-label="fullDate(o) + (o.offset < 2 ? ` (${relative(o)})` : '')"
        />
        <span class="date-chip-top" aria-hidden="true">{{
          o.offset < 2 ? relative(o) : o.weekday
        }}</span>
        <span class="date-chip-day" aria-hidden="true">{{
          o.day === 1 ? `${o.month}/1` : o.day
        }}</span>
      </label>
      <label class="date-other" :class="{ chosen: outside }">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
        <span class="sr-only">다른 날짜 직접 선택</span>
        <input v-model="model" type="date" :min="start" required />
      </label>
    </div>
    <p class="date-summary">{{ summary }}</p>
  </fieldset>
</template>
