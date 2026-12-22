import { mount, RouterLinkStub } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import CourseSlot from '@/components/CourseSlot.vue'

it('교체 전 높이는 전환하는 동안만 유지하고 완료 후 내용 높이로 돌아간다', async () => {
  const item = {
    order: 3,
    status: 'ok',
    area: 'any',
    place: { id: 1, name: '첫 카페', kind: 'cafe' },
  }
  const wrapper = mount(CourseSlot, {
    props: { editable: true, item },
    global: { stubs: { RouterLink: RouterLinkStub, transition: false } },
  })
  const content = wrapper.get('.slot-content').element
  vi.spyOn(content, 'getBoundingClientRect').mockReturnValue({ height: 97.5 })
  await wrapper.setProps({ item: { ...item, place: { ...item.place, id: 2, name: '다음 카페' } } })
  expect(content.style.height).toBe('97.5px')
  await vi.waitFor(() => {
    expect(wrapper.get('h3').text()).toContain('다음 카페')
    expect(content.style.height).toBe('')
  })
  wrapper.unmount()
})

it('장소를 바꿀 때만 내용을 교체하고 복원하면 이전 장소를 지운다', async () => {
  const item = {
    order: 3,
    time: '14:00',
    status: 'ok',
    area: 'any',
    place: { id: 1, name: '기존 카페', kind: 'cafe' },
  }
  const wrapper = mount(CourseSlot, {
    props: { editable: true, item },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  const title = wrapper.get('h3').element
  const button = wrapper.get('#show-options-3').element
  await wrapper.setProps({ item: { ...item, score: 80 } })
  expect(wrapper.get('h3').element).toBe(title)
  expect(wrapper.text()).not.toContain('이전:')
  await wrapper.setProps({
    item: { ...item, place: { ...item.place, id: 2, name: '새 카페' } },
    previousName: item.place.name,
  })
  expect(wrapper.get('h3').element).not.toBe(title)
  expect(wrapper.get('#show-options-3').element).toBe(button)
  expect(wrapper.text()).toContain('이전: 기존 카페')
  await wrapper.setProps({ item, previousName: undefined })
  expect(wrapper.text()).not.toContain('이전:')
})

it('시각과 확인할 점을 한 번씩만 쓰고 사진이 없으면 사진 자리를 비운다', () => {
  const check = {
    badges: ['구역 미확인'],
    reasons: [{ code: 'AREA_UNCONFIRMED', text: '실내·야외 중 어디인지 확인해 주세요.' }],
  }
  const item = {
    order: 1,
    time: '10:00',
    status: 'check',
    area: 'outdoor',
    score: 85,
    check,
    place: { id: 1, name: '느티공원', kind: 'attraction', source: 'kcisa' },
  }
  const wrapper = mount(CourseSlot, {
    props: { item },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  expect(wrapper.get('time').text()).toBe('10:00')
  expect(wrapper.text().split('구역 미확인')).toHaveLength(2)
  expect(wrapper.get('.badge').text()).toBe('확인 필요 · 구역 미확인')
  expect(wrapper.text()).toContain('필수 구역 야외')
  expect(wrapper.find('.place-photo, .kind-tile.sm').exists()).toBe(false)
  expect(wrapper.get('.kind-tile.icon').classes()).toContain('attraction')
})

it('줄에 커서를 올리거나 키보드로 들어가면 같은 장소를 지도에 알린다', async () => {
  const item = {
    order: 1,
    time: '10:00',
    status: 'ok',
    area: 'any',
    place: { id: 7, name: '공원' },
  }
  const wrapper = mount(CourseSlot, {
    props: { item },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  await wrapper.trigger('mouseenter')
  await wrapper.trigger('mouseleave')
  await wrapper.get('button').trigger('focusin')
  await wrapper.get('button').trigger('focusout')
  expect(wrapper.emitted('hover')).toEqual([[7], [undefined], [7], [undefined]])
})
