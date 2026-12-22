<script setup>
import { ref, watch } from 'vue'
import { reviewsApi } from '@/api/reviews'
import { vUnfold } from '@/utils/motion'
import ReviewCard from './ReviewCard.vue'
const props = defineProps({ placeId: Number })
const list = ref(),
  error = ref(false)
watch(
  () => props.placeId,
  async (place, _, cleanup) => {
    let ignore = false
    cleanup(() => (ignore = true))
    error.value = false
    try {
      const data = await reviewsApi.list({ place })
      if (!ignore) list.value = data.results.slice(0, 3)
    } catch {
      if (!ignore) error.value = true
    }
  },
  { immediate: true },
)
</script>
<template>
  <section class="recent stack">
    <div class="actions between">
      <h2>{{ placeId ? '이 장소의 후기' : '최근 방문 후기' }}</h2>
      <RouterLink class="link" :to="{ path: '/community/reviews', query: { place: placeId } }"
        >후기 더 보기</RouterLink
      >
    </div>
    <p v-if="error" class="fine">후기를 불러오지 못했어요.</p>
    <p v-else-if="list && !list.length" class="fine">
      아직 방문 후기가 없어요.
      <RouterLink class="link" :to="{ path: '/reviews/new', query: { place: placeId } }"
        >첫 후기 쓰기</RouterLink
      >
    </p>
    <div v-else-if="list" :class="placeId ? 'stack' : 'recent-list'">
      <ReviewCard v-for="r in list" :key="r.id" v-unfold="!placeId" :review="r" />
    </div>
  </section>
</template>
