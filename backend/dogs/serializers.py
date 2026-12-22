from decimal import Decimal

from rest_framework import serializers

from common.exceptions import ApiError

from .models import Dog, discard_photo

MAX_PHOTO_BYTES = 3 * 1024 * 1024


def image_suffix(head):
    """확장자나 전송된 형식 이름은 바꿀 수 있어서 파일의 첫 부분으로 판단해요."""
    if head.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return ".webp"
    return None


# region: dog_serializer
class DogSerializer(serializers.ModelSerializer):
    # 범위 검사는 아래 validate_weight_kg에서 우리 오류 코드로 하려고, 칸 자체는 넓게 받아요
    weight_kg = serializers.DecimalField(max_digits=5, decimal_places=1)
    # 올릴 때는 파일, 지울 때는 null, 응답에서는 사진 주소예요
    photo = serializers.FileField(required=False, allow_null=True)

    class Meta:
        model = Dog
        fields = ["id", "name", "weight_kg", "breed", "size_class", "profile", "photo"]
        read_only_fields = ["id", "size_class"]

    def validate_weight_kg(self, value):
        if not (Decimal("0.5") <= value <= Decimal("99.9")):
            raise ApiError("WEIGHT_OUT_OF_RANGE", "몸무게는 0.5~99.9kg 사이로 입력해 주세요.", 400)
        return value

    def validate_photo(self, file):
        if file is None:
            return ""
        if file.size > MAX_PHOTO_BYTES:
            raise serializers.ValidationError("사진은 3MB까지 올릴 수 있어요.")
        suffix = image_suffix(file.read(12))
        file.seek(0)
        if not suffix:
            raise serializers.ValidationError("JPG, PNG, WebP 사진만 올릴 수 있어요.")
        file.name = "photo" + suffix
        return file

    def update(self, dog, values):
        before = dog.photo.name
        dog = super().update(dog, values)
        if before != dog.photo.name:
            discard_photo(before)
        return dog


# endregion
