// region: size
/** 몸무게(kg)로 크기 구분 — 서버(dogs/models.py의 size_class_of)와 똑같은 규칙이에요 */
export function sizeClass(weightKg) {
  const w = Number(weightKg)
  if (w < 10) return 'small'
  if (w < 25) return 'medium'
  return 'large'
}

export const SIZE_LABEL = { small: '소형견', medium: '중형견', large: '대형견' }
// endregion
