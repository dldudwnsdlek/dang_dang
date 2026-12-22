import { defineStore } from 'pinia'
import { ref } from 'vue'
import { dogsApi } from '@/api/dogs'
import { shrinkPhoto } from '@/utils/photo'
export const useDogsStore = defineStore('dogs', () => {
  const list = ref([])
  async function load() {
    list.value = (await dogsApi.list()).results ?? []
  }
  /** 새로 고른 사진은 올리고 뺀 사진은 지운다. 손대지 않았으면(undefined) 그대로 둔다. */
  async function savePhoto(id, photo) {
    if (photo) await dogsApi.uploadPhoto(id, await shrinkPhoto(photo))
    else if (photo === null) await dogsApi.removePhoto(id)
  }
  return { list, load, savePhoto }
})
