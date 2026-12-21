import { describe, it, expect } from 'vitest'

import { SIZE_LABEL, sizeClass } from '../size'

describe('크기 구분 (서버와 같은 규칙)', () => {
  it.each([
    [0.5, 'small'],
    [9.9, 'small'],
    [10, 'medium'],
    [24.9, 'medium'],
    [25, 'large'],
    [99.9, 'large'],
    ['15.0', 'medium'], // 서버는 몸무게를 글자로 보내요
  ])('%s kg → %s', (kg, expected) => {
    expect(sizeClass(kg)).toBe(expected)
  })

  it('한글 이름표', () => {
    expect(SIZE_LABEL.medium).toBe('중형견')
  })
})
