from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.core.files.storage import default_storage
from django.db import models, transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver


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


def photo_path(dog, filename):
    """올린 파일의 이름은 남기지 않아요. 확장자는 serializer가 파일 내용을 보고 정해요."""
    return f"dogs/{uuid4().hex}{Path(filename).suffix}"


def discard_photo(name):
    """저장이 확정된 뒤에 지워요. 도중에 실패해 되돌아가면 사진도 그대로 남아요."""
    if name:
        transaction.on_commit(lambda: default_storage.delete(name))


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
    profile = models.JSONField(null=True, blank=True)  # 나이·성격·소개, 예전에 적은 사진 주소
    photo = models.FileField(upload_to=photo_path, blank=True)  # 비어 있으면 크기별 아이콘

    def save(self, *args, **kwargs):
        self.size_class = size_class_of(self.weight_kg)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name}({self.weight_kg}kg)"


@receiver(post_delete, sender=Dog)
def delete_photo_with_dog(sender, instance, **kwargs):
    discard_photo(instance.photo.name)


# endregion
