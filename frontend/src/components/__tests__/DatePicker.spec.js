import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import DatePicker from '@/components/DatePicker.vue'

afterEach(() => vi.useRealTimers())

it('이번 주 7일은 칩으로, 그 밖의 날은 달력 값으로 고르고 요일과 남은 날을 함께 알린다', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-21T01:00:00Z'))
  const wrapper = mount(DatePicker, {
    props: {
      modelValue: '2026-12-26',
      'onUpdate:modelValue': (value) => wrapper.setProps({ modelValue: value }),
    },
  })
  const radios = wrapper.findAll('input[type=radio]')
  expect(radios).toHaveLength(7)
  expect(wrapper.get('.date-other').text()).toContain('다른 날짜')
  expect(radios[0].attributes('aria-label')).toBe('12월 21일 월요일 (오늘)')
  expect(radios[2].attributes('aria-label')).toBe('12월 23일 수요일')
  expect(radios[5].element.checked).toBe(true)
  expect(wrapper.get('.date-summary').text()).toBe('12월 26일 토요일 · 5일 뒤')
  await radios[1].setValue(true)
  expect(wrapper.props('modelValue')).toBe('2026-12-22')
  expect(wrapper.get('.date-summary').text()).toBe('12월 22일 화요일 · 내일')
  await wrapper.setProps({ modelValue: '2027-01-04' })
  expect(wrapper.findAll('input[type=radio]').some((r) => r.element.checked)).toBe(false)
  expect(wrapper.get('.date-other').classes()).toContain('chosen')
  expect(wrapper.get('input[type=date]').attributes('min')).toBe('2026-12-21')
  expect(wrapper.get('.date-other').text()).toContain('1월 4일 월요일')
  expect(wrapper.get('.date-summary').text()).toBe('1월 4일 월요일 · 14일 뒤')
})

it('일정이 날짜를 이미 보여 주는 화면에서는 고른 날짜를 되풀이하지 않는다', () => {
  const wrapper = mount(DatePicker, { props: { modelValue: '2026-12-26', summary: false } })
  expect(wrapper.find('.date-summary').exists()).toBe(false)
})
