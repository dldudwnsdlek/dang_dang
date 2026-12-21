<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { messageOf, safeNext } from '@/utils/errors'
const auth = useAuthStore(),
  route = useRoute(),
  router = useRouter()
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
    await router.replace(next.value)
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
  <form class="card narrow stack" @submit.prevent="submit">
    <h1>{{ signup ? '회원가입' : '로그인' }}</h1>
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
