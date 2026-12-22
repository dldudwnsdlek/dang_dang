<script setup>
import { computed } from 'vue'
import { areaText, sourceParts } from '@/utils/place'
// 동반 구역을 이미 따로 적은 화면에서는 area를 꺼서 같은 말을 되풀이하지 않는다.
const props = defineProps({
  place: Object,
  check: Object,
  area: { type: Boolean, default: true },
  // 방문 시각을 정하지 않은 검색에서는 문을 여는 시간인지 말하지 않는다.
  anytime: Boolean,
})
const reason = computed(() => {
  const texts = props.check?.reasons?.map((item) => item.text).join(' ')
  return [
    props.area && areaText(props.place, props.check),
    texts || (!props.anytime && '자료 기준으로 방문 가능한 시간이에요.'),
  ]
    .filter(Boolean)
    .join(' · ')
})
const source = computed(() => sourceParts(props.place))
</script>
<template>
  <p class="reason">{{ reason }}</p>
  <p class="fine">
    <span
      ><slot name="lead" />{{ source[0] }} · <span class="unbroken">{{ source[1] }}</span></span
    ><slot />
  </p>
</template>
