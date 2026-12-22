<script setup>
defineProps({ to: { type: [String, Object], required: true } })
</script>
<template>
  <RouterLink class="link back" :to="to">
    <svg class="chevron-side" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg
    ><slot />
  </RouterLink>
</template>
