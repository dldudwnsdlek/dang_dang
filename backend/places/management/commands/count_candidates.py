from collections import Counter
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from places.models import Place
from places.services.adapters import facts_from_place
from places.services.checker import WEEKDAY_KO, Request, check_place

AREAS = [("any", "구역 상관없음"), ("outdoor", "야외만"), ("indoor", "실내만")]


# region: count_command
class Command(BaseCommand):
    help = "방문 날짜·시각에 코스에 넣을 수 있는 장소가 몇 곳인지, 구역 조건별로 세어 봐요"

    def add_arguments(self, parser):
        parser.add_argument("--date", required=True, help="방문 날짜 (YYYY-MM-DD)")
        parser.add_argument("--time", default="14:00", help="방문 시각 (HH:MM)")
        parser.add_argument("--today", help="기준이 되는 '오늘' (YYYY-MM-DD). 비우면 진짜 오늘")

    def handle(self, *args, **opts):
        try:
            visit = date.fromisoformat(opts["date"])
            today = date.fromisoformat(opts["today"]) if opts["today"] else date.today()
        except ValueError:
            raise CommandError("날짜는 2026-12-26 처럼 YYYY-MM-DD로 적어 주세요.")

        facts = [
            facts_from_place(p)
            for p in Place.objects.filter(is_active=True).select_related("policy")
        ]
        day = WEEKDAY_KO[visit.weekday()]
        self.stdout.write(
            f"방문 {visit}({day}) {opts['time']} · 기준일 {today} · 장소 {len(facts)}곳"
        )
        for area, label in AREAS:
            req = Request(
                visit_date=visit,
                visit_time=opts["time"],
                area=area,
                today=today,
                stale_years=settings.POLICY_STALE_YEARS,
            )
            n = Counter(check_place(f, req).include for f in facts)
            self.stdout.write(f"[{label} {area}]")
            self.stdout.write(f"{n['yes']:>6}  기본 코스에 바로 들어가요")
            self.stdout.write(f"{n['option']:>6}  ‘확인 필요 포함’ 옵션을 켜면 들어가요")
            self.stdout.write(f"{n['no']:>6}  조건이 안 맞거나 확인할 수 없어 제외돼요")


# endregion
