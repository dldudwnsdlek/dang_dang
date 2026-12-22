<script setup>
import { computed, reactive, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { placesApi } from '@/api/places'
import { areas, kinds, today, districts } from '@/utils/trip'
import { messageOf } from '@/utils/errors'
import { motionAllowed } from '@/utils/motion'
import StatusBadge from '@/components/common/StatusBadge.vue'
import PlaceCard from '@/components/PlaceCard.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
const route = useRoute(),
  router = useRouter()
const defaults = {
  sido: '',
  sigungu: '',
  kind: '',
  q: '',
  date: today(),
  time: '12:00',
  area: 'any',
  status: 'ok,check',
}
const form = reactive({ ...defaults })
const selected = computed(() => Number(route.query.selected) || undefined)
const hovered = ref()
const page = computed(() => Number(route.query.page) || 1)
const retry = ref(0)
const result = ref(null),
  error = ref(''),
  busy = ref(false),
  waiting = ref(false)
// 결과 수가 이전 검색과 달라졌을 때만 숫자를 한 번 튀긴다.
const recounted = ref(false)
const selectedPlace = computed(() => result.value?.results.find((p) => p.id === selected.value))
const filters = computed(() =>
  Object.fromEntries(Object.entries(route.query).filter(([k]) => k !== 'selected')),
)
watch(
  [() => JSON.stringify(filters.value), retry],
  async (_, __, cleanup) => {
    let ignore = false
    waiting.value = false
    const timer = setTimeout(() => (waiting.value = true), 400)
    cleanup(() => {
      clearTimeout(timer)
      ignore = true
    })
    for (const key in defaults) form[key] = filters.value[key] ?? defaults[key]
    busy.value = true
    error.value = ''
    try {
      const data = await placesApi.list({ ...form, page: page.value })
      if (ignore) return
      recounted.value = !!result.value && data.count !== result.value.count
      result.value = data
      if (selected.value) await reveal(selected.value)
    } catch (e) {
      if (!ignore) error.value = messageOf(e)
    } finally {
      clearTimeout(timer)
      if (!ignore) {
        busy.value = false
        waiting.value = false
      }
    }
  },
  { immediate: true },
)
async function reveal(id) {
  await nextTick()
  document.getElementById('place-' + id)?.scrollIntoView?.({ block: 'nearest' })
}
function select(id) {
  router.replace({ query: { ...route.query, selected: id } })
  reveal(id)
}
function submit() {
  router.push({ query: Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '')) })
}
// 지운 장소 이름은 낱말별로 흩어지게 잠깐 남긴다. 입력값은 바로 비운다.
const dissolving = ref([])
watch(
  () => form.q,
  (typed) => typed && (dissolving.value = []),
)
const scatter = (i) => ({
  '--i': Math.min(i, 6),
  '--dx': ((i % 3) - 1) * 14 + 'px',
  '--dy': -10 - (i % 4) * 5 + 'px',
  '--dr': ((i % 5) - 2) * 7 + 'deg',
})
function reset() {
  if (form.q && motionAllowed()) dissolving.value = form.q.split(/\s+/)
  Object.assign(form, defaults)
  router.push('/places')
}
</script>
<template>
  <div class="heading">
    <h1>장소 찾기</h1>
    <p class="sub">서울·경기·인천에서 반려견과 함께할 수 있는 장소를 찾아보세요.</p>
  </div>
  <div class="search-layout">
    <form class="card stack filters" @submit.prevent="submit" id="search">
      <div class="actions between">
        <h2>검색 조건</h2>
        <button class="link" type="button" @click="reset">초기화</button>
      </div>
      <label
        >지역<select v-model="form.sido" @change="form.sigungu = ''">
          <option value="">수도권 전체</option>
          <option v-for="s in Object.keys(districts)" :key="s">{{ s }}</option>
        </select></label
      >
      <label
        >시·군·구<input
          v-model.trim="form.sigungu"
          list="districts"
          placeholder="예: 수원시"
        /><datalist v-if="districts[form.sido]" id="districts">
          <option v-for="d in districts[form.sido]" :key="d">{{ d }}</option>
        </datalist></label
      >
      <label>방문일<input type="date" required v-model="form.date" /></label>
      <label>방문 시각<input type="time" required v-model="form.time" /></label>
      <label
        >장소 종류<select v-model="form.kind">
          <option value="">전체</option>
          <option v-for="(name, key) in kinds" :value="key" :key="key">{{ name }}</option>
        </select></label
      >
      <label
        >동반 구역<select v-model="form.area">
          <option v-for="key in ['any', 'indoor', 'outdoor']" :key="key" :value="key">
            {{ areas[key] }}
          </option>
        </select></label
      >
      <label
        >판정 결과<select v-model="form.status">
          <option value="ok">조건 충족만</option>
          <option value="ok,check">확인 필요 포함</option>
          <option value="ok,check,no">조건 불일치 포함</option>
        </select></label
      >
      <button class="primary">조건 적용</button>
    </form>
    <section>
      <div class="actions nowrap">
        <div class="search-field">
          <input
            type="search"
            form="search"
            v-model.trim="form.q"
            placeholder="장소 이름으로 검색"
            aria-label="장소 이름"
          />
          <div v-if="dissolving.length" class="dissolve" aria-hidden="true">
            <span
              v-for="(word, i) in dissolving"
              :key="i"
              :style="scatter(i)"
              @animationend="i === dissolving.length - 1 && (dissolving = [])"
              >{{ word }}</span
            >
          </div>
        </div>
        <button class="primary" form="search">검색</button>
      </div>
      <div class="actions between">
        <p class="fine" aria-live="polite">
          <template v-if="waiting">검색 중</template>
          <template v-else-if="result"
            >검색 결과
            <strong :key="result.count" :class="{ 'count-pop': recounted }">{{
              result.count.toLocaleString('ko-KR')
            }}</strong>곳</template
          >
        </p>
      </div>
      <p class="error" v-if="error" role="alert">
        {{ error }} <button class="link" @click="retry++">다시 검색</button>
        <span v-if="result?.count">이전 결과를 표시하고 있어요.</span>
      </p>
      <div v-if="waiting && !result" class="results" aria-hidden="true">
        <div class="skeleton place" v-for="n in 3" :key="n">
          <span class="skeleton-pin"></span>
          <div>
            <span class="skeleton-title"></span>
            <span class="skeleton-text"></span>
            <span class="skeleton-reason"></span>
          </div>
        </div>
      </div>
      <div v-if="!busy && !error && result?.count === 0" class="note">
        조건에 맞는 장소가 없어요. <button class="link" @click="reset">필터 모두 해제하기</button>
      </div>
      <div class="results" :class="{ refreshing: waiting && result }" :aria-busy="busy">
        <PlaceCard
          v-for="(p, i) in result?.results"
          :key="p.id"
          :place="p"
          :index="i + 1"
          :selected="selected === p.id"
          @select="select"
          @hover="hovered = $event"
          :to="{ path: '/places/' + p.id, query: { ...route.query, selected: p.id } }"
        />
      </div>
      <div v-if="result?.count" class="actions pagination">
        <button
          class="outline"
          :disabled="!result.previous"
          @click="router.push({ query: { ...filters, page: page - 1 } })"
        >
          이전
        </button>
        <span>{{ page }} / {{ Math.ceil(result.count / 20) }}</span>
        <button
          class="outline"
          :disabled="!result.next"
          @click="router.push({ query: { ...filters, page: page + 1 } })"
        >
          다음
        </button>
      </div>
    </section>
    <KakaoMap :markers="result?.results" :selected="selected" :hovered="hovered" @select="select">
      <template v-if="selectedPlace" #selection>
        <div class="map-selection" aria-live="polite">
          <div class="actions">
            <strong>{{ selectedPlace.name }}</strong>
            <StatusBadge :status="selectedPlace.check.status" :check="selectedPlace.check" />
          </div>
          <RouterLink
            class="link"
            :to="{ path: '/places/' + selectedPlace.id, query: route.query }"
            :aria-label="selectedPlace.name + ' 상세 보기'"
            >상세 보기</RouterLink
          >
        </div>
      </template>
    </KakaoMap>
  </div>
</template>
