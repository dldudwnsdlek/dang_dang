import { expect, it } from 'vitest'
import { areaText, badgeText, category, locationOf, sourceParts } from '@/utils/place'
import { regionLabel } from '@/utils/trip'

it('장소를 산책·문화·식당·카페 가운데 하나로 부르고 위치는 빈 칸 없이 잇는다', () => {
  expect(category({ kind: 'attraction', tags: ['산책', '문화'] })).toBe('산책')
  expect(category({ kind: 'attraction', tags: ['문화', '실내'] })).toBe('문화')
  expect(category({ kind: 'attraction', tags: ['자연'] })).toBe('산책')
  expect(category({ kind: 'attraction' })).toBe('산책')
  expect(category({ kind: 'restaurant', tags: ['문화'] })).toBe('식당')
  expect(category({ kind: 'cafe', tags: [] })).toBe('카페')
  expect(locationOf({ sido: '경기', sigungu: '파주시' })).toBe('경기 파주시')
  expect(locationOf({ sido: '인천', sigungu: '' })).toBe('인천')
})

it('배지는 판정 뒤에 확인하지 못한 항목을 한 번만 묶어 쓴다', () => {
  expect(badgeText('ok')).toBe('조건 충족')
  expect(badgeText('no', [])).toBe('조건 불일치')
  expect(badgeText('check', ['구역 미확인'])).toBe('확인 필요 · 구역 미확인')
  expect(badgeText('check', ['시간 미확인', '구역 미확인'])).toBe('확인 필요 · 시간·구역 미확인')
})

it('배지가 구역 미확인을 알리면 이유 줄에서 되풀이하지 않는다', () => {
  expect(areaText({ area: null }, { badges: ['구역 미확인'] })).toBe('')
  expect(areaText({ area: null }, { badges: [] })).toBe('구역 미확인')
  expect(areaText({ area: 'both' }, { badges: ['시간 미확인'] })).toBe('실내·야외')
  expect(areaText({ area: 'both', area_note: '실내(3층)' })).toBe('실내(3층)')
})

it('출처와 함께 팀 확인일, 목록 대조일, 자료 작성일을 구분한다', () => {
  const written = { source: 'kcisa', source_written_at: '2025-03-24' }
  expect(sourceParts(written)).toEqual(['한국문화정보원', '자료 작성 2025-03-24'])
  expect(sourceParts({ ...written, verified_at: '2026-12-21' })).toEqual([
    '한국문화정보원',
    '팀 확인 2026-12-21',
  ])
  expect(sourceParts({ source: 'mfds_local', source_written_at: '2026-12-01' })).toEqual([
    '식품안전나라·행정안전부',
    '목록 대조 2026-12-01',
  ])
  expect(sourceParts({ source: '새 출처' })).toEqual(['새 출처', '자료 작성 날짜 미상'])
})

it('시·도나 수도권을 통째로 고른 지역에는 전체를 붙인다', () => {
  expect(regionLabel('수도권')).toBe('수도권 전체')
  expect(regionLabel('서울')).toBe('서울 전체')
  expect(regionLabel('경기 수원시')).toBe('경기 수원시')
  expect(regionLabel(undefined)).toBe('')
})
