<script setup>
// 목록이 한 쪽(20개)을 넘을 때만 보인다.
import { computed } from 'vue'
const page = defineModel({ type: Number, required: true })
const props = defineProps({ state: { type: Object, required: true } })
const pages = computed(() => Math.ceil((props.state.result?.count ?? 0) / 20))
</script>
<template>
  <div v-if="pages > 1" class="actions pagination">
    <button type="button" class="outline" :disabled="state.busy || page <= 1" @click="page--">
      이전
    </button>
    <span>{{ page }} / {{ pages }}</span>
    <button type="button" class="outline" :disabled="state.busy || page >= pages" @click="page++">
      다음
    </button>
  </div>
</template>
