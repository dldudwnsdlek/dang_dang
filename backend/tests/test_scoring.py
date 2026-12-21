from datetime import date

import pytest

from courses.services.scoring import (
    is_bad_weather,
    score_distance,
    score_info,
    score_preference,
    score_review,
    score_weather,
    sort_key,
    total_score,
)

TODAY = date(2026, 12, 18)


# region: test_weather_7
def sunny(tmp=10, pop=10, pty=0):
    return {"tmp": tmp, "pop": pop, "pty": pty}


def test_w1_맑음_영하1도는_실내_우선():
    assert score_weather(sunny(tmp=-1), "indoor") > score_weather(sunny(tmp=-1), "outdoor")


def test_w2_맑음_0도도_실내_우선():  # 0도 이하는 팀 정책
    assert is_bad_weather(sunny(tmp=0))
    assert score_weather(sunny(tmp=0), "outdoor") == 0.2


def test_w3_1도는_일반_날씨_규칙():
    assert not is_bad_weather(sunny(tmp=1))
    assert score_weather(sunny(tmp=1), "outdoor") == 1.0
    assert score_weather(sunny(tmp=1), "indoor") == 0.7


def test_w4_강수확률_60이상은_실내_우선():
    assert is_bad_weather(sunny(pop=60)) and not is_bad_weather(sunny(pop=59))
    assert score_weather(sunny(pop=60), "indoor") == 1.0


def test_w5_강수형태가_0이_아니면_실내_우선():
    assert score_weather(sunny(pty=1), "outdoor") == 0.2


def test_w6_기온과_강수가_함께여도_날씨_점수는_한_번만():
    assert score_weather(sunny(tmp=-3, pop=90, pty=3), "indoor") == 1.0
    assert score_weather(sunny(tmp=-3, pop=90, pty=3), "outdoor") == 0.2


def test_w7_예보가_없으면_날씨_항목을_빼고_100점으로_환산():
    parts = {
        "preference": 1.0,
        "weather": score_weather(None, "indoor"),
        "distance": 1.0,
        "review": None,
        "info": 1.0,
    }
    assert parts["weather"] is None and total_score(parts) == 100


# endregion


# region: test_score_example
def test_기획서_예시_봄날식당은_88점():
    parts = {
        "preference": 1,
        "weather": 1,
        "distance": score_distance(0.42, 1.0),  # 420m, 반경 1km → 0.58
        "review": None,  # 후기 없음 → 제외
        "info": 0.8,
    }
    assert parts["distance"] == pytest.approx(0.58)
    assert total_score(parts) == 88  # 100×(30+25+11.6+8)/85 = 87.76 → 88


# endregion


def test_베이즈_평균은_후기_1개_5점보다_20개_4점6을_높게():
    assert score_review([5]) < score_review([4.6] * 20)
    assert score_review([]) is None


def test_선호도는_원하는_태그_중_일치_비율():
    assert score_preference(["산책", "자연"], ["산책", "문화"]) == 0.5
    assert score_preference(["산책"], []) is None


def test_거리_점수와_기준지_제외():
    assert score_distance(0.5, 1.0) == 0.5
    assert score_distance(2.0, 1.0) == 0.0
    assert score_distance(0, 1.0, is_base=True) is None


def test_정보_점수_단계():
    assert score_info(date(2026, 12, 14), None, TODAY) == 1.0
    assert score_info(None, date(2026, 6, 1), TODAY) == 0.8
    assert score_info(None, date(2025, 6, 1), TODAY) == 0.5
    assert score_info(None, date(2022, 6, 1), TODAY) == 0.3
    assert score_info(None, None, TODAY) == 0.3
    assert score_info(date(2026, 12, 14), None, TODAY, partial=True) == pytest.approx(0.8)


def test_점수가_같으면_가까운_곳이_먼저():
    rows = [("멀리", 80, 0.9), ("가까이", 80, 0.2), ("높은점수", 90, 0.9)]
    rows.sort(key=lambda r: sort_key(r[1], r[2]))
    assert [r[0] for r in rows] == ["높은점수", "가까이", "멀리"]
