<script setup>
import { computed, ref, watch } from 'vue'
import tourismPhotos from '@/data/placePhotos.json'
import { motionAllowed, vTilt } from '@/utils/motion'
import KindTile from './KindTile.vue'

const props = defineProps({
  place: { type: Object, required: true },
  size: { type: String, default: 'md' }, // banner · tall · md · sm
  // 글자가 중심인 목록에서는 사진이 없을 때 종류 타일로 채우지 않는다.
  fallback: { type: Boolean, default: true },
  tilt: Boolean,
})
const selected = ref(0)
const failed = ref([])
// 버튼을 눌러 넘길 때만 그 방향으로 돌린다. 불러오지 못해 건너뛸 때는 바로 바꾼다.
const turn = ref('')
const photos = computed(() => {
  const entries = (props.place.photo_urls ?? []).map((url) => ({ url, credit: '팀 수집 자료' }))
  const tourism = tourismPhotos[props.place.id]
  if (tourism?.name === props.place.name) {
    entries.push({
      url: props.size === 'sm' ? tourism.thumb : tourism.src,
      credit: `한국관광공사(${tourism.license})`,
    })
  }
  return entries.filter(({ url }) => !failed.value.includes(url))
})
const photo = computed(() => photos.value[selected.value])
const gallery = computed(() => props.size === 'banner' && (props.place.photo_urls?.length ?? 0) > 1)
watch([() => props.place.id, () => props.place.photo_urls, () => props.size], () => {
  selected.value = 0
  failed.value = []
  turn.value = ''
})

const beside = (direction) => {
  const count = photos.value.length
  return (selected.value + direction + count) % count
}
// 넘기려고 다가왔을 때 양옆 사진을 받아 두면 빈 면이 돌아 들어오지 않는다.
function preload() {
  for (const index of new Set([beside(1), beside(-1)])) {
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.src = photos.value[index].url
  }
}
function move(direction) {
  if (photos.value.length < 2) return
  turn.value = motionAllowed() ? (direction > 0 ? 'next' : 'prev') : ''
  selected.value = beside(direction)
  preload()
}

function skipPhoto(url) {
  turn.value = ''
  failed.value.push(url)
  if (selected.value >= photos.value.length) selected.value = 0
}
</script>
<template>
  <figure v-if="photo" v-tilt="tilt" class="place-photo" :class="size">
    <Transition :name="'turn-' + turn" :css="!!turn">
      <img
        :key="photo.url"
        :src="photo.url"
        :alt="size === 'sm' ? '' : `${place.name} 사진`"
        :loading="size === 'banner' || size === 'tall' ? 'eager' : 'lazy'"
        decoding="async"
        referrerpolicy="no-referrer"
        @error="skipPhoto(photo.url)"
      />
    </Transition>
    <div v-if="gallery" class="place-photo-controls" @pointerenter="preload" @focusin="preload">
      <button
        type="button"
        aria-label="이전 사진"
        :aria-disabled="photos.length < 2"
        @click="move(-1)"
      >
        <span aria-hidden="true">‹</span>
      </button>
      <span role="status">
        <span class="sr-only">사진 </span>{{ selected + 1 }}/{{ photos.length }}
      </span>
      <button
        type="button"
        aria-label="다음 사진"
        :aria-disabled="photos.length < 2"
        @click="move(1)"
      >
        <span aria-hidden="true">›</span>
      </button>
    </div>
    <figcaption v-if="size !== 'sm'">사진 · {{ photo.credit }}</figcaption>
  </figure>
  <KindTile v-else-if="fallback" :kind="place.kind || 'unknown'" :size="size" />
</template>
