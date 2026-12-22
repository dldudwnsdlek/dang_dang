import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { http } from '@/api'
import RegionWeather from '../RegionWeather.vue'

const original = http.defaults.adapter
const hour = { tmp: 4, pop: 10, pty: 0, sky: 1, base: '2026-12-22T08:00:00+09:00' }
const forecast = (tmp, extra) => ({
  available: true,
  source: '시연용 예보',
  base: hour.base,
  hours: ['09:00', '12:00', '15:00'].map((time) => ({ ...hour, time, tmp, ...extra })),
})
let wrapper, answers, asked
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(new Date('2026-12-22T00:30:00Z'))
  setActivePinia(createPinia())
  asked = []
  answers = { 서울: forecast(3), 인천: forecast(5, { pty: 1, pop: 80 }), 경기: forecast(-2) }
  http.defaults.adapter = async (config) => {
    asked.push(config.params)
    const data = answers[config.params.region]
    if (!data) throw new Error('offline')
    return { config, status: 200, data }
  }
})
afterEach(() => {
  wrapper.unmount()
  http.defaults.adapter = original
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
// 화면이 바뀌는 효과는 jsdom에서 끝나지 않으므로 바로 바꿔 넣는다.
async function open() {
  wrapper = mount(RegionWeather, { global: { stubs: { transition: true } } })
  await flushPromises()
}
const chosen = () => wrapper.get('[aria-pressed="true"]').text()
const next = async () => {
  vi.advanceTimersByTime(5000)
  await flushPromises()
}

it('오늘의 서울, 인천, 경기 날씨를 차례로 보여 주고 다시 서울로 돌아온다', async () => {
  await open()
  expect(asked).toEqual(['서울', '인천', '경기'].map((region) => ({ region, date: '2026-12-22' })))
  expect(chosen()).toBe('서울')
  expect(wrapper.findAll('.hour-name').map((el) => el.text())).toEqual(['지금', '12시', '15시'])
  expect(wrapper.get('.temp').text()).toBe('3℃')
  await next()
  expect(chosen()).toBe('인천')
  expect(wrapper.findAll('li.rainy')).toHaveLength(3)
  expect(wrapper.get('.hour-note').text()).toBe('비 강수 80%')
  await next()
  expect(chosen()).toBe('경기')
  expect(wrapper.get('.temp').text()).toBe('-2℃')
  await next()
  expect(chosen()).toBe('서울')
})

it('발표 시각과 출처, 시연 안내를 적지 않는다', async () => {
  await open()
  expect(wrapper.text()).not.toMatch(/발표|시연|기상청|예보/)
})

it('보고 있는 동안에는 멈추고, 지역을 직접 고르면 더는 저절로 넘기지 않는다', async () => {
  await open()
  const region = wrapper.get('.today-weather')
  expect(wrapper.get('.today-panel').attributes('aria-live')).toBe('off')
  await region.trigger('pointerenter')
  await next()
  expect(chosen()).toBe('서울')
  await region.trigger('pointerleave')
  await next()
  expect(chosen()).toBe('인천')
  await wrapper.findAll('button')[2].trigger('click')
  expect(chosen()).toBe('경기')
  expect(wrapper.get('.today-panel').attributes('aria-live')).toBe('polite')
  await next()
  await next()
  expect(chosen()).toBe('경기')
})

it('모션 감소 설정에서는 저절로 넘기지 않고 눌러서 바꾼다', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  await open()
  await next()
  expect(chosen()).toBe('서울')
  await wrapper.findAll('button')[1].trigger('click')
  expect(wrapper.get('.temp').text()).toBe('5℃')
})

it('예보가 없는 지역은 건너뛰고 모두 없으면 이유를 한 줄로 알린다', async () => {
  answers = { 인천: forecast(5), 경기: { available: false, reason: 'UPSTREAM' } }
  await open()
  expect(wrapper.findAll('button').map((el) => el.text())).toEqual(['인천'])
  expect(wrapper.get('.temp').text()).toBe('5℃')
  wrapper.unmount()
  answers = {}
  await open()
  expect(wrapper.find('.today-hours').exists()).toBe(false)
  expect(wrapper.get('.today-panel').text()).toBe('오늘 예보를 불러오지 못했어요.')
})
