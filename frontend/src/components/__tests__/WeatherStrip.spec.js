import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { initialTripDate } from '@/utils/trip'
import WeatherStrip from '@/components/WeatherStrip.vue'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-20T01:00:00Z'))
})
afterEach(() => vi.useRealTimers())

it('갱신 중 예보를 유지하고 날씨 글자가 바뀐 시각의 기호만 교체한다', async () => {
  const times = ['10:00', '12:00', '14:00']
  const hours = times.map((time) => ({ time, tmp: 8, pop: 10, sky: 1, pty: 0 }))
  const wrapper = mount(WeatherStrip, {
    props: { times, weather: { available: true, hours }, animateChanges: true },
  })
  const icons = () => wrapper.findAll('.hours svg[aria-hidden="true"]').map((el) => el.element)
  const before = icons()
  expect(before).toHaveLength(3)
  const live = wrapper.get('[aria-live]').element
  await wrapper.setProps({ busy: true })
  expect(wrapper.get('[aria-live]').element).toBe(live)
  expect(icons()[2]).toBe(before[2])
  await wrapper.setProps({
    busy: false,
    weather: {
      available: true,
      hours: [
        { ...hours[0], tmp: -1 },
        { ...hours[1], pop: 60 },
        { ...hours[2], pty: 1 },
      ],
    },
  })
  expect(icons()[0]).toBe(before[0])
  expect(icons()[1]).toBe(before[1])
  expect(icons()[2]).not.toBe(before[2])
  expect(wrapper.findAll('.hours .wet')).toHaveLength(3)
  expect(wrapper.findAll('.hours > div')[2].text()).toContain('비 8℃')
})

it('새 일정은 한국 시각으로 다음 10시를 제안한다', () => {
  expect(initialTripDate(new Date('2026-12-30T15:01:00Z'))).toBe('2026-12-31')
  expect(initialTripDate(new Date('2026-12-31T01:00:00Z'))).toBe('2026-12-31')
  expect(initialTripDate(new Date('2026-12-31T01:01:00Z'))).toBe('2027-01-01')
})

it('발표 시각이 다른 예보와 자료가 없는 시각을 구분한다', () => {
  const base = '2026-12-19 17:00'
  const info = { tmp: 3, pop: 80, sky: 4, pty: 1 }
  const wrapper = mount(WeatherStrip, {
    props: {
      place: '공원',
      times: ['10:00', '12:00', '14:00'],
      weather: {
        source: '기상청',
        available: true,
        base,
        hours: [
          { ...info, time: '10:00', base: '2026-12-19 11:00' },
          { ...info, time: '14:00', base },
        ],
      },
    },
  })
  const slots = wrapper.findAll('.hours > div')
  expect(wrapper.get('.forecast-head').text()).toContain('기상청 12월 19일 토요일 17:00 발표')
  expect(slots[0].text()).toContain('12월 19일 토요일 11:00 발표')
  expect(slots[1].text()).toContain('예보 없음')
  expect(slots[2].text()).not.toContain('11:00')
})

it('실내를 우선할 시각과 이유를 위에 요약하고 그 칸에만 표시한다', () => {
  const wrapper = mount(WeatherStrip, {
    props: {
      place: '서울숲',
      times: ['10:00', '12:00', '14:00'],
      labels: ['여행지', '식당', '카페'],
      weather: {
        available: true,
        source: '기상청',
        base: '2026-12-21 05:00',
        hours: [
          { time: '10:00', tmp: 5, pop: 20, sky: 1, pty: 0 },
          { time: '12:00', tmp: 7, pop: 30, sky: 3, pty: 0 },
          { time: '14:00', tmp: 3, pop: 80, sky: 4, pty: 1 },
        ],
      },
    },
  })
  expect(wrapper.get('.forecast-summary').text()).toBe(
    '14:00 비 예보예요. 이 시각에는 실내 동반 장소를 우선해요.',
  )
  const tiles = wrapper.findAll('.hours > div')
  expect(tiles.map((tile) => tile.find('.hour-flag').exists())).toEqual([false, false, true])
  expect(tiles[2].text()).toContain('카페')
  expect(tiles.map((tile) => tile.get('.pop').text())).toEqual(['강수 20%', '강수 30%', '강수 80%'])
})

it('실내를 우선할 시각이 없으면 시각별 예보만 보여 준다', () => {
  const times = ['10:00', '12:00']
  const wrapper = mount(WeatherStrip, {
    props: {
      times,
      weather: {
        available: true,
        hours: times.map((time) => ({ time, tmp: 8, pop: 10, sky: 1, pty: 0 })),
      },
    },
  })
  expect(wrapper.find('.forecast-summary').exists()).toBe(false)
  expect(wrapper.find('.hour-flag').exists()).toBe(false)
  expect(wrapper.findAll('.hours > div').map((el) => el.text())).toEqual([
    '10:00맑음 8℃강수 10%',
    '12:00맑음 8℃강수 10%',
  ])
})

it('일정 화면은 알림 문장 자리에 버튼을 함께 두고 실내를 우선할 때만 덧붙일 말을 쓴다', async () => {
  const hour = { time: '14:00', tmp: 3, pop: 80, sky: 4, pty: 1 }
  const wrapper = mount(WeatherStrip, {
    props: { times: ['14:00'], weather: { available: true, hours: [hour] } },
    slots: {
      actions: ({ alert }) => h('button', alert || '예보 없음'),
      note: () => '일정은 유지돼요.',
    },
  })
  expect(wrapper.get('button').text()).toContain('14:00 비 예보예요.')
  expect(wrapper.text()).toContain('일정은 유지돼요.')
  await wrapper.setProps({ weather: { available: true, hours: [{ ...hour, pop: 0, pty: 0 }] } })
  expect(wrapper.get('button').text()).toBe('예보 없음')
  expect(wrapper.text()).not.toContain('일정은 유지돼요.')
})

it('중기예보는 일정 시각 대신 오전·오후로 표시하고 최저기온만으로 실내를 권하지 않는다', () => {
  const wrapper = mount(WeatherStrip, {
    props: {
      times: ['10:00', '12:00', '14:00'],
      weather: {
        available: true,
        hours: [],
        city: '서울',
        low: -6,
        high: 4,
        source: '기상청 중기예보',
        base: '2026-12-22 18:00',
        periods: [
          { period: '오전', pop: 10, pty: 0, sky: 1, high: 4 },
          { period: '오후', pop: 60, pty: 0, sky: 4, high: 4 },
        ],
      },
    },
  })
  expect(wrapper.text()).toContain('최저 -6℃ / 최고 4℃')
  expect(wrapper.findAll('.hours > div')).toHaveLength(2)
  expect(wrapper.get('.wet').text()).toContain('오후')
  expect(wrapper.get('.hours').text()).not.toContain('14:00')
})
