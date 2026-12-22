import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { coursesApi } from '@/api/courses'
import { readSession } from '@/utils/trip'
import { messageOf } from '@/utils/errors'

export function courseTimes(startTime) {
  if (!startTime) return []
  const [hour, minute] = startTime.split(':')
  return [0, 2, 4].map((offset) => String(Number(hour) + offset).padStart(2, '0') + ':' + minute)
}

export const useCourseStore = defineStore('course', () => {
  const draft = ref(readSession('courseDraft'))
  const busy = ref(false),
    waitingTimes = ref([]),
    newPreview = ref(null),
    saveResult = ref(null),
    error = ref(''),
    saving = ref(false)
  let version = 0
  let waitTimer
  function clearWait() {
    clearTimeout(waitTimer)
    waitingTimes.value = []
  }
  watch(
    draft,
    (v) => {
      if (v) sessionStorage.setItem('courseDraft', JSON.stringify(v))
      else sessionStorage.removeItem('courseDraft')
    },
    { deep: true, flush: 'sync' },
  )
  async function recommend(form, base, { showSlots = false, onReady } = {}) {
    const id = ++version
    clearWait()
    newPreview.value = null
    busy.value = true
    error.value = ''
    const params = { ...form, tags: [...form.tags] }
    if (base) params.base_place_id = base.id
    if (showSlots) {
      const times = courseTimes(params.start_time)
      waitTimer = setTimeout(() => (waitingTimes.value = times), 400)
    }
    try {
      const result = await coursesApi.recommend(params)
      if (version !== id) return false
      clearTimeout(waitTimer)
      for (const k of [
        'tags',
        'area',
        'cafe_area',
        'region',
        'start_time',
        'visit_date',
        'radius_km',
      ]) {
        if (result[k] != null) params[k] = result[k]
      }
      draft.value = {
        result,
        params,
        // 날짜는 일정과 코스 목록에 따로 보이므로 이름에는 장소만 담는다. 이름은 50자까지 저장한다.
        title: (result.base_place.name + ' 나들이').slice(0, 50),
        key: crypto.randomUUID(),
      }
      if (showSlots) newPreview.value = { reveal: waitingTimes.value.length > 0 }
      // 다음 화면을 불러오는 동안에도 같은 요청을 다시 보내지 않는다.
      if (onReady) await onReady()
      return true
    } catch (e) {
      if (version === id) error.value = messageOf(e)
      return false
    } finally {
      if (version === id) {
        clearWait()
        busy.value = false
      }
    }
  }
  function cancel() {
    version++
    clearWait()
    busy.value = false
    error.value = ''
  }
  async function save() {
    if (saving.value || !draft.value) return
    saving.value = true
    const { result, params, title, key } = draft.value
    try {
      const payload = {
        ...params,
        title,
        base_place_id: result.base_place.id,
        items: result.items.map((i) => ({
          place_id: i.place.id,
          order: i.order,
          time: i.time,
          area: i.area,
        })),
      }
      const res = await coursesApi.save(payload, key)
      if (draft.value?.key === key) draft.value = null
      return res
    } finally {
      saving.value = false
    }
  }
  return {
    draft,
    busy,
    waitingTimes,
    newPreview,
    saving,
    saveResult,
    error,
    recommend,
    save,
    cancel,
  }
})
