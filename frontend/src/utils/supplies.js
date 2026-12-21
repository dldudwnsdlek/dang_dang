// 장소 규정과 별도로 보여 주는 일반 안내다. codes는 장소 규정 준비물과 겹치면 숨길 항목이다.
export const kindTips = {
  attraction: [
    { text: '물과 휴대용 물그릇' },
    { text: '여분 배변봉투', codes: ['poop_bag'] },
    { text: '산책 뒤 닦을 물티슈' },
  ],
  restaurant: [
    { text: '매너벨트나 기저귀', codes: ['manner_belt', 'diaper'] },
    { text: '발밑에 깔 매트나 담요' },
  ],
  cafe: [{ text: '앉아 쉴 때 깔 매트나 담요' }, { text: '조용히 기다릴 간식·장난감' }],
}

export const sizeTips = {
  small: [
    { text: '안고 있을 때 쓸 이동장이나 슬링', codes: ['carrier'] },
    { text: '체온을 지킬 얇은 담요' },
  ],
  medium: [{ text: '짧게 잡을 수 있는 리드줄', codes: ['leash'] }, { text: '물과 물그릇' }],
  large: [
    { text: '짧게 잡을 수 있는 리드줄', codes: ['leash'] },
    { text: '넉넉한 물과 큰 물그릇' },
    { text: '넓게 펼칠 휴대용 매트' },
  ],
}

/** 장소 규정 준비물 코드와 겹치지 않는 안내 문구만 남긴다. */
export function tipsWithout(tips = [], codes = new Set()) {
  return tips.filter((tip) => !tip.codes?.some((code) => codes.has(code))).map((tip) => tip.text)
}
