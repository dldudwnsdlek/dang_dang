<script setup>
import { computed, ref, watch } from 'vue'
import StatusBadge from './common/StatusBadge.vue'
import PlaceInfo from './common/PlaceInfo.vue'
import PlacePhoto from './common/PlacePhoto.vue'
import KindTile from './common/KindTile.vue'
import { areas, kinds } from '@/utils/trip'
import { motionAllowed } from '@/utils/motion'
const props = defineProps({
  item: Object,
  day: String,
  editable: Boolean,
  busy: Boolean,
  selected: Boolean,
  changed: Boolean,
  previousName: String,
  pending: Boolean,
  fixed: Boolean,
})
// hover: 이 줄에 커서나 포커스가 있는 동안 같은 장소를 지도에서 띄운다.
defineEmits(['alternatives', 'select', 'hover'])
const parts = {
  preference: '선호',
  distance: '거리',
  info: '정보',
  weather: '날씨',
  review: '후기',
}
const scoreParts = computed(() =>
  Object.entries(props.item.score_detail ?? {})
    .filter(([, v]) => v != null)
    .map(([k, v]) => parts[k] + ' ' + Math.round(v * 100) + '%')
    .join(' · '),
)
const animated = () => props.editable && motionAllowed()
const content = ref(null)
const heldHeight = ref('')
// 교체 사유가 DOM에 들어오기 전에 기존 본문 높이를 잰다.
watch(
  () => props.item.place.id,
  () => {
    heldHeight.value = animated() ? content.value.getBoundingClientRect().height + 'px' : ''
  },
)
function releaseHeight() {
  heldHeight.value = ''
}
</script>
<template>
  <li
    :id="'slot-' + item.place.id"
    class="slot-group"
    :style="{ '--i': item.order - 1 }"
    @mouseenter="$emit('hover', item.place.id)"
    @mouseleave="$emit('hover', undefined)"
    @focusin="$emit('hover', item.place.id)"
    @focusout="$emit('hover', undefined)"
  >
    <article class="slot" :class="{ selected, changed, pending, editable }">
      <div class="slot-side">
        <button type="button" class="slot-when" :aria-pressed="selected" @click="$emit('select')">
          <time>{{ item.time }}</time>
          <span class="slot-kind"
            ><KindTile :kind="item.place.kind" size="icon" />{{ kinds[item.place.kind] }}</span
          >
          <span class="pin number">{{ item.order }}</span>
        </button>
        <span v-if="fixed" class="place-label">그대로 둬요</span>
        <span v-else-if="changed" class="place-label">변경됨</span>
      </div>
      <div class="slot-main">
        <div
          ref="content"
          class="slot-content"
          :style="heldHeight ? { height: heldHeight, overflow: 'clip' } : undefined"
        >
          <Transition
            name="slot-place"
            mode="out-in"
            :css="animated()"
            @after-enter="releaseHeight"
            @enter-cancelled="releaseHeight"
          >
            <div :key="item.place.id" class="slot-place">
              <PlacePhoto :place="item.place" size="sm" :fallback="false" tilt />
              <div class="place-title">
                <h3>
                  <RouterLink
                    :to="{
                      path: '/places/' + item.place.id,
                      query: { date: day, time: item.time, area: item.area },
                    }"
                    >{{ item.place.name }}</RouterLink
                  >
                </h3>
                <StatusBadge :status="item.status" :check="item.check" />
              </div>
              <PlaceInfo :place="item.place" :check="item.check"
                ><template v-if="item.area !== 'any'">
                  · 필수 구역 {{ areas[item.area] }}</template
                ></PlaceInfo
              >
              <p v-if="previousName" class="previous-place fine" :title="previousName">
                이전: {{ previousName }}
              </p>
            </div>
          </Transition>
          <slot />
        </div>
        <div class="slot-foot">
          <details class="morph">
            <summary>
              {{ editable ? '저장 당시' : '추천' }} {{ item.score }}점 · 근거 보기
              <svg class="chevron" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m5 9 7 7 7-7" />
              </svg>
            </summary>
            <p class="fine">{{ scoreParts }} <br />각 항목을 가중치에 따라 100점으로 환산했어요.</p>
          </details>
          <div v-if="editable" class="actions">
            <slot name="undo" />
            <button
              :id="'show-options-' + item.order"
              class="outline"
              :disabled="busy"
              @click="$emit('alternatives')"
            >
              다른 곳 보기
            </button>
          </div>
        </div>
      </div>
    </article>
    <slot name="alternatives" />
  </li>
</template>
