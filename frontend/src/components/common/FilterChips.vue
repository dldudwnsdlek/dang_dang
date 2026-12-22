<script setup>
// 하나만 고르는 알약 버튼 묶음. counts를 주면 이름 옆에 개수를 붙이고 0개인 칸은 고를 수 없게 한다.
import { useId } from 'vue'
const chosen = defineModel({ type: String, required: true })
defineProps({
  legend: { type: String, required: true },
  options: { type: Object, required: true }, // 값 → 이름
  counts: { type: Object, default: undefined },
})
const name = useId()
</script>
<template>
  <fieldset class="choices">
    <legend class="sr-only">{{ legend }}</legend>
    <label v-for="(label, value) in options" :key="value"
      ><input
        v-model="chosen"
        type="radio"
        :name="name"
        :value="value"
        :disabled="counts?.[value] === 0 && value !== chosen"
      />{{ label }}<span v-if="counts" class="choice-count"> {{ counts[value] }}</span></label
    >
  </fieldset>
</template>
