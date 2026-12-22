import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { http } from '@/api'
import App from '@/App.vue'
import KakaoMap from '@/components/map/KakaoMap.vue'
import { routes } from '@/router'

const park = {
  id: 7,
  name: '느티공원',
  lat: 37.52,
  lng: 127.02,
  sido: '서울',
  sigungu: '성동구',
  kind: 'attraction',
  area: null,
  source: 'kcisa',
  source_written_at: '2022-11-30',
  check: {
    status: 'check',
    badges: ['시간 미확인', '구역 미확인'],
    reasons: [
      { code: 'HOURS_UNKNOWN', text: '수요일 영업시간을 확인해 주세요.' },
      { code: 'STALE_DATA', text: '자료가 2년 넘게 오래됐어요. 방문 전에 확인해 주세요.' },
    ],
  },
}
const cafe = {
  ...park,
  id: 8,
  name: '테라스 카페',
  kind: 'cafe',
  area: 'outdoor',
  check: { status: 'ok', badges: [], reasons: [] },
}
const original = http.defaults.adapter
let wrapper, router, count
beforeEach(async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', '')
  sessionStorage.clear()
  localStorage.clear()
  count = 8295
  http.defaults.adapter = async (config) => ({
    config,
    status: 200,
    data: { results: [park, cafe], count },
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/places')
  wrapper = mount(App, { attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
})
afterEach(() => {
  wrapper.unmount()
  http.defaults.adapter = original
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('장소 줄은 지도와 같은 번호를 쓰고 확인할 이유를 하나도 숨기지 않는다', async () => {
  const [first, second] = wrapper.findAll('.results article')
  expect(first.get('.pin.check').text()).toBe('1')
  expect(second.get('.pin.ok').text()).toBe('2')
  expect(first.get('.badge').text()).toBe('확인 필요 · 시간·구역 미확인')
  expect(first.text()).toContain('여행지 · 성동구')
  expect(first.text()).toContain('수요일 영업시간을 확인해 주세요.')
  expect(first.text()).toContain('자료가 2년 넘게 오래됐어요. 방문 전에 확인해 주세요.')
  expect(first.text()).toContain('한국문화정보원 · 자료 작성 2022-11-30')
  expect(wrapper.find('.results :is(.place-photo, .kind-tile.sm)').exists()).toBe(false)
  expect(first.get('a').text()).toBe('상세 보기')
  expect(first.get('a').attributes('href')).toContain('/places/7')
  const name = first.get('h3 button')
  expect(name.text()).toBe('느티공원')
  await name.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.selected).toBe('7')
  expect(name.attributes('aria-pressed')).toBe('true')
  expect(wrapper.get('.map-selection .badge').text()).toBe('확인 필요 · 시간·구역 미확인')
  expect(wrapper.get('.map-selection a').text()).toBe('상세 보기')
})

it('목록 줄에 커서나 포커스가 있는 동안 지도에 같은 장소를 알린다', async () => {
  const map = wrapper.getComponent(KakaoMap)
  const row = wrapper.findAll('.results article')[1]
  await row.trigger('mouseenter')
  expect(map.props('hovered')).toBe(8)
  await row.trigger('mouseleave')
  expect(map.props('hovered')).toBeUndefined()
  await row.get('a').trigger('focusin')
  expect(map.props('hovered')).toBe(8)
  await row.get('a').trigger('focusout')
  expect(map.props('hovered')).toBeUndefined()
})

it('결과 수는 바로 맞는 값을 쓰고 수가 바뀌었을 때만 한 번 튄다', async () => {
  const status = wrapper.get('.search-layout p[aria-live]')
  expect(status.text()).toBe('검색 결과 8,295곳')
  expect(status.find('.count-pop').exists()).toBe(false)
  count = 12
  await router.push('/places?q=느티')
  await flushPromises()
  expect(status.text()).toBe('검색 결과 12곳')
  expect(status.get('.count-pop').text()).toBe('12')
  await router.push('/places?q=느티공')
  await flushPromises()
  expect(status.text()).toBe('검색 결과 12곳')
  expect(status.find('.count-pop').exists()).toBe(false)
})

it('초기화하면 검색어를 바로 비우고 적어 둔 낱말만 흩어진다', async () => {
  const field = wrapper.get('input[type=search]')
  const reset = wrapper.get('.filters .link')
  await reset.trigger('click')
  expect(wrapper.find('.dissolve').exists()).toBe(false)
  await field.setValue('양재 시민의 숲')
  await reset.trigger('click')
  expect(field.element.value).toBe('')
  const ghost = wrapper.get('.dissolve')
  expect(ghost.attributes('aria-hidden')).toBe('true')
  const words = ghost.findAll('span')
  expect(words.map((word) => word.text())).toEqual(['양재', '시민의', '숲'])
  await words.at(-1).trigger('animationend')
  expect(wrapper.find('.dissolve').exists()).toBe(false)
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  await field.setValue('숲')
  await reset.trigger('click')
  expect(field.element.value).toBe('')
  expect(wrapper.find('.dissolve').exists()).toBe(false)
})

it('시·군·구 예시는 문장부호를 다른 입력칸과 맞춘다', () => {
  expect(wrapper.get('.filters input[placeholder]').attributes('placeholder')).toBe('예: 수원시')
})
