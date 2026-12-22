import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import PlacePhoto from '@/components/common/PlacePhoto.vue'

const photo_urls = [1, 2, 3].map((n) => `https://example.com/${n}.jpg`)
const place = { id: 100, name: '우리 카페', kind: 'cafe', photo_urls }
const open = () => mount(PlacePhoto, { props: { place, size: 'banner' } })
const press = (wrapper, name) => wrapper.get(`[aria-label="${name} 사진"]`).trigger('click')
// 테스트 도구가 바꿔 끼운 전환 요소에서 방향과 재생 여부를 읽는다.
const turn = (wrapper) => {
  const { name, css } = wrapper.get('transition-stub').attributes()
  return css === 'true' ? name : 'still'
}
afterEach(() => vi.unstubAllGlobals())

it('버튼을 누른 방향으로만 사진을 돌리고 불러오지 못해 건너뛸 때는 돌리지 않는다', async () => {
  const wrapper = open()
  expect(turn(wrapper)).toBe('still')
  await press(wrapper, '다음')
  expect(turn(wrapper)).toBe('turn-next')
  await press(wrapper, '이전')
  expect(turn(wrapper)).toBe('turn-prev')
  await wrapper.get('img').trigger('error')
  expect(turn(wrapper)).toBe('still')
})

it('모션 감소 설정에서는 사진을 바로 바꾼다', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const wrapper = open()
  await press(wrapper, '다음')
  expect(turn(wrapper)).toBe('still')
  expect(wrapper.get('img').attributes('src')).toBe(photo_urls[1])
})

it('사진을 넘기려고 할 때만 양옆 사진을 미리 받는다', async () => {
  const loaded = []
  vi.stubGlobal(
    'Image',
    class {
      set src(url) {
        loaded.push([url, this.referrerPolicy])
      }
    },
  )
  const wrapper = open()
  expect(loaded).toEqual([])
  await wrapper.get('.place-photo-controls').trigger('pointerenter')
  expect(loaded).toEqual([
    [photo_urls[1], 'no-referrer'],
    [photo_urls[2], 'no-referrer'],
  ])
})
