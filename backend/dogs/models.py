from decimal import Decimal

from django.conf import settings
from django.db import models


# region: size_class
def size_class_of(weight_kg) -> str:
    """몸무게로 크기 구분: 소형 10kg 미만 · 중형 10~25kg 미만 · 대형 25kg 이상 (기획서 부록 A10)"""
    w = Decimal(str(weight_kg))
    if w < 10:
        return "small"
    if w < 25:
        return "medium"
    return "large"


# endregion


# region: dog_model
class Dog(models.Model):
    """후기용 반려견 프로필. 일정 추천에는 쓰지 않아요 (설계 원칙 1)."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="dogs"
    )
    name = models.CharField(max_length=20)
    weight_kg = models.DecimalField(max_digits=4, decimal_places=1)  # 소수 첫째 자리까지
    breed = models.CharField(max_length=40, null=True, blank=True)
    size_class = models.CharField(max_length=10, editable=False)  # 몸무게로 서버가 계산
    profile = models.JSONField(null=True, blank=True)  # 사진 URL·나이·성격·소개

    def save(self, *args, **kwargs):
        self.size_class = size_class_of(self.weight_kg)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name}({self.weight_kg}kg)"


# endregion
