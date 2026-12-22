"""추천 점수 — 기획서 3.5.2 '점수 공식'
score = 100 × Σ(w·s) / Σ(w)  (값이 있는 항목만)
"""

from django.conf import settings

from places.services.timeutil import years_before

# region: weights
WEIGHTS = settings.RECO_RULES["weights"]
# endregion


# region: parts
def score_preference(place_tags, wanted_tags):
    """원하는 태그 중 이 장소가 가진 비율. 원하는 태그가 없으면 None(점수에서 제외)."""
    if not wanted_tags:
        return None
    return len(set(place_tags) & set(wanted_tags)) / len(set(wanted_tags))


def is_bad_weather(w):
    """강수확률 60% 이상, 강수형태가 0이 아님, 기온 0도 이하 — 하나만 맞아도 '나쁜 날씨'(팀 추천 정책)"""
    # 중기예보는 하루 최고기온도 기준 이하일 때만 추위로 판정한다.
    temp = w.get("tmp", w.get("high"))
    return (
        w["pop"] >= settings.WEATHER_RULES["rain_pop"]
        or w["pty"] != 0
        or (temp is not None and temp <= settings.WEATHER_RULES["cold_tmp"])
    )


def score_weather(w, area):
    """w: {"tmp":8, "pop":10, "pty":0} 또는 None / area: indoor·outdoor·both·None"""
    if w is None or area is None:
        return None
    if is_bad_weather(w):
        return 1.0 if area in ("indoor", "both") else 0.2
    return 1.0 if area in ("outdoor", "both") else 0.7


def score_distance(distance_km, radius_km, is_base=False):
    if is_base:
        return None
    return max(0.0, 1 - distance_km / radius_km)


def score_review(ratings):
    """베이즈 평균 (3×3.5 + 평점합) / (3 + 후기수) 을 0~1로 바꿈. 후기 0개면 None."""
    if not ratings:
        return None
    return score_review_stats(sum(ratings), len(ratings))


def score_review_stats(total, count):
    if not count:
        return None
    mean = (3 * 3.5 + total) / (3 + count)
    return (mean - 1) / 4


def score_info(verified_at, written_at, today, partial=False):
    if verified_at and verified_at >= years_before(today, 2):
        base = 1.0
    elif written_at and written_at >= years_before(today, 1):
        base = 0.8
    elif written_at and written_at >= years_before(today, 2):
        base = 0.5
    else:
        base = 0.3
    return base * 0.8 if partial else base


# endregion


# region: total
def total_score(parts):
    """parts: {"preference": 1.0, "weather": None, ...}. None인 항목은 빼고 100점으로 환산."""
    used = {k: v for k, v in parts.items() if v is not None}
    total_w = sum(WEIGHTS[k] for k in used)
    if total_w == 0:
        return 0
    return round(100 * sum(WEIGHTS[k] * v for k, v in used.items()) / total_w)


def sort_key(score, distance_km):
    """점수 높은 순, 같으면 기준 여행지에서 가까운 순"""
    return (-score, distance_km)


# endregion
