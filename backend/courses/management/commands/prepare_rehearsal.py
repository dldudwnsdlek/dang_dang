import os
from getpass import getpass

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from ai.models import RehearsalAccount
from courses.services import rehearsal, saved
from dogs.models import Dog


class Command(BaseCommand):
    help = "시연 DB에 전용 회원, 동행견 두 마리와 지난 코스 한 건을 준비합니다."

    @transaction.atomic
    def handle(self, **options):
        rehearsal.require_rehearsal()
        request_key = f"rehearsal-past-{rehearsal.visit_day(True)}"
        email = settings.DEMO_EMAIL
        user = User.objects.filter(email__iexact=email).first()
        if user:
            if (
                not RehearsalAccount.objects.filter(user=user).exists()
                or not user.is_active
                or user.is_staff
                or user.is_superuser
            ):
                raise CommandError("기존 계정을 시연용으로 사용할 수 없어요.")
            if user.courses.filter(request_key=request_key).exists():
                self.stdout.write("이미 준비한 지난 코스를 유지했어요.")
                return
        else:
            if User.objects.filter(nickname="콩이와보리").exists():
                raise CommandError("시연 닉네임이 이미 사용 중이에요.")
            user = User(email=email, nickname="콩이와보리")
            password = os.getenv("DEMO_PASSWORD") or getpass("시연용 새 비밀번호: ")
            try:
                user.full_clean(exclude=["password"])
                validate_password(password, user)
            except ValidationError as exc:
                raise CommandError(" ".join(exc.messages)) from None
            user.set_password(password)
            user.save()
            RehearsalAccount.objects.create(user=user)
            for name, weight in [("콩이", 5), ("보리", 15)]:
                Dog.objects.create(owner=user, name=name, weight_kg=weight)
        scenario = rehearsal.scenario(past=True)
        if not scenario:
            raise CommandError(
                "시연 공원과 식당, 야외 카페를 찾지 못했어요. fixture와 영업일을 확인해 주세요."
            )
        _, result = scenario
        data = {
            k: result[k]
            for k in (
                "region",
                "tags",
                "area",
                "visit_date",
                "start_time",
                "radius_km",
                "include_unverified",
                "cafe_area",
            )
        }
        data.update(
            title="콩이와 보리의 주말 산책",
            base_place_id=result["base_place"]["id"],
            items=[
                dict(order=i["order"], place_id=i["place"]["id"], time=i["time"], area=i["area"])
                for i in result["items"]
            ],
        )
        course, _ = saved.save(user, data, request_key, weather=result["weather"])
        self.stdout.write(
            f"지난 코스 준비 완료 · {course.visit_date} · {course.radius_km}km · {course.items.count()}곳 · 후기 미작성"
        )
