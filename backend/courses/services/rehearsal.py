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
from weather.service import demo_enabled

PARKS = ("양재천근린공원", "매헌시민의숲")
REQUEST = "강아지와 산책하고 점심을 먹은 뒤 야외 테라스가 있는 카페에 가고 싶어."


def past_day():
    """시연 주간에는 12월 20일, 그 밖에는 지난 일요일."""
    today = timezone.localdate()
    if date(2026, 12, 20) < today <= date(2026, 12, 26):
        return date(2026, 12, 20)
    return today - timedelta(days=today.weekday() + 1)


def past_plan():
    """지난 코스로 저장할 일정. 시연 공원 가까이에 세 곳이 모두 있는 첫 반경을 고른다."""
    from . import planning

    if not demo_enabled():
        return None
    parks = Place.objects.filter(is_active=True, sido="서울", kind="attraction", name__in=PARKS)
    parks = sorted(parks.order_by("pk"), key=lambda p: PARKS.index(p.name))
    for radius in settings.RECO_RULES["radii"]:
        for park in parks:
            form = dict(
                region=f"서울 {park.sigungu}",
                visit_date=past_day(),
                start_time="10:00",
                tags=["산책"],
                area="any",
                message=REQUEST,
                include_unverified=True,
                radius_km=radius,
                base_place_id=park.id,
            )
            try:
                result = planning.recommend(planning.conditions(form))
            except ApiError:
                continue
            if len(result["items"]) == 3:
                return result
    return None


def save_plan(user, result, title, key):
    """추천 결과를 화면에서 저장할 때와 같은 검사를 거쳐 저장한다."""
    from . import saved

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
        )
    }
    if "cafe_area" in result:
        data["cafe_area"] = result["cafe_area"]
    data.update(
        title=title,
        base_place_id=result["base_place"]["id"],
        items=[
            dict(order=i["order"], place_id=i["place"]["id"], time=i["time"], area=i["area"])
            for i in result["items"]
        ],
    )
    course, _ = saved.save(user, data, key, weather=result["weather"])
    return course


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
