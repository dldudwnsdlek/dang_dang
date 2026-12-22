<script setup>
import { computed } from 'vue'
import { kinds, distance } from '@/utils/trip'
import StatusBadge from './common/StatusBadge.vue'
import PlaceInfo from './common/PlaceInfo.vue'
import PlacePhoto from './common/PlacePhoto.vue'
import KindTile from './common/KindTile.vue'
const props = defineProps({
  place: Object,
  index: Number,
  selected: Boolean,
  to: Object,
  anytime: Boolean,
})
// hover: 이 줄에 커서나 포커스가 있는 동안 같은 장소를 지도에서 띄운다.
defineEmits(['select', 'hover'])
const summary = computed(() => {
  const { kind, sigungu, distance_m } = props.place
  return [kinds[kind], sigungu, distance_m != null && distance(distance_m)]
    .filter(Boolean)
    .join(' · ')
})
</script>
<template>
  <article
    :id="'place-' + place.id"
    class="place"
    :class="{ selected }"
    @mouseenter="$emit('hover', place.id)"
    @mouseleave="$emit('hover', undefined)"
    @focusin="$emit('hover', place.id)"
    @focusout="$emit('hover', undefined)"
  >
    <span v-if="index" class="pin" :class="place.check.status">{{ index }}</span>
    <div>
      <div class="place-title">
        <h3>
          <button type="button" :aria-pressed="selected" @click="$emit('select', place.id)">
            {{ place.name }}
          </button>
        </h3>
        <StatusBadge :status="place.check.status" :check="place.check" />
      </div>
      <p class="fine"><KindTile :kind="place.kind" size="icon" /> {{ summary }}</p>
      <PlaceInfo :place="place" :check="place.check" :anytime="anytime">
        <RouterLink class="link" :to="to">상세 보기</RouterLink>
      </PlaceInfo>
    </div>
    <PlacePhoto
      :place="place"
      size="sm"
      :fallback="false"
      tilt
      @click="$emit('select', place.id)"
    />
  </article>
</template>
