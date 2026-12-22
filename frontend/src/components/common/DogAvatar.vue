<script setup>
// 강아지 사진. 없거나 불러오지 못하면 소형·중형·대형견마다 다른 얼굴을 그린다.
import { ref, watch } from 'vue'
const props = defineProps({
  photo: String,
  size: { type: String, default: 'medium' }, // small · medium · large
})
const emit = defineEmits(['fail'])
const broken = ref(false)
watch(
  () => props.photo,
  () => (broken.value = false),
)
function fail() {
  broken.value = true
  emit('fail')
}
// 몸무게를 적어 크기가 바뀌었을 때만 새 얼굴이 한 번 튄다.
const changed = ref(false)
watch(
  () => props.size,
  () => (changed.value = true),
)
</script>
<template>
  <span class="dog-avatar" :class="size" aria-hidden="true">
    <img
      v-if="photo && !broken"
      :src="photo"
      alt=""
      decoding="async"
      referrerpolicy="no-referrer"
      @error="fail"
    />
    <!-- 소형견: 곱슬한 머리와 귀 -->
    <svg v-else-if="size === 'small'" key="small" viewBox="3 6 58 58" :class="{ changed }">
      <path
        class="coat"
        d="M20.500 31q-4.500-1.500-6 2.500-3.500 1.500-2 5.500-1.500 4 2.500 5.500 2.500 3 5.500.5 3-1 2.500-4.500M43.500 31q4.500-1.500 6 2.500 3.500 1.500 2 5.500 1.500 4-2.500 5.500-2.500 3-5.500.5-3-1-2.500-4.500"
      />
      <path class="face" d="M32 23c8 0 13 6 13 14s-5.500 13-13 13-13-5-13-13 5-14 13-14Z" />
      <path
        class="coat"
        d="M24 29.500q-5-1-4-5.500-1-4.500 3.500-5.500 1.500-4 5.500-3 3-2.500 6 0 4-1 5.500 3 4.500 1 3.500 5.500 1 4.500-4 5.500-3 2.500-5.500 0-2.500 2-5 0-2.500 2.500-5.500 0Z"
      />
      <path d="M27 36.500v2M37 36.500v2M29 44.500q1.600 1.900 3 0 1.400 1.900 3 0" />
      <path class="ink" d="M30.500 40.500h3L32 42.200Z" />
    </svg>
    <!-- 대형견: 긴 주둥이와 큰 코 -->
    <svg v-else-if="size === 'large'" key="large" viewBox="0 0 64 64" :class="{ changed }">
      <path
        class="coat"
        d="M17 17C8 13 4 24 5.500 34q1.500 9 6.500 8 5-1.500 5-9M47 17c9-4 13 7 11.500 17q-1.500 9-6.500 8-5-1.500-5-9"
      />
      <path
        class="coat plain"
        d="M15 26C15 10 24 7 32 7s17 3 17 19l1 13c0 14-8 20-18 20s-18-6-18-20Z"
      />
      <path
        class="face plain"
        d="M32 7.500c2.500 0 3.500 10 4 18.500q9.500 2.500 13.700 11l.3 2c0 14-8 20-18 20s-18-6-18-20l.3-2Q18.500 28.500 28 26c.500-8.500 1.500-18.500 4-18.500Z"
      />
      <path d="M15 26C15 10 24 7 32 7s17 3 17 19l1 13c0 14-8 20-18 20s-18-6-18-20Z" />
      <path d="M22 27v3M42 27v3M32 45v3.500M25.500 48.500q3.500 4 6.500 0 3 4 6.500 0" />
      <path class="ink" d="M27.500 38.500h9q.8 4.500-4.500 6-5.300-1.500-4.500-6Z" />
    </svg>
    <!-- 중형견: 로고와 같은 얼굴. 몸무게를 적기 전에도 이 얼굴을 쓴다. -->
    <svg v-else key="medium" viewBox="-4 -4 72 72" :class="{ changed }">
      <path class="coat" d="M42 16q16-9 17 9l1 12q-3 8-13-2M20 15Q5 7 4 27l-1 9q1 10 14 1" />
      <path class="face" d="M12 33C13 8 49 6 52 32l2 6c7 26-48 27-45 2Z" />
      <path
        class="coat plain"
        d="M13.500 32q0-16 19.500-16q-4 4-3 10.500c3 14.500-19 17-16.500 5.500"
      />
      <path d="M22 31v3m20-3v3m-15 9q2 4 5 0 3 4 5 0" />
      <path class="ink" d="M30 38.500h4l-2 2.300Z" />
    </svg>
  </span>
</template>
