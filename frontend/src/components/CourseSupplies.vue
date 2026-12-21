<script setup>
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useDogsStore } from '@/stores/dogs'
import { kinds } from '@/utils/trip'
import { SIZE_LABEL } from '@/utils/size'
import { kindTips, sizeTips, tipsWithout } from '@/utils/supplies'
const props = defineProps({
  items: { type: Array, default: () => [] },
  supplies: { type: Object, default: () => ({ common: [], carrier_required_at: [] }) },
})
const auth = useAuthStore(),
  dogs = useDogsStore()
watch(
  () => auth.isLoggedIn,
  (loggedIn) => loggedIn && !dogs.list.length && dogs.load().catch(() => {}),
  { immediate: true },
)
const myDogs = computed(() => (auth.isLoggedIn ? dogs.list : []))
// 직접 고르기 전에는 등록한 강아지의 크기를 따른다.
const chosen = ref(null)
const order = ['small', 'medium', 'large']
const sizes = computed(
  () => chosen.value ?? order.filter((size) => myDogs.value.some((d) => d.size_class === size)),
)
function toggle(size) {
  const next = new Set(sizes.value)
  if (next.has(size)) next.delete(size)
  else next.add(size)
  chosen.value = order.filter((s) => next.has(s))
}
const profileNote = computed(() =>
  chosen.value === null && myDogs.value.length
    ? myDogs.value
        .slice(0, 3)
        .map((d) => `${d.name}(${SIZE_LABEL[d.size_class]})`)
        .join(' · ') +
      (myDogs.value.length > 3 ? ` 외 ${myDogs.value.length - 3}마리` : '') +
      ' 기준이에요.'
    : '',
)
const common = computed(() => props.supplies?.common ?? [])
const ruleCodes = computed(() => new Set(common.value.map((s) => s.code)))
const placeGroups = computed(() =>
  props.items.map((item) => {
    const rules = common.value.filter((s) => s.orders?.includes(item.order))
    return {
      item,
      rules,
      carrier: (props.supplies?.carrier_required_at ?? []).some((c) => c.order === item.order),
      tips: tipsWithout(kindTips[item.place.kind], new Set(rules.map((s) => s.code))),
    }
  }),
)
// 장소별 정보가 없는 예전 응답은 코스 전체 준비물로 묶는다.
const unassigned = computed(() => common.value.filter((s) => !Array.isArray(s.orders)))
const sizeGroups = computed(() =>
  sizes.value.map((size) => ({
    size,
    tips: tipsWithout(sizeTips[size], ruleCodes.value),
  })),
)
</script>

<template>
  <div class="supplies stack">
    <fieldset class="supply-sizes">
      <legend>우리 강아지 크기</legend>
      <div class="choices">
        <label v-for="size in order" :key="size"
          ><input type="checkbox" :checked="sizes.includes(size)" @change="toggle(size)" />{{
            SIZE_LABEL[size]
          }}</label
        >
      </div>
      <p class="fine">
        {{ profileNote || '크기를 고르면 크기별로 챙길 것도 함께 보여 드려요.' }}
      </p>
    </fieldset>
    <p v-if="!common.length" class="fine">
      장소 자료에 적힌 준비물이 없어요. 방문 전 규정을 확인해 주세요.
    </p>
    <ul class="supply-groups">
      <li v-for="g in placeGroups" :key="g.item.order" class="supply-group">
        <div class="supply-head">
          <span class="pin number" aria-hidden="true">{{ g.item.order }}</span>
          <strong>{{ kinds[g.item.place.kind] }}</strong>
          <span class="supply-place">{{ g.item.place.name }}</span>
          <span v-if="g.carrier" class="warn supply-alert">이동장 필수</span>
        </div>
        <p v-if="g.rules.length" class="supply-line">
          <span class="supply-kind">규정</span
          ><span class="supply-tags"
            ><span v-for="s in g.rules" :key="s.code" class="tag">{{ s.name }}</span></span
          >
        </p>
        <p v-if="g.tips.length" class="supply-line">
          <span class="supply-kind">추천</span><span>{{ g.tips.join(' · ') }}</span>
        </p>
      </li>
      <li v-if="unassigned.length" class="supply-group">
        <div class="supply-head"><strong>코스 전체</strong></div>
        <p class="supply-line">
          <span class="supply-kind">규정</span
          ><span class="supply-tags"
            ><span v-for="s in unassigned" :key="s.code" class="tag">{{ s.name }}</span></span
          >
        </p>
      </li>
      <li v-for="g in sizeGroups" :key="g.size" class="supply-group size">
        <div class="supply-head">
          <strong>{{ SIZE_LABEL[g.size] }}</strong>
        </div>
        <p class="supply-line">
          <span class="supply-kind">추천</span
          ><span>{{ g.tips.length ? g.tips.join(' · ') : '장소 규정 준비물로 충분해요.' }}</span>
        </p>
      </li>
    </ul>
    <p class="fine">
      ‘규정’은 장소 자료에 적힌 준비물이고 ‘추천’은 일반 안내예요. 공공장소에서 목줄·가슴줄은 2m
      이내로 잡아 주세요.
    </p>
  </div>
</template>
