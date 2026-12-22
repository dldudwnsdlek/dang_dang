"""장소 조건 검사기 — 기획서 3.5.2 '필수 조건 판정 규칙'

장고를 전혀 몰라도 돌아가는 '순수 파이썬'이에요. 그래서 AI를 부르지 않고
pytest 한 번으로 모든 경우를 확인할 수 있어요.
판정 순서: 조건 불일치(no) → 확인 필요(check) → 조건 충족(ok)
"""

from dataclasses import dataclass, field
from datetime import date

from .geo import haversine_km
from .timeutil import years_before

WEEKDAY_KO = "월화수목금토일"


# region: types
@dataclass
class PlaceFacts:
    """검사에 필요한 사실만 모은 상자. DB 모델에서 이 상자로 옮겨 담아요."""

    lat: float | None = None
    lng: float | None = None
    pet_allowed: bool | None = None  # True 가능 / False 금지 / None 모름
    pet_conflict: bool = False  # 출처끼리 말이 다르면 True
    area: str | None = None  # indoor / outdoor / both / None(모름)
    hours: dict | None = (
        None  # {0: ("10:00", "21:00"), 6: None} 0=월…6=일, None=쉬는 날. 통째로 None이면 '모름'
    )
    closed: bool = False  # 폐업·휴업이 확인됨
    banned_notice: bool = False  # 현행 금지 공지가 확인됨
    written_at: date | None = None  # 자료 작성일
    verified_at: date | None = None  # 팀이 직접 확인한 날


@dataclass
class Request:
    """사용자가 정한 방문 조건"""

    visit_date: date
    visit_time: str | None  # "14:00". 방문 시각을 정하지 않은 검색은 None이고 영업시간을 안 봐요
    area: str = "any"  # any / indoor / outdoor
    radius_km: float = 1.0
    base: tuple | None = None  # 기준 여행지 (위도, 경도). 기준 장소 자신이면 None
    today: date = field(default_factory=date.today)
    stale_years: int | None = 2  # 이보다 오래된 자료를 가려내요. None이면 날짜를 따지지 않아요


@dataclass
class CheckResult:
    status: str  # ok / check / no
    reasons: list  # [{"code": ..., "text": ...}]
    include: str  # yes(기본 코스 OK) / option(옵션 켤 때만) / no(항상 제외)
    badges: list  # ["시간 미확인", "구역 미확인"]


# endregion


# region: rules
# '확인 필요'인 이유가 코스에 들어갈 수 있는지를 정하는 표
SOFT = {"UNKNOWN_HOURS", "AREA_UNCONFIRMED"}  # 배지·안내를 달고 기본 코스에 포함
OPTION = {"STALE_DATA"}  # '확인 필요 포함' 옵션을 켤 때만
HARD = {"PET_UNCLEAR", "AREA_UNKNOWN", "NO_COORD"}  # 항상 제외
BADGE = {"UNKNOWN_HOURS": "시간 미확인", "AREA_UNCONFIRMED": "구역 미확인"}
# endregion


def open_at_visit(p, req):
    """전날 저녁부터 이어지는 영업은 전날 표에서 확인한다."""
    day = req.visit_date.weekday()
    hours = p.hours or {}
    previous = hours.get((day - 1) % 7)
    t = req.visit_time
    if previous and previous[0] > previous[1] and t < previous[1]:
        return True
    if day not in hours:
        return None
    if hours[day] is None:
        return False
    start, end = hours[day]
    return t >= start and (end < start or t < end)


# region: check_func
def check_place(p: PlaceFacts, req: Request) -> CheckResult:
    no, check = [], []
    day = WEEKDAY_KO[req.visit_date.weekday()]

    # 1) 조건 불일치 — 명확하게 어긋난 것
    if p.closed:
        no.append(("CLOSED_PERMANENTLY", "문을 닫은 곳으로 확인됐어요."))
    if p.pet_allowed is False or p.banned_notice:
        no.append(("PET_BANNED", "반려견과 함께할 수 없는 곳으로 확인됐어요."))

    # 2) 영업 요일·시간
    weekday = req.visit_date.weekday()
    opened = True if req.visit_time is None else open_at_visit(p, req)
    if opened is None:
        check.append(("UNKNOWN_HOURS", f"{day}요일 영업시간을 확인해 주세요."))
    elif not opened and p.hours[weekday] is None:
        no.append(("CLOSED_DAY", f"{day}요일은 쉬는 날이에요."))
    elif not opened:
        no.append(("CLOSED_AT_VISIT", "방문 시각에는 문을 열지 않아요."))

    # 3) 이용 구역(실내·야외)
    if req.area == "indoor":
        if p.area == "outdoor":
            no.append(("OUTDOOR_ONLY", "반려견은 야외에서만 함께할 수 있어요."))
        elif p.area not in ("indoor", "both"):
            check.append(("AREA_UNKNOWN", "반려견이 이용할 수 있는 구역을 아직 확인하지 못했어요."))
    elif req.area == "outdoor":
        if p.area == "indoor":
            no.append(("INDOOR_ONLY", "반려견은 실내에서만 함께할 수 있어요."))
        elif p.area not in ("outdoor", "both"):
            check.append(("AREA_UNKNOWN", "반려견이 이용할 수 있는 구역을 아직 확인하지 못했어요."))
    elif p.area is None:  # 구역을 요청하지 않았는데 모를 때는 안내만
        check.append(("AREA_UNCONFIRMED", "실내·야외 중 어디서 함께할 수 있는지 확인해 주세요."))

    # 4) 거리(반경)와 좌표
    if p.lat is None or p.lng is None:
        check.append(("NO_COORD", "위치 정보가 없어 일정에 넣을 수 없어요."))
    elif (
        req.base is not None
        and haversine_km(req.base[0], req.base[1], p.lat, p.lng) > req.radius_km
    ):
        no.append(("OUT_OF_RADIUS", "정한 거리(반경)를 벗어났어요."))

    # 5) 동반 여부가 분명한가
    if p.pet_allowed is not False and (p.pet_allowed is None or p.pet_conflict):
        check.append(
            ("PET_UNCLEAR", "반려견 동반 가능 여부가 분명하지 않아요. 먼저 가게에 물어보세요.")
        )

    # 6) 자료가 오래됐는가 (서비스는 오래된 자료도 늘 포함해요. 평가할 때만 기준을 넣어 가려내요)
    if req.stale_years is not None:
        dates = [d for d in (p.verified_at, p.written_at) if d]
        if not dates or max(dates) < years_before(req.today, req.stale_years):
            check.append(
                (
                    "STALE_DATA",
                    f"자료가 {req.stale_years}년 넘게 오래됐어요. 방문 전에 확인해 주세요.",
                )
            )

    # 판정: 불일치가 하나라도 있으면 무조건 no
    if no:
        return CheckResult("no", _reasons(no), "no", [])
    codes = {c for c, _ in check}
    include = "yes"
    if codes & HARD:
        include = "no"
    elif codes & OPTION:
        include = "option"
    return CheckResult(
        "check" if check else "ok",
        _reasons(check),
        include,
        [BADGE[c] for c, _ in check if c in BADGE],
    )


# endregion


def _reasons(pairs):
    return [{"code": c, "text": t} for c, t in pairs]


def usable(result: CheckResult, include_unverified: bool = False) -> bool:
    """기본 코스(또는 '확인 필요 포함' 옵션)에 넣을 수 있나?"""
    return result.include == "yes" or (result.include == "option" and include_unverified)
