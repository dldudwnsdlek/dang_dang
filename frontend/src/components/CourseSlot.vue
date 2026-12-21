<script setup>
import { computed, ref, watch } from 'vue'
import StatusBadge from './common/StatusBadge.vue'
import PlaceInfo from './common/PlaceInfo.vue'
import PlacePhoto from './common/PlacePhoto.vue'
import { distance, areas, kinds } from '@/utils/trip'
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
defineEmits(['alternatives', 'select'])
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
function useMotion() {
  return props.editable && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
const content = ref(null)
const heldHeight = ref('')
// 교체 사유가 DOM에 들어오기 전에 기존 본문 높이를 잰다.
watch(
  () => props.item.place.id,
  () => {
    heldHeight.value = useMotion() ? content.value.getBoundingClientRect().height + 'px' : ''
  },
)
function releaseHeight() {
  heldHeight.value = ''
}
</script>
<template>
  <p class="fine leg" v-if="item.leg_m != null">↓ 앞 장소에서 직선 {{ distance(item.leg_m) }}</p>
  <div :id="'slot-' + item.place.id" class="slot-group">
    <article class="card slot stack" :class="{ selected, changed, pending, editable }">
      <div class="actions between">
        <button type="button" class="link" :aria-pressed="selected" @click="$emit('select')">
          <span class="pin number">{{ item.order }}</span>{{ item.time }} ·
          {{ kinds[item.place.kind] }}
        </button>
        <span v-if="fixed" class="place-label">그대로 둬요</span>
        <span v-else-if="changed" class="place-label">변경됨</span>
        <span v-if="item.area !== 'any'" class="fine">필수 구역 · {{ areas[item.area] }}</span>
      </div>
      <div
        ref="content"
        class="slot-content"
        :style="heldHeight ? { height: heldHeight, overflow: 'clip' } : undefined"
      >
        <Transition
          name="slot-place"
          mode="out-in"
          :css="useMotion()"
          @after-enter="releaseHeight"
          @enter-cancelled="releaseHeight"
        >
          <div :key="item.place.id" class="slot-place stack">
            <PlacePhoto :place="item.place" size="sm" />
            <div class="actions between nowrap">
              <h3>
                <RouterLink
                  :to="{
                    path: '/places/' + item.place.id,
                    query: { date: day, time: item.time, area: item.area },
                  }"
                  >{{ item.place.name }}</RouterLink
                >
              </h3>
              <StatusBadge :status="item.status" />
            </div>
            <PlaceInfo :place="item.place" :check="item.check" />
            <p v-for="reason in item.check?.reasons?.slice(1)" :key="reason.code" class="warn">
              {{ reason.text }}
            </p>
            <p v-if="previousName" class="previous-place fine" :title="previousName">
              이전: {{ previousName }}
            </p>
          </div>
        </Transition>
        <slot />
      </div>
      <div class="actions between">
        <details>
          <summary>{{ editable ? '저장 당시' : '추천' }} {{ item.score }}점 · 근거 보기</summary>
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
    </article>
    <slot name="alternatives" />
  </div>
</template>
