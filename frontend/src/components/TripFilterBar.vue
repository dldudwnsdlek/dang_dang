<script setup>
import { useTripStore } from '@/stores/trip'
import { useCourseStore } from '@/stores/course'
import { areas, districts, kinds } from '@/utils/trip'
import { computed, ref, useId, watch } from 'vue'
import DatePicker from '@/components/DatePicker.vue'
defineProps({
  // 홈은 추천 결과 영역에 대기 칸을 그리므로 양식 안의 대기 칸을 끈다.
  preview: { type: Boolean, default: true },
  // 댕댕 코스 화면은 제목 아래에서 날짜를 고르므로 양식의 날짜 칸을 끈다.
  dateField: { type: Boolean, default: true },
})
const trip = useTripStore()
const course = useCourseStore()
const emit = defineEmits(['generate'])
const slotKinds = [kinds.attraction, kinds.restaurant, kinds.cafe]
const examples = [
  '산책하고 점심 먹은 뒤 야외 테라스 카페에 가고 싶어요',
  '넓은 공원에서 오래 걷고 싶어요',
  '실내에서 쉴 수 있는 카페를 넣어 주세요',
]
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
const form = ref(null),
  messageField = ref(null)
const messageId = useId()
const canSend = computed(() => !!trip.form.message.trim() && !course.busy && !course.saving)
// 보내기는 날짜·시각 검사를 거치도록 양식 제출로 처리한다.
function send() {
  if (!trip.form.message.trim()) return messageField.value?.focus()
  if (canSend.value) form.value.requestSubmit()
}
</script>

<template>
  <form
    ref="form"
    class="trip stack"
    @submit.prevent="!course.busy && !course.saving && emit('generate')"
  >
    <div class="ask">
      <label class="ask-label" :for="messageId">가고 싶은 나들이를 적어 주세요</label>
      <div class="ask-box">
        <input
          :id="messageId"
          ref="messageField"
          v-model="trip.form.message"
          name="message"
          maxlength="200"
          autocomplete="off"
          enterkeyhint="send"
          placeholder="예: 강아지와 산책하고 실내 카페에서 쉬고 싶어요"
        />
        <button
          type="button"
          class="send"
          aria-label="AI에게 보내기"
          :aria-disabled="!canSend"
          @click="send"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
          </svg>
        </button>
      </div>
      <div class="prompt-chips" role="group" aria-label="요청 예시">
        <button
          v-for="example in examples"
          :key="example"
          type="button"
          :aria-pressed="trip.form.message === example"
          @click="trip.form.message = example"
        >
          {{ example }}
        </button>
      </div>
    </div>
    <div class="trip-conditions stack">
      <DatePicker v-if="dateField" v-model="trip.form.visit_date" />
      <div class="row three">
        <label
          >어디로 갈까요?
          <select v-model="trip.form.region">
            <option value="수도권">수도권 전체</option>
            <optgroup v-for="(names, sido) in districts" :key="sido" :label="sido">
              <option :value="sido">{{ sido }} 전체</option>
              <option v-for="district in names" :key="district" :value="`${sido} ${district}`">
                {{ sido }} {{ district }}
              </option>
            </optgroup>
          </select>
        </label>
        <label
          >출발 시각<input v-model="trip.form.start_time" type="time" max="19:59" required
        /></label>
        <label
          >반경<select v-model.number="trip.form.radius_km">
            <option v-for="r in [1, 2, 3, 5]" :key="r" :value="r">{{ r }} km</option>
          </select></label
        >
      </div>
      <div class="mix">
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
            <label v-for="value in ['any', 'indoor', 'outdoor']" :key="value"
              ><input type="radio" name="area" :value="value" v-model="trip.form.area" />{{
                areas[value]
              }}</label
            >
          </div>
        </fieldset>
        <label class="inline"
          ><input type="checkbox" v-model="trip.form.include_unverified" />오래된 자료도 포함</label
        >
      </div>
      <button class="primary cta" :aria-disabled="course.busy" :disabled="course.saving">
        {{ message || 'AI 일정 추천받기' }}
      </button>
    </div>
    <p class="sr-only recommendation-status" role="status">
      {{ message ? message + '.' : '' }}
    </p>
    <ol
      v-if="preview && waiting"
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
    <p v-for="notice in preview ? result?.notices : []" :key="notice.code" class="warn">
      {{ notice.text }}
    </p>
    <p v-if="course.error" class="error" role="alert">{{ course.error }}</p>
  </form>
</template>
