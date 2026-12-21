import { describe, it, expect } from 'vitest'

import { messageOf, safeNext } from '../errors'

describe('오류 문구', () => {
  it('code에 맞는 문구를 고른다', () => {
    const err = { response: { data: { code: 'WEIGHT_OUT_OF_RANGE', message: '서버 문구' } } }
    expect(messageOf(err)).toContain('0.5~99.9kg')
  })
  it('모르는 code면 서버가 준 message를 쓴다', () => {
    expect(messageOf({ response: { data: { code: 'NEW_CODE', message: '새 문구' } } })).toBe(
      '새 문구',
    )
  })
  it('서버 응답 자체가 없으면(네트워크 오류) 기본 문구', () => {
    expect(messageOf(new Error('Network Error'))).toBe('잠시 뒤에 다시 시도해 주세요.')
  })
})

describe('로그인 뒤 돌아갈 주소', () => {
  it.each([
    ['/dogs', '/dogs'],
    ['/courses/new?x=1', '/courses/new?x=1'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    [undefined, '/'],
    [['/a', '/b'], '/'],
  ])('%j → %j', (input, expected) => {
    expect(safeNext(input)).toBe(expected)
  })
})
