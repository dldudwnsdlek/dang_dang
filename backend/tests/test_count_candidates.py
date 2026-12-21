"""count_candidates: 구역 조건별 후보 수를 올바르게 세는지"""

from datetime import date
from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from places.models import PetPolicy, Place

ALL_DAY = {str(d): ["00:00", "24:00"] for d in range(7)}


def add(name, area, written, verified=None, hours=ALL_DAY):
    place = Place.objects.create(
        kind="cafe",
        name=name,
        sido="서울",
        sigungu="성동구",
        lat=37.54,
        lng=127.04,
        source="kcisa",
        source_written_at=written,
        hours=hours,
    )
    PetPolicy.objects.create(place=place, pet_allowed=True, area=area, verified_at=verified)


def run(**opts):
    out = StringIO()
    call_command("count_candidates", stdout=out, **opts)
    return out.getvalue()


def numbers(text):
    """'   322  기본 코스에…' 처럼 숫자로 시작하는 줄의 숫자만 모아요."""
    return [int(line.split()[0]) for line in text.splitlines() if line.strip()[:1].isdigit()]


@pytest.mark.django_db
def test_구역별로_바로_옵션_제외를_센다():
    add(
        "최근-야외", "outdoor", date(2026, 12, 1)
    )  # 최근 + 야외 → any·outdoor는 바로, indoor는 제외
    add("오래됨-구역모름", None, date(2022, 1, 1))  # 오래됨 → any는 옵션, 나머지는 제외
    add(
        "쉬는날", "outdoor", date(2026, 12, 1), hours={**ALL_DAY, "5": None}
    )  # 토요일 휴무 → 모두 제외
    text = run(date="2026-12-26", time="14:00", today="2026-12-18")
    assert numbers(text) == [
        1, 1, 1,  # any: 바로 1 · 옵션 1 · 제외 1
        1, 0, 2,  # outdoor: 바로 1 · 옵션 0 · 제외 2 (구역 모름은 항상 제외)
        0, 0, 3,  # indoor: 모두 제외
    ]  # fmt: skip


@pytest.mark.django_db
def test_첫_줄에_조건을_알려_준다():
    add("가", "outdoor", date(2026, 12, 1))
    first = run(date="2026-12-26", today="2026-12-18").splitlines()[0]
    assert "2026-12-26(토) 14:00" in first and "장소 1곳" in first


def test_날짜_형식이_틀리면_알려_준다(db):
    with pytest.raises(CommandError, match="YYYY-MM-DD"):
        run(date="12/26")
