import io
from datetime import date
from decimal import Decimal

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from places.models import PetPolicy, Place, PlaceSupply, SupplyItem

from .helpers import make_place, write_csv


def run(name, *args, **kw):
    out = io.StringIO()
    call_command(name, *args, stdout=out, **kw)
    return out.getvalue()


# region: test_dedupe_places
def test_출처가_달라도_같은_장소는_하나로_합치고_규정은_규정이_있는_쪽을_남긴다(db):
    old = make_place("초록뜰 카페", 37.5446, 127.0405, "kcisa", date(2022, 11, 30), "제한사항: 목줄",
                     open_hours_raw="매일 10:00~21:00", source_ids={"kcisa": "k1"})  # fmt: skip
    new = make_place("초록뜰카페", 37.5447, 127.0406, "mfds_seoul", date(2026, 12, 13), "식품안전나라 등록 업소",
                     source_ids={"mfds_seoul": "m1"}, road_address="서울특별시 성동구 왕십리로 1, 1층")  # fmt: skip
    make_place(
        "봄날식당", 37.5446, 127.0405, kind="restaurant"
    )  # 같은 자리지만 이름이 달라 다른 가게

    text = run("dedupe_places")

    assert "1쌍" in text and "남은 장소 2곳" in text
    keep = Place.objects.get(name="초록뜰 카페")
    assert not Place.objects.filter(id=new.id).exists() and keep.id == old.id
    assert keep.source == "kcisa" and keep.source_ids == {
        "kcisa": "k1",
        "mfds_seoul": "m1",
    }  # 출처 목록 보존
    assert keep.policy.raw_policy == "제한사항: 목줄" and keep.source_written_at == date(
        2022, 11, 30
    )  # 오래된 규정은 오래된 채로
    assert (
        keep.road_address.endswith("1층") and keep.open_hours_raw == "매일 10:00~21:00"
    )  # 빈칸은 채워요


def test_규정이_있는_출처끼리는_더_최근_날짜가_남는다(db):
    make_place("나무집 카페", 37.5, 127.0, "kcisa", date(2022, 1, 1), "제한사항: 목줄")
    newer = make_place(
        "나무집 카페", 37.5, 127.0, "kto", date(2026, 2, 24), "동반 유형: 전구역 동반가능"
    )
    run("dedupe_places")
    assert list(Place.objects.values_list("id", flat=True)) == [newer.id]


def test_합친_뒤_다시_실행해도_달라지지_않는다(db):
    make_place("나무집 카페", 37.5, 127.0, "kcisa")
    make_place("나무집 카페", 37.5, 127.0, "mfds_seoul")
    run("dedupe_places")
    assert "0쌍" in run("dedupe_places") and Place.objects.count() == 1


# endregion


# region: test_prepare
def test_원문을_구역_준비물_영업요일표로_정리한다(db):
    place = make_place(
        "느티공원", 37.5, 127.0, raw="제한사항: 야외만 반려동물 동반 가능, 목줄, 배변봉투\n추가 요금: 없음",
        open_hours_raw="화~일 09:00~18:00", closed_days_raw="매주 월요일",
    )  # fmt: skip
    text = run("prepare_places")
    place.refresh_from_db()
    policy = place.policy
    assert (policy.area, policy.parse_status, policy.extra_fee) == ("outdoor", "parsed", False)
    assert place.hours["0"] is None and place.hours["1"] == ["09:00", "18:00"]
    assert sorted(PlaceSupply.objects.values_list("item__code", flat=True)) == ["leash", "poop_bag"]
    assert "정리 완료" in text and SupplyItem.objects.count() == 10  # 준비물 표준 목록 10종


def test_다시_실행해도_결과가_같고_바뀐_원문은_따라간다(db):
    place = make_place("느티공원", 37.5, 127.0, raw="제한사항: 목줄, 매너벨트")
    run("prepare_places")
    run("prepare_places")
    assert PlaceSupply.objects.filter(place=place).count() == 2
    place.policy.raw_policy = "제한사항: 목줄"
    place.policy.save()
    run("prepare_places")
    assert list(PlaceSupply.objects.filter(place=place).values_list("item__code", flat=True)) == [
        "leash"
    ]


def test_사람이_확인한_값은_덮어쓰지_않는다(db):
    place = make_place("느티공원", 37.5, 127.0, raw="제한사항: 목줄")
    PetPolicy.objects.filter(place=place).update(
        area="both", verified_at=date(2026, 12, 14), parse_status="parsed"
    )
    run("prepare_places")
    assert PetPolicy.objects.get(place=place).area == "both"


# endregion


# region: test_check
def fill(n):
    """서로 100m 넘게 떨어진 장소 n곳"""
    Place.objects.bulk_create(
        Place(kind="cafe", name=f"가게{i}", sido="서울", sigungu="성동구", lat=Decimal("37.400000") + Decimal(i) * Decimal("0.0005"),
              lng=Decimal("127.0"), source="kcisa", source_written_at=date(2026, 12, 1))
        for i in range(n)
    )  # fmt: skip


def test_500곳이_넘고_문제가_없으면_통과한다(db):
    fill(500)
    text = run("check_places", "--strict")
    assert "500곳" in text and "모든 점검을 통과했어요" in text


def test_장소가_모자라면_실패하고_strict면_오류로_끝낸다(db):
    fill(3)
    assert "실패한 항목: 수량" in run("check_places")
    with pytest.raises(CommandError, match="통과하지 못했어요"):
        run("check_places", "--strict")


def test_범위_밖_좌표_중복_날짜_없음을_잡아낸다(db):
    fill(500)
    make_place("중복집", 37.7, 127.5)
    make_place("중복집", 37.7, 127.5001)  # 같은 이름, 8m
    make_place("바다집", 35.0, 125.0)  # 수도권 밖
    Place.objects.create(
        kind="cafe",
        name="날짜없는집",
        sido="서울",
        sigungu="성동구",
        lat=37.8,
        lng=127.6,
        source="kcisa",
    )
    text = run("check_places")
    assert (
        "수도권 범위 밖 1곳" in text and "50m 이내 1쌍" in text and "작성일·확인일 없음 1곳" in text
    )
    assert "실패한 항목: 좌표, 중복, 출처·날짜" in text


# endregion


# region: test_import_verified
def verified_csv(tmp_path, rows):
    head = [
        "이름",
        "도로명주소",
        "동반가능",
        "동반구역",
        "영업시간",
        "휴무일",
        "준비물",
        "확인일",
        "확인경로",
    ]
    return write_csv(tmp_path / "verified.csv", [dict(zip(head, r)) for r in rows])


def test_팀이_직접_확인한_내용을_반영하고_이후_정리가_덮어쓰지_않는다(db, tmp_path):
    place = make_place(
        "초록뜰 카페",
        37.5446,
        127.0405,
        raw="제한사항: 제한사항 없음",
        road_address="서울특별시 성동구 왕십리로 1",
    )
    run("prepare_places")  # 준비물 표준 목록을 만들어 둬요
    path = verified_csv(
        tmp_path,
        [
            [
                "초록뜰 카페",
                "서울특별시 성동구",
                "예",
                "야외",
                "화~일 10:00~21:00",
                "매주 월요일",
                "leash,poop_bag",
                "2026-12-15",
                "전화",
            ]
        ],
    )
    text = run("import_verified", str(path))
    place.refresh_from_db()
    policy = place.policy
    assert "1곳을 반영" in text
    assert (policy.area, policy.parse_status, policy.verified_at, policy.verified_channel) == (
        "outdoor",
        "parsed",
        date(2026, 12, 15),
        "전화",
    )
    assert "팀 확인(전화)" in policy.area_source
    assert (
        place.hours["0"] is None
        and place.hours["2"] == ["10:00", "21:00"]
        and place.open_hours_raw == "화~일 10:00~21:00"
    )
    assert sorted(PlaceSupply.objects.filter(place=place).values_list("item__code", flat=True)) == [
        "leash",
        "poop_bag",
    ]
    run("prepare_places")  # 기계 정리가 다시 돌아도
    assert PetPolicy.objects.get(place=place).area == "outdoor"  # 확인한 값은 그대로예요


def test_장소를_못_정하거나_날짜가_틀리면_그_줄만_알려_준다(db, tmp_path):
    make_place("초록뜰 카페", 37.5446, 127.0405)
    make_place("같은이름", 37.5, 127.0)
    make_place("같은이름", 37.6, 127.1)
    path = verified_csv(tmp_path, [
        ["없는 가게", "", "예", "", "", "", "", "2026-12-15", "전화"],
        ["같은이름", "", "예", "", "", "", "", "2026-12-15", "전화"],
        ["초록뜰 카페", "", "예", "", "", "", "", "12월 15일", "전화"],
        ["초록뜰 카페", "", "아니오", "", "", "", "", "2026-12-15", "홈페이지"],
    ])  # fmt: skip
    text = run("import_verified", str(path))
    assert (
        "2번 줄 '없는 가게'" in text
        and "3번 줄 '같은이름'" in text
        and "4번 줄 '초록뜰 카페': 확인일" in text
    )
    assert "1곳을 반영" in text
    assert (
        Place.objects.get(name="초록뜰 카페").policy.pet_allowed is False
    )  # '아니오'도 소중한 확인 결과예요


# endregion


# region: test_fixture
def test_fixture로_내보냈다_다시_넣어도_같은_데이터(db, tmp_path):
    call_command("seed_demo_places")
    run("prepare_places")
    before = {
        p.name: (p.kind, str(p.lat), p.hours, p.policy.area)
        for p in Place.objects.select_related("policy")
    }
    files = {
        "places.json": ["places.place"],
        "policies.json": ["places.petpolicy"],
        "supplies.json": ["places.supplyitem", "places.placesupply"],
    }
    for name, labels in files.items():
        call_command("dumpdata", *labels, indent=2, output=str(tmp_path / name))

    Place.objects.all().delete()
    SupplyItem.objects.all().delete()
    assert Place.objects.count() == 0

    call_command("loaddata", *[str(tmp_path / n) for n in files])  # 팀원 컴퓨터에서 하는 일
    after = {
        p.name: (p.kind, str(p.lat), p.hours, p.policy.area)
        for p in Place.objects.select_related("policy")
    }
    assert after == before and len(before) == 6 and SupplyItem.objects.count() == 10


# endregion
