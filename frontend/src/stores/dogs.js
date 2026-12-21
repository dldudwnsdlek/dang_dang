import { defineStore } from 'pinia'
import { ref } from 'vue'
import { dogsApi } from '@/api/dogs'
export const useDogsStore = defineStore('dogs', () => {
  const list = ref([])
  async function load() {
    list.value = (await dogsApi.list()).results ?? []
  }
  return { list, load }
})
