<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { dogsApi } from '@/api/dogs'
import { useDogsStore } from '@/stores/dogs'
import { messageOf, safeNext } from '@/utils/errors'
import { SIZE_LABEL, sizeClass } from '@/utils/size'
const route = useRoute(),
  router = useRouter()
const dogs = useDogsStore()
const next = safeNext(route.query?.next)
const toReview = route.path === '/dogs/new' && /^\/reviews\/new(?:\?|$)/.test(next)
const id = Number(route.params.dogId)
const initial = () => ({ name: '', weight_kg: '', breed: '', profile: {} })
const form = ref(initial()),
  busy = ref(false),
  error = ref(''),
  invalid = ref(false)
const loading = ref(true)
const size = computed(() =>
  form.value.weight_kg >= 0.5 && form.value.weight_kg <= 99.9
    ? SIZE_LABEL[sizeClass(form.value.weight_kg)]
    : '몸무게 입력 후 계산',
)
onMounted(async () => {
  dogs.list = []
  try {
    await dogs.load()
    if (route.params.dogId) {
      const d = dogs.list.find((d) => d.id === id)
      if (!d) {
        invalid.value = true
        error.value = '등록한 강아지를 찾을 수 없어요.'
        return
      }
      form.value = {
        name: d.name,
        weight_kg: d.weight_kg,
        breed: d.breed || '',
        profile: { ...d.profile },
      }
    }
  } catch (e) {
    invalid.value = true
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
})
async function change(action, returnToReview = false) {
  if (loading.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
    form.value = initial()
    if (route.path === '/dogs') await dogs.load()
    else await router.replace(returnToReview ? next : '/dogs')
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    busy.value = false
  }
}
function save() {
  const body = { ...form.value, weight_kg: Number(form.value.weight_kg) }
  change(() => (id ? dogsApi.update(id, body) : dogsApi.create(body)), toReview)
}
function remove(dog) {
  if (confirm(dog.name + ' 프로필을 삭제할까요? 기존 후기에 기록한 이름과 몸무게는 그대로 남아요.'))
    change(() => dogsApi.remove(dog.id))
}
</script>
<template>
  <div class="columns">
    <section class="stack">
      <h1>내 강아지</h1>
      <p class="sub">
        방문 후기에 함께 간 강아지를 기록할 수 있어요. 코스 추천에는 프로필이 필요하지 않아요.
      </p>
      <p role="status" :class="{ 'sr-only': !loading }">
        {{ loading ? '프로필을 불러오고 있어요.' : '' }}
      </p>
      <p v-if="!loading && !dogs.list.length && !invalid" class="note">
        아직 등록한 강아지가 없어요. 이름과 몸무게를 입력해 보세요.
      </p>
      <article
        class="card actions between"
        :class="{ selected: dog.id === id }"
        v-for="dog in dogs.list"
        :key="dog.id"
      >
        <div>
          <h3>{{ dog.name }} · {{ dog.weight_kg }}kg · {{ SIZE_LABEL[dog.size_class] }}</h3>
          <p class="fine">{{ dog.breed }} {{ dog.profile?.personality }}</p>
        </div>
        <div class="actions">
          <button
            type="button"
            class="outline"
            :aria-current="id === dog.id ? 'page' : undefined"
            @click="router.push('/dogs/' + dog.id + '/edit')"
          >
            {{ id === dog.id ? '수정 중' : '수정' }}
          </button>
          <button type="button" class="link" :disabled="busy" @click="remove(dog)">삭제</button>
        </div>
      </article>
      <button v-if="id || invalid" class="outline" @click="router.push('/dogs/new')">
        새 강아지 등록
      </button>
    </section>
    <form class="card stack" @submit.prevent="save">
      <h2>{{ id ? '강아지 수정' : '새 강아지 등록' }} · {{ dogs.list.length }}/10</h2>
      <label
        >이름<input
          :disabled="loading || busy || invalid"
          v-model.trim="form.name"
          placeholder="이름"
          required
          maxlength="20"
      /></label>
      <label
        >몸무게(kg)<input
          :disabled="loading || busy || invalid"
          v-model="form.weight_kg"
          placeholder="몸무게(kg)"
          type="number"
          step="0.1"
          min="0.5"
          max="99.9"
          required
      /></label>
      <p class="fine" aria-live="polite">크기 · {{ size }}</p>
      <label
        >견종 (선택)<input
          :disabled="loading || busy || invalid"
          v-model.trim="form.breed"
          maxlength="40"
      /></label>
      <details>
        <summary>사진·나이·성격·소개 추가</summary>
        <div class="stack">
          <label
            >사진 주소<input
              :disabled="loading || busy || invalid"
              type="url"
              v-model.trim="form.profile.photo_url"
              pattern="https://.*"
              placeholder="https://"
          /></label>
          <label
            >나이<input
              :disabled="loading || busy || invalid"
              type="number"
              min="0"
              v-model="form.profile.age"
          /></label>
          <label
            >성격<input
              :disabled="loading || busy || invalid"
              v-model.trim="form.profile.personality"
          /></label>
          <label
            >소개<textarea
              :disabled="loading || busy || invalid"
              v-model.trim="form.profile.introduction"
            ></textarea>
          </label>
        </div>
      </details>
      <p role="alert" class="error" v-if="error">{{ error }}</p>
      <button
        class="primary"
        type="submit"
        :disabled="loading || busy || invalid || (!id && dogs.list.length >= 10)"
      >
        {{ id ? '수정 저장' : toReview ? '등록하고 후기 쓰기' : '등록' }}
      </button>
    </form>
  </div>
</template>
