import { useAuthStore } from '@/stores/auth'
import router from '@/router'

import { createHttp } from './http'

// region: http_instance
/** 앱 전체가 함께 쓰는 axios. access는 Pinia(메모리), refresh는 localStorage에 둬요 (기획서 6.4) */
export const http = createHttp({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1',
  tokens: {
    getAccess: () => useAuthStore().accessToken,
    setAccess: (value) => {
      useAuthStore().accessToken = value
    },
    getRefresh: () => localStorage.getItem('refresh'),
    setRefresh: (value) => localStorage.setItem('refresh', value),
  },
  onLogout: () => {
    useAuthStore().clear()
    router.push({ name: 'login', query: { next: router.currentRoute.value.fullPath } })
  },
})
// endregion
