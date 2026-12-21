<script setup>
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { coursesApi } from '@/api/courses'
import { messageOf } from '@/utils/errors'
import PlacePhoto from '@/components/common/PlacePhoto.vue'
const route = useRoute(),
  router = useRouter()
const status = computed(() => (route.query.status === 'past' ? 'past' : 'upcoming'))
const page = computed(() => Number(route.query.page || 1))
const result = ref(null),
  error = ref(''),
  loadingNotice = ref('')
const tablist = ref(null)
const sliding = ref(false)
let observer

function selectedTab() {
  return tablist.value?.querySelector('[aria-selected="true"]')
}
function measureTab(animate = false) {
  const button = selectedTab()
  if (!button) return
  const { offsetLeft, offsetWidth } = button
  sliding.value = animate
  tablist.value.style.setProperty('--pill-x', offsetLeft + 'px')
  tablist.value.style.setProperty('--pill-w', offsetWidth + 'px')
}
onMounted(() => {
  measureTab()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => measureTab())
    observer.observe(tablist.value)
    for (const button of tablist.value.children) observer.observe(button)
  }
  document.fonts?.ready.then(() => measureTab())
})
onBeforeUnmount(() => observer?.disconnect())
watch(status, () => measureTab(true), { flush: 'post' })

function go(page) {
  router.replace({ query: { status: status.value, page } })
}
async function toggle(next = status.value === 'past' ? 'upcoming' : 'past') {
  // 탭마다 목록 길이가 달라 전환할 때는 첫 페이지부터 조회한다.
  await router.replace({ query: { status: next } })
  await nextTick()
  selectedTab()?.focus()
}
watch(
  [status, page],
  async (_, __, cleanup) => {
    let ignore = false
    loadingNotice.value = ''
    const timer = setTimeout(() => (loadingNotice.value = '코스를 불러오고 있어요.'), 400)
    cleanup(() => {
      clearTimeout(timer)
      ignore = true
    })
    error.value = ''
    result.value = null
    try {
      const data = await coursesApi.list({ status: status.value, page: page.value })
      if (!ignore) result.value = data
    } catch (e) {
      if (!ignore) error.value = messageOf(e)
    } finally {
      clearTimeout(timer)
      if (!ignore) loadingNotice.value = ''
    }
  },
  { immediate: true },
)
</script>
<template>
  <section class="stack">
    <h1>내 코스</h1>
    <div
      ref="tablist"
      role="tablist"
      class="tabs"
      :class="{ sliding }"
      aria-label="나들이 일정"
      @keydown.left.prevent="toggle()"
      @keydown.home.prevent="toggle('upcoming')"
      @keydown.end.prevent="toggle('past')"
      @keydown.right.prevent="toggle()"
    >
      <button
        v-for="(name, key) in { upcoming: '예정 코스', past: '지난 코스' }"
        role="tab"
        :id="'my-courses-tab-' + key"
        :key="key"
        :aria-selected="status === key"
        :tabindex="key === status ? 0 : -1"
        aria-controls="my-courses-panel"
        @click="toggle(key)"
      >
        {{ name }}
      </button>
    </div>
    <p role="status" :class="loadingNotice ? 'fine' : 'sr-only'">{{ loadingNotice }}</p>
    <div
      id="my-courses-panel"
      class="stack"
      role="tabpanel"
      :aria-labelledby="'my-courses-tab-' + status"
      :aria-busy="!result && !error"
    >
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="result?.count === 0 && status === 'past'" class="note">
        아직 지난 코스가 없어요. 방문일이 지나면 이곳에서 장소별 후기를 쓸 수 있어요.
      </p>
      <p class="note" v-else-if="result?.count === 0">
        아직 저장된 코스가 없어요. <RouterLink class="link" to="/">나들이 계획하기 →</RouterLink>
      </p>
      <article class="card stack trip-card" v-for="c in result?.results" :key="c.id">
        <!-- 첫 방문지는 항상 기준 여행지라서 종류를 여행지로 둔다. -->
        <PlacePhoto
          v-if="c.items.length"
          :place="{ ...c.items[0].place, kind: 'attraction' }"
          size="sm"
        />
        <div class="actions between">
          <time class="place-label" :datetime="c.visit_date">{{ c.visit_date }}</time>
          <span class="fine">방문지 {{ c.items.length }}곳</span>
        </div>
        <h2>
          <RouterLink :to="'/courses/' + c.id">{{ c.title }} ↗</RouterLink>
        </h2>
        <ol class="course-stops" :class="{ past: status === 'past' }">
          <li v-for="i in c.items" :key="i.order">
            <span class="stop-title"
              ><time>{{ i.time }}</time> {{ i.place.name }}</span
            >
            <RouterLink
              v-if="status === 'past'"
              class="outline"
              :aria-label="i.place.name + ' 후기 쓰기'"
              :to="{
                path: '/reviews/new',
                query: { course: c.id, place: i.place.id, date: c.visit_date },
              }"
              >후기 쓰기</RouterLink
            >
          </li>
        </ol>
      </article>
      <div class="actions" v-if="result?.count > 20">
        <button class="outline" :disabled="!result.previous" @click="go(page - 1)">이전</button>
        <button class="outline" :disabled="!result.next" @click="go(page + 1)">다음</button>
      </div>
    </div>
  </section>
</template>
