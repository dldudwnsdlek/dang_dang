import csv
from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from places.models import PetPolicy, Place, PlaceSupply, SupplyItem
from places.services.hours import parse_hours

AREA_OF = {"실내": "indoor", "야외": "outdoor", "둘다": "both", "둘 다": "both"}
YES_NO = {"예": True, "아니오": False}
FIELDS = "이름,도로명주소,동반가능,동반구역,영업시간,휴무일,준비물,확인일,확인경로"


class Command(BaseCommand):
    help = "⑦ 팀이 직접 확인한 내용(D7 CSV)을 원문과 따로 기록해요 (기획서 3.3 ⑦)"

    def add_arguments(self, parser):
        parser.add_argument(
            "csv_path",
            help=FIELDS,
        )
        parser.add_argument(
            "--dry-run", action="store_true", help="저장 없이 행별 검증 결과만 출력"
        )

    # region: import_verified
    @transaction.atomic
    def handle(self, csv_path, dry_run, **opts):
        with open(csv_path, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            if set(reader.fieldnames or []) != set(FIELDS.split(",")):
                raise CommandError(f"CSV 헤더를 확인해 주세요. {FIELDS}")
            rows = list(reader)
        done, problems = 0, []
        for n, row in enumerate(rows, start=2):  # 엑셀처럼 머리글이 1번 줄, 첫 데이터가 2번 줄
            if None in row or None in row.values():
                problems.append(
                    f"{n}번 줄: 열 수를 확인해 주세요. 쉼표가 있는 값은 큰따옴표로 묶어 주세요."
                )
                continue
            row = {k: (v or "").strip() for k, v in row.items()}
            candidates = Place.objects.filter(name=row["이름"])
            if row["도로명주소"]:
                candidates = candidates.filter(road_address__startswith=row["도로명주소"])
            if candidates.count() != 1:
                problems.append(
                    f"{n}번 줄 '{row['이름']}': 장소를 딱 하나로 정하지 못했어요({candidates.count()}곳)"
                )
                continue
            try:
                when = date.fromisoformat(row["확인일"])
            except ValueError:
                problems.append(f"{n}번 줄 '{row['이름']}': 확인일(YYYY-MM-DD)이 필요해요")
                continue
            if when > timezone.localdate() or not row["확인경로"]:
                problems.append(f"{n}번 줄 '{row['이름']}': 실제 확인한 날짜와 경로가 필요해요")
                continue
            if (row["동반가능"] and row["동반가능"] not in YES_NO) or (
                row["동반구역"] and row["동반구역"] not in AREA_OF
            ):
                problems.append(
                    f"{n}번 줄 '{row['이름']}': 동반가능과 동반구역 표기를 확인해 주세요"
                )
                continue
            if not any(row[k] for k in ("동반가능", "동반구역", "영업시간", "준비물")):
                problems.append(f"{n}번 줄 '{row['이름']}': 확인한 항목이 없어요")
                continue
            if row["영업시간"] or row["휴무일"]:
                table = parse_hours(row["영업시간"], row["휴무일"])
                if table is None:
                    problems.append(
                        f"{n}번 줄 '{row['이름']}': 영업시간과 휴무일 형식을 확인해 주세요"
                    )
                    continue
            if row["준비물"]:
                codes = {c.strip() for c in row["준비물"].split(",")}
                items = list(SupplyItem.objects.filter(code__in=codes))
                if len(items) != len(codes):
                    problems.append(f"{n}번 줄 '{row['이름']}': 모르는 준비물 코드가 있어요")
                    continue
            done += 1
            if dry_run:
                continue
            place = candidates.get()
            policy, _ = PetPolicy.objects.get_or_create(place=place)
            if row["동반가능"] in YES_NO:
                policy.pet_allowed = YES_NO[row["동반가능"]]
            if row["동반구역"] in AREA_OF:
                policy.area, policy.parse_status = AREA_OF[row["동반구역"]], "parsed"
                policy.area_source = f"팀 확인({row['확인경로']})"[:120]
            policy.verified_at, policy.verified_channel = when, row["확인경로"][:40]
            policy.save()
            if row["영업시간"]:
                place.open_hours_raw, place.closed_days_raw = row["영업시간"], row["휴무일"]
                place.hours = table
                place.save()
            if row["준비물"]:
                PlaceSupply.objects.filter(place=place).delete()
                PlaceSupply.objects.bulk_create([PlaceSupply(place=place, item=i) for i in items])
        if dry_run:
            self.stdout.write(f"반영 가능 {done}행 · 점검 필요 {len(problems)}행 · DB 미변경")
        else:
            self.stdout.write(self.style.SUCCESS(f"확인 내용 {done}곳을 반영했어요"))
        for line in problems:
            self.stdout.write(self.style.WARNING(line))
        if not rows:
            raise CommandError("CSV에 확인한 줄이 없어요")

    # endregion
