import re
from collections import Counter
from datetime import date

from django.core.management.base import BaseCommand, CommandError

from places.models import PetPolicy, Place
from places.services.coords import in_capital_area
from places.services.csv_loader import SIDO_SHORT, read_rows, to_place_dict
from places.services.dedupe import normalize_name


class Command(BaseCommand):
    help = "① 한국문화정보원 CSV에서 수도권 동반 가능 장소를 읽어 저장해요 (기획서 3.3 ①)"

    def add_arguments(self, parser):
        parser.add_argument("csv_path", help="한국문화정보원_15111389.csv 같은 파일 경로")

    def handle(self, csv_path, **opts):
        try:
            rows = read_rows(csv_path)
            parsed = [to_place_dict(r) for r in rows]
        except (OSError, KeyError) as e:
            raise CommandError(f"CSV를 읽지 못했어요: {e}")

        funnel = Counter(read=len(parsed))
        usable = []
        # region: kcisa_filter
        for p in parsed:  # 한 단계씩 거르면서 몇 곳이 남는지 세어 둬요
            if p["sido"] not in SIDO_SHORT.values():
                continue
            funnel["capital"] += 1
            if not p["pet_ok"]:
                continue
            funnel["pet"] += 1
            if p["kind"] is None:
                continue
            funnel["kind"] += 1
            if p["lat"] is None or p["lng"] is None or not in_capital_area(p["lat"], p["lng"]):
                continue
            funnel["coord"] += 1
            usable.append(p)
        # endregion

        # region: kcisa_dedupe
        # 같은 가게(이름+도로명주소)가 여러 줄이면 '최종작성일'이 가장 새로운 줄만 남겨요
        usable.sort(key=lambda p: p["written_at"] or date.min)
        unique = {}
        for p in usable:
            unique[(normalize_name(p["name"]), re.sub(r"\s+", "", p["road_address"]))] = p
        # endregion

        created = 0
        for p in unique.values():
            existing = (
                Place.objects.filter(source="kcisa", name=p["name"], road_address=p["road_address"])
                .select_related("policy")
                .first()
            )
            verified = (
                existing and getattr(existing, "policy", None) and existing.policy.verified_at
            )
            place, was_created = Place.objects.update_or_create(
                source="kcisa",
                name=p["name"],
                road_address=p["road_address"],
                defaults=dict(
                    kind=p["kind"],
                    tags=p["tags"],
                    sido=p["sido"],
                    sigungu=p["sigungu"],
                    lat=p["lat"],
                    lng=p["lng"],
                    open_hours_raw=existing.open_hours_raw if verified else p["open_hours_raw"],
                    closed_days_raw=existing.closed_days_raw if verified else p["closed_days_raw"],
                    source_ids=(
                        existing.source_ids
                        if existing and existing.source_ids
                        else {"kcisa": f"{p['name']}|{p['road_address']}"}
                    ),
                    source_written_at=p["written_at"],
                ),
            )
            PetPolicy.objects.update_or_create(
                place=place,
                defaults=dict(
                    pet_allowed=existing.policy.pet_allowed if verified else True,
                    raw_policy=p["raw_policy"],
                ),
            )
            created += was_created

        out = self.stdout.write  # 숫자를 앞에 두면 한글 글자 폭과 상관없이 줄이 맞아요
        out(f"{funnel['read']:>6}  읽은 줄")
        out(f"{funnel['capital']:>6}  수도권(서울·경기·인천)")
        out(f"{funnel['pet']:>6}  동반 가능(Y)")
        out(f"{funnel['kind']:>6}  다룰 종류(여행지·박물관·미술관·문예회관·카페·식당)")
        out(f"{funnel['coord']:>6}  좌표가 수도권 안")
        out(f"{len(unique):>6}  같은 가게를 합친 뒤 (중복 {funnel['coord'] - len(unique)}줄)")
        out(self.style.SUCCESS(f"저장 완료: 새로 {created}곳, 다시 저장 {len(unique) - created}곳"))
