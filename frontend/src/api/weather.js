import { http } from './index'
export const forecast = (place_id, date) =>
  http.get('/weather/forecast/', { params: { place_id, date } }).then((r) => r.data)
