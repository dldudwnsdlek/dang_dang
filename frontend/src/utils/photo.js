/** 강아지 얼굴에 쓸 사진. 예전에 사진 주소로 적어 둔 프로필도 그대로 보여 준다. */
export const photoOf = (dog) => dog.photo || dog.profile?.photo_url || ''

const MAX_SIDE = 800

/** 올리기 전에 작은 JPG로 다시 그린다. 원본에 든 촬영 위치 같은 정보도 함께 빠진다. */
export async function shrinkPhoto(file) {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const brush = canvas.getContext('2d')
  // JPG에는 투명한 곳이 없어서 흰 바탕을 먼저 칠한다.
  brush.fillStyle = '#fff'
  brush.fillRect(0, 0, canvas.width, canvas.height)
  brush.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const photo = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!photo) throw new Error('사진을 다시 그리지 못했어요.')
  return photo
}
