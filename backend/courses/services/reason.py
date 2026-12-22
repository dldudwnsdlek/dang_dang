"""추천 이유 — 서버가 아는 거리, 동반 구역, 방문 시각의 예보만 문장으로 옮긴다.

장소는 AI나 점수가 고르고, 이유는 여기서 쓴다. 확인하지 못한 구역은 말하지 않는다.
"""

import math

from django.conf import settings

from weather.service import at_hour

from .scoring import is_bad_weather

# region: words
NAMES = {1: "여행지", 2: "식당", 3: "카페"}
TOPIC = {1: "여행지는", 2: "식당은", 3: "카페는"}
ZONES = {"indoor": "실내", "outdoor": "야외", "both": "실내와 야외 모두"}
# 나쁜 날씨에는 실내로 들어갈 수 있는지가 중요하다.
BAD_WEATHER_ZONES = {"indoor": "실내에서", "outdoor": "야외에서만", "both": "실내에서도"}
PRECIPITATION = {1: "비", 2: "비·눈", 3: "눈", 4: "소나기"}
# endregion


def course_reason(items, weather=None):
    base, *stops = items
    sentences = []
    if stops:
        farthest = max(i["distance_m"] for i in stops)
        sentences.append(
            f"{subject(stops)} {base['place']['name']}에서 직선 {within(farthest)} 안에 있어요."
        )
    # 같은 예보와 구역은 한 번에 말한다. 여행지는 예보를 받기 전에 정해지므로 주의할 때만 넣는다.
    groups = {}
    for item in items:
        area = item["place"]["area"]
        cause = bad_weather(at_hour(weather, item["time"]))
        if area and (item is not base or not stops or (cause and area == "outdoor")):
            groups.setdefault((cause, area), []).append(item)
    parts = []
    for (cause, area), group in groups.items():
        if cause:
            times = "와 ".join(i["time"] for i in group)
            parts.append(f"{cause} {times}에 {subject(group)} {BAD_WEATHER_ZONES[area]}")
        else:
            parts.append(f"{subject(group)} {ZONES[area]}에서")
    if parts:
        *rest, last = parts
        zones = ", ".join([*(p.removesuffix("에서") for p in rest), last])
        sentences.append(f"자료 기준으로 {zones} 함께할 수 있어요.")
    return " ".join(sentences)


def subject(items):
    *rest, last = [i["order"] for i in items]
    if len(rest) == 1:
        return f"{NAMES[rest[0]]}{'과' if rest[0] == 2 else '와'} {TOPIC[last]}"
    return ", ".join([*(NAMES[order] for order in rest), TOPIC[last]])


def within(meters):
    """‘안에 있어요’가 거짓이 되지 않도록 km는 올림한다."""
    return f"{meters}m" if meters < 1000 else f"{math.ceil(meters / 100) / 10:g}km"


def bad_weather(hour):
    """점수와 같은 기준으로 나쁜 날씨일 때만 그 까닭을 돌려준다."""
    if not hour or not is_bad_weather(hour):
        return None
    if "period" in hour:
        if hour["pty"] or hour["pop"] >= settings.WEATHER_RULES["rain_pop"]:
            return f"{hour['period']} 강수확률이 {hour['pop']}%여서 실내를 우선한"
        return f"하루 최고기온이 {hour['high']}℃여서 실내를 우선한"
    if hour["pty"]:
        return f"{PRECIPITATION.get(hour['pty'], '강수')} 예보가 있는"
    if hour["pop"] >= settings.WEATHER_RULES["rain_pop"]:
        return f"강수확률이 {hour['pop']}%인"
    return f"기온이 {hour['tmp']:g}℃인"
