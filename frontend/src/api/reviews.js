import { http } from './index'
const path = (id) => '/reviews/' + id + '/'
const data = (r) => r.data
export const reviewsApi = {
  list: (params) => http.get('/reviews/', { params }).then(data),
  detail: (id) => http.get(path(id)).then(data),
  create: (body) => http.post('/reviews/', body).then(data),
  update: (id, body) => http.patch(path(id), body).then(data),
  remove: (id) => http.delete(path(id)),
  comments: (id, page) => http.get(path(id) + 'comments/', { params: { page } }).then(data),
  comment: (id, content) => http.post(path(id) + 'comments/', { content }).then(data),
  deleteComment: (id, comment) => http.delete(path(id) + 'comments/' + comment + '/'),
  like: (id, liked) => (liked ? http.delete(path(id) + 'like/') : http.post(path(id) + 'like/')),
  report: (id, reason) => http.post(path(id) + 'reports/', { reason }),
}
