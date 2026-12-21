import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { initialTripDate } from '@/utils/trip'
import WeatherStrip from '@/components/WeatherStrip.vue'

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
  expect(slots[0].text()).toContain('2026-12-19 11:00 발표')
  expect(slots[1].text()).toContain('예보 없음')
  expect(slots[2].text()).not.toContain('11:00')
})
