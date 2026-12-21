import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { initialTripDate, readSession } from '@/utils/trip'
export const useTripStore = defineStore('trip', () => {
  const form = ref(
    readSession('trip') ?? {
      region: '수도권',
      visit_date: initialTripDate(),
      start_time: '10:00',
      tags: ['산책'],
      area: 'any',
      message: '',
      radius_km: 1,
      include_unverified: false,
    },
  )
  watch(form, (v) => sessionStorage.setItem('trip', JSON.stringify(v)), {
    deep: true,
    flush: 'sync',
  })
  return { form }
})
