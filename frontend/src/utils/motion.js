// 여러 화면이 함께 쓰는 움직임. 동작 원리는 UI 폴더(AGENTS.md ‘UI 폴더 활용법’)에서 옮겼다.
import { onBeforeUnmount, onMounted, watch } from 'vue'

const matches = (query) => window.matchMedia?.(query).matches
export const motionAllowed = () => !matches('(prefers-reduced-motion: reduce)')
/** main.css의 모션 토큰을 밀리초로 읽는다. */
export function duration(token) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim()
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000) || 0
}
/** 순서대로 놓는 효과의 간격. main.css의 --step과 같다. */
export const STEP = 180

const played = new Set()
/** 새로고침한 뒤 한 번만 재생할 등장 효과인지 알려 준다. */
export function playOnce(name) {
  if (played.has(name)) return false
  played.add(name)
  return motionAllowed()
}

/** TabsSliding: 선택 표시를 고른 칸의 자리와 폭으로 미끄러뜨린다. */
export function useSlidingPill(container, selected, source) {
  let observer, arrival
  let sliding = false
  // 고른 글자가 굵어지면 폭이 달라져 이동 중에도 다시 잰다. 그때는 미끄러짐을 이어 간다.
  function measure(animate = sliding) {
    const root = container.value
    if (!root) return
    // 자리와 폭을 모두 잰 뒤 한꺼번에 쓴다. 중간에 배치를 다시 읽으면 미끄러지지 않고 건너뛴다.
    const target = root.querySelector(selected)
    const { offsetLeft, offsetWidth } = target ?? {}
    sliding = animate
    root.classList.toggle('sliding', animate)
    if (target) root.style.setProperty('--pill-x', offsetLeft + 'px')
    root.style.setProperty('--pill-w', (offsetWidth ?? 0) + 'px')
  }
  onMounted(() => {
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measure())
      observer.observe(container.value)
      for (const child of container.value.children) observer.observe(child)
    }
    document.fonts?.ready.then(() => measure())
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    clearTimeout(arrival)
  })
  watch(
    source,
    () => {
      measure(true)
      clearTimeout(arrival)
      arrival = setTimeout(() => measure(false), duration('--dur-3') + 100)
    },
    { flush: 'post' },
  )
}

/** GenieScroll: 화면에 처음 들어온 줄만 한 번 펼친다. 관찰할 수 없으면 펼친 채로 둔다. */
let lines
export const vUnfold = {
  mounted(el, { value = true }) {
    if (!value || typeof IntersectionObserver === 'undefined' || !motionAllowed()) return
    lines ??= new IntersectionObserver(
      (entries) => {
        // 여러 줄이 한꺼번에 보이면 위에서부터 차례로 펼친다.
        const shown = entries.filter((entry) => entry.isIntersecting)
        shown.forEach(({ target }, order) => {
          target.style.setProperty('--i', order)
          target.classList.add('unfolded')
          lines.unobserve(target)
        })
      },
      { threshold: 0.2 },
    )
    el.classList.add('unfold')
    lines.observe(el)
  },
  unmounted(el) {
    lines?.unobserve(el)
  },
}

/** 되풀이하는 배경 움직임은 화면 밖에 있는 동안 쉬게 한다. 관찰할 수 없으면 그대로 움직인다. */
export const vRest = {
  mounted(el) {
    if (typeof IntersectionObserver === 'undefined') return
    el.seen = new IntersectionObserver((entries) =>
      el.classList.toggle('resting', !entries.at(-1).isIntersecting),
    )
    el.seen.observe(el)
  },
  unmounted(el) {
    el.seen?.disconnect()
  },
}

/** Tilt3D: 사진만 커서 쪽으로 기울이고 빛을 따라 옮긴다. */
const MAX_TILT = 10
// 폭이 넓을수록 가장자리가 크게 움직여 옆 내용을 덮으므로 각도를 줄인다(800px에서 3도).
const tiltFor = (width) => Math.min(MAX_TILT, 2400 / width)
export const vTilt = {
  mounted(el, { value = true }) {
    if (!value) return
    let area
    el.addEventListener('pointerenter', () => {
      if (!matches('(hover: hover) and (pointer: fine)') || !motionAllowed()) return
      area = el.getBoundingClientRect()
      el.classList.add('tilting')
    })
    el.addEventListener('pointermove', ({ clientX, clientY }) => {
      if (!area) return
      const angle = tiltFor(area.width) * 2
      const x = (clientX - area.left) / area.width
      const y = (clientY - area.top) / area.height
      const values = {
        '--tilt-x': (0.5 - y) * angle + 'deg',
        '--tilt-y': (x - 0.5) * angle + 'deg',
        '--glare-x': x * 100 + '%',
        '--glare-y': y * 100 + '%',
      }
      for (const [name, value] of Object.entries(values)) el.style.setProperty(name, value)
    })
    el.addEventListener('pointerleave', () => {
      area = null
      el.classList.remove('tilting')
      for (const name of ['--tilt-x', '--tilt-y', '--glare-x', '--glare-y'])
        el.style.removeProperty(name)
    })
  },
}
