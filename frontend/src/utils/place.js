import { areas, kinds, sources } from '@/utils/trip'

/** 한눈에 고르는 분류. 여행지는 산책과 문화로 나누고 식당과 카페는 종류를 그대로 쓴다. */
export function category({ kind, tags = [] }) {
  if (kind !== 'attraction') return kinds[kind]
  return tags.includes('문화') && !tags.includes('산책') ? '문화' : '산책'
}

export const locationOf = ({ sido, sigungu }) => [sido, sigungu].filter(Boolean).join(' ')

/** 지도에 순서 번호와 구간 거리를 그릴 때 쓰는 값 */
export const markersOf = (items = []) =>
  items.map(({ place, order, leg_m }) => ({ ...place, order, leg_m }))

const verdicts = { ok: '조건 충족', check: '확인 필요', no: '조건 불일치' }
const UNKNOWN = ' 미확인'

/** 판정과 확인하지 못한 항목을 배지 하나로 묶는다. 예: 확인 필요 · 시간·구역 미확인 */
export function badgeText(status, badges = []) {
  const items = badges.map((badge) => badge.replace(UNKNOWN, ''))
  return verdicts[status] + (items.length ? ` · ${items.join('·')}${UNKNOWN}` : '')
}

/** 자료에 적힌 동반 구역. 배지가 이미 구역 미확인을 알리면 되풀이하지 않는다. */
export function areaText(place, check) {
  const known = place.area_note || areas[place.area]
  if (known) return known
  return check?.badges?.includes('구역' + UNKNOWN) ? '' : '구역' + UNKNOWN
}

const listed = ['mfds_seoul', 'mfds_local']
/** 출처와 날짜. 좁은 칸에서 날짜가 중간에 끊기지 않도록 둘로 나눠 준다. */
export function sourceParts(place) {
  const checked = place.verified_at
    ? '팀 확인'
    : listed.includes(place.source)
      ? '목록 대조'
      : '자료 작성'
  const date = place.verified_at || place.source_written_at || '날짜 미상'
  return [sources[place.source] || place.source, `${checked} ${date}`]
}
