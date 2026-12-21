<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDogsStore } from '@/stores/dogs'
import { placesApi } from '@/api/places'
import { reviewsApi } from '@/api/reviews'
import { sizeClass, SIZE_LABEL } from '@/utils/size'
import { today } from '@/utils/trip'
import { messageOf } from '@/utils/errors'
import PlacePicker from './PlacePicker.vue'
const route = useRoute(),
  router = useRouter(),
  dogs = useDogsStore()
const edit = route.name === 'review-edit'
const course = route.name === 'review-new' ? Number(route.query.course) || null : null
const place = ref(null),
  snapshot = ref(null),
  loading = ref(true),
  busy = ref(false),
  error = ref(''),
  failed = ref(false)
const form = reactive({
  visit_date: course ? route.query.date : today(),
  dogs: [],
  area_used: '',
  rating: 0,
  content: '',
})
const selection = computed(() =>
  !loading.value && !failed.value && !edit ? form.dogs.length + '마리 선택' : '',
)
const ready = computed(
  () =>
    place.value &&
    form.visit_date &&
    (edit || form.dogs.length) &&
    form.rating &&
    form.area_used &&
    form.content.trim(),
)
async function load() {
  loading.value = true
  error.value = ''
  failed.value = false
  try {
    if (edit) {
      const r = await reviewsApi.detail(route.params.reviewId)
      if (!r.is_owner) {
        failed.value = true
        error.value = '작성자만 후기를 수정할 수 있어요.'
        return
      }
      snapshot.value = r.dogs
      place.value = r.place
      for (const k of ['visit_date', 'rating', 'area_used', 'content']) form[k] = r[k]
    } else {
      await dogs.load()
      if (route.query.place) place.value = await placesApi.detail(Number(route.query.place))
    }
  } catch (e) {
    failed.value = true
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)
async function submit() {
  if (busy.value || !ready.value) return
  busy.value = true
  error.value = ''
  try {
    const { rating, area_used, content } = form
    const r = edit
      ? await reviewsApi.update(route.params.reviewId, { rating, area_used, content })
      : await reviewsApi.create({ ...form, place_id: place.value.id, course_id: course })
    await router.replace('/reviews/' + r.id)
  } catch (e) {
    error.value =
      Object.values(e.response?.data?.detail || {})
        .flat()
        .join(' ') || messageOf(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form class="card stack review-form" @submit.prevent="submit">
    <div class="actions between">
      <h2>{{ edit ? '후기 수정' : '후기 쓰기' }}</h2>
      <RouterLink v-if="!edit" class="link" to="/my/courses?status=past"
        >지난 코스에서 고르기 →</RouterLink
      >
    </div>
    <p role="status" :class="loading ? 'fine' : 'sr-only'">
      {{ loading ? '방문 정보를 불러오고 있어요.' : '' }}
    </p>
    <span class="sr-only" aria-live="polite">{{ selection }}</span>
    <PlacePicker v-show="!loading && !failed" v-model="place" :locked="!!course || edit" />
    <template v-if="!loading && !failed">
      <label
        >방문일<input
          name="visit_date"
          required
          type="date"
          v-model="form.visit_date"
          :max="today()"
          :readonly="!!course || edit"
      /></label>
      <fieldset>
        <legend>
          함께 간 강아지
          <span class="fine" v-if="!edit" aria-hidden="true">· {{ selection }}</span>
        </legend>
        <div v-if="edit" class="actions">
          <span class="tag" v-for="(d, i) in snapshot" :key="i"
            >{{ d.name }} {{ d.weight_kg }}kg</span
          >
        </div>
        <div v-else-if="dogs.list.length" class="actions dog-choices">
          <label v-for="d in dogs.list" :key="d.id" class="dog-choice">
            <input type="checkbox" name="dogs" v-model="form.dogs" :value="d.id" />
            <span class="tick" aria-hidden="true"
              ><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" /></svg
            ></span>
            <span>{{ d.name }} {{ Number(d.weight_kg) }}kg</span>
            <span class="dog-size">{{ SIZE_LABEL[d.size_class ?? sizeClass(d.weight_kg)] }}</span>
          </label>
        </div>
        <RouterLink v-else class="link" :to="{ path: '/dogs/new', query: { next: route.fullPath } }"
          >먼저 내 강아지를 등록해 주세요 →</RouterLink
        >
      </fieldset>
      <div class="actions between">
        <fieldset>
          <legend>이용 구역</legend>
          <div class="choices">
            <label v-for="(n, k) in { indoor: '실내', outdoor: '야외' }" :key="k"
              ><input type="radio" name="area" v-model="form.area_used" :value="k" />{{ n }}</label
            >
          </div>
        </fieldset>
        <fieldset>
          <legend>
            별점 <span class="fine">{{ form.rating ? form.rating + '점' : '' }}</span>
          </legend>
          <div class="stars-select">
            <label v-for="i in 5" :key="i" :class="{ rated: form.rating >= i }"
              ><input
                type="radio"
                :aria-label="i + '점'"
                name="rating"
                :value="i"
                v-model="form.rating"
              /><span aria-hidden="true">★</span></label
            >
          </div>
        </fieldset>
      </div>
      <label
        >방문 후기 <span class="fine">{{ form.content.length }} / 1,000</span>
        <textarea
          required
          maxlength="1000"
          name="content"
          v-model="form.content"
          rows="4"
          placeholder="어느 구역을 이용했나요? 다른 보호자에게 도움이 될 경험을 들려주세요."
        ></textarea>
      </label>
      <p class="fine">후기에 방문 당시 강아지의 이름과 몸무게, 크기가 공개돼요.</p>
      <button class="primary" :disabled="!ready || busy">
        {{ busy ? '저장 중…' : edit ? '수정 저장' : '후기 등록' }}
      </button>
    </template>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <button v-if="failed" class="outline" type="button" @click="load">다시 불러오기</button>
  </form>
</template>
