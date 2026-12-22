import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PlaceInfo from '@/components/common/PlaceInfo.vue'

const place = { source: 'kcisa', source_written_at: '2022-11-30', area: null }
const hours = { code: 'UNKNOWN_HOURS', text: '수요일 영업시간을 확인해 주세요.' }
const zone = {
  code: 'AREA_UNCONFIRMED',
  text: '실내·야외 중 어디서 함께할 수 있는지 확인해 주세요.',
}
const stale = {
  code: 'STALE_DATA',
  text: '자료가 2년 넘게 오래됐어요. 방문 전에 확인해 주세요.',
}

it('확인할 이유를 빠짐없이 쓰고 배지에 적힌 말은 되풀이하지 않는다', () => {
  const check = { reasons: [hours, zone, stale], badges: ['시간 미확인', '구역 미확인'] }
  const wrapper = mount(PlaceInfo, { props: { place, check } })
  const text = wrapper.text()
  for (const reason of [hours, zone, stale]) expect(text).toContain(reason.text)
  expect(text).not.toContain('미확인')
  expect(text).toContain('한국문화정보원 · 자료 작성 2022-11-30')
  // 좁은 칸에서도 날짜가 중간에 끊기지 않고, 옆에 링크가 붙어도 출처와 날짜가 벌어지지 않는다.
  expect(wrapper.get('.fine .unbroken').text()).toBe('자료 작성 2022-11-30')
  expect(wrapper.get('.fine > span').text()).toBe('한국문화정보원 · 자료 작성 2022-11-30')
})

it('자료에 적힌 구역을 이유 앞에 쓰고 이유가 없으면 방문할 수 있는 시간임을 알린다', () => {
  const wrapper = mount(PlaceInfo, {
    props: { place: { ...place, area: 'indoor' }, check: { reasons: [], badges: [] } },
  })
  expect(wrapper.get('.reason').text()).toBe('실내 · 자료 기준으로 방문 가능한 시간이에요.')
})

it('방문 시각을 정하지 않은 검색에서는 구역만 쓰고 시간은 말하지 않는다', () => {
  const wrapper = mount(PlaceInfo, {
    props: {
      place: { ...place, area: 'indoor' },
      check: { reasons: [], badges: [] },
      anytime: true,
    },
  })
  expect(wrapper.get('.reason').text()).toBe('실내')
})

it('같은 이유는 몇 번째에 있어도 같은 글씨로 쓴다', () => {
  const look = (reasons) => {
    const wrapper = mount(PlaceInfo, { props: { place, check: { reasons, badges: [] } } })
    return wrapper
      .findAll('.reason, .reason *')
      .filter((node) => node.text().includes(stale.text))
      .at(-1)
      .classes()
  }
  expect(look([zone, stale])).toEqual(look([stale]))
})
