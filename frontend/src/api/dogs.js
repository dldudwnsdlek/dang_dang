import { http } from './index'

export const dogsApi = {
  list: () => http.get('/dogs/').then((r) => r.data), // {count, next, previous, results}
  create: (body) => http.post('/dogs/', body).then((r) => r.data),
  update: (id, body) => http.patch(`/dogs/${id}/`, body).then((r) => r.data),
  uploadPhoto: (id, photo) => {
    const body = new FormData()
    body.append('photo', photo, 'photo.jpg')
    return http.patch(`/dogs/${id}/`, body).then((r) => r.data)
  },
  removePhoto: (id) => http.patch(`/dogs/${id}/`, { photo: null }).then((r) => r.data),
  remove: (id) => http.delete(`/dogs/${id}/`),
}
