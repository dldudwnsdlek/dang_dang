<script setup>
import { useRoute } from 'vue-router'
import BackLink from '@/components/common/BackLink.vue'
import ReviewForm from '@/components/reviews/ReviewForm.vue'
const route = useRoute()
const edit = route.name === 'review-edit'
</script>
<template>
  <div class="form-page">
    <BackLink :to="edit ? '/reviews/' + route.params.reviewId : '/community/reviews'">{{
      edit ? '방문 후기' : '장소 후기'
    }}</BackLink>
    <div class="actions between heading">
      <h1>{{ edit ? '후기 수정' : '후기 쓰기' }}</h1>
      <RouterLink v-if="!edit" class="link" to="/my/courses?status=past"
        >지난 코스에서 고르기</RouterLink
      >
    </div>
    <ReviewForm />
  </div>
</template>
