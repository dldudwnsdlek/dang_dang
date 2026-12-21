<script setup>
import { kinds, distance } from '@/utils/trip'
import StatusBadge from './common/StatusBadge.vue'
import PlaceInfo from './common/PlaceInfo.vue'
import PlacePhoto from './common/PlacePhoto.vue'
defineProps({ place: Object, index: Number, selected: Boolean, to: Object })
defineEmits(['select'])
</script>
<template>
  <article class="card place" :class="{ selected }" :id="'place-' + place.id">
    <PlacePhoto :place="place" size="sm" />
    <div class="place-body">
      <button
        type="button"
        class="place-button"
        @click="$emit('select', place.id)"
        :aria-pressed="selected"
      >
        <div class="actions between">
          <span class="fine"
            >{{ index }} · {{ kinds[place.kind] }} · {{ place.sigungu }}
            {{ place.distance_m != null ? distance(place.distance_m) : '' }}</span
          >
          <StatusBadge :status="place.check.status" />
        </div>
        <h3>{{ place.name }}</h3>
        <PlaceInfo :place="place" :check="place.check" />
      </button>
      <RouterLink class="link" :to="to">상세 보기 →</RouterLink>
    </div>
  </article>
</template>
