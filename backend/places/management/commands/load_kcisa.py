import re
from collections import Counter
from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from places.models import PetPolicy, Place
from places.services.coords import in_capital_area
from places.services.csv_loader import SIDO_SHORT, read_rows, to_place_dict
from places.services.dedupe import normalize_name


class Command(BaseCommand):
    help = "① 한국문화정보원 CSV에서 수도권 동반 가능 장소를 읽어 저장해요 (기획서 3.3 ①)"

    def add_arguments(self, parser):
        parser.add_argument("csv_path", help="한국문화정보원_15111389.csv 같은 파일 경로")
        parser.add_argument("--dry-run", action="store_true", help="저장 없이 반영할 장소를 세어요")

    def handle(self, csv_path, dry_run=False, **opts):
        try:
            rows = read_rows(csv_path)
            parsed = [to_place_dict(r) for r in rows]
        except (OSError, UnicodeError, KeyError) as e:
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

        out = self.stdout.write  # 숫자를 앞에 두면 한글 글자 폭과 상관없이 줄이 맞아요
        out(f"{funnel['read']:>6}  읽은 줄")
        out(f"{funnel['capital']:>6}  수도권(서울·경기·인천)")
        out(f"{funnel['pet']:>6}  동반 가능(Y)")
        out(f"{funnel['kind']:>6}  다룰 종류(여행지·박물관·미술관·문예회관·카페·식당)")
        out(f"{funnel['coord']:>6}  좌표가 수도권 안")
        out(f"{len(unique):>6}  같은 가게를 합친 뒤 (중복 {funnel['coord'] - len(unique)}줄)")
        counts = self.store(unique.values(), dry_run)
        label = "미리 보기 (저장 없음)" if dry_run else "저장 완료"
        out(
            self.style.SUCCESS(
                f"{label}: 새로 {counts['new']}곳, 다시 저장 {counts['updated']}곳, "
                f"유지 {counts['kept']}곳"
            )
        )

    @transaction.atomic
    def store(self, rows, dry_run):
        existing_places = (
            Place.objects.filter(Q(source="kcisa") | Q(source_ids__has_key="kcisa"))
            .select_related("policy")
            .order_by("-is_active", "pk")
        )
        by_source_id = {}
        for place in existing_places:
            ids = place.source_ids.get("kcisa", [])
            if isinstance(ids, str):
                ids = [ids]
            if place.source == "kcisa":
                ids = [*ids, f"{place.name}|{place.road_address}"]
            for source_id in ids:
                by_source_id.setdefault(source_id, place)

        counts = Counter()
        for row in rows:
            source_id = f"{row['name']}|{row['road_address']}"
            existing = by_source_id.get(source_id)
            if existing:
                policy = getattr(existing, "policy", None)
                canonical_id = f"{existing.name}|{existing.road_address}"
                if (
                    existing.source != "kcisa"
                    or not existing.is_active
                    or source_id != canonical_id
                    or (policy and policy.verified_at)
                    or (
                        policy
                        and (row["written_at"] or date.min)
                        <= (existing.source_written_at or date.min)
                    )
                ):
                    counts["kept"] += 1
                    continue
            counts["updated" if existing else "new"] += 1
            if dry_run:
                continue

            fields = {
                key: row[key]
                for key in (
                    "kind",
                    "tags",
                    "sido",
                    "sigungu",
                    "lat",
                    "lng",
                    "open_hours_raw",
                    "closed_days_raw",
                )
            }
            fields["source_written_at"] = row["written_at"]
            if existing:
                for field, value in fields.items():
                    setattr(existing, field, value)
                existing.save(update_fields=fields)
                place = existing
            else:
                place = Place.objects.create(
                    **fields,
                    source="kcisa",
                    name=row["name"],
                    road_address=row["road_address"],
                    source_ids={"kcisa": source_id},
                )
            PetPolicy.objects.update_or_create(
                place=place, defaults=dict(pet_allowed=True, raw_policy=row["raw_policy"])
            )
        return counts
