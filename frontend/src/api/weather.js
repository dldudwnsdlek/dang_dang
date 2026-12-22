import { http } from './index'
const get = (params) => http.get('/weather/forecast/', { params }).then((r) => r.data)
export const forecast = (place_id, date) => get({ place_id, date })
/** 서울·인천·경기 가운데 한 지역의 하루 예보 */
export const regionForecast = (region, date) => get({ region, date })
