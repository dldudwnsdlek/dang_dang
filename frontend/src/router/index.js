import { createRouter, createWebHistory } from 'vue-router'

import { useAuthStore } from '@/stores/auth'
import HomeView from '@/views/HomeView.vue'

// region: router
export const routes = [
  ...['/reviews', '/reviews/new', '/reviews/:reviewId/edit'].map((path, i) => ({
    path,
    name: ['reviews', 'review-new', 'review-edit'][i],
    component: () => import('@/views/ReviewsView.vue'),
    meta: { requiresAuth: i > 0 },
  })),
  {
    path: '/reviews/:reviewId',
    name: 'review',
    component: () => import('@/views/ReviewDetailView.vue'),
  },
  {
    path: '/shared/:token',
    name: 'shared',
    component: () => import('@/views/SharedCourseView.vue'),
  },
  { path: '/', name: 'home', component: HomeView },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  { path: '/signup', name: 'signup', component: () => import('@/views/LoginView.vue') },
  ...['/dogs', '/dogs/new', '/dogs/:dogId/edit'].map((path, i) => ({
    path,
    name: ['dogs', 'dog-create', 'dog-edit'][i],
    component: () => import('@/views/DogListView.vue'),
    meta: { requiresAuth: true },
  })),
  { path: '/places', name: 'places', component: () => import('@/views/PlaceSearchView.vue') },
  {
    path: '/places/:placeId',
    name: 'place',
    component: () => import('@/views/PlaceDetailView.vue'),
  },
  { path: '/courses/new', name: 'builder', component: () => import('@/views/CourseView.vue') },
  {
    path: '/courses/:courseId',
    name: 'course',
    component: () => import('@/views/CourseView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/my/courses',
    name: 'my-courses',
    component: () => import('@/views/MyCourseView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
  },
]

/** 화면에 들어가기 전 문지기: 로그인이 필요한데 안 했으면 로그인 화면으로 (원래 주소는 next에 기억) */
export async function authGuard(to) {
  const auth = useAuthStore()
  if (!auth.isLoggedIn) await auth.restore() // 새로고침 직후라면 먼저 복구를 시도
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { name: 'login', query: { next: to.fullPath } }
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path !== from.path) return { top: 0 }
  },
})
router.beforeEach(authGuard)
export default router
// endregion
