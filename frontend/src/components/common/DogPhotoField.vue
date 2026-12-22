<script setup>
// 강아지 사진 고르기. 고른 사진은 화면에만 보여 주고, 올리는 일은 저장할 때 한다(stores/dogs.js).
import { computed, nextTick, ref, watch } from 'vue'
import DogAvatar from './DogAvatar.vue'

// 손대지 않았으면 undefined, 새로 골랐으면 파일, 올려 둔 사진을 뺐으면 null이다.
const chosen = defineModel({ type: Object })
const props = defineProps({
  saved: String, // 이미 올려 둔 사진 주소
  size: String,
  name: { type: String, default: '강아지' },
  disabled: Boolean,
})
const input = ref(null),
  preview = ref(''),
  error = ref('')
watch(
  chosen,
  (file, _, onCleanup) => {
    const url = file ? URL.createObjectURL(file) : ''
    preview.value = url
    if (url) onCleanup(() => URL.revokeObjectURL(url))
  },
  { immediate: true },
)
const photo = computed(() => preview.value || (chosen.value === undefined ? props.saved : ''))

function choose({ target }) {
  const [file] = target.files
  if (!file) return
  error.value = ''
  chosen.value = file
  // 비워 두어야 같은 사진을 빼고 다시 골라도 알아차린다.
  target.value = ''
}
function refuse() {
  if (!chosen.value) return
  chosen.value = undefined
  error.value = '이 사진은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'
}
async function clear() {
  error.value = ''
  chosen.value = props.saved ? null : undefined
  await nextTick()
  input.value.focus()
}
</script>
<template>
  <div class="photo-field">
    <label class="photo-pick">
      <input
        ref="input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        :disabled="disabled"
        @change="choose"
      />
      <span class="photo-frame">
        <DogAvatar :photo="photo" :size="size" @fail="refuse" />
        <svg class="camera" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M8.500 6.500 10 4.500h4l1.500 2H19a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.500a2 2 0 0 1 2-2Z"
          />
          <circle cx="12" cy="12.500" r="3.400" />
        </svg>
      </span>
      <span
        ><span class="sr-only">{{ name }}</span> 사진 {{ photo ? '바꾸기' : '넣기' }}</span
      >
    </label>
    <button
      v-if="photo"
      type="button"
      class="photo-clear"
      :aria-label="name + ' 사진 빼기'"
      :disabled="disabled"
      @click="clear"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
    </button>
  </div>
  <small v-if="error" class="error photo-error" role="alert">{{ error }}</small>
</template>
