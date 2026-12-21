import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, it, expect, vi } from 'vitest'
import KakaoMap from '@/components/map/KakaoMap.vue'

afterEach(() => vi.unstubAllGlobals())

it('일정 지도에서 마커와 행의 선택을 동기화하고 연결선과 구간 거리를 함께 갱신한다', async () => {
  const overlays = [],
    lines = []
  const center = vi.fn()
  class Overlay {
    constructor(options) {
      Object.assign(this, options)
      overlays.push(this)
    }
    setMap(map) {
      this.map = map
    }
    setZIndex(value) {
      this.zIndex = value
    }
  }
  class Line {
    constructor(options) {
      Object.assign(this, options)
      lines.push(this)
    }
    setMap(map) {
      this.map = map
    }
  }
  let scale = 1
  const event = { addListener: vi.fn(), removeListener: vi.fn() }
  const maps = {
    event,
    Map: class {
      getProjection() {
        return {
          containerPointFromCoords: (point) => ({
            x: (point.lng - 127) * 1000 * scale,
            y: (point.lat - 37) * 1000 * scale,
          }),
        }
      }
      setBounds() {}
      setCenter(p) {
        center(p)
      }
      getBounds() {
        return { contain: () => false }
      }
    },
    LatLng: class {
      constructor(lat, lng) {
        Object.assign(this, { lat, lng })
      }
    },
    LatLngBounds: class {
      extend() {}
    },
    CustomOverlay: Overlay,
    Polyline: Line,
  }
  vi.stubGlobal('kakao', { maps })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const markers = [
    { id: 3, name: '공원', lat: 37.52, lng: 127.02, order: 1 },
    { id: 8, name: '카페', lat: 37.523, lng: 127.024, order: 3, leg_m: 485 },
  ]
  const wrapper = mount(KakaoMap, { props: { markers, course: true } })
  await flushPromises()
  const pins = overlays.filter((x) => x.content.tagName === 'BUTTON')
  expect(pins.map((p) => p.content.textContent)).toEqual(['1', '3'])
  expect(pins.map((p) => p.content.dataset.side)).toEqual(['left', 'right'])
  scale = 20
  const [, type, layout] = event.addListener.mock.calls[0]
  expect(type).toBe('idle')
  layout()
  expect(pins.every((p) => !p.content.dataset.side)).toBe(true)
  pins[1].content.click()
  expect(wrapper.emitted('select')).toEqual([[8]])
  await wrapper.setProps({ selected: 8 })
  expect(pins[1].content.getAttribute('aria-pressed')).toBe('true')
  expect(center).toHaveBeenCalledWith(pins[1].position)
  expect(lines[0].path).toHaveLength(2)
  expect(overlays).toHaveLength(2)
  expect(wrapper.get('.map-distance').text()).toContain('1 → 3')
  expect(wrapper.get('.map-distance').text()).toContain('485m')
  expect(wrapper.find('.map-canvas .map-distance').exists()).toBe(false)
  await wrapper.setProps({ markers: [markers[0], { ...markers[1], id: 9, leg_m: 1200 }] })
  expect(wrapper.get('.map-distance').text()).toContain('1.2km')
  expect(overlays).toHaveLength(3)
  expect(pins[0].map).not.toBeNull()
  const lunch = { id: 5, name: '식당', lat: 37.522, lng: 127.022, order: 2, leg_m: 250 }
  await wrapper.setProps({ markers: [markers[0], lunch, markers[1]] })
  const firstLeg = lines.at(-2)
  const lastLeg = lines.at(-1)
  expect(firstLeg.path[0]).toBe(pins[0].position)
  await wrapper.setProps({ markers: [markers[0], lunch, { ...markers[1], id: 10 }] })
  expect(firstLeg.map).not.toBeNull()
  expect(lastLeg.map).toBeNull()
  expect(overlays).toHaveLength(6)
  const cafeLeg = lines.at(-1)
  await wrapper.setProps({ markers: [markers[0], { ...lunch, id: 11 }, { ...markers[1], id: 10 }] })
  expect(firstLeg.map).toBeNull()
  expect(cafeLeg.map).toBeNull()
  expect(overlays).toHaveLength(7)
  expect(lines.filter((line) => line.map)).toHaveLength(2)
  await wrapper.setProps({ markers: [markers[0]] })
  expect(wrapper.find('.map-distance').exists()).toBe(false)
  expect(lines[0].map).toBeNull()
  expect(pins[1].map).toBeNull()
  wrapper.unmount()
  expect(event.removeListener).toHaveBeenCalledWith(expect.anything(), 'idle', layout)
})

it('SDK 로드 오류 시 목록으로 선택할 수 있고 다시 연결을 시도한다', async () => {
  vi.stubEnv('VITE_KAKAO_JS_KEY', 'test')
  const markers = [{ id: 10, name: '공원', lat: 37.5, lng: 127 }]
  const wrapper = mount(KakaoMap, { props: { markers } })
  const sdk = () => document.querySelector('script[src*="dapi.kakao.com"]')
  try {
    sdk().dispatchEvent(new Event('error'))
    await flushPromises()
    expect(sdk()).toBeNull()
    await wrapper.get('.map-index button').trigger('click')
    expect(wrapper.emitted('select')).toEqual([[10]])
    await wrapper.get('.retry-sdk').trigger('click')
    expect(sdk()).not.toBeNull()
    sdk().dispatchEvent(new Event('error'))
    await flushPromises()
    expect(wrapper.find('.retry-sdk').exists()).toBe(true)
  } finally {
    wrapper.unmount()
    vi.unstubAllEnvs()
    sdk()?.remove()
  }
})
