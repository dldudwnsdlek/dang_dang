<script setup>
import { locationOf } from '@/utils/place'
import DogPills from '@/components/common/DogPills.vue'
import KindTile from '@/components/common/KindTile.vue'
import FavoriteButton from './FavoriteButton.vue'
defineProps({ course: { type: Object, required: true } })
</script>
<template>
  <article class="card pick-card">
    <div class="actions between nowrap">
      <DogPills :dogs="course.dogs" />
      <FavoriteButton :course="course" />
    </div>
    <div class="actions between nowrap pick-card-title">
      <h3>
        <RouterLink :to="'/community/recommended/' + course.id">{{ course.title }}</RouterLink>
      </h3>
      <span class="fine">{{ course.author.nickname }}</span>
    </div>
    <ol class="pick-stops">
      <li v-for="stop in course.stops" :key="stop.order">
        <KindTile :kind="stop.place.kind" size="stop" />
        <span>
          <strong>{{ stop.place.name }}</strong>
          <span class="fine">{{ locationOf(stop.place) }}</span>
        </span>
      </li>
    </ol>
  </article>
</template>
