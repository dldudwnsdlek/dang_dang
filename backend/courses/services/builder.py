"""규칙으로 하루 코스 만들기 — AI가 응답하지 않을 때의 대체 경로이기도 해요(기획서 3.5.2·1.8)"""

from dataclasses import dataclass

from places.services.checker import CheckResult, usable

# region: builder
SLOTS = {
    1: ("morning", "attraction", "10:00"),
    2: ("lunch", "restaurant", "12:00"),
    3: ("afternoon", "cafe", "14:00"),
}


@dataclass
class Candidate:
    id: int
    kind: str  # attraction / restaurant / cafe
    name: str
    score: int
    distance_km: float
    result: CheckResult
    place: object | None = None
    parts: dict | None = None
    time: str | None = None
    area: str = "any"

    def check_data(self):
        return {
            "status": self.result.status,
            "reasons": self.result.reasons,
            "badges": self.result.badges,
        }


def build_course_by_rule(base: Candidate, candidates, include_unverified=False):
    """기준 여행지 + (점심 식당) + (오후 카페). 없는 칸은 비우고 안내를 남겨요."""
    pool = [c for c in candidates if c.id != base.id and usable(c.result, include_unverified)]
    items = [course_item(1, base)]
    notices = []
    for order, kind, code, text in (
        (2, "restaurant", "NO_RESTAURANT", "근처에 조건에 맞는 식당이 없어요. 반경을 넓혀 볼까요?"),
        (3, "cafe", "NO_CAFE", "근처에 조건에 맞는 카페가 없어요. 반경을 넓혀 볼까요?"),
    ):
        same = sorted((c for c in pool if c.kind == kind), key=lambda c: (-c.score, c.distance_km))
        if same:
            items.append(course_item(order, same[0]))
        else:
            notices.append({"code": code, "text": text})
    return {"items": items, "notices": notices, "source": "rule"}


def course_item(order, c: Candidate):
    slot, _, time = SLOTS[order]
    if c.place:
        from places.serializers import PlaceSerializer

        place = PlaceSerializer(c.place).data
    else:
        place = {"id": c.id, "name": c.name, "kind": c.kind}
    return {
        "order": order,
        "slot": slot,
        "time": c.time or time,
        "area": c.area,
        "place": place,
        "score_detail": c.parts,
        "check": c.check_data(),
        "status": c.result.status,
        "score": c.score,
        "distance_m": round(c.distance_km * 1000),
    }


# endregion
