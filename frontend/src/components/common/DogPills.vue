<script setup>
// 함께 간 강아지의 이름과 그때 몸무게
defineProps({ dogs: { type: Array, required: true } })
</script>
<template>
  <span class="actions dog-pills">
    <span v-for="(dog, i) in dogs" :key="i" class="dog-pill"
      >{{ dog.name }} <b>{{ Number(dog.weight_kg) }}kg</b></span
    >
  </span>
</template>
