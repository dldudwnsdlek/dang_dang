<script setup>
import { areas, kinds } from '@/utils/trip'
import { longDate } from '@/utils/date'
import DogPills from '@/components/common/DogPills.vue'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
defineProps({ review: { type: Object, required: true }, full: Boolean })
</script>
<template>
  <article class="card review-card" :class="{ full }">
    <PlacePhoto :place="review.place" :size="full ? 'md' : 'sm'" :fallback="false" />
    <div class="review-main">
      <p class="fine">
        {{ [kinds[review.place.kind], areas[review.area_used]].filter(Boolean).join(' · ') }}
      </p>
      <div class="actions between nowrap">
        <h3>
          <RouterLink :to="full ? '/places/' + review.place.id : '/reviews/' + review.id">{{
            review.place.name
          }}</RouterLink>
        </h3>
        <strong class="stars" :aria-label="'별점 ' + review.rating + '점'"
          ><span aria-hidden="true" class="star-row"
            >{{ '★'.repeat(review.rating)
            }}<span class="star-off">{{ '★'.repeat(5 - review.rating) }}</span></span
          >
          {{ review.rating }}</strong
        >
      </div>
      <p class="fine">{{ longDate(review.visit_date) }} 방문 · {{ review.author.nickname }}</p>
      <p class="review-body">{{ review.content }}</p>
      <DogPills :dogs="review.dogs" />
      <div v-if="!full || review.course_post_id" class="actions between nowrap review-foot">
        <span class="fine"
          ><template v-if="!full"
            ><template v-if="review.like_count">좋아요 {{ review.like_count }} · </template>댓글
            {{ review.comment_count }}</template
          ></span
        >
        <RouterLink
          v-if="review.course_post_id"
          class="link more"
          :to="'/community/courses/' + review.course_post_id"
          >이 코스 보기</RouterLink
        >
      </div>
    </div>
  </article>
</template>
