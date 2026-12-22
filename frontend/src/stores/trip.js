import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { initialTripDate, readSession } from '@/utils/trip'
export const useTripStore = defineStore('trip', () => {
  // 오래된 자료는 서버가 늘 함께 찾는다. 예전 화면에서 끄고 남겨 둔 값은 버린다.
  const saved = readSession('trip')
  delete saved?.include_unverified
  const form = ref(
    saved ?? {
      region: '수도권',
      visit_date: initialTripDate(),
      start_time: '10:00',
      tags: ['산책'],
      area: 'any',
      message: '',
      radius_km: 1,
    },
  )
  watch(form, (v) => sessionStorage.setItem('trip', JSON.stringify(v)), {
    deep: true,
    flush: 'sync',
  })
  return { form }
})
