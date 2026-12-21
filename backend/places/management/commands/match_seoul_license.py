import re
from collections import Counter
from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from places.models import MfdsStore, PetPolicy, Place
from places.regions import CAPITAL_REGIONS
from places.services.coords import in_capital_area, localdata_to_wgs84, to_wgs84
from places.services.csv_loader import SIDO_SHORT, iter_rows
from places.services.dedupe import is_same_place, normalize_name
from places.services.license_match import match_stores, road_key, role_of, sigungu_of

# region: license_columns
# 서울 열린데이터광장 OA-23056(일반음식점)·OA-23059(휴게음식점)의 머리글이에요.
LICENSE_COLUMNS = {
    "license_no": "관리번호",
    "state": "영업상태명",
    "detail": "상세영업상태명",
    "address": "도로명주소",
    "name": "사업장명",
    "upte": "업태구분명",
    "x": "X좌표",
    "y": "Y좌표",
}
MFDS_NOTE = "식품위생법에 따라 반려동물 동반 출입을 등록한 업소입니다 (식품안전나라)."
# endregion


def read_licenses(path, upjong, wanted_names, region="서울"):
    """서울시 파일을 한 줄씩 읽되, 식약처 업소 이름과 같은 줄만 골라 담아요(메모리 절약)."""
    columns = (
        LICENSE_COLUMNS
        if region == "서울"
        else {**LICENSE_COLUMNS, "x": "좌표정보(X)", "y": "좌표정보(Y)"}
    )
    for line, row in enumerate(iter_rows(path, skip_damaged=True)):
        if region != "서울" and line == 0 and not set(columns.values()) <= row.keys():
            raise CommandError(f"{path}: 인허가 CSV 머리글이 예상과 다릅니다.")
        name = (row.get(LICENSE_COLUMNS["name"]) or "").strip()
        if normalize_name(name) not in wanted_names:
            continue
        lic = {ours: (row.get(src) or "").strip() for ours, src in columns.items()}
        if region != "서울" and SIDO_SHORT.get(lic["address"].partition(" ")[0]) != region:
            continue
        # 서울시 파일 두 개를 하나로 합친 표에는 '업종' 열이 이미 있을 수 있어요
        lic["upjong"] = (row.get("업종") or upjong).strip()
        lic["is_open"] = lic["state"] == "영업/정상" and lic["detail"] == "영업"
        yield lic


class Command(BaseCommand):
    help = "③ 식약처 업소를 서울·경기·인천 인허가 자료와 짝지어 식당·카페를 저장해요 (기획서 3.3 ③)"

    def add_arguments(self, parser):
        parser.add_argument("--general", help="서울시 일반음식점 CSV (OA-23056)")
        parser.add_argument("--rest", help="서울시 휴게음식점 CSV (OA-23059)")
        parser.add_argument("--as-of", help="식약처 표를 내려받은 날 YYYY-MM-DD (기본: 오늘)")
        parser.add_argument(
            "--region",
            choices=CAPITAL_REGIONS,
            default="서울",
            help="경기·인천은 행정안전부 EPSG:5174 CSV",
        )
        parser.add_argument(
            "--dry-run", action="store_true", help="대조 결과를 확인하고 DB 반영은 되돌립니다"
        )

    # region: match_command
    def handle(self, general=None, rest=None, as_of=None, region="서울", dry_run=False, **opts):
        if not (general or rest):
            raise CommandError("--general 또는 --rest 로 인허가 CSV를 알려 주세요")
        as_of = date.fromisoformat(as_of) if as_of else date.today()
        stores = list(MfdsStore.objects.filter(region=region))
        if not stores:
            raise CommandError("먼저 load_mfds로 식약처 업소를 담아 주세요")

        wanted = {normalize_name(s.name) for s in stores}
        licenses = []
        for path, upjong in ((general, "일반음식점"), (rest, "휴게음식점")):
            if path:
                licenses += list(read_licenses(path, upjong, wanted, region))
        if region != "서울" and not licenses:
            raise CommandError(
                "해당 업소를 대조할 인허가 행을 찾지 못했습니다. 파일의 지역과 머리글을 확인해 주세요."
            )

        results = match_stores(
            [{"name": s.name, "upjong": s.upjong, "address": s.address} for s in stores], licenses
        )
        with transaction.atomic():
            self.apply_matches(stores, results, as_of, region)
            if dry_run:
                transaction.set_rollback(True)
                self.stdout.write("미리 보기 완료 (저장 없음)")

    def apply_matches(self, stores, results, as_of, region):
        counts, saved = Counter(), 0
        convert = to_wgs84 if region == "서울" else localdata_to_wgs84
        for store, res in zip(stores, results):
            lic, status = res["license"], res["status"]
            if status == "matched":
                try:
                    lat, lng = convert(float(lic["x"]), float(lic["y"]))
                except ValueError:
                    lat, lng = 0, 0
                if not in_capital_area(lat, lng):
                    status, lic = "not_found", None
            store.match_status = status
            store.license_no = lic["license_no"] if lic else ""
            store.upte = lic["upte"] if lic else ""
            store.role = role_of(lic["upte"]) if status == "matched" else ""
            store.lat, store.lng = (
                (round(lat, 6), round(lng, 6)) if status == "matched" else (None, None)
            )
            counts[status] += 1
            if status == "matched" and store.role != "extra":
                counts[store.role] += 1
                saved += self.save_place(store, lic, as_of)
        MfdsStore.objects.bulk_update(
            stores, ["match_status", "license_no", "upte", "role", "lat", "lng"]
        )

        out = self.stdout.write
        out(f"{region} 업소 {len(stores)}곳을 대조한 결과")
        for key, label in (
            ("matched", "일치"),
            ("name_only", "이름만 일치"),
            ("not_found", "못 찾음"),
            ("closed", "폐업·휴업"),
        ):
            out(f"{counts[key]:>6}  {label}")
        extra = counts["matched"] - counts["restaurant"] - counts["cafe"]
        out(
            f"일치한 곳의 역할: 식당 {counts['restaurant']} · 카페 {counts['cafe']} · 추가 분류 필요 {extra}"
        )
        out(self.style.SUCCESS(f"식당·카페 {saved}곳을 코스 후보로 저장했어요"))

    def save_place(self, store, lic, as_of):
        name = re.sub(r"^\s*(\(주\)|㈜)\s*", "", store.name)  # 앞의 '(주)'는 화면에 필요 없어요
        source = "mfds_seoul" if store.region == "서울" else "mfds_local"
        source_id = lic["license_no"]
        if source == "mfds_local":
            candidate = {"name": name, "lat": store.lat, "lng": store.lng}
            for existing in Place.objects.filter(sido=store.region):
                ids = existing.source_ids.get(source, [])
                ids = [ids] if isinstance(ids, str) else ids
                if source_id in ids:
                    return False
                if road_key(existing.road_address) == road_key(lic["address"]) and is_same_place(
                    candidate,
                    {"name": existing.name, "lat": float(existing.lat), "lng": float(existing.lng)},
                ):
                    existing.source_ids[source] = [*ids, source_id]
                    existing.save(update_fields=["source_ids"])
                    return False
        place, created = Place.objects.update_or_create(
            source=source,
            name=name,
            road_address=lic["address"],
            defaults=dict(
                kind=store.role,
                sido=store.region,
                sigungu=sigungu_of(lic["address"]),
                lat=store.lat,
                lng=store.lng,
                source_ids={source: source_id},
                source_written_at=as_of,  # 식약처 표를 확인한 날
            ),
        )
        if not PetPolicy.objects.filter(place=place, verified_at__isnull=False).exists():
            PetPolicy.objects.update_or_create(
                place=place,
                defaults=dict(pet_allowed=True, raw_policy=MFDS_NOTE, parse_status="partial"),
            )
        return created

    # endregion
