from collections import Counter
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from places.models import PetPolicy, Place
from places.services.coords import in_capital_area
from places.services.dedupe import find_duplicate_pairs
from places.services.timeutil import years_before

MIN_PLACES = 500  # 기획서 3.3 품질 점검: 검색 가능한 장소 500곳 이상


class Command(BaseCommand):
    help = "적재가 끝난 뒤 데이터 품질을 점검해요 (기획서 3.3 '품질 점검' 표). README에 이 결과를 옮겨 적어요"

    def add_arguments(self, parser):
        parser.add_argument(
            "--strict", action="store_true", help="통과하지 못한 항목이 있으면 오류로 끝내요"
        )

    # region: check_command
    def handle(self, strict=False, **opts):
        places = list(
            Place.objects.filter(is_active=True).exclude(source="demo").select_related("policy")
        )
        n = len(places)
        out, fails = self.stdout.write, []

        def verdict(ok, label):
            if not ok:
                fails.append(label)
            return "통과" if ok else "실패"

        by = lambda f: ", ".join(
            f"{k} {v}" for k, v in sorted(Counter(f(p) for p in places).items())
        )  # noqa: E731
        out("== 데이터 품질 점검 ==")
        out(
            f"수량     검색 가능한 장소 {n}곳 (기준 {MIN_PLACES}곳 이상) .... {verdict(n >= MIN_PLACES, '수량')}"
        )
        out(f"         종류별: {by(lambda p: p.get_kind_display())}")
        out(f"         출처별: {by(lambda p: p.source)}")
        out(f"         시도별: {by(lambda p: p.sido)}")

        outside = [p for p in places if not in_capital_area(float(p.lat), float(p.lng))]
        out(f"좌표     수도권 범위 밖 {len(outside)}곳 .... {verdict(not outside, '좌표')}")

        rows = [
            {"name": p.name, "lat": float(p.lat), "lng": float(p.lng), "source": p.source}
            for p in places
        ]
        pairs = find_duplicate_pairs(rows)
        out(f"중복     같은 이름 + 50m 이내 {len(pairs)}쌍 .... {verdict(not pairs, '중복')}")

        no_source = [p for p in places if not p.source]
        no_date = [
            p
            for p in places
            if not (p.source_written_at or getattr(getattr(p, "policy", None), "verified_at", None))
        ]
        out(
            f"출처·날짜 출처 없음 {len(no_source)}곳, 작성일·확인일 없음 {len(no_date)}곳 .... {verdict(not no_source and not no_date, '출처·날짜')}"
        )

        status = Counter(
            getattr(getattr(p, "policy", None), "parse_status", "none") for p in places
        )
        out(
            "규정     "
            + ", ".join(
                f"{k} {status[k]}곳({status[k] * 100 // max(n, 1)}%)"
                for k in ("parsed", "partial", "none")
            )
            + "  (보고용)"
        )
        known = sum(1 for p in places if getattr(getattr(p, "policy", None), "area", None))
        out(
            f"구역     이용 구역을 아는 곳 {known}곳({known * 100 // max(n, 1)}%), 나머지는 '구역 미확인'  (보고용)"
        )
        hours = sum(1 for p in places if p.hours)
        out(
            f"영업시간 요일별 표가 있는 곳 {hours}곳({hours * 100 // max(n, 1)}%), 나머지는 '시간 미확인'  (보고용)"
        )
        line = years_before(date.today(), settings.POLICY_STALE_YEARS)
        old = sum(1 for p in places if p.source_written_at and p.source_written_at < line)
        out(
            f"오래됨   작성일이 {settings.POLICY_STALE_YEARS}년 넘은 곳 {old}곳({old * 100 // max(n, 1)}%) → '확인 필요'  (보고용)"
        )

        if fails:
            out(self.style.ERROR("실패한 항목: " + ", ".join(fails)))
            if strict:
                raise CommandError("데이터 품질 점검을 통과하지 못했어요")
        else:
            out(self.style.SUCCESS("모든 점검을 통과했어요"))

    # endregion
