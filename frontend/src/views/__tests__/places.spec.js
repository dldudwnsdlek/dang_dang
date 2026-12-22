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
let wrapper, router, count, asked
beforeEach(async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', '')
  sessionStorage.clear()
  localStorage.clear()
  count = 8295
  asked = []
  http.defaults.adapter = async (config) => {
    if (config.url === '/places/') asked.push(config.params)
    return { config, status: 200, data: { results: [park, cafe], count } }
  }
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
  // 방문 시각을 고르지 않은 검색이므로 문을 여는 시간인지 말하지 않는다.
  expect(second.get('.reason').text()).toBe('야외')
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

it('검색은 이름 한 칸으로 하고 지역·시군구·종류만 필터에서 고른다', async () => {
  expect(wrapper.text()).not.toContain('검색 조건')
  const field = wrapper.get('input[type=search]')
  expect(field.attributes('placeholder')).toBe('장소 이름으로 검색')
  const toggle = wrapper.get('.search-field + .filter-toggle')
  expect(toggle.text()).toBe('필터')
  expect(toggle.attributes('aria-expanded')).toBe('false')
  expect(wrapper.find('.filters').exists()).toBe(false)
  await toggle.trigger('click')
  expect(toggle.attributes('aria-expanded')).toBe('true')
  const panel = wrapper.get('.filters')
  expect(panel.findAll('legend, label:has(select)').map((el) => el.text().slice(0, 5))).toEqual([
    '지역',
    '시·군·구',
    '장소 종류',
  ])
  expect(panel.findAll('input:not([type=radio])')).toHaveLength(0)
  expect(asked.at(-1)).toEqual({ q: '', sido: '', sigungu: '', kind: '', page: 1 })
})

it('필터는 고르는 대로 적어 둔 이름과 함께 적용하고 고른 수를 버튼에 적는다', async () => {
  const toggle = wrapper.get('.filter-toggle')
  await wrapper.get('input[type=search]').setValue('공원')
  await toggle.trigger('click')
  await wrapper.get('input[name=sido][value="경기"]').setValue()
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ q: '공원', sido: '경기' })
  expect(asked.at(-1)).toMatchObject({ q: '공원', sido: '경기', sigungu: '', kind: '' })
  expect(wrapper.findAll('.filters optgroup').map((el) => el.attributes('label'))).toEqual(['경기'])
  await wrapper.get('select[name=sigungu]').setValue('경기 수원시')
  await wrapper.get('input[name=kind][value=cafe]').setValue()
  await flushPromises()
  expect(asked.at(-1)).toMatchObject({ sido: '경기', sigungu: '수원시', kind: 'cafe' })
  expect(toggle.text()).toBe('필터 3개 적용')
  // 지역을 바꾸면 그 지역에 없는 시·군·구는 함께 풀린다.
  await wrapper.get('input[name=sido][value="인천"]').setValue()
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ q: '공원', sido: '인천', kind: 'cafe' })
})

it('수도권 전체에서도 시·군·구를 고르면 그 지역까지 함께 정한다', async () => {
  await wrapper.get('.filter-toggle').trigger('click')
  expect(wrapper.findAll('.filters optgroup').map((el) => el.attributes('label'))).toEqual([
    '서울',
    '경기',
    '인천',
  ])
  await wrapper.get('select[name=sigungu]').setValue('인천 중구')
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ sido: '인천', sigungu: '중구' })
  expect(wrapper.get('input[name=sido][value="인천"]').element.checked).toBe(true)
})

it('Esc로 필터를 닫으면 포커스를 필터 버튼으로 돌려준다', async () => {
  const toggle = wrapper.get('.filter-toggle')
  await toggle.trigger('click')
  const choice = wrapper.get('input[name=kind][value=cafe]')
  choice.element.focus()
  await choice.trigger('keydown', { key: 'Escape' })
  expect(toggle.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(toggle.element)
})

it('주소에 남은 필터를 새로고침 뒤에도 잇고, 결과가 없으면 푸는 방법을 알린다', async () => {
  count = 0
  await router.push('/places?q=느티&date=2026-12-24&status=ok')
  await flushPromises()
  // 없앤 조건이 주소에 남아 있어도 검색에 쓰지 않는다.
  expect(asked.at(-1)).toEqual({ q: '느티', sido: '', sigungu: '', kind: '', page: 1 })
  const note = () => wrapper.get('.search-layout .note').text()
  expect(note()).toBe('조건에 맞는 장소가 없어요. 검색어 지우기')
  await router.push('/places?sido=서울&kind=cafe')
  await flushPromises()
  expect(wrapper.get('.filter-count').text()).toContain('2')
  expect(note()).toBe('조건에 맞는 장소가 없어요. 필터 모두 해제하기')
  await wrapper.get('.search-layout .note button').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/places')
  expect(wrapper.find('.filter-count').exists()).toBe(false)
})

it('초기화하면 검색어를 바로 비우고 적어 둔 낱말만 흩어진다', async () => {
  const field = wrapper.get('input[type=search]')
  await wrapper.get('.filter-toggle').trigger('click')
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
