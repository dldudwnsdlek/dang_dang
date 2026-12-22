<script setup>
import { computed, inject, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { dogsApi } from '@/api/dogs'
import { useAuthStore } from '@/stores/auth'
import { useDogsStore } from '@/stores/dogs'
import { messageOf, safeNext } from '@/utils/errors'
import { SIZE_LABEL, sizeClass } from '@/utils/size'
import DogPhotoField from '@/components/common/DogPhotoField.vue'
const auth = useAuthStore(),
  dogs = useDogsStore(),
  route = useRoute(),
  router = useRouter()
const notify = inject('notify', () => {})
// 가입할 때 함께 등록하는 강아지와 사진은 선택이다. 이름과 몸무게를 모두 적은 줄만 보낸다.
let rowKey = 0
const newDog = () => ({ key: ++rowKey, name: '', weight: '', photo: undefined })
const dogRows = ref([newDog()])
const validWeight = (w) => w !== '' && Number(w) >= 0.5 && Number(w) <= 99.9
const sizeOf = ({ weight }) => (validWeight(weight) ? sizeClass(weight) : undefined)
function removeDog(index) {
  dogRows.value.splice(index, 1)
  if (!dogRows.value.length) dogRows.value.push(newDog())
}
async function registerDogs() {
  const rows = dogRows.value.filter((d) => d.name && validWeight(d.weight))
  let failed = 0,
    unsent = 0
  for (const dog of rows) {
    try {
      const saved = await dogsApi.create({
        name: dog.name,
        weight_kg: Number(dog.weight),
        breed: '',
        profile: {},
      })
      // 사진만 올리지 못했을 때는 강아지 등록을 그대로 둔다.
      if (dog.photo) await dogs.savePhoto(saved.id, dog.photo).catch(() => unsent++)
    } catch {
      failed++
    }
  }
  if (rows.length) await dogs.load().catch(() => {})
  if (failed) return `강아지 ${failed}마리를 등록하지 못했어요. 내 강아지에서 다시 등록해 주세요.`
  return unsent ? `사진 ${unsent}장을 올리지 못했어요. 내 강아지에서 다시 넣어 주세요.` : ''
}
const email = ref(''),
  nickname = ref(''),
  password = ref(''),
  passwordField = ref(null),
  shaking = ref(false),
  busy = ref(false),
  errors = ref({})
const signup = computed(() => route.name === 'signup')
const next = computed(() => safeNext(route.query.next))
async function submit() {
  if (busy.value) return
  busy.value = true
  errors.value = {}
  shaking.value = false
  let registered = false
  try {
    if (signup.value) {
      await authApi.signup({
        email: email.value,
        nickname: nickname.value,
        password: password.value,
      })
      registered = true
    }
    await auth.login(email.value, password.value)
    const trouble = signup.value ? await registerDogs() : ''
    await router.replace(next.value)
    if (trouble) notify(trouble)
  } catch (e) {
    const data = e.response?.data
    const fields = data?.detail
    if (!signup.value && data?.code === 'TOKEN_INVALID') {
      errors.value = { credentials: true, general: messageOf(e) }
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        // 직전 흔들림이 끝나기 전에 재시도해도 같은 입력란에서 다시 시작한다.
        void passwordField.value?.offsetWidth
        shaking.value = true
      }
    } else if (registered) errors.value.general = '가입이 완료됐어요. 로그인해 주세요.'
    else if (data?.code === 'EMAIL_TAKEN') errors.value.email = messageOf(e)
    else if (data?.code === 'NICKNAME_TAKEN') errors.value.nickname = messageOf(e)
    else if (fields?.email || fields?.password || fields?.nickname) {
      for (const key of ['email', 'password', 'nickname']) errors.value[key] = fields[key]?.[0]
    } else errors.value.general = messageOf(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="auth-layout">
    <form class="auth-form stack" @submit.prevent="submit">
      <h1>{{ signup ? '회원가입' : '로그인' }}</h1>
      <p class="sub">
        {{
          signup
            ? '가입하면 만든 코스를 저장하고 지난 나들이에 후기를 남길 수 있어요.'
            : '저장한 코스와 후기가 이 계정에 모여 있어요.'
        }}
      </p>
      <p v-if="next === '/courses/new'" class="note">
        만든 코스는 그대로 남아 있어요. 로그인 후 저장할 수 있어요.
      </p>
      <label
        >이메일<input
          type="email"
          :aria-invalid="!!errors.email"
          aria-describedby="email-error"
          required
          autocomplete="username"
          v-model.trim="email"
        /><small class="error" id="email-error" role="alert">{{ errors.email }}</small></label
      >
      <label v-if="signup"
        >닉네임<input
          name="nickname"
          :aria-invalid="!!errors.nickname"
          aria-describedby="nickname-error"
          required
          maxlength="20"
          autocomplete="nickname"
          v-model.trim="nickname"
        /><small class="error" id="nickname-error" role="alert">{{ errors.nickname }}</small></label
      >
      <label
        >비밀번호<input
          ref="passwordField"
          v-model="password"
          type="password"
          :class="{ 'login-shake': shaking }"
          @animationend.self="shaking = false"
          :aria-invalid="!!(errors.password || errors.credentials)"
          :aria-describedby="errors.credentials ? 'login-error' : 'password-error'"
          :minlength="signup ? 8 : 1"
          :placeholder="signup ? '8자 이상' : ''"
          :autocomplete="signup ? 'new-password' : 'current-password'"
          required
        /><small id="password-error" role="alert" class="error">{{ errors.password }}</small></label
      >
      <fieldset v-if="signup" class="signup-dogs">
        <legend>함께할 강아지 <span class="fine">선택</span></legend>
        <p class="fine">
          등록하면 홈에서 강아지 이름으로 인사해요. 나중에 내 강아지에서 추가해도 돼요.
        </p>
        <div v-for="(dog, index) in dogRows" :key="dog.key" class="signup-dog">
          <DogPhotoField
            v-model="dog.photo"
            :size="sizeOf(dog)"
            :name="dog.name || index + 1 + '번째 강아지'"
            :disabled="busy"
          />
          <label
            >이름<input
              v-model.trim="dog.name"
              :name="'dog-name-' + index"
              maxlength="20"
              placeholder="코코"
              :required="dog.weight !== '' || !!dog.photo"
          /></label>
          <label
            >몸무게<span class="weight-field"
              ><input
                v-model="dog.weight"
                :name="'dog-weight-' + index"
                type="number"
                inputmode="decimal"
                min="0.5"
                max="99.9"
                step="0.1"
                placeholder="5.0"
                :required="dog.name !== '' || !!dog.photo"
              /><span aria-hidden="true">kg</span></span
            ></label
          >
          <span class="size-hint">{{ SIZE_LABEL[sizeOf(dog)] }}</span>
          <button
            v-if="dogRows.length > 1 || dog.name || dog.weight || dog.photo"
            type="button"
            class="link"
            :aria-label="(dog.name || index + 1 + '번째 강아지') + ' 빼기'"
            @click="removeDog(index)"
          >
            빼기
          </button>
        </div>
        <button
          v-if="dogRows.length < 10"
          type="button"
          class="outline add-dog"
          @click="dogRows.push(newDog())"
        >
          + 한 마리 더
        </button>
      </fieldset>
      <p id="login-error" :class="errors.general ? 'error' : 'sr-only'" role="alert">
        {{ errors.general }}
      </p>
      <button class="primary" :aria-disabled="busy" :disabled="signup && busy">
        {{ signup ? '가입하고 시작하기' : '로그인' }}
      </button>
      <RouterLink
        class="link centered"
        :to="{ path: signup ? '/login' : '/signup', query: { next } }"
        >{{ signup ? '이미 계정이 있어요 · 로그인' : '처음 오셨나요? 회원가입' }}</RouterLink
      >
    </form>
  </div>
</template>

<style scoped>
.login-shake {
  animation: login-shake var(--dur-3) var(--ease-out) 1;
}
@keyframes login-shake {
  20% {
    transform: translateX(-4px);
  }
  40% {
    transform: translateX(4px);
  }
  60% {
    transform: translateX(-2px);
  }
  80% {
    transform: translateX(2px);
  }
}
</style>
