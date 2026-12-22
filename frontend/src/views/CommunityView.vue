<script setup>
import { coursePostsApi, recommendedApi } from '@/api/community'
import { reviewsApi } from '@/api/reviews'
import { useLoad } from '@/utils/load'
import BoardSection from '@/components/community/BoardSection.vue'
import CourseCarousel from '@/components/community/CourseCarousel.vue'
import RecommendedCard from '@/components/community/RecommendedCard.vue'
import ReviewCard from '@/components/reviews/ReviewCard.vue'
const posts = useLoad(coursePostsApi.list),
  picks = useLoad(recommendedApi.list),
  reviews = useLoad(reviewsApi.list)
</script>
<template>
  <div class="actions between heading page-head">
    <div>
      <h1>커뮤니티</h1>
      <p class="sub">
        보호자분들이 추천하는 코스와 장소예요. 마음에 드는 코스는 내 일정으로 담을 수 있어요.
      </p>
    </div>
    <RouterLink class="outline write-link" to="/reviews/new">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13 20h7.500M4.500 20l1-4.500L16.500 4.500l3.500 3.500L9 19Z" /></svg
      >후기 쓰기
    </RouterLink>
  </div>

  <BoardSection to="/community/courses" :state="posts">
    <template #empty>
      아직 공개된 코스가 없어요. 다녀온 코스를 처음으로 나눠 보세요.
      <RouterLink class="link" to="/community/courses/new">내 코스 공개하기</RouterLink>
    </template>
    <template #default="{ rows }"><CourseCarousel :courses="rows.slice(0, 8)" /></template>
  </BoardSection>

  <BoardSection to="/community/recommended" :state="picks">
    <template #lead>
      <p class="fine board-lead">
        우리 개랑 직접 가 본 곳으로 만든 코스예요.
        <RouterLink class="link go" to="/community/recommended/new">추천 코스 올리기</RouterLink>
      </p>
    </template>
    <template #empty>아직 추천 코스가 없어요. 함께 가기 좋았던 곳을 엮어 올려 주세요.</template>
    <template #default="{ rows }">
      <div class="card-grid">
        <RecommendedCard v-for="course in rows.slice(0, 3)" :key="course.id" :course="course" />
      </div>
    </template>
  </BoardSection>

  <BoardSection to="/community/reviews" :state="reviews">
    <template #empty>
      아직 후기가 없어요. 첫 나들이 이야기를 들려주세요.
      <RouterLink class="link" to="/reviews/new">첫 후기 쓰기</RouterLink>
    </template>
    <template #default="{ rows }">
      <div class="review-grid">
        <ReviewCard v-for="review in rows.slice(0, 4)" :key="review.id" :review="review" />
      </div>
    </template>
  </BoardSection>
</template>
