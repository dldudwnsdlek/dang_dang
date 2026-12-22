<script setup>
// 추천 코스의 별. 누르는 즉시 켜지고, 저장하지 못하면 되돌린 뒤 이유를 알린다.
import { inject, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { recommendedApi } from '@/api/community'
import { useAuthStore } from '@/stores/auth'
import { messageOf } from '@/utils/errors'
import { motionAllowed } from '@/utils/motion'
const props = defineProps({ course: { type: Object, required: true } })
const auth = useAuthStore(),
  route = useRoute(),
  router = useRouter()
const notify = inject('notify', () => {})
const on = ref(props.course.favorite),
  busy = ref(false),
  popped = ref(false)
async function toggle() {
  if (busy.value) return
  if (!auth.isLoggedIn) return router.push({ path: '/login', query: { next: route.fullPath } })
  busy.value = true
  on.value = !on.value
  popped.value = on.value && motionAllowed()
  try {
    await recommendedApi.favorite(props.course.id, on.value)
  } catch (e) {
    on.value = !on.value
    popped.value = false
    notify(messageOf(e))
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <button
    type="button"
    class="favorite"
    :aria-pressed="on"
    :aria-label="course.title + ' 즐겨찾기'"
    @click="toggle"
  >
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      :class="{ popped }"
      @animationend.self="popped = false"
    >
      <path d="m12 3.4 2.65 5.4 5.95.85-4.3 4.2 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.3-4.2 5.95-.85Z" />
    </svg>
  </button>
</template>
