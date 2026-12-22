import { http } from './index'
const data = (r) => r.data
const board = (base) => ({
  list: (params) => http.get(base, { params }).then(data),
  detail: (id) => http.get(base + id + '/').then(data),
  create: (body) => http.post(base, body).then(data),
  remove: (id) => http.delete(base + id + '/'),
})
const POSTS = '/community/courses/'
const PICKS = '/community/recommended-courses/'

/** 바로 담는 코스: 보호자가 다녀와서 공개한 코스 */
export const coursePostsApi = {
  ...board(POSTS),
  /**
   * 같은 순서와 시각으로 내 코스에 담는다. 고른 날의 영업과 동반 조건은 서버가 다시 확인한다.
   * 같은 날짜로 이미 담아 두었으면 새로 만들지 않고 그 코스를 돌려준다(created: false).
   */
  copy: (id, visit_date) =>
    http
      .post(POSTS + id + '/copy/', { visit_date })
      .then((r) => ({ ...r.data, created: r.status === 201 })),
}
/** 보호자들의 추천 코스: 함께 가 본 곳을 골라 엮은 코스 */
export const recommendedApi = {
  ...board(PICKS),
  update: (id, body) => http.patch(PICKS + id + '/', body).then(data),
  favorite: (id, on) => http[on ? 'post' : 'delete'](PICKS + id + '/favorite/'),
}
