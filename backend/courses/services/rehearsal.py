"""시연 조건만 준비한다. 장소, 구역 및 코스는 일반 추천과 동일하게 검증한다."""

from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management.base import CommandError
from django.db import connection
from django.utils import timezone
from rest_framework.throttling import ScopedRateThrottle

from ai.models import RehearsalAccount
from common.exceptions import ApiError
from places.models import Place
from places.services.checker import usable
from weather.service import demo_enabled

PARKS = ("양재천근린공원", "매헌시민의숲")
REQUEST = "강아지와 산책하고 점심을 먹은 뒤 야외 테라스가 있는 카페에 가고 싶어."


def visit_day(past):
    today = timezone.localdate()
    if past:
        previous_sunday = today - timedelta(days=today.weekday() + 1)
        return (
            date(2026, 12, 20)
            if date(2026, 12, 20) < today <= date(2026, 12, 26)
            else previous_sunday
        )
    return (
        date(2026, 12, 26)
        if today <= date(2026, 12, 26)
        else today + timedelta(days=(5 - today.weekday()) % 7)
    )


def scenario(past=False, *, indoor_practice=False):
    from . import planning

    if not demo_enabled():
        return None
    parks = Place.objects.filter(is_active=True, sido="서울", kind="attraction").order_by("pk")
    message = REQUEST
    if indoor_practice:
        # 구역 미지정 코스에서 다른 실내 카페로 바꾸는 별도 연습이다.
        # 최초 야외 전용 카페를 요구하는 정식 시연과 구별한다.
        message = "강아지와 산책하고 점심을 먹은 뒤 카페에 가고 싶어."
        cafes = list(
            planning.course_places("서울").filter(kind="cafe", policy__area__in=["indoor", "both"])
        )
        if not cafes:
            return None
        parks = list(parks)
    else:
        parks = sorted(parks.filter(name__in=PARKS), key=lambda p: PARKS.index(p.name))
    day = visit_day(past)
    for radius in settings.RECO_RULES["radii"]:
        for park in parks:
            form = dict(
                region=f"서울 {park.sigungu}",
                visit_date=day,
                start_time="10:00",
                tags=["산책"],
                area="any",
                message=message,
                include_unverified=True,
                radius_km=radius,
            )
            if indoor_practice:
                cond = planning.slot_condition(form, 3, park, "indoor")
                alternatives = {
                    p.pk
                    for p in cafes
                    if planning.distance(park, p) <= radius
                    and usable(planning.score(p, cond).result, True)
                }
                if not alternatives:
                    continue
            try:
                result = planning.recommend(
                    planning.conditions(dict(**form, base_place_id=park.id))
                )
            except ApiError:
                continue
            if len(result["items"]) == 3:
                cafe = result["items"][2]["place"]
                if indoor_practice and (
                    cafe["area"] in ("indoor", "both") or not alternatives - {cafe["id"]}
                ):
                    continue
                return (
                    dict(
                        form=form,
                        base={**result["base_place"], "check": result["items"][0]["check"]},
                    ),
                    result,
                )
    return None


def require_rehearsal():
    if (
        not demo_enabled()
        or Path(connection.settings_dict["NAME"]).resolve()
        == (settings.BASE_DIR / "db.sqlite3").resolve()
    ):
        raise CommandError("별도 시연 DB를 지정하고 DJANGO_DEBUG와 DEMO_WEATHER를 켜 주세요.")


def reset_time(user_id):
    if user_id and demo_enabled():
        return (
            RehearsalAccount.objects.filter(user_id=user_id, user__email=settings.DEMO_EMAIL)
            .values_list("reset_at", flat=True)
            .first()
        )


class RecommendationThrottle(ScopedRateThrottle):
    def get_cache_key(self, request, view):
        key = super().get_cache_key(request, view)
        reset = reset_time(request.user.pk)
        return f"{key}:{reset.isoformat()}" if reset else key
