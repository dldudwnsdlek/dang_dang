const forms = {
  로: ['로', '으로'],
  이: ['가', '이'],
  을: ['를', '을'],
  은: ['는', '은'],
  와: ['와', '과'],
}

export function josa(word, form) {
  const last = word.at(-1) ?? ''
  const syllable = /[0-9]/.test(last) ? '영일이삼사오육칠팔구'[last] : last
  const final = /[가-힣]/.test(syllable) ? (syllable.charCodeAt(0) - 0xac00) % 28 : 0
  // ㄹ 받침은 방향 조사에서만 받침이 없는 것처럼 읽는다.
  const useFinal = final !== 0 && !(form === '로' && final === 8)
  return word + forms[form][useFinal ? 1 : 0]
}
