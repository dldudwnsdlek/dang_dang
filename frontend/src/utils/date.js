import { today } from '@/utils/trip'

const DAY = 86400000
const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const seoul = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
// 한국 시각 정오로 계산하면 UTC 날짜와 요일이 서울 날짜와 같다.
const noon = (iso) => Date.parse(iso + 'T12:00:00+09:00')

const seoulClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  hourCycle: 'h23',
})
/** 지금 서울이 몇 시인지. 기기의 시간대와 상관없다. */
export const seoulHour = () => Number(seoulClock.format(new Date()))

export const isDate = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')
export const addDays = (iso, days) => seoul.format(noon(iso) + days * DAY)

export function describeDate(iso, from = today()) {
  const at = new Date(noon(iso))
  return {
    iso,
    year: at.getUTCFullYear(),
    month: at.getUTCMonth() + 1,
    day: at.getUTCDate(),
    weekday: weekdays[at.getUTCDay()],
    offset: Math.round((noon(iso) - noon(from)) / DAY),
  }
}

export const dayLabel = ({ month, day, weekday }) => `${month}월 ${day}일 ${weekday}요일`

/** 화면에 보이는 날짜. 자료 작성일과 API 값은 이 형식으로 바꾸지 않는다. */
export function longDate(iso) {
  if (!isDate(iso)) return iso ?? ''
  const date = describeDate(iso)
  const year = today().startsWith(String(date.year)) ? '' : `${date.year}년 `
  return year + dayLabel(date)
}

/** 예보 발표 시각. 시연용 예보처럼 시각만 있으면 시각만 쓴다. */
export function issuedAt(base) {
  if (!base) return ''
  const [date, time] = base.split(/[ T]/)
  return (time ? `${longDate(date)} ${time.slice(0, 5)}` : date) + ' 발표'
}
