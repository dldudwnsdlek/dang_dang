from collections import Counter

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from places.models import MfdsStore
from places.services.csv_loader import read_rows

# region: mfds_columns
# 식품안전나라 '반려동물 동반 가능 업소' 표의 머리글이에요.
MFDS_COLUMNS = {"name": "업소명", "upjong": "업종", "region": "지역", "address": "업소주소"}
CAPITAL = ("서울", "경기", "인천")
# endregion


class Command(BaseCommand):
    help = (
        "② 식약처 동반 가능 업소 표(CSV·엑셀)에서 수도권 업소를 임시 보관함에 담아요 (기획서 3.3 ②)"
    )

    def add_arguments(self, parser):
        parser.add_argument("path", help="식약처_동반업소.csv 또는 .xlsx")

    @transaction.atomic
    def handle(self, path, **opts):
        try:
            rows = read_rows(path)
            stores = [
                MfdsStore(**{ours: (r[src] or "").strip() for ours, src in MFDS_COLUMNS.items()})
                for r in rows
            ]
        except (OSError, KeyError) as e:
            raise CommandError(f"표를 읽지 못했어요: {e}")
        stores = [s for s in stores if s.region in CAPITAL]
        if not stores:
            raise CommandError("수도권 행이 없어 기존 자료를 유지합니다.")
        MfdsStore.objects.all().delete()  # 몇 번을 실행해도 같은 결과가 나오게 매번 새로 담아요
        MfdsStore.objects.bulk_create(stores)
        by_region = Counter(s.region for s in stores)
        self.stdout.write(
            f"수도권 업소 {len(stores)}곳을 담았어요: "
            + ", ".join(f"{k} {v}" for k, v in by_region.items())
        )
