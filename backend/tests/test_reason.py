"""추천 이유는 서버가 아는 거리, 동반 구역, 방문 시각의 예보로만 쓴다."""

import json
from datetime import date
from unittest.mock import patch

import pytest

from courses.services.reason import course_reason
from places.services.checker import PlaceFacts, Request, check_place

from .test_trip import COURSES, OPTIONS, places, post, save_body  # noqa: F401 - places는 fixture

KINDS = {1: ("10:00", "보정동카페거리"), 2: ("12:00", "봄날식당"), 3: ("14:00", "구름 카페")}
CLEAR = {"tmp": 8, "pop": 10, "pty": 0, "sky": 1}


def stop(order, area=None, distance_m=0):
    time, name = KINDS[order]
    return {
        "order": order,
        "time": time,
        "distance_m": distance_m,
        "place": {"name": name, "area": area},
    }


def forecast(**changed):
    """방문 시각 세 칸의 맑은 예보에서 h14처럼 고른 시각만 바꾼다."""
    return {
        "available": True,
        "hours": [
            {"time": f"{hour}:00", **CLEAR, **changed.get(f"h{hour}", {})} for hour in (10, 12, 14)
        ],
    }


def test_distance_and_each_known_zone():
    items = [stop(1, "outdoor"), stop(2, "indoor", 120), stop(3, "both", 458)]
    assert course_reason(items) == (
        "식당과 카페는 보정동카페거리에서 직선 458m 안에 있어요. "
        "자료 기준으로 식당은 실내, 카페는 실내와 야외 모두에서 함께할 수 있어요."
    )


@pytest.mark.parametrize(
    "zone,text",
    [("indoor", "실내에서"), ("outdoor", "야외에서"), ("both", "실내와 야외 모두에서")],
)
def test_same_zone_is_said_once(zone, text):
    items = [stop(1), stop(2, zone, 120), stop(3, zone, 458)]
    assert course_reason(items).endswith(f"자료 기준으로 식당과 카페는 {text} 함께할 수 있어요.")


def test_unknown_zone_is_never_guessed():
    items = [stop(1, "outdoor"), stop(2, None, 120), stop(3, "indoor", 458)]
    assert course_reason(items).endswith("자료 기준으로 카페는 실내에서 함께할 수 있어요.")
    items = [stop(1, "outdoor"), stop(2, None, 120), stop(3, None, 458)]
    assert course_reason(items) == "식당과 카페는 보정동카페거리에서 직선 458m 안에 있어요."


def test_missing_lunch_is_not_mentioned():
    assert course_reason([stop(1), stop(3, "outdoor", 320)]) == (
        "카페는 보정동카페거리에서 직선 320m 안에 있어요. "
        "자료 기준으로 카페는 야외에서 함께할 수 있어요."
    )


def test_kilometers_round_up_so_that_within_stays_true():
    assert "직선 1.3km 안에" in course_reason([stop(1), stop(3, None, 1234)])
    assert "직선 1km 안에" in course_reason([stop(1), stop(3, None, 1000)])


@pytest.mark.parametrize(
    "zone,text",
    [("indoor", "실내에서"), ("both", "실내에서도"), ("outdoor", "야외에서만")],
)
def test_rain_is_tied_to_the_place_at_that_hour(zone, text):
    items = [stop(1, "outdoor"), stop(2, "indoor", 120), stop(3, zone, 458)]
    reason = course_reason(items, forecast(h14={"tmp": 3, "pop": 80, "pty": 1}))
    assert reason.endswith(
        f"자료 기준으로 식당은 실내, 비 예보가 있는 14:00에 카페는 {text} 함께할 수 있어요."
    )


@pytest.mark.parametrize(
    "hour,text",
    [
        ({"pty": 3}, "눈 예보가 있는 14:00에"),
        ({"pop": 60}, "강수확률이 60%인 14:00에"),
        ({"tmp": -3.0}, "기온이 -3℃인 14:00에"),
        ({"tmp": 0}, "기온이 0℃인 14:00에"),
    ],
)
def test_forecast_uses_the_same_limits_as_the_score(hour, text):
    items = [stop(1), stop(3, "indoor", 458)]
    assert f"{text} 카페는 실내에서" in course_reason(items, forecast(h14=hour))


def test_same_forecast_and_zone_are_joined():
    rain = {"pty": 1}
    items = [stop(1), stop(2, "indoor", 120), stop(3, "indoor", 458)]
    assert course_reason(items, forecast(h12=rain, h14=rain)).endswith(
        "자료 기준으로 비 예보가 있는 12:00와 14:00에 식당과 카페는 실내에서 함께할 수 있어요."
    )


def test_unknown_zone_in_rain_and_clear_sky_add_nothing():
    items = [stop(1), stop(2, "indoor", 120), stop(3, None, 458)]
    assert "비 예보" not in course_reason(items, forecast(h14={"pty": 1}))
    assert course_reason(items, forecast()) == course_reason(items)
    assert course_reason(items, {"available": False, "hours": []}) == course_reason(items)


def test_outdoor_only_destination_in_rain_is_told():
    items = [stop(1, "outdoor"), stop(3, "indoor", 458)]
    assert "비 예보가 있는 10:00에 여행지는 야외에서만" in course_reason(
        items, forecast(h10={"pty": 1})
    )
    # 여행지는 예보를 받기 전에 정해지므로 맑은 날에는 이유로 들지 않는다.
    assert "여행지는" not in course_reason(items, forecast())


def test_only_a_destination():
    assert course_reason([stop(1, "outdoor")]) == (
        "자료 기준으로 여행지는 야외에서 함께할 수 있어요."
    )
    assert course_reason([stop(1)]) == ""


def test_recommendation_explains_the_places_it_returns(api, places):  # noqa: F811
    plan = post(api, OPTIONS, "recommendations/").json()
    assert plan["source"] == "rule"
    farthest = max(i["distance_m"] for i in plan["items"])
    assert plan["reason"] == (
        f"식당과 카페는 느티공원에서 직선 {farthest}m 안에 있어요. "
        "자료 기준으로 식당은 실내와 야외 모두, 카페는 야외에서 함께할 수 있어요."
    )


def test_ai_picks_places_but_does_not_write_the_reason(api, places, settings):  # noqa: F811
    settings.GMS_KEY = "test"
    settings.GMS_BASE_URL = "https://example.invalid"
    settings.LLM_MODEL = "test"
    rows = [("느티공원", "09:30"), ("봄날식당", "11:30"), ("구름 카페", "13:30")]
    chosen = {
        "items": [
            {"order": order, "place_id": places[name].pk, "time": time}
            for order, (name, time) in enumerate(rows, 1)
        ],
        "reason": "제공된 후보 중 점수가 높은 장소를 배정했습니다.",
    }
    with patch("ai.clients.gms.complete") as complete:
        complete.side_effect = [
            (json.dumps(data, ensure_ascii=False), 50, 30)
            for data in ({"mode": "create", "tags": ["산책"]}, chosen)
        ]
        plan = post(api, {**OPTIONS, "message": "산책"}, "recommendations/").json()
    assert plan["source"] == "llm" and plan["items"][2]["place"]["name"] == "구름 카페"
    assert "배정" not in plan["reason"]
    assert "식당과 카페는 실내와 야외 모두에서 함께할 수 있어요." in plan["reason"]


def test_unconfirmed_zone_says_what_to_check():
    """배지가 이미 ‘구역 미확인’을 알리므로 이유 줄에는 할 일을 적는다."""
    facts = PlaceFacts(lat=37.5, lng=127.0, pet_allowed=True)
    result = check_place(facts, Request(date(2026, 12, 26), "14:00", today=date(2026, 12, 14)))
    text = next(r["text"] for r in result.reasons if r["code"] == "AREA_UNCONFIRMED")
    assert text == "실내·야외 중 어디서 함께할 수 있는지 확인해 주세요."
    assert "구역 미확인" in result.badges


@pytest.fixture
def swap_cafe(places, jihyun_api, settings):  # noqa: F811
    """AI로 카페를 실내로 바꾼다. AI가 돌려준 설명만 다르게 넣는다."""
    settings.GMS_KEY = "test"
    settings.GMS_BASE_URL = "https://example.invalid"
    settings.LLM_MODEL = "test"
    course = post(jihyun_api, {**save_body(places), "start_time": "10:00"}).json()

    def swap(explained):
        cafe = {"order": 3, "place_id": places["구름 카페"].pk, "time": "14:00"}
        replies = [
            {"mode": "edit", "replace_order": 3, "area": "indoor"},
            {"items": [cafe], "reason": "실내"},
        ]
        with patch("ai.clients.gms.complete") as complete:
            complete.side_effect = [
                (json.dumps(data, ensure_ascii=False), 50, 30) for data in replies
            ] + [explained]
            message = {"message": "공원과 식당은 그대로 두고 실내 카페로 바꿔 줘."}
            return post(jihyun_api, message, f"{course['id']}/ai-edits/").json()

    return swap


def test_template_explanation_matches_the_particle_to_the_name(swap_cafe):
    """AI 설명이 실패했을 때 쓰는 기본 문구도 받침에 맞춘다."""
    data = swap_cafe(TimeoutError())
    assert data["explain_source"] == "template"
    assert data["explanation"].endswith("초록뜰 카페 대신 구름 카페로 바꿨어요.")


@pytest.mark.parametrize(
    ("tail", "source"),
    [
        ("바꿨어요.", "llm"),
        ("변경했습니다.", "template"),
    ],
)
def test_explanation_keeps_the_same_polite_tone_as_the_screen(swap_cafe, tail, source):
    """화면은 모두 해요체다. AI가 ‘합니다’체로 답하면 해요체 기본 문구를 쓴다."""
    text = f"요청대로 실내 카페를 찾았어요. 야외 카페 대신 실내인 구름 카페로 {tail}"
    data = swap_cafe((json.dumps({"explanation": text}, ensure_ascii=False), 50, 30))
    assert data["explain_source"] == source
    assert data["explanation"].endswith("구름 카페로 바꿨어요.")
