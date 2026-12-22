<script setup>
import { computed, ref, useId } from 'vue'
import { today } from '@/utils/trip'
import { addDays, dayLabel, describeDate, isDate } from '@/utils/date'
import { useSlidingPill } from '@/utils/motion'
const model = defineModel({ type: String, default: '' })
const props = defineProps({
  legend: { type: String, default: '언제 떠나볼까요?' },
  hideLegend: Boolean,
  days: { type: Number, default: 7 },
  // 일정이 날짜를 이미 보여 주는 화면에서는 고른 날짜를 되풀이하지 않는다.
  summary: { type: Boolean, default: true },
})
const name = useId()
const start = today()
const chips = ref(null),
  field = ref(null)
useSlidingPill(chips, '.chosen', model)
const relative = ({ offset }) =>
  ['오늘', '내일', '모레'][offset] ?? (offset > 0 ? `${offset}일 뒤` : `${-offset}일 전`)
const options = computed(() =>
  Array.from({ length: props.days }, (_, i) => describeDate(addDays(start, i), start)),
)
const chosen = computed(() => (isDate(model.value) ? describeDate(model.value, start) : null))
const outside = computed(
  () => !!chosen.value && !options.value.some(({ iso }) => iso === model.value),
)
function openCalendar() {
  try {
    field.value.showPicker?.()
  } catch {
    // 달력을 열 수 없는 브라우저에서는 입력칸에 직접 적는다.
  }
}
</script>

<template>
  <fieldset class="date-picker">
    <legend :class="{ 'sr-only': hideLegend }">{{ legend }}</legend>
    <div ref="chips" class="date-chips">
      <label
        v-for="o in options"
        :key="o.iso"
        class="date-chip"
        :class="{ chosen: o.iso === model }"
      >
        <input
          v-model="model"
          class="sr-only"
          type="radio"
          :name="name"
          :value="o.iso"
          :aria-label="dayLabel(o) + (o.offset < 2 ? ` (${relative(o)})` : '')"
        />
        <span class="date-chip-top" aria-hidden="true">{{
          o.offset < 2 ? relative(o) : o.weekday
        }}</span>
        <span class="date-chip-day" aria-hidden="true">{{
          o.day === 1 ? `${o.month}/1` : o.day
        }}</span>
      </label>
      <label class="date-other" :class="{ chosen: outside }">
        <span class="date-other-text" aria-hidden="true">{{
          outside ? dayLabel(chosen) : '다른 날짜'
        }}</span>
        <span class="sr-only">다른 날짜 직접 선택</span>
        <input
          ref="field"
          v-model="model"
          type="date"
          :min="start"
          required
          @click="openCalendar"
        />
      </label>
    </div>
    <p v-if="summary" class="date-summary">
      {{ chosen ? `${dayLabel(chosen)} · ${relative(chosen)}` : '날짜를 골라 주세요.' }}
    </p>
  </fieldset>
</template>
