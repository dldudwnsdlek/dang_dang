import re
from datetime import date

from django.conf import settings

from ai.guard import PlanRejected, verify_edit
from ai.service import AiFailed
from ai.workflow import Workflow
from common.exceptions import ApiError
from places.services.checker import usable
from weather.service import at_hour, course_weather

from . import planning, saved
from .builder import SLOTS, course_item


def recommend(data, explicit):
    workflow = Workflow()
    message = data.get("message")
    data = planning.conditions(data)
    if message:
        try:
            intent = workflow.intent(message)
            if intent.mode != "create":
                raise AiFailed()
            if intent.cafe_area and intent.cafe_area != "any":
                data.setdefault("cafe_area", intent.cafe_area)
            if data["area"] == "any" and not data.get("cafe_area"):
                data["area"] = intent.area
            for tag in intent.tags:
                if (
                    tag in ("산책", "문화", "자연")
                    and tag not in data["tags"]
                    and len(data["tags"]) < 10
                ):
                    data["tags"].append(tag)
            for key in ("region", "radius_km", "start_time", "visit_date"):
                if key not in explicit and (value := getattr(intent, key)):
                    data[key] = date.fromisoformat(value) if key == "visit_date" else value
        except (AiFailed, ValueError):
            workflow = None
    return planning.recommend(data, workflow)


def choose_plan(workflow, data, base, pool):
    groups = {1: [base]}
    for order in (2, 3):
        group = planning.rank(
            c
            for c in pool
            if c.kind == SLOTS[order][1] and usable(c.result, data["include_unverified"])
        )
        if group:
            groups[order] = group[:3]
    context = {
        k: data[k]
        for k in ("region", "visit_date", "radius_km", "tags", "area", "include_unverified")
    }
    context["weather"] = [at_hour(data["weather"], v[0].time) for v in groups.values()]
    context["base"] = data["weather"].get("base")
    context["areas"] = [v[0].area for v in groups.values()]
    plan = workflow.plan(groups, context)
    rows = [i.model_dump() for i in plan.items]
    checked = planning.verify(data, rows)
    return [course_item(r["order"], c) for r, c in zip(rows, checked)]


def check_limit(course):
    if not saved.edits_left(course):
        raise ApiError(
            "AI_DAILY_LIMIT",
            "오늘 AI 교체 횟수를 모두 사용했어요. ‘다른 곳 보기’에서 직접 골라 주세요.",
            429,
        )


def check_target(message, order):
    # 모델이 명시적으로 고정한 장소 또는 사용자가 지정하지 않은 다른 종류를 선택하면 거절한다.
    kinds = {1: r"공원|여행지|산책지", 2: r"식당|음식점|점심", 3: r"카페|커피숍"}
    mentioned = {n for n, pattern in kinds.items() if re.search(pattern, message)}
    if len(mentioned) == 1 and order not in mentioned:
        raise AiFailed()
    targeted = {
        n
        for n, pattern in kinds.items()
        if re.search(
            r"(?:" + pattern + r")(?:만|로|으로|를|을)\s*(?:실내|야외|바꿔|바꾸|변경|교체)", message
        )
    }
    if targeted and targeted != {order}:
        raise AiFailed()
    fixed = re.search(r"(.+?)(?:그대로|유지|건드리지|바꾸지)", message)
    if fixed and re.search(kinds[order], re.split(r"[.!?,]|바꿔|변경|교체", fixed[1])[-1]):
        raise AiFailed()


def propose(course, message):
    check_limit(course)
    workflow = Workflow(course)
    if not all((settings.GMS_KEY, settings.GMS_BASE_URL, settings.LLM_MODEL)):
        raise ApiError(
            "AI_NOT_UNDERSTOOD",
            "AI 서비스가 연결되지 않았어요. 기존 일정은 그대로예요. ‘다른 곳 보기’에서 직접 선택해 주세요.",
            422,
        )
    try:
        intent = workflow.intent(message)
        order = intent.replace_order
        before = {i.order: i.place_id for i in course.items.all()}
        if intent.mode != "edit" or order not in before:
            raise AiFailed()
        area = intent.area
        if order == 3 and intent.cafe_area:
            area = intent.cafe_area
        if "실내" in message and "야외" not in message:
            area = "indoor"
        elif "야외" in message and "실내" not in message:
            area = "outdoor"
        check_target(message, order)
        weather = course_weather(course)
        current, options = saved.choices(
            course, order, area if area != "any" else None, weather=weather
        )
        if not options:
            kind = {1: "여행지", 2: "식당", 3: "카페"}[order]
            label = {"indoor": "실내 동반이 확인된 ", "outdoor": "야외 동반이 확인된 ", "any": ""}[
                area
            ]
            planning.unavailable(
                order,
                f"반경 {course.radius_km}km 안에 {label}다른 {kind} 후보가 없어요. 구역이나 반경을 조정해 보세요.",
            )
        hour = at_hour(weather, options[0].time)
        plan = workflow.plan(
            {order: options[:3]},
            dict(
                fixed=before,
                weather=hour,
                base=weather.get("base"),
                date=course.visit_date,
                area=area,
                radius=course.radius_km,
            ),
        )
        chosen = next(c for c in options if c.id == plan.items[0].place_id)
        verify_edit(before, {**before, order: chosen.id}, order)
    except (AiFailed, PlanRejected) as e:
        raise ApiError(
            "AI_NOT_UNDERSTOOD",
            "AI로 바꿀 곳을 확정하지 못했어요. 기존 코스는 그대로예요. ‘다른 곳 보기’에서 직접 골라 주세요.",
            422,
        ) from e
    try:
        explanation = workflow.explain(current, chosen, hour)
        source = "llm"
    except AiFailed:
        zone = {"indoor": "실내 동반", "outdoor": "야외 동반"}.get(chosen.area, "방문")
        reason = (
            f"{chosen.time} 강수확률은 {hour['pop']}%예요."
            if hour
            else "다른 일정은 그대로 유지했어요."
        )
        explanation = (
            f"{reason} {zone} 조건에 맞춰 {current.place.name[:24]} 대신 "
            f"{saved.direction(chosen.name[:24])} 바꿨어요."
        )
        source = "template"
    if order == 1:
        weather = course_weather(course, chosen.place)
    return (
        order,
        dict(place_id=chosen.id, area=chosen.area),
        dict(method="ai", explanation=explanation, source=source, weather=weather),
    )
