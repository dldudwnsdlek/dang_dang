<script setup>
import { useTripStore } from '@/stores/trip'
import { useCourseStore } from '@/stores/course'
import { districts, kinds } from '@/utils/trip'
import { computed, ref, watch } from 'vue'
const trip = useTripStore()
const course = useCourseStore()
const emit = defineEmits(['generate'])
const slotKinds = [kinds.attraction, kinds.restaurant, kinds.cafe]
const waiting = computed(() => course.waitingTimes.length > 0)
const result = computed(() => (waiting.value && course.newPreview ? course.draft.result : null))
const message = computed(() => {
  if (result.value) return '추천 일정이 준비됐어요'
  return waiting.value ? '조건을 확인하고 있어요' : ''
})
const rows = computed(
  () =>
    result.value?.items ?? course.waitingTimes.map((time, index) => ({ time, order: index + 1 })),
)
const slots = ref(null)
watch(slots, (list) => list?.scrollIntoView?.({ block: 'nearest' }))
function finishReveal() {
  if (course.newPreview) course.newPreview.reveal = false
}
</script>
<template>
  <form class="trip stack" @submit.prevent="!course.busy && !course.saving && emit('generate')">
    <div class="row three">
      <label
        >어디로 갈까요?
        <select v-model="trip.form.region">
          <option value="서울">서울 전체</option>
          <option v-for="d in districts" :key="d" :value="'서울 ' + d">{{ d }}</option>
        </select>
      </label>
      <label>방문일<input v-model="trip.form.visit_date" type="date" required /></label>
      <label
        >출발 시각<input v-model="trip.form.start_time" type="time" max="19:59" required
      /></label>
    </div>
    <div class="row">
      <fieldset>
        <legend>선호 활동</legend>
        <div class="choices">
          <label v-for="tag in ['산책', '자연', '문화']" :key="tag"
            ><input type="checkbox" :value="tag" v-model="trip.form.tags" />{{ tag }}</label
          >
        </div>
      </fieldset>
      <fieldset>
        <legend>동반 구역</legend>
        <div class="choices">
          <label
            v-for="(text, value) in { any: '모두', indoor: '실내', outdoor: '야외' }"
            :key="value"
            ><input type="radio" name="area" :value="value" v-model="trip.form.area" />{{
              text
            }}</label
          >
        </div>
      </fieldset>
    </div>
    <label
      >나들이 요청 <span class="fine">선택</span>
      <input
        v-model="trip.form.message"
        maxlength="200"
        placeholder="산책하고 야외 테라스가 있는 카페에 가고 싶어요"
      />
    </label>
    <div class="actions between">
      <label class="inline"
        >반경<select v-model.number="trip.form.radius_km">
          <option v-for="r in [1, 2, 3, 5]" :key="r" :value="r">{{ r }} km</option>
        </select></label
      >
      <label class="inline"
        ><input type="checkbox" v-model="trip.form.include_unverified" />오래된 자료도 포함</label
      >
    </div>
    <button class="primary cta" :aria-disabled="course.busy" :disabled="course.saving">
      {{ message || 'AI 일정 추천받기' }}<span aria-hidden="true">→</span>
    </button>
    <p class="sr-only recommendation-status" role="status">
      {{ message ? message + '.' : '' }}
    </p>
    <ol
      v-if="waiting"
      ref="slots"
      class="recommendation-slots"
      aria-label="예정 시각과 장소 종류"
      :aria-busy="!result"
    >
      <li v-for="row in rows" :key="row.order">
        <time>{{ row.time }}</time>
        {{ row.place ? kinds[row.place.kind] : slotKinds[row.order - 1] }}
        <span class="place-name"
          ><span @transitionend.self="finishReveal">{{ row.place?.name }}</span></span
        >
      </li>
    </ol>
    <p v-for="notice in result?.notices" :key="notice.code" class="warn">{{ notice.text }}</p>
    <p v-if="course.error" class="error" role="alert">{{ course.error }}</p>
  </form>
</template>

<style scoped>
.recommendation-slots {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
  padding: 0;
  margin: 0;
  scroll-margin-block: 110px 16px;
}
.recommendation-slots li {
  border: 1px solid var(--line);
  border-radius: 12px;
  background: white;
  padding: 12px;
  font-size: 14px;
  color: var(--ink);
}
.recommendation-slots time {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  margin-right: 4px;
}
.place-name {
  display: grid;
  min-height: 21px;
  align-items: center;
  margin-top: 4px;
}
.place-name::before,
.place-name span {
  grid-area: 1 / 1;
  transition: opacity var(--dur-2) var(--ease-out);
}
.place-name::before {
  content: '';
  width: 75%;
  height: 12px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--muted) 20%, transparent);
}
.recommendation-slots[aria-busy='false'] .place-name::before,
.recommendation-slots[aria-busy='true'] .place-name span {
  opacity: 0;
}
@media (max-width: 480px) {
  .recommendation-slots time {
    display: block;
  }
}
</style>
