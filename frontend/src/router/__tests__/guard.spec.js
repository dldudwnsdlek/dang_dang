import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

import { authGuard, routes } from '../index'

vi.mock('@/api/auth', () => ({
  authApi: { login: vi.fn(), refresh: vi.fn(), me: vi.fn(), logout: vi.fn() },
}))

const dogsRoute = { meta: { requiresAuth: true }, fullPath: '/dogs?tab=1' }
const publicRoute = { meta: {}, fullPath: '/' }

describe('로그인 문지기', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('로그인하지 않았다면 로그인 화면으로 보내고 원래 주소를 기억한다', async () => {
    expect(await authGuard(dogsRoute)).toEqual({ name: 'login', query: { next: '/dogs?tab=1' } })
  })

  it('로그인한 사람은 통과', async () => {
    useAuthStore().accessToken = 'A'
    expect(await authGuard(dogsRoute)).toBeUndefined()
  })

  it('공개 화면은 누구나 통과', async () => {
    expect(await authGuard(publicRoute)).toBeUndefined()
  })

  it('새로고침 직후엔 refresh로 복구를 먼저 시도한다', async () => {
    localStorage.setItem('refresh', 'R')
    authApi.refresh.mockResolvedValue({ access: 'A', refresh: 'R2' })
    authApi.me.mockResolvedValue({ id: 1, nickname: 'n' })
    expect(await authGuard(dogsRoute)).toBeUndefined()
  })

  it('프로필 관리와 저장한 코스는 인증이 필요하고 추천은 공개된다', () => {
    const need = routes.filter((r) => r.meta?.requiresAuth).map((r) => r.path)
    expect(need).toEqual(
      expect.arrayContaining([
        '/dogs',
        '/dogs/new',
        '/dogs/:dogId/edit',
        '/courses/:courseId',
        '/my/courses',
      ]),
    )
    expect(need).not.toContain('/courses/new')
  })
})
