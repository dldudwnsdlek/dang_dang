<script setup>
// 넘겨 보는 카드의 배경. 사진 아래쪽이 같은 사진의 어두운 색으로 이어져 흰 글자를 언제나 읽을 수 있다.
import { computed, ref } from 'vue'
import { photosOf } from '@/utils/placePhotos'
import KindTile from '@/components/common/KindTile.vue'
const props = defineProps({ place: { type: Object, required: true } })
const failed = ref([])
const url = computed(
  () => photosOf(props.place).find((photo) => !failed.value.includes(photo.url))?.url,
)
</script>
<template>
  <span class="slide-cover" aria-hidden="true">
    <template v-if="url">
      <img
        :src="url"
        alt=""
        draggable="false"
        decoding="async"
        referrerpolicy="no-referrer"
        @error="failed.push(url)"
      />
      <span class="slide-tone">
        <img :src="url" alt="" draggable="false" decoding="async" referrerpolicy="no-referrer" />
      </span>
    </template>
    <template v-else>
      <KindTile :kind="place.kind" size="tall" />
      <span class="slide-tone" :style="{ '--tone': `var(--tile-${place.kind}-ink)` }"></span>
    </template>
  </span>
</template>
