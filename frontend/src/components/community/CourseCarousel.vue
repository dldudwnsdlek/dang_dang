<script setup>
// 코스 카드를 다섯 장씩 겹쳐 세워 두고 한 장씩 넘겨 본다. 저절로 넘어가지 않는다.
import { computed, nextTick, ref } from 'vue'
import { courseArea, visitedOn } from '@/utils/community'
import CourseCover from './CourseCover.vue'
const props = defineProps({ courses: { type: Array, required: true } })
const current = ref(0),
  stage = ref(null),
  announcement = ref('')
const count = computed(() => props.courses.length)
// 가운데에서 몇 칸 떨어졌는지. 끝과 처음이 이어지고 양옆의 장수를 맞춘다.
const half = computed(() => Math.floor((count.value - 1) / 2))
const offsetOf = (index) =>
  ((index - current.value + half.value + count.value) % count.value) - half.value
const beside = computed(() => Math.min(2, Math.max(1, half.value)))
// 거리마다 옆으로 비켜난 폭(카드 폭의 배수)과 크기. 보이지 않는 카드는 가운데 카드 뒤에 숨긴다.
const PLACES = [
  [0, 1],
  [0.576, 0.9],
  [1.047, 0.8],
]
function spot(index) {
  const offset = offsetOf(index)
  const away = Math.abs(offset)
  const [shift, scale] = away > beside.value ? [0, 0.7] : PLACES[away]
  return { '--shift': Math.sign(offset) * shift, '--scale': scale, zIndex: 9 - away }
}
async function show(index) {
  const focused = stage.value.contains(document.activeElement)
  current.value = (index + count.value) % count.value
  announcement.value = `${count.value}개 중 ${current.value + 1}번째 · ${props.courses[current.value].title}`
  // 옆으로 비켜난 카드에 포커스가 남지 않게 가운데 카드로 옮긴다.
  if (!focused) return
  await nextTick()
  stage.value.querySelector('.current a').focus({ preventScroll: true })
}
function move(direction) {
  if (count.value > 1) show(current.value + direction)
}

// 손가락이나 마우스로 옆으로 밀면 한 장 넘긴다. 이때 이어지는 클릭으로는 상세를 열지 않는다.
let from = null,
  swiped = false
function release({ clientX }) {
  const moved = from === null ? 0 : clientX - from
  from = null
  if (Math.abs(moved) < 40) return
  swiped = true
  setTimeout(() => (swiped = false))
  move(moved < 0 ? 1 : -1)
}
// 옆에 있는 카드를 누르면 상세를 열지 않고 가운데로 데려온다.
function choose(event, index) {
  if (index === current.value && !swiped) return
  event.preventDefault()
  if (!swiped) show(index)
}
</script>
<template>
  <div
    class="carousel"
    role="group"
    aria-label="넘겨 보는 코스"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
  >
    <ul
      ref="stage"
      class="slides"
      @pointerdown="from = $event.clientX"
      @pointerup="release"
      @pointercancel="from = null"
    >
      <li
        v-for="(course, index) in courses"
        :key="course.id"
        class="slide"
        :class="{ current: index === current, away: Math.abs(offsetOf(index)) > beside }"
        :style="spot(index)"
        :aria-hidden="index === current ? undefined : 'true'"
      >
        <RouterLink
          :to="'/community/courses/' + course.id"
          :tabindex="index === current ? undefined : -1"
          draggable="false"
          @click.capture="choose($event, index)"
        >
          <CourseCover :place="course.items[0].place" />
          <span class="slide-text">
            <strong>{{ course.title }}</strong>
            <span>{{ courseArea(course) }}</span>
            <span
              >{{ course.author.nickname }} · {{ visitedOn(course.visit_date)
              }}<template v-if="course.review_count">
                · <span aria-hidden="true">★</span><span class="sr-only">별점</span>
                {{ course.rating }}</template
              ></span
            >
          </span>
        </RouterLink>
      </li>
    </ul>
    <div v-if="count > 1" class="carousel-controls">
      <button type="button" aria-label="이전 코스" @click="move(-1)">
        <svg class="chevron-side" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 5-7 7 7 7" />
        </svg>
      </button>
      <span class="dots" aria-hidden="true">
        <i
          v-for="(course, index) in courses"
          :key="course.id"
          :class="{ on: index === current }"
          @click="show(index)"
        ></i>
      </span>
      <button type="button" aria-label="다음 코스" @click="move(1)">
        <svg class="chevron-side" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    </div>
    <p class="sr-only" role="status">{{ announcement }}</p>
  </div>
</template>
