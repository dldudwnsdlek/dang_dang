import { expect, it } from 'vitest'
import { condition, hoursAhead, indoorReason } from '../weather'

const clear = { tmp: 4, pop: 10, pty: 0, sky: 1 }
const day = Array.from({ length: 24 }, (_, hour) => ({
  ...clear,
  time: String(hour).padStart(2, '0') + ':00',
}))
const names = (from) => hoursAhead(day, from).map((hour) => hour.name)

it('강수형태를 하늘 상태보다 먼저 알린다', () => {
  expect(condition(clear)).toBe('맑음')
  expect(condition({ ...clear, sky: 3 })).toBe('구름 많음')
  expect(condition({ ...clear, pty: 3 })).toBe('눈')
  expect(condition({ tmp: 1, pop: 0, pty: 0 })).toBe('기온')
})

it.each([
  [{ ...clear, tmp: -1 }, '기온 -1℃'],
  [{ ...clear, tmp: 0 }, '기온 0℃'],
  [{ ...clear, tmp: 1 }, ''],
  [{ ...clear, pop: 60 }, '강수확률 60%'],
  [{ ...clear, pty: 1 }, '비 예보'],
  [{ ...clear, tmp: -3, pty: 3, pop: 80 }, '눈 예보'],
])('실내를 먼저 찾는 이유는 하나만 알린다 %#', (hour, reason) => {
  expect(indoorReason(hour)).toBe(reason)
})

it('지금부터 밤까지를 많아도 여섯 칸으로 나누고 남은 시간이 짧으면 촘촘하게 보여 준다', () => {
  expect(names(9)).toEqual(['지금', '12시', '15시', '18시', '21시'])
  expect(names(0)).toEqual(['지금', '4시', '8시', '12시', '16시', '20시'])
  expect(names(18)).toEqual(['지금', '19시', '20시', '21시', '22시', '23시'])
  expect(names(23)).toEqual(['지금'])
  expect(hoursAhead(day.slice(20), 9).map((hour) => hour.name)).toEqual([
    '20시',
    '21시',
    '22시',
    '23시',
  ])
})

it('비가 오거나 강수확률이 60% 이상인 시각과 밤을 구분한다', () => {
  const hours = hoursAhead(
    [
      { ...clear, time: '17:00' },
      { ...clear, time: '18:00', pop: 60 },
      { ...clear, time: '19:00', pty: 1 },
    ],
    17,
  )
  expect(hours.map(({ rainy }) => rainy)).toEqual([false, true, true])
  expect(hours.map(({ night }) => night)).toEqual([false, true, true])
})
