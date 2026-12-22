import csv
import re
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import URLValidator
from django.db import transaction
from django.utils import timezone

from places.models import PetPolicy, Place, PlaceSupply, SupplyItem
from places.regions import CAPITAL_REGIONS
from places.services.coords import in_capital_area
from places.services.csv_loader import read_rows, to_place_dict
from places.services.dedupe import find_duplicate_pairs, normalize_name
from places.services.hours import parse_hours
from places.services.license_match import road_key
from places.services.policy_text import (
    CSV_AREA_SOURCE,
    SUPPLY_ITEMS,
    ambiguous_pet_evidence,
    analyze_policy,
)

SOURCE = "team_csv"
PHOTO_COLUMNS = ("사진1_URL", "사진2_URL", "사진3_URL")
validate_photo_url = URLValidator(schemes=["https"])
DRINKING_TYPES = re.compile(
    r"호프|주점|술집|포장마차|칵테일\s*바|와인\s*바|맥주\s*전문|(?:^|[, ])펍|오뎅바"
)
CONFLICT = re.compile(r"(?:반려(?:견|동물)|애견|강아지)\s*(?:동반|입장|출입)?\s*(?:불가|금지|불허)")


def place_identity(row):
    address = road_key(row["road_address"]) or re.sub(r"\s+", "", row["road_address"])
    return normalize_name(row["name"]), address


def read_photo_urls(raw):
    urls = []
    for column in PHOTO_COLUMNS:
        url = (raw.get(column) or "").strip()
        try:
            validate_photo_url(url)
        except ValidationError:
            continue
        if urlsplit(url).username is None and url not in urls:
            urls.append(url)
    return urls


def read_csv_area(raw):
    flags = (raw["장소(실내) 여부"].strip() == "Y", raw["장소(실외)여부"].strip() == "Y")
    return {(True, False): "indoor", (False, True): "outdoor", (True, True): "both"}.get(flags)


class Command(BaseCommand):
    help = "팀 수집 CSV의 식당·카페를 기존 장소와 합쳐요"

    def add_arguments(self, parser):
        parser.add_argument("csv_path", type=Path)
        parser.add_argument("--dry-run", action="store_true", help="DB를 바꾸지 않고 결과만 집계")
        mode = parser.add_mutually_exclusive_group()
        mode.add_argument("--photos-only", action="store_true", help="기존 장소에만 사진을 연결")
        mode.add_argument(
            "--apply-area-flags",
            action="store_true",
            help="이 CSV의 실내·실외 열을 동반 구역으로 사용",
        )
        parser.add_argument("--review-output", type=Path, help="원본 행별 처리 결과 CSV")

    def handle(
        self,
        csv_path,
        dry_run=False,
        photos_only=False,
        apply_area_flags=False,
        review_output=None,
        **opts,
    ):
        if review_output and csv_path.resolve() == review_output.resolve():
            raise CommandError("검토 파일 경로를 원본과 다르게 지정해 주세요.")
        try:
            batch = f"{csv_path.stem}@{sha256(csv_path.read_bytes()).hexdigest()[:12]}"
            rows = [
                (
                    raw["카테고리3"],
                    raw.get("기본 정보_장소설명", ""),
                    {
                        **to_place_dict(
                            {
                                key: "" if value == "정보없음" else value
                                for key, value in raw.items()
                            }
                        ),
                        "photo_urls": read_photo_urls(raw),
                        "csv_area": read_csv_area(raw) if apply_area_flags else None,
                    },
                )
                for raw in read_rows(csv_path)
            ]
        except (KeyError, OSError, UnicodeError, csv.Error) as exc:
            raise CommandError(f"CSV를 읽지 못했습니다. {exc}") from exc
        if not rows:
            raise CommandError("CSV에 데이터가 없습니다.")
        today = timezone.localdate()
        results, candidates = {}, []
        for line, (category, description, row) in enumerate(rows, 2):
            status = self.exclusion(row, description, today)
            if not status and photos_only and not row["photo_urls"]:
                status = "사진 없음"
            if status:
                results[line] = status
            else:
                candidates.append({**row, "line": line, "ref": f"{batch}:{line}"})

        with transaction.atomic():
            self.merge(candidates, results, dry_run, photos_only)
            if review_output:
                try:
                    with review_output.open("w", encoding="utf-8-sig", newline="") as report:
                        writer = csv.writer(report)
                        writer.writerow(
                            ["원본 레코드", "처리", "시설명", "분류", "시도", "도로명주소"]
                        )
                        for line, (category, _, row) in enumerate(rows, 2):
                            writer.writerow(
                                [
                                    line,
                                    results[line],
                                    row["name"],
                                    category,
                                    row["sido"],
                                    row["road_address"],
                                ]
                            )
                except OSError as exc:
                    raise CommandError(f"검토 파일을 저장하지 못했습니다. {exc}") from exc

        for status, count in Counter(results.values()).most_common():
            self.stdout.write(f"{status} {count}행")
        self.stdout.write("미리 보기 완료 (DB 미변경)" if dry_run else "팀 수집 자료 병합 완료")

    @staticmethod
    def exclusion(row, description, today):
        if row["sido"] not in CAPITAL_REGIONS or row["kind"] not in {"cafe", "restaurant"}:
            return "범위 밖"
        if DRINKING_TYPES.search(description):
            return "주점 분류 제외"
        if not row["pet_ok"] or (
            not row["csv_area"]
            and (CONFLICT.search(row["raw_policy"]) or ambiguous_pet_evidence(row["raw_policy"]))
        ):
            return "동반 근거 재확인"
        if not row["written_at"] or row["written_at"] > today:
            return "자료일 재확인"
        if row["lat"] is None or row["lng"] is None or not in_capital_area(row["lat"], row["lng"]):
            return "좌표 재확인"
        if not (row["name"] and row["road_address"] and row["sigungu"]):
            return "상호·주소 재확인"
        return None

    def merge(self, candidates, results, dry_run, photos_only):
        existing = list(Place.objects.exclude(source="demo").order_by("pk"))
        places = [
            dict(
                name=p.name,
                road_address=p.road_address,
                sido=p.sido,
                lat=float(p.lat),
                lng=float(p.lng),
            )
            for p in existing
        ]
        by_identity, neighbors = defaultdict(set), defaultdict(set)
        by_ref = {}
        for index, place in enumerate(existing):
            by_identity[place_identity(places[index])].add(index)
            refs = place.source_ids.get(SOURCE, [])
            for ref in ([refs] if isinstance(refs, str) else refs):
                by_ref[ref] = index
        for left, right in find_duplicate_pairs([*places, *candidates]):
            neighbors[left].add(right)
            neighbors[right].add(left)

        new_rows, rows_by_index = {}, defaultdict(list)
        accepted = set(range(len(existing)))
        processing = sorted(
            enumerate(candidates, len(existing)),
            key=lambda pair: (
                pair[1]["written_at"],
                bool(pair[1]["raw_policy"]),
                bool(pair[1]["open_hours_raw"]),
                -pair[1]["line"],
            ),
            reverse=True,
        )
        all_rows = [*places, *candidates]
        for index, row in processing:
            line, ref = row["line"], row["ref"]
            if ref in by_ref:
                target = by_ref[ref]
                if existing[target].is_active and (row["photo_urls"] or row["csv_area"]):
                    rows_by_index[target].append(row)
                results[line] = "이미 반영"
                continue
            name, address = place_identity(row)
            exact = by_identity[name, address]
            nearby = neighbors[index] & accepted
            matches = nearby & exact
            if not matches and not exact:
                matches = {
                    i
                    for i in nearby
                    if all_rows[i]["sido"] == row["sido"]
                    and (
                        place_identity(all_rows[i])[0] == name
                        or place_identity(all_rows[i])[1] == address
                    )
                }

            if len(matches) == 1 and len(nearby) == 1 and len(exact) <= 1:
                target = next(iter(matches))
                if target < len(existing) and not existing[target].is_active:
                    results[line] = "비활성 장소 유지"
                    continue
                rows_by_index[target].append(row)
                results[line] = "기존 장소 연결" if target < len(existing) else "CSV 중복 병합"
            elif exact or nearby:
                results[line] = "동일 장소·좌표 재확인"
            elif photos_only:
                results[line] = "새 장소 생략"
            else:
                accepted.add(index)
                by_identity[name, address].add(index)
                new_rows[index] = row
                rows_by_index[index].append(row)
                results[line] = "신규"

        if not dry_run:
            self.save_places(existing, new_rows, rows_by_index)

    @staticmethod
    def save_places(existing, new_rows, rows_by_index):
        updated, new, area_updates = [], [], {}
        for index, matched in rows_by_index.items():
            refs = [row["ref"] for row in matched]
            urls = [url for row in matched for url in row["photo_urls"]]
            csv_areas = {row["csv_area"] for row in matched if row["csv_area"]}
            csv_area = next(iter(csv_areas)) if len(csv_areas) == 1 else None
            if index < len(existing):
                place = existing[index]
                if csv_area:
                    area_updates[place.pk] = csv_area
                previous = place.source_ids.get(SOURCE, [])
                previous = [previous] if isinstance(previous, str) else previous
                source_ids = list(dict.fromkeys([*previous, *refs]))
                photo_urls = list(dict.fromkeys([*place.photo_urls, *urls]))[: len(PHOTO_COLUMNS)]
                if source_ids != previous or photo_urls != place.photo_urls:
                    place.source_ids[SOURCE] = source_ids
                    place.photo_urls = photo_urls
                    updated.append(place)
                continue
            row = new_rows[index]
            fields = {
                key: row[key]
                for key in (
                    "name",
                    "kind",
                    "sido",
                    "sigungu",
                    "road_address",
                    "lat",
                    "lng",
                    "open_hours_raw",
                    "closed_days_raw",
                )
            }
            new.append(
                (
                    Place(
                        **fields,
                        source=SOURCE,
                        source_ids={SOURCE: refs},
                        source_written_at=row["written_at"],
                        hours=parse_hours(row["open_hours_raw"], row["closed_days_raw"]),
                        photo_urls=list(dict.fromkeys(urls))[: len(PHOTO_COLUMNS)],
                    ),
                    row["raw_policy"],
                    csv_area,
                )
            )

        Place.objects.bulk_update(updated, ["source_ids", "photo_urls"], batch_size=100)
        Place.objects.bulk_create([place for place, _, _ in new], batch_size=100)
        changed_policies = []
        for policy in PetPolicy.objects.filter(
            pk__in=area_updates, verified_at__isnull=True, pet_allowed=True, conflict=False
        ):
            area = area_updates[policy.pk]
            if (policy.area, policy.area_source, policy.parse_status) != (
                area,
                CSV_AREA_SOURCE,
                "parsed",
            ):
                policy.area, policy.area_source, policy.parse_status = (
                    area,
                    CSV_AREA_SOURCE,
                    "parsed",
                )
                changed_policies.append(policy)
        PetPolicy.objects.bulk_update(
            changed_policies, ["area", "area_source", "parse_status"], batch_size=100
        )
        policies, supplies = [], []
        items = {item.code: item for item in SupplyItem.objects.all()}
        names = {code: name for code, name, _ in SUPPLY_ITEMS}
        for place, raw_policy, csv_area in new:
            parsed = analyze_policy(raw_policy)
            if csv_area:
                parsed.update(area=csv_area, area_source=CSV_AREA_SOURCE, parse_status="parsed")
            policies.append(
                PetPolicy(
                    place=place,
                    pet_allowed=True,
                    raw_policy=raw_policy
                    or "팀 수집 자료에 반려동물 동반 가능으로 기재돼 있어요. 세부 규정은 확인해 주세요.",
                    **{
                        key: parsed[key]
                        for key in ("area", "area_source", "extra_fee", "parse_status")
                    },
                )
            )
            for code in parsed["supplies"]:
                if code not in items:
                    items[code], _ = SupplyItem.objects.get_or_create(
                        code=code, defaults={"name": names[code]}
                    )
                supplies.append(PlaceSupply(place=place, item=items[code]))
        PetPolicy.objects.bulk_create(policies, batch_size=100)
        PlaceSupply.objects.bulk_create(supplies, batch_size=100)
