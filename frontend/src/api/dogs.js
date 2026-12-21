import { http } from './index'

export const dogsApi = {
  list: () => http.get('/dogs/').then((r) => r.data), // {count, next, previous, results}
  create: (body) => http.post('/dogs/', body).then((r) => r.data),
  update: (id, body) => http.patch(`/dogs/${id}/`, body).then((r) => r.data),
  remove: (id) => http.delete(`/dogs/${id}/`),
}
