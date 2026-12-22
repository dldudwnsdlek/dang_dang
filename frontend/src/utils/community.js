import { describeDate } from '@/utils/date'
import { locationOf } from '@/utils/place'
import { kinds, today } from '@/utils/trip'

/** 커뮤니티에서 ‘모두 보기’로 여는 세 목록 */
export const boards = {
  '/community/courses': '바로 담는 코스',
  '/community/recommended': '보호자들의 추천 코스',
  '/community/reviews': '장소 후기',
}

/** 코스가 시작하는 동네와 들르는 곳의 수. 예: 경기 파주시 · 3곳 */
export const courseArea = ({ items }) => `${locationOf(items[0].place)} · ${items.length}곳`

/** 카드에 쓰는 짧은 방문일. 올해가 아니면 연도를 붙인다. 예: 12.13 다녀옴 */
export function visitedOn(iso) {
  const { year, month, day } = describeDate(iso)
  return `${today().startsWith(String(year)) ? '' : year + '.'}${month}.${day} 다녀옴`
}

/** 다녀온 내 코스를 공개하는 양식. 이미 공개했으면 그 글로 간다. */
export const postLink = ({ id, post_id }) => '/community/courses/' + (post_id ?? 'new?course=' + id)

/** 내 코스 목록의 장소에는 이름만 있다. 종류는 방문 순서로 정해져 있다(1 여행지 · 2 식당 · 3 카페). */
export const placeAt = ({ order, place }) => ({ ...place, kind: Object.keys(kinds)[order - 1] })
