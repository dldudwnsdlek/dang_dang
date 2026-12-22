import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import DogAvatar from '../common/DogAvatar.vue'
import DogPhotoField from '../common/DogPhotoField.vue'

const file = (name) => new File(['사진'], name, { type: 'image/jpeg' })
let wrapper
beforeEach(() => {
  URL.createObjectURL = vi.fn(({ name }) => 'blob:' + name)
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  wrapper?.unmount()
  delete URL.createObjectURL
  delete URL.revokeObjectURL
})
function field(props) {
  wrapper = mount(DogPhotoField, {
    attachTo: document.body,
    props: {
      name: '콩이',
      ...props,
      'onUpdate:modelValue': (modelValue) => wrapper.setProps({ modelValue }),
    },
  })
  return wrapper
}
async function choose(chosen) {
  const input = wrapper.get('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [chosen], configurable: true })
  await input.trigger('change')
}

it('사진이 없으면 소형·중형·대형견마다 다른 얼굴을 그린다', () => {
  const faces = ['small', 'medium', 'large'].map((size) => {
    const avatar = mount(DogAvatar, { props: { size } })
    expect(avatar.get('.dog-avatar').classes()).toContain(size)
    return avatar.get('svg').html()
  })
  expect(new Set(faces).size).toBe(3)
  // 몸무게를 적기 전에는 로고와 같은 얼굴을 쓴다.
  expect(mount(DogAvatar).get('svg').html()).toBe(faces[1])
})

it('등록한 사진을 보여 주고, 불러오지 못하면 크기에 맞는 얼굴로 바꾼다', async () => {
  const avatar = mount(DogAvatar, { props: { photo: '/media/kong.jpg', size: 'large' } })
  expect(avatar.get('img').attributes('src')).toBe('/media/kong.jpg')
  await avatar.get('img').trigger('error')
  expect(avatar.find('img').exists()).toBe(false)
  expect(avatar.get('.large svg').exists()).toBe(true)
  await avatar.setProps({ photo: '/media/new.jpg' })
  expect(avatar.get('img').attributes('src')).toBe('/media/new.jpg')
})

it('고른 사진을 바로 보여 주고, 빼면 얼굴 그림과 포커스를 되돌린다', async () => {
  field({ size: 'small' })
  expect(wrapper.get('label').text()).toBe('콩이 사진 넣기')
  expect(wrapper.find('.photo-clear').exists()).toBe(false)
  const photo = file('kong.jpg')
  await choose(photo)
  expect(wrapper.props('modelValue')).toBe(photo)
  expect(wrapper.get('img').attributes('src')).toBe('blob:kong.jpg')
  expect(wrapper.get('label').text()).toBe('콩이 사진 바꾸기')
  await wrapper.get('button[aria-label="콩이 사진 빼기"]').trigger('click')
  expect(wrapper.props('modelValue')).toBeUndefined()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:kong.jpg')
  expect(wrapper.find('.small svg').exists()).toBe(true)
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(wrapper.get('input[type=file]').element),
  )
})

it('이미 올린 사진을 빼면 지우라는 뜻으로 null을 남긴다', async () => {
  field({ saved: '/media/kong.jpg' })
  expect(wrapper.get('img').attributes('src')).toBe('/media/kong.jpg')
  await wrapper.get('.photo-clear').trigger('click')
  expect(wrapper.props('modelValue')).toBeNull()
  expect(wrapper.find('img').exists()).toBe(false)
})

it('열 수 없는 파일은 받지 않고 이유를 알린 뒤 올려 둔 사진을 그대로 둔다', async () => {
  field({ saved: '/media/kong.jpg' })
  await choose(file('memo.jpg'))
  await wrapper.get('img').trigger('error')
  expect(wrapper.props('modelValue')).toBeUndefined()
  expect(wrapper.get('[role=alert]').text()).toBe(
    '이 사진은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.',
  )
  expect(wrapper.get('img').attributes('src')).toBe('/media/kong.jpg')
  await choose(file('kong.jpg'))
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
})
