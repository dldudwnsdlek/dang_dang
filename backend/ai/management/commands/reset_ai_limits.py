from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from ai.models import RehearsalAccount
from courses.services.rehearsal import require_rehearsal


class Command(BaseCommand):
    help = "지정된 시연 계정의 추천 분당 한도와 AI 교체 일일 한도를 현재 시각부터 다시 계산합니다."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)

    def handle(self, email, **options):
        require_rehearsal()
        if email != settings.DEMO_EMAIL or not RehearsalAccount.objects.filter(
            user__email=email, user__is_active=True, user__is_staff=False, user__is_superuser=False
        ).update(reset_at=timezone.now()):
            raise CommandError("prepare_rehearsal로 만든 시연 계정만 지정할 수 있어요.")
        self.stdout.write(
            "시연 계정의 앱 한도를 초기화했어요. 호출 기록, 교체 이력과 GMS 사용량은 유지돼요."
        )
