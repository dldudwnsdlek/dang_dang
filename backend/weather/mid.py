"""기상청 중기예보. 발표일 기준 5~7일은 반일, 8~10일은 하루 단위다."""

from datetime import timedelta
from time import monotonic

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

from .clients import kma

# 기상청 중기기온 예보구역코드(2025.12). 경기 전체 조회는 수원 기준.
LAND = "11B00000"
CITIES = {
    "서울": "11B10101",
    "과천시": "11B10102",
    "광명시": "11B10103",
    "강화군": "11B20101",
    "김포시": "11B20102",
    "인천": "11B20201",
    "시흥시": "11B20202",
    "안산시": "11B20203",
    "부천시": "11B20204",
    "의정부시": "11B20301",
    "고양시": "11B20302",
    "양주시": "11B20304",
    "파주시": "11B20305",
    "동두천시": "11B20401",
    "연천군": "11B20402",
    "포천시": "11B20403",
    "가평군": "11B20404",
    "구리시": "11B20501",
    "남양주시": "11B20502",
    "양평군": "11B20503",
    "하남시": "11B20504",
    "수원시": "11B20601",
    "안양시": "11B20602",
    "오산시": "11B20603",
    "화성시": "11B20604",
    "성남시": "11B20605",
    "평택시": "11B20606",
    "의왕시": "11B20609",
    "군포시": "11B20610",
    "안성시": "11B20611",
    "용인시": "11B20612",
    "이천시": "11B20701",
    "광주시": "11B20702",
    "여주시": "11B20703",
}


def read_row(operation, code, base, deadline):
    key = f"kma-mid:{operation}:{code}:{base}"
    row = cache.get(key)
    if row is not None:
        return row, True
    remaining = deadline - monotonic()
    if not settings.KMA_SERVICE_KEY or remaining < 0.1:
        return None, False
    try:
        row = kma.fetch_mid(operation, code, base, timeout=remaining)
    except (
        requests.RequestException,
        TimeoutError,
        ValueError,
        KeyError,
        TypeError,
        AttributeError,
    ):
        return None, False
    if row:
        cache.set(key, row, timeout=48 * 3600)
    return row, False


def parse_periods(row, offset):
    periods = []
    for suffix, label in ([("Am", "오전"), ("Pm", "오후")] if offset <= 7 else [("", "하루")]):
        key = f"{offset}{suffix}"
        summary = row.get("wf" + key)
        try:
            pop = int(row["rnSt" + key])
        except (KeyError, ValueError, TypeError, OverflowError):
            continue
        if not isinstance(summary, str) or not summary.strip() or not 0 <= pop <= 100:
            continue
        rain = "비" in summary
        snow = "눈" in summary
        if "소나기" in summary:
            pty = 4
        elif snow:
            pty = 2 if rain else 3
        else:
            pty = int(rain)
        sky = 4 if "흐" in summary else 3 if "구름" in summary else 1
        periods.append(dict(period=label, pop=pop, pty=pty, sky=sky, summary=summary))
    return periods


def mid_forecast(day, region, district):
    now = timezone.localtime()
    latest = now.date() if now.hour >= 18 else now.date() - timedelta(days=1)
    result = dict(date=day.isoformat(), available=False, hours=[])
    if not 5 <= (day - latest).days <= 10:
        return dict(result, reason="OUT_OF_RANGE")
    city = region
    if region == "경기":
        city = district.partition(" ")[0] or "수원시"
    elif district == "강화군":
        city = district
    deadline = monotonic() + 3
    # 새 발표가 지연되면 전날 자료에서 같은 방문일을 다시 찾는다.
    for base in (latest, latest - timedelta(days=1)):
        offset = (day - base).days
        if offset > 10:
            break
        land, cached = read_row("getMidLandFcst", LAND, base, deadline)
        periods = parse_periods(land or {}, offset)
        if not periods:
            continue
        if city in CITIES:
            temps, hit = read_row("getMidTa", CITIES[city], base, deadline)
            cached = cached and hit
            if temps:
                low, high = temps.get(f"taMin{offset}"), temps.get(f"taMax{offset}")
                if (
                    isinstance(low, (int, float))
                    and isinstance(high, (int, float))
                    and -90 < low <= high < 65
                ):
                    result.update(low=low, high=high, city=city)
                    for period in periods:
                        period["high"] = high
        result.update(
            available=True,
            periods=periods,
            source="기상청 중기예보",
            base=f"{base} 18:00",
            cached=cached,
            delayed=base != latest,
        )
        return result
    return dict(result, reason="UPSTREAM")
