<script setup>
// ‘모두 보기’ 세 화면이 함께 쓰는 머리. 지금 보는 목록의 이름을 제목으로 쓴다.
import { useRoute } from 'vue-router'
import { boards } from '@/utils/community'
import BackLink from '@/components/common/BackLink.vue'
const [{ path }] = useRoute().matched
</script>
<template>
  <div class="board-head">
    <BackLink to="/community">커뮤니티</BackLink>
    <h1>{{ boards[path] }}</h1>
    <div class="board-tabs" role="navigation" aria-label="커뮤니티 목록">
      <RouterLink v-for="(name, to) in boards" :key="to" :to="to">{{ name }}</RouterLink>
    </div>
  </div>
</template>
