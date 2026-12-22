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
  team_csv: '팀 수집 자료',
  mfds_seoul: '식품안전나라·서울시',
  mfds_local: '식품안전나라·행정안전부',
  kto: '한국관광공사',
}
export const districts = {
  서울: '강남 강동 강북 강서 관악 광진 구로 금천 노원 도봉 동대문 동작 마포 서대문 서초 성동 성북 송파 양천 영등포 용산 은평 종로 중 중랑'
    .split(' ')
    .map((name) => name + '구'),
  경기: '가평군 고양시 과천시 광명시 광주시 구리시 군포시 김포시 남양주시 동두천시 부천시 성남시 수원시 시흥시 안산시 안성시 안양시 양주시 양평군 여주시 연천군 오산시 용인시 의왕시 의정부시 이천시 파주시 평택시 포천시 하남시 화성시'.split(
    ' ',
  ),
  인천: '강화군 검단구 계양구 남동구 미추홀구 부평구 서해구 연수구 영종구 옹진군 제물포구 동구 서구 중구'.split(
    ' ',
  ),
}
export function regionForPlace({ sido, sigungu }) {
  const district = sigungu?.split(' ')[0]
  return districts[sido]?.includes(district) ? `${sido} ${district}` : sido
}
/** 시·도나 수도권 전체를 고른 지역은 고른 범위를 함께 적는다. */
export const regionLabel = (region = '') =>
  region && !region.includes(' ') ? region + ' 전체' : region
export const distance = (m) => (m < 1000 ? m + 'm' : (m / 1000).toFixed(1) + 'km')
export function readSession(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key))
  } catch {
    return null
  }
}
