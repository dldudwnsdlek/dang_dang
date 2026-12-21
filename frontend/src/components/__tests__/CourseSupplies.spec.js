import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import CourseSupplies from '@/components/CourseSupplies.vue'

const items = [
  { order: 1, place: { id: 1, kind: 'attraction', name: '서울숲' } },
  { order: 3, place: { id: 3, kind: 'cafe', name: '테라스 카페' } },
]

it('장소 규정은 순서별로 나누고 크기별 안내는 크기를 고른 뒤에만 보여 준다', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const supplies = {
    common: [
      { code: 'leash', name: '목줄', orders: [1, 3] },
      { code: 'carrier', name: '이동장', orders: [3] },
    ],
    carrier_required_at: [{ order: 3, place: '테라스 카페' }],
  }
  const wrapper = mount(CourseSupplies, {
    props: { items, supplies },
    global: { plugins: [pinia] },
  })
  let groups = wrapper.findAll('.supply-group')
  expect(groups).toHaveLength(2)
  expect(groups[0].text()).toContain('여행지')
  expect(groups[0].text()).toContain('목줄')
  expect(groups[0].text()).not.toContain('이동장')
  expect(groups[1].text()).toContain('이동장 필수')
  expect(groups[1].text()).toContain('매트나 담요')
  await wrapper.findAll('.supply-sizes input')[0].setValue(true)
  groups = wrapper.findAll('.supply-group')
  expect(groups).toHaveLength(3)
  expect(groups[2].text()).toContain('소형견')
  // 이동장은 이미 장소 규정에 있으므로 크기별 안내에서 다시 권하지 않는다.
  expect(groups[2].text()).not.toContain('슬링')
})

it('장소별 정보가 없는 예전 준비물 응답은 코스 전체로 묶는다', () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(CourseSupplies, {
    props: {
      items,
      supplies: { common: [{ code: 'leash', name: '목줄' }], carrier_required_at: [] },
    },
    global: { plugins: [pinia] },
  })
  const groups = wrapper.findAll('.supply-group')
  expect(groups.at(-1).text()).toContain('코스 전체')
  expect(groups.at(-1).text()).toContain('목줄')
})
