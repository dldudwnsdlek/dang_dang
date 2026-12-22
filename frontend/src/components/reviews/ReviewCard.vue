<script setup>
import { areas } from '@/utils/trip'
import { longDate } from '@/utils/date'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
defineProps({ review: { type: Object, required: true }, full: Boolean })
</script>
<template>
  <article class="card review-card" :class="{ full }">
    <PlacePhoto :place="review.place" :size="full ? 'md' : 'sm'" :fallback="false" />
    <div class="review-main">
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
      <div class="actions review-meta">
        <span class="tag">{{ areas[review.area_used] }}</span>
        <span class="dog-pill" v-for="(d, i) in review.dogs" :key="i"
          >{{ d.name }} <b>{{ Number(d.weight_kg) }}kg</b></span
        >
        <span class="fine">{{ review.dog_count }}마리</span>
      </div>
      <p class="fine review-counts" v-if="!full">
        좋아요 {{ review.like_count }} · 댓글 {{ review.comment_count }}
      </p>
    </div>
  </article>
</template>
