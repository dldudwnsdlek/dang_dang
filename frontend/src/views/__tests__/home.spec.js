import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { http } from '@/api'
import App from '@/App.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import { routes } from '@/router'
import { useAuthStore } from '@/stores/auth'

const street = {
  id: 8,
  name: '보정동카페거리',
  lat: 37.32,
  lng: 127.11,
  sido: '경기',
  sigungu: '용인시 기흥구',
  kind: 'attraction',
  tags: ['산책'],
  area: null,
  source: 'kcisa',
  source_written_at: '2024-03-24',
  check: {
    status: 'check',
    badges: ['구역 미확인'],
    reasons: [
      { code: 'AREA_UNCONFIRMED', text: '실내·야외 중 어디서 함께할 수 있는지 확인해 주세요.' },
      { code: 'STALE', text: '자료가 2년 넘게 오래됐어요. 방문 전에 확인해 주세요.' },
    ],
  },
}
const cafe = { ...street, id: 9, name: '아트 카페', kind: 'cafe', lat: 37.33, tags: [] }
const plan = {
  base_place: street,
  region: '경기',
  radius_km: 1,
  visit_date: '2026-12-23',
  items: [street, cafe].map((place, i) => ({
    order: i * 2 + 1,
    time: i ? '14:00' : '10:00',
    area: 'any',
    status: 'check',
    check: place.check,
    score: 80,
    place,
  })),
  source: 'llm',
  reason: '카페는 보정동카페거리에서 직선 458m 안에 있어요.',
  notices: [],
  supplies: { common: [], carrier_required_at: [] },
  weather: { available: false },
}
const original = http.defaults.adapter
const requests = []
let wrapper, router
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-22T00:00:00Z'))
  vi.stubEnv('VITE_KAKAO_JS_KEY', '')
  sessionStorage.clear()
  localStorage.clear()
  requests.length = 0
  const data = {
    '/places/recommendations/': {
      results: [street, { ...street, id: 10, name: '가천박물관', tags: ['문화'] }],
    },
    '/courses/recommendations/': plan,
    '/weather/forecast/': { available: false },
    '/reviews/': { results: [], count: 0 },
    '/dogs/': {
      results: [
        { id: 1, name: '코코', weight_kg: '4.0', size_class: 'small' },
        { id: 2, name: '보름', weight_kg: '12.0', size_class: 'medium' },
      ],
    },
  }
  http.defaults.adapter = async (config) => {
    requests.push(config)
    if (!data[config.url]) throw new Error(config.url)
    return { config, status: 200, data: data[config.url] }
  }
  const pinia = createPinia()
  setActivePinia(pinia)
  router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  wrapper = mount(App, { global: { plugins: [pinia, router] } })
  await flushPromises()
})
afterEach(() => {
  wrapper.unmount()
  http.defaults.adapter = original
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

// 새로고침한 뒤 한 번만 재생하므로 이 파일에서 가장 먼저 확인한다.
it('제목의 낱말은 새로고침한 뒤 한 번만 차례로 올라오고 이름이 늦게 와도 제자리에서 바뀐다', async () => {
  const words = wrapper.findAll('h1 .word')
  expect(words.map((word) => word.text())).toEqual([
    '오늘',
    '댕댕이와',
    '함께',
    '어디로',
    '떠나볼까요?',
  ])
  expect(wrapper.get('h1').text()).toBe('오늘 댕댕이와 함께 어디로 떠나볼까요?')
  useAuthStore().accessToken = 'A'
  await flushPromises()
  expect(wrapper.get('h1').text()).toBe('오늘 코코, 보름과 함께 어디로 떠나볼까요?')
  expect(wrapper.findAll('h1 .word').map((word) => word.element)).toEqual(
    words.map((word) => word.element),
  )
  await words.at(-1).get('span').trigger('animationend')
  expect(wrapper.find('h1 .word').exists()).toBe(false)
  expect(wrapper.get('h1').text()).toBe('오늘 코코, 보름과 함께 어디로 떠나볼까요?')
  await router.push('/reviews')
  await router.push('/')
  await flushPromises()
  expect(wrapper.find('h1 .word').exists()).toBe(false)
})

it('추천 여행지에는 이름과 위치, 분류만 적고 고르면 그곳에서 출발하는 일정을 요청한다', async () => {
  const rows = wrapper.findAll('.picks li')
  const words = (row) => row.text().replace(/\s+/g, ' ')
  expect(rows.map(words)).toEqual([
    '1보정동카페거리경기 용인시 기흥구 산책',
    '2가천박물관경기 용인시 기흥구 문화',
  ])
  expect(wrapper.find('.picks .place-photo').exists()).toBe(false)
  await rows[0].get('h3 button').trigger('click')
  await flushPromises()
  const request = requests.find(({ url }) => url === '/courses/recommendations/')
  expect(JSON.parse(request.data).base_place_id).toBe(8)
})

it('요청 상자 위에는 ‘AI와 함께해요’만 적고 시연 도구와 오래된 자료, 사진 출처 칸을 두지 않는다', () => {
  expect(wrapper.get('.hero-form label').text()).toBe('AI와 함께해요')
  expect(wrapper.find('.hero-form input[type=checkbox][value=""]').exists()).toBe(false)
  for (const word of ['시연', '오래된 자료', '안돌오름']) {
    expect(wrapper.text()).not.toContain(word)
  }
  const asked = requests.find(({ url }) => url === '/places/recommendations/')
  expect(asked.params.has('include_unverified')).toBe(false)
})

it('여행지를 정하기 전에는 지역 날씨를, 정한 뒤에는 그곳의 날씨만 짧게 보여 준다', async () => {
  const regions = requests.filter(({ url }) => url === '/weather/forecast/')
  expect(regions.map(({ params }) => params.region)).toEqual(['서울', '인천', '경기'])
  expect(wrapper.get('.today-weather h2').text()).toBe('오늘 날씨')
  const reply = http.defaults.adapter
  const hour = { time: '10:00', base: '2026-12-22T05:00:00+09:00', tmp: 4, pop: 10, pty: 0, sky: 1 }
  const weather = { available: true, source: '시연용 예보', base: hour.base, hours: [hour] }
  http.defaults.adapter = (config) =>
    config.url === '/courses/recommendations/'
      ? Promise.resolve({ config, status: 200, data: { ...plan, weather } })
      : reply(config)
  await wrapper.get('form.trip').trigger('submit')
  await flushPromises()
  expect(wrapper.find('.today-weather').exists()).toBe(false)
  const forecast = wrapper.get('.home-result .forecast')
  expect(forecast.get('.forecast-head').text()).toBe('보정동카페거리 날씨')
  expect(forecast.text()).not.toMatch(/시연|발표|기상청/)
})

it('추천 결과는 댕댕 코스와 같은 시간표로 놓고 목록에서 가리킨 곳을 지도에 알린다', async () => {
  await wrapper.get('form.trip').trigger('submit')
  await flushPromises()
  const result = wrapper.get('.home-result')
  expect(result.get('.home-result-head p').text()).toBe('12월 23일 수요일 · 경기 전체 · 반경 1km')
  expect(result.get('.plan-reason').text()).toBe(
    'AI 추천 카페는 보정동카페거리에서 직선 458m 안에 있어요.',
  )
  expect(result.findAll('ol.route.fresh > li h3').map((el) => el.text())).toEqual([
    '보정동카페거리',
    '아트 카페',
  ])
  const map = wrapper.getComponent(KakaoMap)
  expect(map.props('fresh')).toBe(true)
  await result.findAll('ol.route > li')[1].trigger('mouseenter')
  expect(map.props('hovered')).toBe(9)
  await result.findAll('ol.route > li')[1].trigger('mouseleave')
  expect(map.props('hovered')).toBeUndefined()
  expect(result.text()).not.toContain('2026-12-23')
})

it('일정은 기다리던 칸과 같은 자리에 놓이고 안내·이유·예보는 그 아래에 이어진다', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  let answer
  const reply = http.defaults.adapter
  http.defaults.adapter = (config) =>
    config.url === '/courses/recommendations/'
      ? new Promise((resolve) => (answer = resolve))
      : reply(config)
  await wrapper.get('form.trip').trigger('submit')
  await vi.advanceTimersByTimeAsync(400)
  const parts = () => [...wrapper.get('.home-result-list').element.children]
  expect(wrapper.get('.home-result-head p').text()).toBe(
    '12월 22일 화요일 · 수도권 전체 · 반경 1km',
  )
  expect(parts().map((el) => el.className)).toEqual(['recommendation-slots stacked', 'plan-wait'])
  expect(wrapper.get('.plan-wait').text()).toBe('조건을 확인하고 있어요.')

  const notice = { code: 'NO_RESTAURANT', text: '조건에 맞는 식당이 없어요.' }
  answer({ status: 200, data: { ...plan, notices: [notice] } })
  await flushPromises()
  expect(parts().map((el) => el.className)).toEqual([
    'route fresh',
    'warn',
    'plan-reason',
    'forecast',
  ])
  // 요청 문장에서 날짜와 지역을 알아들었으면 서버가 정한 값으로 바뀐다.
  expect(wrapper.get('.home-result-head p').text()).toBe('12월 23일 수요일 · 경기 전체 · 반경 1km')
})

it('기다리는 칸이 뜨면 결과 자리로 내려가고, 실패하면 안내가 있는 양식으로 돌아온다', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  const moves = []
  Element.prototype.scrollIntoView = function (options) {
    moves.push([this.id || this.getAttribute('role'), options])
  }
  let answer
  const reply = http.defaults.adapter
  http.defaults.adapter = (config) =>
    config.url === '/courses/recommendations/'
      ? new Promise((resolve, reject) => (answer = { resolve, reject }))
      : reply(config)
  const send = async () => {
    await wrapper.get('form.trip').trigger('submit')
    await flushPromises()
  }
  await send()
  expect(moves).toEqual([])
  await vi.advanceTimersByTimeAsync(400)
  expect(moves).toEqual([['home-result-title', { block: 'start', behavior: 'smooth' }]])
  answer.reject({
    response: { status: 422, data: { code: 'NO_CANDIDATE', message: '조건에 맞는 곳이 없어요.' } },
  })
  await flushPromises()
  expect(wrapper.get('form.trip [role=alert]').text()).toBe('조건에 맞는 곳이 없어요.')
  expect(moves.at(-1)).toEqual(['alert', { block: 'center', behavior: 'smooth' }])

  // 400ms 안에 도착해 기다리는 칸이 없었거나 모션 감소 설정이어도 결과 자리로 옮긴다.
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  await send()
  answer.resolve({ status: 200, data: plan })
  await flushPromises()
  expect(moves.slice(2)).toEqual([['home-result-title', { block: 'start', behavior: 'auto' }]])
  vi.unstubAllGlobals()
  delete Element.prototype.scrollIntoView
})

it('홈의 이동 링크에는 화살표 글자를 넣지 않는다', () => {
  const links = wrapper.findAll('main a').map((a) => a.text())
  expect(links).toEqual(['장소 더 보기', '후기 더 보기', '첫 후기 쓰기'])
})
