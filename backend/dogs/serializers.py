from decimal import Decimal

from rest_framework import serializers

from common.exceptions import ApiError

from .models import Dog


# region: dog_serializer
class DogSerializer(serializers.ModelSerializer):
    # 범위 검사는 아래 validate_weight_kg에서 우리 오류 코드로 하려고, 칸 자체는 넓게 받아요
    weight_kg = serializers.DecimalField(max_digits=5, decimal_places=1)

    class Meta:
        model = Dog
        fields = ["id", "name", "weight_kg", "breed", "size_class", "profile"]
        read_only_fields = ["id", "size_class"]

    def validate_weight_kg(self, value):
        if not (Decimal("0.5") <= value <= Decimal("99.9")):
            raise ApiError("WEIGHT_OUT_OF_RANGE", "몸무게는 0.5~99.9kg 사이로 입력해 주세요.", 400)
        return value


# endregion
