from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from places.models import PetPolicy, Place
from places.services import kto
from places.services.policy_text import ambiguous_pet_evidence, analyze_policy, decide_area


class Command(BaseCommand):
    help = "④ 한국관광공사 반려동물 동반여행 API에서 장소와 동반 조건을 가져와요 (기획서 3.3 ④)"

    def add_arguments(self, parser):
        parser.add_argument("--cafes", action="store_true", help="관광공사 FD05 카페만 수집")
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="API 응답과 실내 동반 카페 수만 확인하고 저장하지 않아요.",
        )
        parser.add_argument(
            "--max-calls",
            type=int,
            default=0,
            help="목록과 상세 합산 호출 상한. 초과하면 저장하지 않아요. 0이면 제한 없음",
        )
        parser.add_argument("--regions", nargs="+", default=["서울", "경기", "인천"])
        parser.add_argument("--page-size", type=int, default=100)
        parser.add_argument("--limit", type=int, default=0, help="시험 삼아 이만큼만 (0이면 전부)")

    # region: load_kto
    def handle(self, regions, page_size, limit, dry_run, max_calls, cafes, **opts):
        if page_size < 1 or min(limit, max_calls) < 0:
            raise CommandError("페이지 크기는 양수, 한도는 0 이상으로 입력해 주세요.")
        self.dry_run = dry_run
        self.calls = 0

        def fetch(*args, **kwargs):
            if max_calls and self.calls >= max_calls:
                raise CommandError("호출 한도에 도달해 중단했어요. 기존 자료를 유지했어요.")
            self.calls += 1
            return kto.call(*args, **kwargs)

        key = settings.KTO_SERVICE_KEY
        if not key:
            raise CommandError("KTO_SERVICE_KEY가 비어 있어요. backend/.env 를 확인하세요")
        unknown = [r for r in regions if r not in kto.REGION_CODES]
        if unknown:
            raise CommandError(f"모르는 지역: {unknown} (서울·경기·인천 중에서 골라 주세요)")
        filters = {"lclsSystm1": "FD", "lclsSystm2": "FD05"} if cafes else {}
        pending = []
        skipped = 0
        try:
            for region in regions:
                page = 1
                expected = None
                seen = set()
                while True:
                    items, total = fetch(
                        "areaBasedList2", key, numOfRows=page_size, pageNo=page,
                        arrange="C", lDongRegnCd=kto.REGION_CODES[region],**filters,
                    )  # fmt: skip
                    if expected is None:
                        expected = total
                    ids = {str(i["contentid"]) for i in items}
                    if (
                        expected != total
                        or len(items) != min(page_size, total - len(seen))
                        or len(ids) != len(items)
                        or ids & seen
                    ):
                        raise CommandError("목록이 누락되거나 중복됐어요. 기존 자료를 유지했어요.")
                    seen.update(ids)
                    for item in items:
                        place = kto.to_place_dict(item)
                        if (
                            place is None
                            or place["sido"] != region
                            or (cafes and place["kind"] != "cafe")
                        ):  # 숙박이거나 좌표·주소가 비어 있으면 건너뛰어요
                            skipped += 1
                            continue
                        detail, _ = fetch(
                            "detailPetTour2",
                            key,
                            contentId=place["content_id"],
                            numOfRows=1,
                            pageNo=1,
                        )
                        if (
                            detail
                            and str(detail[0].get("contentid", place["content_id"]))
                            != place["content_id"]
                        ):
                            raise CommandError("장소와 규정 번호가 달라요. 기존 자료를 유지했어요.")
                        raw = kto.policy_text(detail[0]) if detail else ""
                        if not raw or not place["written_at"]:
                            skipped += 1
                            continue
                        pending.append((place, raw))
                        if limit and len(pending) >= limit:
                            return self.apply_batch(pending, skipped)
                    if not items or page * page_size >= total:
                        break
                    page += 1
        except kto.KtoError as e:
            raise CommandError(str(e))
        except (KeyError, ValueError, TypeError, AttributeError) as e:
            raise CommandError("관광공사 응답 형식을 확인해 주세요. 기존 자료를 유지했어요.") from e
        self.apply_batch(pending, skipped)

    @transaction.atomic
    def apply_batch(self, pending, skipped):
        # 외부 응답 수집 중에는 SQLite 쓰기 잠금을 잡지 않는다.
        if self.dry_run:
            indoor = sum(
                1
                for p, raw in pending
                if p["kind"] == "cafe" and decide_area(raw)[0] in ("indoor", "both")
            )
            self.stdout.write(
                f"저장 전 점검 · API {self.calls}회 · 후보 {len(pending)}곳 · 실내 동반 카페 {indoor}곳 · 건너뜀 {skipped}곳 · DB 미변경"
            )
            return
        for place, raw in pending:
            self.save(place, raw)
        self.report(len(pending), skipped)

    def save(self, p, raw):
        place, _ = Place.objects.update_or_create(
            source="kto",
            name=p["name"],
            road_address=p["road_address"],
            defaults=dict(
                kind=p["kind"], sido=p["sido"], sigungu=p["sigungu"], lat=p["lat"], lng=p["lng"],
                source_ids={"kto": p["content_id"]}, source_written_at=p["written_at"],
            ),
        )  # fmt: skip
        if PetPolicy.objects.filter(place=place, verified_at__isnull=False).exists():
            return
        found = analyze_policy(raw)
        PetPolicy.objects.update_or_create(
            place=place,
            defaults=dict(
                pet_allowed=None if ambiguous_pet_evidence(raw) else True,
                raw_policy=raw,
                area=found["area"],
                area_source=found["area_source"],
                parse_status=found["parse_status"],
                extra_fee=found["extra_fee"],
            ),
        )

    def report(self, saved, skipped):
        self.stdout.write(self.style.SUCCESS(f"관광공사 장소 {saved}곳 저장 (건너뜀 {skipped}곳)"))

    # endregion
