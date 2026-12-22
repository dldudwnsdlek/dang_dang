from collections import Counter

from django.core.management.base import BaseCommand
from django.db import transaction

from places.models import PetPolicy, PlaceSupply, SupplyItem
from places.services.hours import parse_hours
from places.services.policy_text import CSV_AREA_SOURCE, SUPPLY_ITEMS, analyze_policy


class Command(BaseCommand):
    help = "⑥ 규정·영업시간 원문을 구역·준비물·영업 요일 표로 정리해요 (기획서 3.3 ⑥). 몇 번을 실행해도 같아요"

    def add_arguments(self, parser):
        parser.add_argument(
            "--source", choices=["kcisa", "kto", "mfds_seoul", "mfds_local", "team"]
        )

    # region: prepare_command
    @transaction.atomic
    def handle(self, **opts):
        items = {
            code: SupplyItem.objects.get_or_create(code=code, defaults={"name": name})[0]
            for code, name, _ in SUPPLY_ITEMS
        }
        stats = Counter()
        policies = PetPolicy.objects.select_related("place")
        if opts.get("source"):
            policies = policies.filter(place__source=opts["source"])
        for policy in policies:
            place = policy.place
            if policy.verified_at:  # 사람이 확인한 값은 기계가 덮어쓰지 않아요
                stats["확인된 곳(건너뜀)"] += 1
                continue
            found = analyze_policy(policy.raw_policy)
            if policy.area_source == CSV_AREA_SOURCE:
                found.update(
                    area=policy.area, area_source=policy.area_source, parse_status="parsed"
                )
            policy.area, policy.area_source = found["area"], found["area_source"]
            policy.extra_fee, policy.parse_status = found["extra_fee"], found["parse_status"]
            policy.save(update_fields=["area", "area_source", "extra_fee", "parse_status"])
            stats[f"규정 {found['parse_status']}"] += 1

            wanted = [items[c] for c in found["supplies"]]
            PlaceSupply.objects.filter(place=place).exclude(item__in=wanted).delete()
            for item in wanted:
                PlaceSupply.objects.get_or_create(place=place, item=item)

            if place.open_hours_raw:
                place.hours = parse_hours(place.open_hours_raw, place.closed_days_raw)
                place.save(update_fields=["hours"])
                stats["영업시간 읽음" if place.hours else "영업시간 모름"] += 1
        for label, n in sorted(stats.items()):
            self.stdout.write(f"{n:>6}  {label}")
        self.stdout.write(self.style.SUCCESS("정리 완료"))

    # endregion
