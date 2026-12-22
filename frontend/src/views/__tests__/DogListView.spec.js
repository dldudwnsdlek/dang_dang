import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { createPinia } from 'pinia'
import { routerKey, routeLocationKey } from 'vue-router'
import { dogsApi } from '@/api/dogs'

import DogListView from '../DogListView.vue'

vi.mock('@/api/dogs', () => ({
  dogsApi: {
    list: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
    update: vi.fn(),
    removePhoto: vi.fn(),
  },
}))

function mountProfile(path = '/dogs', params = {}) {
  return mount(DogListView, {
    global: {
      plugins: [createPinia()],
      provide: {
        [routeLocationKey]: { path, params },
        [routerKey]: { replace: vi.fn(), push: vi.fn() },
      },
    },
  })
}
describe('내 강아지 화면', () => {
  beforeEach(() => vi.clearAllMocks())

  it('서버에서 받은 강아지를 크기 이름과 함께 보여 준다', async () => {
    dogsApi.list.mockResolvedValue({
      count: 2,
      results: [
        { id: 1, name: '콩이', weight_kg: '5.0', size_class: 'small' },
        { id: 2, name: '보리', weight_kg: '15.0', size_class: 'medium' },
      ],
    })
    const wrapper = mountProfile()
    await flushPromises()
    expect(wrapper.text()).toContain('콩이 · 5.0kg · 소형견')
    expect(wrapper.text()).toContain('보리 · 15.0kg · 중형견')
  })

  it('사진이 있으면 사진을, 없으면 크기에 맞는 얼굴을 이름 옆에 둔다', async () => {
    dogsApi.list.mockResolvedValue({
      results: [
        { id: 1, name: '콩이', weight_kg: '5.0', size_class: 'small', photo: '/media/kong.jpg' },
        { id: 2, name: '보리', weight_kg: '31.0', size_class: 'large', photo: null },
      ],
    })
    const wrapper = mountProfile()
    await flushPromises()
    const [first, second] = wrapper.findAll('.dog-card')
    expect(first.get('.dog-avatar img').attributes('src')).toBe('/media/kong.jpg')
    expect(second.find('.dog-avatar.large svg').exists()).toBe(true)
  })

  it('수정에서 사진을 빼고 저장하면 강아지 정보 다음에 사진을 지운다', async () => {
    const dog = { id: 1, name: '콩이', weight_kg: '5.0', size_class: 'small', photo: '/kong.jpg' }
    dogsApi.list.mockResolvedValue({ results: [dog] })
    dogsApi.update.mockResolvedValue(dog)
    const wrapper = mountProfile('/dogs/1/edit', { dogId: '1' })
    await flushPromises()
    await wrapper.get('button[aria-label="콩이 사진 빼기"]').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(dogsApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: '콩이' }))
    expect(dogsApi.removePhoto).toHaveBeenCalledWith(1)
  })

  it('강아지가 없으면 안내 문구를 보여 준다', async () => {
    dogsApi.list.mockResolvedValue({ count: 0, results: [] })
    const wrapper = mountProfile()
    await flushPromises()
    expect(wrapper.text()).toContain('아직 등록한 강아지가 없어요')
  })

  it('서버가 몸무게 범위 오류를 알리면 친절한 문구로 바꿔 보여 준다', async () => {
    dogsApi.list.mockResolvedValue({ count: 0, results: [] })
    dogsApi.create.mockRejectedValue({ response: { data: { code: 'WEIGHT_OUT_OF_RANGE' } } })
    const wrapper = mountProfile()
    await flushPromises()
    await wrapper.find('input[placeholder="이름"]').setValue('콩이')
    await wrapper.find('input[placeholder="몸무게(kg)"]').setValue('150')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('0.5~99.9kg')
  })
})
