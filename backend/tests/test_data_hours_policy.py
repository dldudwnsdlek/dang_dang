from datetime import date

import pytest

from places.models import Place
from places.services.adapters import facts_from_place
from places.services.checker import Request, check_place
from places.services.hours import parse_hours
from places.services.policy_text import analyze_policy


# region: test_hours
def week(span, **special):
    """모든 요일을 span으로 채운 표. special로 요일(숫자)만 바꿔요."""
    table = {str(d): span for d in range(7)}
    table.update({str(k): v for k, v in special.items()})
    return table


@pytest.mark.parametrize(
    "open_text, closed_text, expected",
    [
        ("매일 10:00~22:00", "연중무휴", week(["10:00", "22:00"])),
        ("매일 00:00~24:00", "연중무휴", week(["00:00", "24:00"])),
        ("매일 9:00~18:00", "연중무휴", week(["09:00", "18:00"])),  # 한 자리 시각도 맞춰요
        ("화~일 09:00~18:00", "매주 월요일", week(["09:00", "18:00"], **{"0": None})),
        (
            "수~월 11:00~20:00",
            "매주 화요일",
            week(["11:00", "20:00"], **{"1": None}),
        ),  # 요일이 한 바퀴
        (
            "월~금 10:00~22:00, 토~일 10:00~21:00",
            "연중무휴",
            {
                **{str(d): ["10:00", "22:00"] for d in range(5)},
                "5": ["10:00", "21:00"],
                "6": ["10:00", "21:00"],
            },
        ),
        (
            "일~월 12:00~21:00, 화~금 13:00~21:00, 토12:00~22:00",
            "",
            {
                "6": ["12:00", "21:00"],
                "0": ["12:00", "21:00"],
                **{str(d): ["13:00", "21:00"] for d in range(1, 5)},
                "5": ["12:00", "22:00"],
            },
        ),
        # '1월1일, 설, 추석 당일'은 이번 버전에서 다루지 않고, 매주 쉬는 요일만 읽어요
        (
            "화~일 10:00~18:00",
            "1월1일, 설, 추석 당일, 매주 월요일",
            week(["10:00", "18:00"], **{"0": None}),
        ),
        (
            "토~일 10:00~19:00",
            "매주 월~금",
            {**{str(d): None for d in range(5)}, "5": ["10:00", "19:00"], "6": ["10:00", "19:00"]},
        ),
        (
            "월~금 17:00~02:00",
            "",
            {str(d): ["17:00", "02:00"] for d in range(5)},
        ),  # 밤을 넘기는 영업
    ],
)
def test_영업시간_글을_요일표로_바꾼다(open_text, closed_text, expected):
    assert parse_hours(open_text, closed_text) == expected


def test_요일_목록은_쉼표로도_쓴다():
    table = parse_hours("수, 금~월 10:00~18:00", "")
    assert sorted(table) == ["0", "2", "4", "5", "6"]  # 화·목은 글에 없으니 '모름'(키 없음)


@pytest.mark.parametrize(
    "open_text, closed_text",
    [
        ("정보없음", "연중무휴"),
        ("시설에 따라 변동", ""),
        ("", ""),
        (None, None),
        ("매일 하절기 09:00~18:30, 동절기 09:00~18:00", "연중무휴"),
        ("화~일 3~10월 10:00~19:00, 11~2월 09:00~18:00", "매주 월요일"),
        ("매일 10:20~일몰", "연중무휴"),
        ("매일 25:00~26:00", "연중무휴"),
        ("목~화 09:00~18:00, 금~일 10:00~19:00", ""),  # 요일이 겹치면 어느 쪽인지 몰라요
        ("화~일 10:00~18:00", "2, 4째주 월요일"),
        ("매일 10:00~18:00", "격주 일, 월"),
        ("매일 10:00~18:00", "11~3월"),
    ],
)
def test_모르는_모양이면_억지로_맞추지_않고_None(open_text, closed_text):
    assert parse_hours(open_text, closed_text) is None


def test_정리한_표를_검사기가_그대로_읽는다():
    """글 → 표 → 검사기까지 이어서: 월요일 휴무인 곳에 월요일 방문 = 조건 불일치"""
    place = Place(lat=37.5, lng=127.0, source_written_at=date(2026, 12, 1))
    place.hours = parse_hours("화~일 09:00~18:00", "매주 월요일")
    monday, tuesday = date(2026, 12, 21), date(2026, 12, 22)
    base = dict(visit_time="12:00", today=date(2026, 12, 18))
    assert (
        check_place(facts_from_place(place), Request(visit_date=monday, **base)).reasons[0]["code"]
        == "CLOSED_DAY"
    )
    ok = check_place(facts_from_place(place), Request(visit_date=tuesday, **base))
    assert "CLOSED_DAY" not in [r["code"] for r in ok.reasons]


# endregion


# region: test_policy
def test_야외만이라고_적혀_있으면_야외():
    got = analyze_policy("제한사항: 야외만 반려동물 동반 가능, 목줄\n입장 가능 크기: 모두 가능")
    assert got["area"] == "outdoor" and "야외만" in got["area_source"]
    assert got["supplies"] == ["leash"] and got["parse_status"] == "parsed"


def test_실외_공간만_있는_시설은_야외():
    got = analyze_policy("제한사항: 목줄, 배변봉투\n시설 구분: 실내 N / 실외 Y")
    assert got["area"] == "outdoor" and "실외 공간만" in got["area_source"]
    assert got["supplies"] == ["leash", "poop_bag"]


def test_실내_시설이_있어도_실내_동반_가능으로_보지_않는다():
    """기획서 2.4 문제 원인 기록: '실내 공간 있음'을 '실내 동반 허용'으로 읽어 생긴 오류의 회귀 테스트"""
    for flags in ("실내 Y / 실외 N", "실내 Y / 실외 Y"):
        got = analyze_policy(f"제한사항: 제한사항 없음\n시설 구분: {flags}")
        assert got["area"] is None and got["parse_status"] == "partial"


def test_글에_야외만이_있으면_시설_구분보다_글이_우선():
    got = analyze_policy("제한사항: 야외만 동반 가능\n시설 구분: 실내 Y / 실외 Y")
    assert got["area"] == "outdoor" and "야외만" in got["area_source"]


def test_관광공사_전구역_동반가능():
    got = analyze_policy(
        "동반 유형: 전구역 동반가능\n동반 시 필요사항: 목줄 착용\n기타 동반 정보: - 배변봉투 지참"
    )
    assert got["area"] == "both" and got["supplies"] == ["leash", "poop_bag"]


@pytest.mark.parametrize(
    "text, expected",
    [
        ("매너벨트 필수, 맹견 입마개", ["manner_belt", "muzzle"]),
        ("케이지 이용", ["carrier"]),
        ("유모차 필수", ["stroller"]),
        ("하네스 필수, 실내 배변 불가", ["harness"]),  # '실내 배변 불가'는 준비물이 아니에요
        ("동물등록, 예방접종 증명", ["registration", "vaccination"]),
    ],
)
def test_규정_글에서_준비물을_뽑는다(text, expected):
    assert analyze_policy(text)["supplies"] == expected


@pytest.mark.parametrize("fee, expected", [("없음", False), ("5,000원", True), ("문의", None)])
def test_추가_요금(fee, expected):
    assert analyze_policy(f"추가 요금: {fee}")["extra_fee"] is expected


@pytest.mark.parametrize("raw", [None, "", "제한사항: 정보없음"])
def test_글이_없으면_none(raw):
    assert analyze_policy(raw)["parse_status"] == "none"


# endregion
