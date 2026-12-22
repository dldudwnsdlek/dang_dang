from datetime import date

from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import ProtectedError

from places.models import Place
from places.services.dedupe import find_duplicate_pairs

RULE_SOURCES = ("kcisa", "kto", "team")  # 규정 문장이 들어 있는 출처. 식약처는 '등록 사실'뿐이에요


class Command(BaseCommand):
    help = "⑤ 출처가 달라도 같은 장소(이름 비슷 + 50m 이내)를 하나로 합쳐요 (기획서 3.3 ⑤)"

    # region: pick_keeper
    @staticmethod
    def score(place):
        """남길 쪽을 고르는 점수: ① 규정 문장이 있는 출처 ② 더 최근 날짜 ③ 먼저 만든 것"""
        policy = getattr(place, "policy", None)
        newest = max(
            filter(None, [place.source_written_at, policy and policy.verified_at]), default=date.min
        )
        return (
            bool(policy and policy.verified_at),
            place.source in RULE_SOURCES,
            newest,
            -place.id,
        )

    @staticmethod
    def merge(keep, other):
        """남기는 쪽의 빈칸을 다른 쪽 정보로 채우고, 출처 목록은 둘 다 보존해요."""
        for source, value in other.source_ids.items():
            if source not in keep.source_ids:
                keep.source_ids[source] = value
                continue
            previous = keep.source_ids[source]
            ids = previous if isinstance(previous, list) else [previous]
            keep.source_ids[source] = list(
                dict.fromkeys(ids + (value if isinstance(value, list) else [value]))
            )
        keep.tags = list(dict.fromkeys(keep.tags + other.tags))
        if not keep.photo_urls:
            keep.photo_urls = other.photo_urls
        for field in ("road_address", "open_hours_raw", "closed_days_raw", "hours"):
            if not getattr(keep, field) and getattr(other, field):
                setattr(keep, field, getattr(other, field))
        keep.save()

    # endregion

    # region: dedupe_command
    @transaction.atomic
    def handle(self, **opts):
        places = list(Place.objects.filter(is_active=True).select_related("policy"))
        rows = [
            {"name": p.name, "lat": float(p.lat), "lng": float(p.lng), "source": p.source}
            for p in places
        ]
        gone, merged = set(), []
        for i, j in find_duplicate_pairs(rows):
            if places[i].id in gone or places[j].id in gone:
                continue
            keep, other = sorted((places[i], places[j]), key=self.score, reverse=True)
            self.merge(keep, other)
            gone.add(other.id)
            try:
                other.delete()
            except ProtectedError:
                other.is_active = False
                other.save(update_fields=["is_active"])
            merged.append(f"{keep.source}+{other.source}")
        self.stdout.write(
            f"같은 장소 {len(merged)}쌍을 합쳤어요 → 남은 장소 {Place.objects.filter(is_active=True).count()}곳"
        )
        for kind, n in sorted({m: merged.count(m) for m in set(merged)}.items()):
            self.stdout.write(f"  {kind}: {n}쌍")

    # endregion
