"""추천과 저장·교체가 공유하는 방문 조건과 점수 계산."""

import re
from datetime import datetime, timedelta

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.utils import timezone

from ai.service import AiFailed
from common.exceptions import ApiError
from places.models import Place, PlaceSupply
from places.regions import CAPITAL_REGION, CAPITAL_REGIONS
from places.serializers import PlaceSerializer
from places.services.adapters import facts_from_place
from places.services.checker import Request, check_place, usable
from places.services.geo import bounding_box, haversine_km
from weather.service import at_hour, for_course, weather_for

from . import scoring
from .builder import SLOTS, Candidate, build_course_by_rule
from .reason import course_reason


def coord(place):
    return float(place.lat), float(place.lng)


def distance(a, b):
    return haversine_km(*coord(a), *coord(b))


def nearby(query, base, radius):
    # 소수점 반올림으로 경계 후보가 빠지지 않도록 조금 넓게 읽고 checker에서 거리를 확정한다.
    south, north, west, east = bounding_box(*coord(base), radius * 1.01)
    return query.filter(lat__range=(south, north), lng__range=(west, east)).exclude(pk=base.pk)


def score(place, cond, tags=(), weather=None):
    facts = facts_from_place(place)
    result = check_place(facts, cond)
    km = haversine_km(*cond.base, *coord(place)) if cond.base else 0
    parts = dict(
        preference=scoring.score_preference(place.tags, tags if place.kind == "attraction" else []),
        weather=scoring.score_weather(at_hour(weather, cond.visit_time), facts.area),
        review=scoring.score_review_stats(
            getattr(place, "rating_sum", 0), getattr(place, "rating_count", 0)
        ),
        distance=scoring.score_distance(km, cond.radius_km, is_base=cond.base is None),
        info=scoring.score_info(
            facts.verified_at,
            facts.written_at,
            cond.today,
            bool(getattr(place, "policy", None) and place.policy.parse_status == "partial"),
        ),
    )
    return Candidate(
        place.pk,
        place.kind,
        place.name,
        scoring.total_score(parts),
        km,
        result,
        place=place,
        parts=parts,
        time=cond.visit_time,
        area=cond.area,
    )


def rank(candidates):
    return sorted(candidates, key=lambda c: scoring.sort_key(c.score, c.distance_km))


def conditions(data):
    message = data.pop("message", "")
    # GMS 없이 명시적으로 파악 가능한 카페 요청만 처리한다.
    if "cafe_area" not in data:
        if re.search(r"실내\s*(?:동반\s*)?카페", message):
            data["cafe_area"] = "indoor"
        elif re.search(r"(야외|테라스)[^.!?]{0,14}카페", message):
            data["cafe_area"] = "outdoor"
    if "산책" in message and "산책" not in data["tags"]:
        data["tags"].append("산책")
    return data


def slot_condition(data, order, base=None, area=None):
    t = datetime.strptime(data["start_time"], "%H:%M") + timedelta(hours=2 * (order - 1))
    common = data["area"]
    target = data.get("cafe_area", common) if order == 3 else common
    return Request(
        data["visit_date"],
        t.strftime("%H:%M"),
        area or target,
        data["radius_km"],
        coord(base) if base else None,
        timezone.localdate(),
        settings.POLICY_STALE_YEARS,
    )


def with_ratings(queryset):
    public = Q(reviews__hidden=False)
    return queryset.annotate(
        rating_sum=Sum("reviews__rating", filter=public),
        rating_count=Count("reviews", filter=public),
    )


def course_places(region=CAPITAL_REGION):
    sido = region.partition(" ")[0]
    sidos = CAPITAL_REGIONS if sido == CAPITAL_REGION else (sido,)
    return with_ratings(
        Place.objects.filter(is_active=True, sido__in=sidos).select_related("policy")
    ).order_by("pk")


def base_district(region):
    district = region.partition(" ")[2]
    if district:
        return Q(sigungu=district) | Q(sigungu__startswith=district + " ")
    return Q()


def unavailable(order, reason=None):
    raise ApiError(
        "NO_CANDIDATE",
        reason or "이 시간에 조건을 충족하는 장소가 없어요. 구역이나 방문 시간을 조정해 보세요.",
        422,
        {"order": order},
    )


def bases(data):
    region = data["region"]
    query = course_places(region).filter(base_district(region), kind="attraction")
    if data.get("base_place_id"):
        query = query.filter(pk=data["base_place_id"])
    cond = slot_condition(data, 1)
    options = [score(p, cond, data["tags"], data.get("weather")) for p in query]
    return rank(c for c in options if usable(c.result, data["include_unverified"]))


def pool(data, base):
    requests = {kind: slot_condition(data, o, base) for o, (_, kind, _) in SLOTS.items() if o > 1}
    query = nearby(course_places(data["region"]).filter(kind__in=requests), base, data["radius_km"])
    return [score(p, requests[p.kind], weather=data.get("weather")) for p in query]


def verify(data, items):
    ids = [i["place_id"] for i in items]
    region = data["region"]
    places = course_places(region).filter(pk__in=ids).in_bulk()
    checked = []
    for row in items:
        order = row["order"]
        p = places.get(row["place_id"])
        if not p:
            if not Place.objects.filter(pk=row["place_id"]).exists():
                raise ApiError("PLACE_NOT_FOUND", "장소를 찾을 수 없어요.", 404, {"order": order})
            unavailable(order)
        if p.kind != SLOTS[order][1]:
            unavailable(order, "일정 순서에 맞는 장소 종류를 선택해 주세요.")
        if order == 1 and not Place.objects.filter(base_district(region), pk=p.pk).exists():
            unavailable(1, "선택한 지역에 있는 여행지를 골라 주세요.")
        cond = slot_condition(data, order, checked[0].place if checked else None)
        if row.get("time", cond.visit_time) != cond.visit_time:
            unavailable(order, "출발 시각과 방문 시각을 다시 확인해 주세요.")
        if cond.area != "any" and row.get("area", cond.area) != cond.area:
            unavailable(order, "요청한 이용 구역과 달라요.")
        cond.area = row.get("area", cond.area)
        c = score(p, cond, data["tags"], data.get("weather"))
        if not usable(c.result, data["include_unverified"]):
            unavailable(order, " ".join(r["text"] for r in c.result.reasons))
        checked.append(c)
    return checked


def supplies(items):
    order = {i["place"]["id"]: i["order"] for i in items}
    common = {}
    carriers = []
    for link in (
        PlaceSupply.objects.filter(place_id__in=order)
        .select_related("item", "place")
        .order_by("item_id")
    ):
        code = link.item.code
        # 같은 준비물은 한 번만 두고, 어느 순서의 장소 규정에서 왔는지 함께 알려 준다.
        entry = common.setdefault(code, {"code": code, "name": link.item.name, "orders": []})
        entry["orders"] = sorted({*entry["orders"], order[link.place_id]})
        if code == "carrier":
            carriers.append({"order": order[link.place_id], "place": link.place.name})
    return {
        "common": list(common.values()),
        "carrier_required_at": sorted(carriers, key=lambda i: i["order"]),
    }


def finish(items, weather=None):
    previous = None
    for row in items:
        p = row["place"]
        if previous:
            row["leg_m"] = round(
                1000 * haversine_km(previous["lat"], previous["lng"], p["lat"], p["lng"])
            )
        previous = p
    return dict(
        items=items,
        base_place=items[0]["place"],
        supplies=supplies(items),
        weather=for_course(weather or {"available": False, "hours": []}, items),
        source="rule",
    )


def recommend(data, workflow=None):
    options = bases(data)
    if not options:
        pk = data.get("base_place_id")
        if pk and not Place.objects.filter(pk=pk).exists():
            raise ApiError("PLACE_NOT_FOUND", "기준 여행지를 찾을 수 없어요.", 404)
        if not data["include_unverified"] and bases({**data, "include_unverified": True}):
            unavailable(
                1,
                "조건에 맞는 여행지의 자료가 오래됐어요. ‘오래된 자료도 포함’을 켜면 후보를 볼 수 있어요. 방문 전 동반 규정을 확인해 주세요.",
            )
        unavailable(1)
    # 점수순으로 코스를 만들어 보고 식당·카페까지 세 칸을 처음 채우는 여행지를 택한다.
    # 그런 곳이 없으면 가장 많이 채운 곳, 칸 수가 같으면 점수가 높은 곳(max는 먼저 나온 것을 고른다).
    plans = []
    for candidate in options:
        draft = build_course_by_rule(
            candidate, pool(data, candidate.place), data["include_unverified"]
        )
        plans.append(draft)
        if len(draft["items"]) == 3:
            break
    from .assistant import choose_plan

    first = max(plans, key=lambda draft: len(draft["items"]))["items"][0]
    place = next(c.place for c in options if c.id == first["place"]["id"])
    weather = weather_for(place, data["visit_date"])
    data = {**data, "weather": weather}
    base = score(place, slot_condition(data, 1), data["tags"], weather)
    candidates = pool(data, place)
    plan = build_course_by_rule(base, candidates, data["include_unverified"])
    for notice in plan["notices"]:
        if notice["code"] == "NO_CAFE" and (area := data.get("cafe_area", data["area"])) != "any":
            zone = "실내" if area == "indoor" else "야외"
            notice["text"] = (
                f"반경 {data['radius_km']}km 안에 {zone} 동반이 확인되고 방문 조건에 맞는 카페가 없어요. 이용 구역이나 반경을 조정해 보세요."
            )
    result = {k: v for k, v in data.items() if k != "weather"}
    if workflow:
        try:
            plan["items"] = choose_plan(workflow, data, base, candidates)
            plan["source"] = "llm"
        except (AiFailed, ApiError):
            pass
    reason = course_reason(plan["items"], weather)
    return {**result, **finish(plan["items"], weather), **plan, "reason": reason}


def as_place(c):
    return {
        **PlaceSerializer(c.place).data,
        "check": c.check_data(),
        "score": c.score,
        "distance_m": round(c.distance_km * 1000),
    }
