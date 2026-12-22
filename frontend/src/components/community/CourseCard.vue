<script setup>
// 바로 담는 코스 한 장
import { courseArea, visitedOn } from '@/utils/community'
import { distance } from '@/utils/trip'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
defineProps({ course: { type: Object, required: true } })
</script>
<template>
  <article class="course-card">
    <PlacePhoto :place="course.items[0].place" size="wide" :caption="false" />
    <div class="course-card-text">
      <p class="fine">{{ courseArea(course) }} · 직선 {{ distance(course.distance_m) }}</p>
      <h3>
        <RouterLink :to="'/community/courses/' + course.id">{{ course.title }}</RouterLink>
      </h3>
      <p v-if="course.intro" class="course-intro">{{ course.intro }}</p>
      <ol class="stops-line fine">
        <li v-for="item in course.items" :key="item.order">{{ item.place.name }}</li>
      </ol>
      <div class="actions between nowrap course-card-foot">
        <span class="fine">{{ course.author.nickname }} · {{ visitedOn(course.visit_date) }}</span>
        <strong v-if="course.review_count" class="unbroken"
          ><span aria-hidden="true">★</span><span class="sr-only">별점</span> {{ course.rating }} ·
          후기 {{ course.review_count }}</strong
        >
      </div>
    </div>
  </article>
</template>
