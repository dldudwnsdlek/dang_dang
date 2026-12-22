<script setup>
// 읽기만 하는 일정. 공유받은 코스와 커뮤니티의 코스가 함께 쓴다.
import { watch } from 'vue'
import { areaText, locationOf, sourceParts } from '@/utils/place'
import { kinds } from '@/utils/trip'
import KindTile from '@/components/common/KindTile.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
const props = defineProps({
  items: { type: Array, required: true },
  // 장소 상세에서 같은 날과 시각의 영업·동반 조건을 보여 준다.
  date: { type: String, default: undefined },
})
const selected = defineModel('selected', { type: Number, default: undefined })
const hovered = defineModel('hovered', { type: Number, default: undefined })
// 지도에서 번호를 누르면 그 장소의 줄이 보이게 한다.
watch(selected, (id) =>
  document.getElementById('stop-' + id)?.scrollIntoView?.({ block: 'nearest' }),
)
const detail = ({ place, time }) => ({
  path: '/places/' + place.id,
  query: props.date ? { date: props.date, time } : {},
})
</script>
<template>
  <ol class="route">
    <li
      v-for="item in items"
      :id="'stop-' + item.place.id"
      :key="item.order"
      class="slot-group"
      @mouseenter="hovered = item.place.id"
      @mouseleave="hovered = undefined"
      @focusin="hovered = item.place.id"
      @focusout="hovered = undefined"
    >
      <article class="slot" :class="{ selected: item.place.id === selected }">
        <div class="slot-side">
          <button
            type="button"
            class="slot-when"
            :aria-pressed="item.place.id === selected"
            @click="selected = item.place.id"
          >
            <time v-if="item.time">{{ item.time }}</time>
            <span class="slot-kind"
              ><KindTile :kind="item.place.kind" size="icon" />{{ kinds[item.place.kind] }}</span
            >
            <span class="pin number">{{ item.order }}</span>
          </button>
        </div>
        <div class="slot-main">
          <PlacePhoto :place="item.place" size="sm" :fallback="false" tilt />
          <h3>
            <RouterLink :to="detail(item)">{{ item.place.name }}</RouterLink>
          </h3>
          <p class="reason">
            {{ areaText(item.place) }} · {{ item.place.road_address || locationOf(item.place) }}
          </p>
          <p class="fine">
            {{ sourceParts(item.place)[0] }} ·
            <span class="unbroken">{{ sourceParts(item.place)[1] }}</span>
          </p>
        </div>
      </article>
    </li>
  </ol>
</template>
