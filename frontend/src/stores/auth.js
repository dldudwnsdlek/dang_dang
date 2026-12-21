import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { authApi } from '@/api/auth'

// region: auth_store
export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const accessToken = ref('') // 메모리에만! 새로고침하면 사라져서 훔쳐 가기 어려워요
  const isLoggedIn = computed(() => !!accessToken.value)

  async function login(email, password) {
    const data = await authApi.login(email, password)
    accessToken.value = data.access
    localStorage.setItem('refresh', data.refresh)
    user.value = data.user
  }

  /** 새로고침 직후 한 번: 저장해 둔 refresh로 access를 다시 받아요 */
  async function restore() {
    const refresh = localStorage.getItem('refresh')
    if (!refresh || accessToken.value) return
    try {
      const data = await authApi.refresh(refresh)
      accessToken.value = data.access
      localStorage.setItem('refresh', data.refresh)
      const me = await authApi.me()
      user.value = { id: me.id, nickname: me.nickname }
    } catch {
      clear()
    }
  }

  async function logout() {
    const refresh = localStorage.getItem('refresh')
    try {
      if (refresh) await authApi.logout(refresh)
    } finally {
      clear()
    }
  }

  function clear() {
    accessToken.value = ''
    user.value = null
    localStorage.removeItem('refresh')
  }

  return { user, accessToken, isLoggedIn, login, restore, logout, clear }
})
// endregion
