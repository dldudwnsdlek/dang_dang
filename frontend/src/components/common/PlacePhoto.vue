<script setup>
// 한국관광공사 반려동물 동반여행 API의 대표 사진(공공누리)을 장소 ID로 찾아 보여 준다.
// 사진이 없거나 불러오지 못하면 종류별 타일로 대신한다. 사진은 내려받지 않고 원래 주소로 불러온다.
import { computed, ref, watch } from 'vue'
import photos from '@/data/placePhotos.json'
import KindTile from './KindTile.vue'

const props = defineProps({
  place: { type: Object, required: true },
  size: { type: String, default: 'md' }, // banner · tall · md · sm
})
const failed = ref(false)
const photo = computed(() => {
  const found = photos[props.place?.id]
  // 장소 ID가 바뀐 DB에서 다른 장소 사진이 붙지 않도록 이름까지 맞춰 본다.
  return found && found.name === props.place.name ? found : null
})
watch(
  () => props.place?.id,
  () => (failed.value = false),
)
</script>
<template>
  <figure v-if="photo && !failed" class="place-photo" :class="size">
    <img
      :src="size === 'sm' ? photo.thumb : photo.src"
      :alt="place.name + ' 풍경'"
      :loading="size === 'banner' || size === 'tall' ? 'eager' : 'lazy'"
      decoding="async"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <figcaption v-if="size !== 'sm'">
      {{ place.name }} · 사진 한국관광공사({{ photo.license }})
    </figcaption>
  </figure>
  <KindTile v-else :kind="place.kind || 'unknown'" :size="size" />
</template>
