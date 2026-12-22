<script setup>
import { computed } from 'vue'
import { areaText, sourceParts } from '@/utils/place'
const props = defineProps({
  place: Object,
  check: Object,
})
const reason = computed(() => {
  const texts = props.check?.reasons?.map((item) => item.text).join(' ')
  return [areaText(props.place, props.check), texts || '자료 기준으로 방문 가능한 시간이에요.']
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
