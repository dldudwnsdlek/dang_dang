from django.conf import settings
from django.db import models


class LlmCallLog(models.Model):
    purpose = models.CharField(max_length=20)
    model = models.CharField(max_length=120)
    input_tokens = models.PositiveIntegerField()
    output_tokens = models.PositiveIntegerField()
    latency_ms = models.PositiveIntegerField()
    ok = models.BooleanField()
    course = models.ForeignKey("courses.Course", on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)


class RehearsalAccount(models.Model):
    """시연 명령으로 생성한 계정만 표시하고 한도 재계산 시점을 기록한다."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True
    )
    reset_at = models.DateTimeField(null=True)
