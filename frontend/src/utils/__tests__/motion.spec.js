import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h, nextTick, ref, withDirectives } from 'vue'
import { motionAllowed, playOnce, useSlidingPill, vTilt, vUnfold } from '@/utils/motion'

afterEach(() => vi.unstubAllGlobals())
const prefers = (matching) =>
  vi.stubGlobal('matchMedia', (query) => ({ matches: matching.some((m) => query.includes(m)) }))
const box = (directive, value) =>
  mount({ render: () => withDirectives(h('div'), [[directive, value]]) })

it('모션 감소 설정에서는 움직임을 끈다', () => {
  prefers(['reduce'])
  expect(motionAllowed()).toBe(false)
  prefers([])
  expect(motionAllowed()).toBe(true)
})

it('목록 줄은 처음 보일 때 한 번만 펼치고 다시 접지 않는다', async () => {
  prefers([])
  let seen
  const observe = vi.fn(),
    unobserve = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        seen = callback
        Object.assign(this, { observe, unobserve, disconnect: vi.fn() })
      }
    },
  )
  const wrapper = box(vUnfold)
  expect(wrapper.classes()).toContain('unfold')
  expect(wrapper.classes()).not.toContain('unfolded')
  seen([{ isIntersecting: false, target: wrapper.element }])
  expect(wrapper.classes()).not.toContain('unfolded')
  seen([{ isIntersecting: true, target: wrapper.element }])
  expect(wrapper.classes()).toContain('unfolded')
  expect(unobserve).toHaveBeenCalledWith(wrapper.element)
})

it('모션 감소 설정이나 관찰 기능이 없는 브라우저에서는 줄을 처음부터 펼쳐 둔다', () => {
  prefers([])
  vi.stubGlobal('IntersectionObserver', undefined)
  expect(box(vUnfold).classes()).not.toContain('unfold')
  prefers(['reduce'])
  vi.stubGlobal('IntersectionObserver', class {})
  expect(box(vUnfold).classes()).not.toContain('unfold')
})

it('사진은 마우스를 쓰는 환경에서만 커서 쪽으로 기울고 벗어나면 돌아온다', async () => {
  prefers(['hover: hover'])
  const wrapper = box(vTilt, true)
  vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 100,
    height: 100,
  })
  await wrapper.trigger('pointerenter')
  wrapper.element.dispatchEvent(new MouseEvent('pointermove', { clientX: 100, clientY: 50 }))
  expect(wrapper.classes()).toContain('tilting')
  expect(wrapper.element.style.getPropertyValue('--tilt-y')).toBe('10deg')
  expect(wrapper.element.style.getPropertyValue('--tilt-x')).toBe('0deg')
  await wrapper.trigger('pointerleave')
  expect(wrapper.classes()).not.toContain('tilting')
  expect(wrapper.element.style.getPropertyValue('--tilt-y')).toBe('')
  prefers([])
  const touch = box(vTilt, true)
  await touch.trigger('pointerenter')
  expect(touch.classes()).not.toContain('tilting')
})

it('선택 표시는 고른 칸의 자리와 폭을 재고 고를 때만 미끄러진다', async () => {
  const observed = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(el) {
        observed.push(el)
      }
      disconnect() {}
    },
  )
  const current = ref(1)
  const wrapper = mount({
    setup() {
      const list = ref(null)
      useSlidingPill(list, '.on', current)
      return () =>
        h(
          'div',
          { ref: list },
          [1, 2, 3].map((n) =>
            h('button', {
              class: { on: n === current.value },
              ref: (el) =>
                el &&
                Object.defineProperties(el, {
                  offsetLeft: { value: n * 50, configurable: true },
                  offsetWidth: { value: 40 + n, configurable: true },
                }),
            }),
          ),
        )
    },
  })
  const style = wrapper.element.style
  expect([style.getPropertyValue('--pill-x'), style.getPropertyValue('--pill-w')]).toEqual([
    '50px',
    '41px',
  ])
  expect(wrapper.classes()).not.toContain('sliding')
  expect(observed).toHaveLength(4)
  current.value = 3
  await nextTick()
  expect([style.getPropertyValue('--pill-x'), style.getPropertyValue('--pill-w')]).toEqual([
    '150px',
    '43px',
  ])
  expect(wrapper.classes()).toContain('sliding')
  current.value = 9
  await nextTick()
  // 고른 칸이 없으면 있던 자리에서 접는다.
  expect(style.getPropertyValue('--pill-w')).toBe('0px')
  expect(style.getPropertyValue('--pill-x')).toBe('150px')
})

it('선택 표시는 자리와 폭을 모두 잰 뒤에 옮겨 중간에 멈추거나 건너뛰지 않는다', async () => {
  const chosen = ref(0)
  const bar = ref(null)
  const wrapper = mount({
    setup() {
      useSlidingPill(bar, '.on', chosen)
      return () =>
        h(
          'div',
          { ref: bar },
          [0, 1].map((n) => h('b', { class: { on: chosen.value === n } })),
        )
    },
  })
  const root = wrapper.element
  const seen = []
  for (const [name, value] of [
    ['offsetLeft', 80],
    ['offsetWidth', 40],
  ])
    Object.defineProperty(root.children[1], name, {
      get() {
        seen.push(root.style.getPropertyValue('--pill-x') + root.className)
        return value
      },
    })
  chosen.value = 1
  await nextTick()
  // 값을 쓴 뒤에 다시 재면 브라우저가 그 자리에서 배치를 확정해 미끄러지지 않는다.
  expect(seen).toEqual(['0px', '0px'])
  expect(root.style.getPropertyValue('--pill-x')).toBe('80px')
  expect(root.style.getPropertyValue('--pill-w')).toBe('40px')
})

it('미끄러지는 동안 글자 폭이 바뀌어 다시 재도 멈추지 않고, 도착한 뒤에는 바로 맞춘다', async () => {
  vi.useFakeTimers()
  let resized
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        resized = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  const chosen = ref(0)
  const wrapper = mount({
    setup() {
      const bar = ref(null)
      useSlidingPill(bar, '.on', chosen)
      return () => h('div', { ref: bar })
    },
  })
  chosen.value = 1
  await nextTick()
  resized()
  await nextTick()
  expect(wrapper.classes()).toContain('sliding')
  vi.runAllTimers()
  await nextTick()
  expect(wrapper.classes()).not.toContain('sliding')
  resized()
  await nextTick()
  expect(wrapper.classes()).not.toContain('sliding')
  vi.useRealTimers()
})

it('등장 효과는 새로고침한 뒤 한 번만 재생하고 모션 감소 설정에서는 재생하지 않는다', () => {
  prefers([])
  expect(playOnce('title')).toBe(true)
  expect(playOnce('title')).toBe(false)
  prefers(['reduce'])
  expect(playOnce('list')).toBe(false)
})

it('함께 보이기 시작한 줄은 위에서부터 차례로 펼치고, 펼치지 않는 줄은 그대로 둔다', () => {
  prefers([])
  let seen
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        seen = callback
        Object.assign(this, { observe() {}, unobserve() {} })
      }
    },
  )
  // 관찰자는 처음 한 번만 만들어 함께 쓰므로 새 모듈에서 다시 만든다.
  vi.resetModules()
  return import('@/utils/motion').then(({ vUnfold }) => {
    const [above, below] = [box(vUnfold), box(vUnfold)]
    seen([above, below].map(({ element }) => ({ isIntersecting: true, target: element })))
    expect([above, below].map(({ element }) => element.style.getPropertyValue('--i'))).toEqual([
      '0',
      '1',
    ])
    expect(box(vUnfold, false).classes()).not.toContain('unfold')
  })
})

it('폭이 넓은 사진은 옆 내용을 덮지 않게 조금만 기운다', async () => {
  prefers(['hover: hover'])
  const wrapper = box(vTilt, true)
  vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 800,
    height: 340,
  })
  await wrapper.trigger('pointerenter')
  wrapper.element.dispatchEvent(new MouseEvent('pointermove', { clientX: 800, clientY: 170 }))
  expect(wrapper.element.style.getPropertyValue('--tilt-y')).toBe('3deg')
})
