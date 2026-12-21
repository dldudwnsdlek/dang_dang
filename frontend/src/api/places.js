import { http } from './index'
const get = (path, params) => http.get('/places/' + path, { params }).then((r) => r.data)
export const placesApi = {
  list: (params) => get('', params),
  detail: (id, params) => get(id + '/', params),
  inquiry: (id, params) => get(id + '/inquiry/', params),
  nearby: (id, params) => get(id + '/nearby/', params),
  top: (params) => get('recommendations/', params),
}
