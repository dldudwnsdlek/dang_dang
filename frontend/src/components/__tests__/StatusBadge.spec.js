import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'

import StatusBadge from '../common/StatusBadge.vue'

describe('StatusBadge', () => {
  it.each([
    ['ok', '조건 충족'],
    ['check', '확인 필요'],
    ['no', '조건 불일치'],
  ])('%s → %s (색만이 아니라 글자로도 알려 준다)', (status, label) => {
    expect(mount(StatusBadge, { props: { status } }).text()).toBe(label)
  })

  it('확인하지 못한 시간과 구역을 판정과 함께 알린다', () => {
    const check = { status: 'check', badges: ['시간 미확인', '구역 미확인'] }
    expect(mount(StatusBadge, { props: { status: 'check', check } }).text()).toBe(
      '확인 필요 · 시간·구역 미확인',
    )
  })
})
