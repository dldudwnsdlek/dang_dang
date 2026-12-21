"""기획서 §1.4의 5개 여행지와 네 조건을 로컬 데이터로 평가한다."""

from collections import Counter
from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.test.utils import override_settings

from common.exceptions import ApiError
from courses.services import planning

BASES = ("서울숲", "양재천근린공원", "매헌시민의숲", "남산야외식물원", "아차산생태공원")
CASES = ("산책", "문화", "오후 비", "실내 카페")


class Command(BaseCommand):
    help = (
        "고정 20건의 규칙 추천과 시간 미확인 배지를 평가합니다. 외부 호출이나 저장은 하지 않습니다."
    )

    def add_arguments(self, parser):
        parser.add_argument("--date", type=date.fromisoformat, default=date(2026, 12, 26))
        parser.add_argument("--include-unverified", action="store_true")
        parser.add_argument("--radius", type=int, choices=[1, 2, 3, 5], default=5)

    def handle(self, date, include_unverified, radius, **options):
        count = Counter()
        self.stdout.write(
            f"방문일 {date} · 10시 · 반경 {radius}km · 오래된 자료 포함 {include_unverified} · 시연용 예보"
        )
        for name in BASES:
            base = planning.course_places("서울").filter(kind="attraction", name=name).first()
            for case in CASES:
                count["total"] += 1
                result = "기준지 누락"
                if base:
                    values = dict(
                        region="서울",
                        base_place_id=base.pk,
                        visit_date=date,
                        start_time="10:00",
                        area="any",
                        tags=[case] if case in ("산책", "문화") else [],
                        radius_km=radius,
                        include_unverified=include_unverified,
                    )
                    if case == "실내 카페":
                        values["cafe_area"] = "indoor"
                    with override_settings(
                        DEBUG=True,
                        DEMO_WEATHER=True,
                        DEMO_RAIN=case == "오후 비",
                        KMA_SERVICE_KEY="",
                    ):
                        try:
                            plan = planning.recommend(values)
                        except ApiError as e:
                            result = e.code
                        else:
                            rows = plan["items"]
                            count["complete"] += len(rows) == 3
                            result = " → ".join(i["place"]["name"] for i in rows)
                            for i in rows:
                                codes = {r["code"] for r in i["check"]["reasons"]}
                                area = i["place"]["area"]
                                indoor = area in ("indoor", "both")
                                count["invalid"] += bool(
                                    i["status"] == "no"
                                    or ("STALE_DATA" in codes and not include_unverified)
                                    or (case == "실내 카페" and i["order"] == 3 and not indoor)
                                )
                                if "UNKNOWN_HOURS" in codes:
                                    count["unknown"] += 1
                                    count["badge"] += "시간 미확인" in i["check"]["badges"]
                                if (
                                    case == "오후 비"
                                    and i["order"] in plan["weather"]["rain_slots"]
                                    and area
                                ):
                                    count["known"] += 1
                                    count["indoor"] += indoor
                self.stdout.write(f"{name} · {case} · {result}")
        self.stdout.write(
            f"시나리오 {count['total']}건 · 세 곳 완성 {count['complete']}건 · 제외 조건 위반 {count['invalid']}건 · 시간 배지 {count['badge']}/{count['unknown']} · 비 예보 구역 확인 중 실내 {count['indoor']}/{count['known']}"
        )
        if count["invalid"] or count["unknown"] != count["badge"]:
            raise CommandError("제외 조건이나 시간 미확인 안내를 확인하세요.")
