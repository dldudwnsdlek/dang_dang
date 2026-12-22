/** 예보 값을 화면에 쓰는 말로 바꾼다. */
export function condition(w) {
  if (w.pty) return { 1: '비', 2: '비·눈', 3: '눈', 4: '소나기' }[w.pty] || '강수'
  return { 1: '맑음', 3: '구름 많음', 4: '흐림' }[w.sky] || '기온'
}

/** 서버 추천 규칙(WEATHER_RULES)과 같은 기준: 강수형태, 강수확률 60% 이상, 0℃ 이하 */
export function indoorReason(w) {
  if (w.pty) return condition(w) + ' 예보'
  if (w.pop >= 60) return '강수확률 ' + w.pop + '%'
  if (w.period) return w.high <= 0 ? '최고기온 ' + w.high + '℃' : ''
  if (w.tmp <= 0) return '기온 ' + w.tmp + '℃'
  return ''
}

const hourOf = ({ time }) => Number(time.slice(0, 2))

/** 지금부터 밤까지를 고른 간격으로 뽑는다. 하루가 얼마 남지 않으면 간격이 저절로 좁아진다. */
export function hoursAhead(hours, from, most = 6) {
  const left = hours.filter((h) => hourOf(h) >= from)
  const step = Math.ceil(left.length / most) || 1
  return left
    .filter((_, i) => i % step === 0)
    .map((h) => {
      const hour = hourOf(h)
      return {
        ...h,
        name: hour === from ? '지금' : hour + '시',
        label: condition(h),
        night: hour < 6 || hour >= 18,
        rainy: h.pty > 0 || h.pop >= 60,
      }
    })
}

export function weatherAt(weather, time) {
  if (weather?.periods) {
    const period = time.slice(0, 2) < '12' ? '오전' : '오후'
    return weather.periods.find((p) => p.period === period || p.period === '하루')
  }
  return weather?.hours?.find((h) => h.time.slice(0, 2) === time.slice(0, 2))
}
