<script setup>
import { areas } from '@/utils/trip'
defineProps({ review: { type: Object, required: true }, full: Boolean })
</script>
<template>
  <article class="card review-card" :class="{ full }">
    <div class="actions between">
      <h3>
        <RouterLink :to="full ? '/places/' + review.place.id : '/reviews/' + review.id"
          >{{ review.place.name }} ↗</RouterLink
        >
      </h3>
      <strong class="stars" :aria-label="'별점 ' + review.rating + '점'"
        >★ {{ review.rating }}</strong
      >
    </div>
    <p class="fine">{{ review.visit_date }} 방문 · {{ review.author.nickname }}</p>
    <p class="review-body">{{ review.content }}</p>
    <div class="actions">
      <span class="tag">{{ areas[review.area_used] }}</span>
      <span class="fine">{{ review.dog_count }}마리</span>
      <span class="fine" v-for="(d, i) in review.dogs" :key="i"
        >{{ d.name }} {{ Number(d.weight_kg) }}kg</span
      >
    </div>
    <p class="fine" v-if="!full">
      좋아요 {{ review.like_count }} · 댓글 {{ review.comment_count }}
    </p>
  </article>
</template>
