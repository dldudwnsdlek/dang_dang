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
