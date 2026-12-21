<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { reviewsApi } from '@/api/reviews'
import { placesApi } from '@/api/places'
import { useAuthStore } from '@/stores/auth'
import { messageOf } from '@/utils/errors'
import ReviewCard from '@/components/reviews/ReviewCard.vue'
import ReviewForm from '@/components/reviews/ReviewForm.vue'
import PlacePicker from '@/components/reviews/PlacePicker.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
const route = useRoute(),
  auth = useAuthStore()
const size = ref(''),
  multi = ref(false),
  ordering = ref('-created_at'),
  page = ref(1)
const result = ref(null),
  error = ref(''),
  place = ref(null),
  busy = ref(false)
const focused = route.name !== 'reviews'
onMounted(async () => {
  if (!focused && route.query.place) {
    try {
      place.value = await placesApi.detail(Number(route.query.place))
    } catch (e) {
      error.value = messageOf(e)
    }
  }
})
watch([size, multi, place, ordering], () => {
  page.value = 1
})
watch(
  [size, multi, place, ordering, page],
  async (_, __, cleanup) => {
    let active = true
    cleanup(() => (active = false))
    busy.value = true
    error.value = ''
    try {
      const data = await reviewsApi.list({
        size: size.value || undefined,
        multi: multi.value,
        ordering: ordering.value,
        place: place.value?.id,
        page: page.value,
      })
      if (active) result.value = data
    } catch (e) {
      if (active) error.value = messageOf(e)
    } finally {
      if (active) busy.value = false
    }
  },
  { immediate: true },
)
</script>
<template>
  <div class="actions between heading page-head">
    <div>
      <h1>방문 후기</h1>
      <p class="sub">다른 보호자가 반려견과 다녀온 경험을 크기와 마릿수별로 찾아보세요.</p>
    </div>
    <RouterLink v-if="!focused" class="primary" to="/reviews/new">후기 쓰기</RouterLink>
    <RouterLink v-else class="link" to="/reviews">후기 목록 →</RouterLink>
  </div>
  <div class="columns reviews-layout" :class="{ focused }">
    <section class="stack" :aria-busy="busy">
      <div class="review-filters stack">
        <div class="actions between">
          <fieldset class="choices">
            <legend class="sr-only">강아지 크기</legend>
            <label
              v-for="(n, k) in { '': '전체', small: '소형견', medium: '중형견', large: '대형견' }"
              :key="k"
            >
              <input type="radio" name="size" :value="k" v-model="size" />{{ n }}
            </label>
          </fieldset>
          <label class="inline multi-toggle"
            ><input type="checkbox" v-model="multi" />여러 마리</label
          >
        </div>
        <PlacePicker label="장소 필터" v-model="place" />
      </div>
      <div class="actions between">
        <strong>후기 {{ result?.count ?? 0 }}개</strong>
        <select class="sort" aria-label="정렬" v-model="ordering">
          <option value="-created_at">최신순</option>
          <option value="-like_count">좋아요순</option>
        </select>
      </div>
      <p class="fine">방문 당시의 개인 경험이에요. 최신 동반 규정은 장소 상세에서 확인해 주세요.</p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <p v-else-if="!busy && !result?.count" class="note">
        {{
          place || size || multi
            ? '선택한 조건의 후기가 없어요. 필터를 해제해 보세요.'
            : '아직 후기가 없어요. 첫 나들이 이야기를 들려주세요.'
        }}
      </p>
      <ReviewCard v-for="r in result?.results" :key="r.id" :review="r" />
      <div class="actions" v-if="result?.count > 20">
        <button class="outline" :disabled="busy || !result.previous" @click="page--">이전</button
        >{{ page
        }}<button class="outline" :disabled="busy || !result.next" @click="page++">다음</button>
      </div>
    </section>
    <div class="review-side">
      <ReviewForm v-if="auth.isLoggedIn" :key="route.fullPath" />
      <div v-else class="card stack write-invite">
        <PlacePhoto :place="{ id: 274, name: '송도도그파크', kind: 'attraction' }" />
        <h2>다녀온 곳을 알려 주세요</h2>
        <p>함께 간 강아지를 고르고 다른 보호자에게 방문 경험을 들려주세요.</p>
        <RouterLink class="primary" to="/reviews/new">로그인하고 후기 쓰기</RouterLink>
      </div>
    </div>
  </div>
</template>
