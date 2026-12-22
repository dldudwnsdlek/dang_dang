import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PlacePhoto from '@/components/common/PlacePhoto.vue'

const first = 'https://example.com/first.jpg'
const second = 'https://example.com/second.jpg'
const place = { id: 100, name: '우리 카페', kind: 'cafe', photo_urls: [first, second] }

it('상세에서 사진을 넘기고 불러올 수 없는 사진은 건너뛴다', async () => {
  const wrapper = mount(PlacePhoto, { props: { place, size: 'banner' } })
  expect(wrapper.get('img').attributes('src')).toBe(first)
  expect(wrapper.get('figcaption').text()).toContain('팀 수집 자료')

  await wrapper.get('[aria-label="다음 사진"]').trigger('click')
  expect(wrapper.get('img').attributes('src')).toBe(second)
  expect(wrapper.get('[role="status"]').text()).toContain('2/2')

  await wrapper.get('img').trigger('error')
  expect(wrapper.get('img').attributes('src')).toBe(first)
  await wrapper.get('img').trigger('error')
  expect(wrapper.get('.kind-tile').classes()).toContain('cafe')

  await wrapper.setProps({ place: { ...place, id: 101 } })
  expect(wrapper.get('img').attributes('src')).toBe(first)
})

it('목록에서는 지연 로드하고 기존 관광공사 사진 출처도 표시한다', async () => {
  const wrapper = mount(PlacePhoto, { props: { place, size: 'sm' } })
  expect(wrapper.get('img').attributes('loading')).toBe('lazy')
  expect(wrapper.find('button').exists()).toBe(false)

  await wrapper.setProps({
    place: { id: 124, name: '동화마을', kind: 'attraction' },
    size: 'banner',
  })
  expect(wrapper.get('img').attributes('src')).toContain('tong.visitkorea.or.kr')
  expect(wrapper.get('figcaption').text()).toContain('한국관광공사')
})
