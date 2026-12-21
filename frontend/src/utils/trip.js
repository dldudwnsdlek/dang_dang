const seoulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
export const today = () => seoulDate.format(new Date())
export function initialTripDate(now = new Date()) {
  const day = seoulDate.format(now)
  const departure = Date.parse(day + 'T10:00:00+09:00')
  return now.getTime() < departure + 60000 ? day : seoulDate.format(departure + 86400000)
}
export const areas = { any: '상관없음', indoor: '실내', outdoor: '야외', both: '실내·야외' }
export const kinds = { attraction: '여행지', restaurant: '식당', cafe: '카페' }
export const sources = {
  demo: '가상 연습 장소',
  kcisa: '한국문화정보원',
  team: '팀 확인',
  mfds_seoul: '식품안전나라·서울시',
  kto: '한국관광공사',
}
export const districts =
  '강남 강동 강북 강서 관악 광진 구로 금천 노원 도봉 동대문 동작 마포 서대문 서초 성동 성북 송파 양천 영등포 용산 은평 종로 중 중랑'
    .split(' ')
    .map((name) => name + '구')
export const distance = (m) => (m < 1000 ? m + 'm' : (m / 1000).toFixed(1) + 'km')
export function readSession(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key))
  } catch {
    return null
  }
}
