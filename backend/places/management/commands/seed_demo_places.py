from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError

from places.models import PetPolicy, Place

ALL_DAY = {str(d): ["00:00", "24:00"] for d in range(7)}


def days(open_t, close_t, closed=()):
    return {str(d): (None if d in closed else [open_t, close_t]) for d in range(7)}


# region: seed
# 모두 '가상' 장소예요. 이름·좌표·규정은 연습용이에요.
DEMO = [
    # (kind, 이름, 위도, 경도, 영업시간, 동반, 구역, 규정 원문, 확인일, 자료 작성일)
    (
        "attraction",
        "느티공원",
        "37.543200",
        "127.038100",
        ALL_DAY,
        True,
        "outdoor",
        "목줄을 하면 공원 전체에서 함께할 수 있어요.",
        date(2026, 12, 14),
        date(2026, 12, 14),
    ),
    (
        "restaurant",
        "봄날식당",
        "37.547500",
        "127.042000",
        days("11:00", "21:00", closed=(0,)),
        True,
        "both",
        "소형·중형견은 실내 동반 가능, 이동장 필요 없음.",
        date(2026, 12, 14),
        date(2026, 12, 14),
    ),
    (
        "cafe",
        "초록뜰 카페",
        "37.544600",
        "127.040500",
        days("10:00", "22:00"),
        True,
        "outdoor",
        "반려견은 야외 테라스에서만 동반 가능합니다.",
        date(2026, 12, 14),
        date(2026, 12, 14),
    ),
    (
        "cafe",
        "구름 카페",
        "37.546800",
        "127.041000",
        days("10:00", "21:00"),
        True,
        "both",
        "실내·야외 모두 동반 가능합니다.",
        date(2026, 12, 14),
        date(2026, 12, 14),
    ),
    (
        "cafe",
        "나무집 카페",
        "37.548200",
        "127.039500",
        None,
        True,
        None,
        None,
        None,
        date(2022, 6, 30),
    ),
    (
        "restaurant",
        "달빛식당",
        "37.545900",
        "127.043000",
        days("11:00", "21:00"),
        False,
        None,
        "반려견 동반이 어렵습니다.",
        date(2026, 12, 14),
        date(2026, 12, 14),
    ),
]


class Command(BaseCommand):
    help = "연습용 가상 장소 6곳을 넣어요 (여러 번 실행해도 중복되지 않아요)"

    def handle(self, *args, **opts):
        if Place.objects.exclude(source="demo").exists():
            raise CommandError("실제 장소와 연습 데이터를 섞지 않도록 빈 테스트 DB에서 실행하세요.")
        for kind, name, lat, lng, hours, pet, area, raw, verified, written in DEMO:
            place, _ = Place.objects.update_or_create(
                name=name,
                defaults=dict(
                    kind=kind,
                    sido="서울",
                    sigungu="성동구",
                    lat=Decimal(lat),
                    lng=Decimal(lng),
                    hours=hours,
                    source="demo",
                    source_written_at=written,
                ),
            )
            PetPolicy.objects.update_or_create(
                place=place,
                defaults=dict(
                    pet_allowed=pet,
                    area=area,
                    raw_policy=raw,
                    verified_at=verified,
                    parse_status="parsed" if area else "none",
                ),
            )
        self.stdout.write(self.style.SUCCESS(f"장소 {Place.objects.count()}곳 준비 완료"))


# endregion
