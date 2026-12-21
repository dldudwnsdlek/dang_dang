import { http } from './index'
const path = (id) => '/courses/' + id + '/'
const versionHeader = (version) => (version ? { headers: { 'If-Match': version } } : {})
export const coursesApi = {
  recommend: (body) => http.post('/courses/recommendations/', body).then((r) => r.data),
  save: (body, key) => http.post('/courses/', body, { headers: { 'Idempotency-Key': key } }),
  list: (params) => http.get('/courses/', { params }).then((r) => r.data),
  detail: (id) => http.get(path(id)).then((r) => r.data),
  rename: (id, title) => http.patch(path(id), { title }).then((r) => r.data),
  remove: (id) => http.delete(path(id)),
  alternatives: (id, order, area, radius_km) =>
    http
      .get(path(id) + 'items/' + order + '/alternatives/', { params: { area, radius_km } })
      .then((r) => r.data.results),
  share: (id) => http.post(path(id) + 'share/').then((r) => r.data),
  revoke: (id) => http.delete(path(id) + 'share/'),
  shared: (token) => http.get('/shared/' + encodeURIComponent(token) + '/').then((r) => r.data),
  changeDemo: (id, rain) => http.post(path(id) + 'demo-weather/', { rain }).then((r) => r.data),
  aiEdit: (id, message, version) =>
    http.post(path(id) + 'ai-edits/', { message }, versionHeader(version)).then((r) => r.data),
  replace: (id, order, body, version) =>
    http.put(path(id) + 'items/' + order + '/', body, versionHeader(version)).then((r) => r.data),
}
