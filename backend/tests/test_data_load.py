import io
from datetime import date

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from openpyxl import Workbook
from pyproj import Transformer

from places.models import MfdsStore, PetPolicy, Place
from places.services import kto
from places.services.csv_loader import read_rows
from places.services.license_match import match_stores, road_key, role_of, sigungu_of

from .helpers import kcisa_row, write_csv, xy_of


def run(name, *args, **kw):
    out = io.StringIO()
    call_command(name, *args, stdout=out, **kw)
    return out.getvalue()


# region: test_load_kcisa
def sample_rows():
    return [
        kcisa_row(
            "느티공원",
            category="여행지",
            road_address="서울특별시 성동구 왕십리로 10",
            restrictions="야외만 반려동물 동반 가능",
            written_at="2022-11-30",
        ),
        kcisa_row(
            "느티공원",
            category="여행지",
            road_address="서울특별시 성동구 왕십리로 10",
            restrictions="목줄",
            written_at="2025-03-01",
        ),  # 같은 가게의 더 새로운 기록
        kcisa_row(
            "초록뜰 카페",
            sido="경기도",
            sigungu="성남시",
            lat="37.4201",
            lng="127.1262",
            road_address="경기도 성남시 분당구 정자로 3",
            open_hours="화~일 10:00~21:00",
            closed_days="매주 월요일",
        ),
        kcisa_row(
            "부산 바다 카페", sido="부산광역시", lat="35.1587", lng="129.1604"
        ),  # 수도권이 아님
        kcisa_row("동반 안 되는 곳", pet_ok="N", road_address="서울특별시 성동구 왕십리로 77"),
        kcisa_row("낯선 종류", category="공원", road_address="서울특별시 성동구 왕십리로 88"),
        kcisa_row("좌표 없는 곳", lat="", lng="", road_address="서울특별시 성동구 왕십리로 99"),
        kcisa_row(
            "바다 한가운데", lat="35.0", lng="125.0", road_address="서울특별시 성동구 왕십리로 11"
        ),
    ]


@pytest.mark.parametrize("enc", ["utf-8-sig", "cp949"])
def test_문화정보원_CSV를_걸러서_저장한다(db, tmp_path, enc):
    path = write_csv(tmp_path / "kcisa.csv", sample_rows(), enc)
    text = run("load_kcisa", str(path))
    assert "     8  읽은 줄" in text and "(중복 1줄)" in text
    assert Place.objects.count() == 2
    park = Place.objects.get(name="느티공원")
    assert (park.kind, park.sido, park.sigungu, park.source) == (
        "attraction",
        "서울",
        "성동구",
        "kcisa",
    )
    assert park.source_written_at == date(2025, 3, 1)  # 더 새로운 기록이 남았어요
    assert "목줄" in park.policy.raw_policy and "야외만" not in park.policy.raw_policy
    assert park.policy.pet_allowed is True and park.policy.parse_status == "none"  # 정리는 ⑥에서
    cafe = Place.objects.get(name="초록뜰 카페")
    assert cafe.sido == "경기" and cafe.open_hours_raw == "화~일 10:00~21:00"
    assert cafe.closed_days_raw == "매주 월요일" and cafe.hours is None  # hours는 ⑥에서 채워요


def test_두_번_실행해도_장소가_늘지_않는다(db, tmp_path):
    path = write_csv(tmp_path / "kcisa.csv", sample_rows())
    run("load_kcisa", str(path))
    again = run("load_kcisa", str(path))
    assert Place.objects.count() == 2 and PetPolicy.objects.count() == 2
    assert "새로 0곳, 다시 저장 0곳, 유지 2곳" in again


def test_열이_없으면_친절하게_알려_준다(db, tmp_path):
    path = write_csv(tmp_path / "wrong.csv", [{"이름": "가", "위도": "1"}])
    with pytest.raises(CommandError, match="COLUMN_MAP"):
        run("load_kcisa", str(path))


# endregion


# region: test_match
def store(name, address, upjong="일반음식점"):
    return {"name": name, "address": address, "upjong": upjong}


def lic(name, address, upjong="일반음식점", is_open=True, x="1", y="1", upte="한식"):
    return {
        "name": name,
        "address": address,
        "upjong": upjong,
        "is_open": is_open,
        "x": x,
        "y": y,
        "upte": upte,
    }


ADDR = "서울특별시 성동구 왕십리로 1"


def status_of(stores, licenses):
    return [r["status"] for r in match_stores(stores, licenses)]


def test_이름_도로명주소_업종이_같으면_일치():
    got = match_stores(
        [store("(주) 봄날식당", ADDR + "(1층 행당동)")], [lic("봄날 식당", ADDR + ", 1층 (행당동)")]
    )
    assert got[0]["status"] == "matched" and got[0]["license"]["upte"] == "한식"


def test_업종이_다르면_일치가_아니다():
    assert status_of([store("봄날식당", ADDR)], [lic("봄날식당", ADDR, upjong="휴게음식점")]) == [
        "name_only"
    ]


def test_이름만_같고_주소가_다르면_이름만_일치():
    assert status_of(
        [store("봄날식당", ADDR)], [lic("봄날식당", "서울특별시 성동구 마조로 5")]
    ) == ["name_only"]


def test_폐업한_곳은_closed():
    assert status_of([store("봄날식당", ADDR)], [lic("봄날식당", ADDR, is_open=False)]) == [
        "closed"
    ]


def test_서울시_자료에_없으면_못_찾음():
    assert status_of([store("봄날식당", ADDR)], [lic("다른가게", ADDR)]) == ["not_found"]


def test_짝이_둘_이상이면_사람이_보게_name_only():
    two = [lic("봄날식당", ADDR), lic("봄날식당", ADDR + ", 2층")]
    assert status_of([store("봄날식당", ADDR)], two) == ["name_only"]
    assert (
        status_of([store("봄날식당", ADDR), store("봄날 식당", ADDR)], [lic("봄날식당", ADDR)])
        == ["name_only"] * 2
    )


def test_좌표가_비어_있으면_위치를_모르니_못_찾음으로_본다():
    assert status_of([store("봄날식당", ADDR)], [lic("봄날식당", ADDR, x="", y=" ")]) == [
        "not_found"
    ]


def test_도로명주소를_건물번호까지만_자른다():
    assert road_key("서울특별시 마포구 토정로 39, 1층 (합정동)") == "서울특별시마포구토정로39"
    assert (
        road_key("서울특별시 동작구 사당로 304(1층,2층,3층 사당동)") == "서울특별시동작구사당로304"
    )
    assert road_key("서울특별시 중구 다산로38길 11") == "서울특별시중구다산로38길11"
    assert road_key("경기도 성남시 분당구 정자로 3") == "경기도성남시분당구정자로3"
    assert sigungu_of("경기도 성남시 분당구 정자로 3") == "성남시 분당구"
    assert road_key("인천광역시 강화군 길상면 해안남로 530") == "인천광역시강화군길상면해안남로530"
    assert sigungu_of(ADDR) == "성동구"


@pytest.mark.parametrize(
    "upte, role",
    [
        ("한식", "restaurant"),
        ("경양식", "restaurant"),
        ("커피숍", "cafe"),
        ("까페", "cafe"),
        ("호프/통닭", "extra"),
        ("기타", "extra"),
    ],
)
def test_업태로_식당과_카페를_가른다(upte, role):
    assert role_of(upte) == role


# endregion


# region: test_match_command
def write_mfds(tmp_path):
    rows = [
        {
            "연번": "1",
            "업소명": "(주) 봄날식당",
            "업종": "일반음식점",
            "지역": "서울",
            "업소주소": ADDR + "(1층 행당동)",
        },
        {
            "연번": "2",
            "업소명": "초록뜰카페",
            "업종": "휴게음식점",
            "지역": "서울",
            "업소주소": "서울특별시 성동구 마조로 5",
        },
        {
            "연번": "3",
            "업소명": "별빛호프",
            "업종": "일반음식점",
            "지역": "서울",
            "업소주소": "서울특별시 성동구 행당로 9",
        },
        {
            "연번": "4",
            "업소명": "없는가게",
            "업종": "일반음식점",
            "지역": "서울",
            "업소주소": "서울특별시 성동구 행당로 1",
        },
        {
            "연번": "5",
            "업소명": "경기 가게",
            "업종": "일반음식점",
            "지역": "경기",
            "업소주소": "경기도 성남시 분당구 정자로 3",
        },
        {
            "연번": "6",
            "업소명": "부산 가게",
            "업종": "일반음식점",
            "지역": "부산",
            "업소주소": "부산광역시 중구 1",
        },
    ]
    return write_csv(tmp_path / "mfds.csv", rows)


def license_rows():
    x, y = xy_of(37.5446, 127.0405)
    head = [
        "관리번호",
        "영업상태명",
        "상세영업상태명",
        "폐업일자",
        "도로명주소",
        "사업장명",
        "업태구분명",
        "X좌표",
        "Y좌표",
        "소재지전화",
    ]

    def row(no, name, addr, upte, state="영업/정상", detail="영업"):
        return dict(zip(head, [no, state, detail, "", addr, name, upte, x, y, "02-000-0000"]))

    return [
        row("3040000-101-2026-00001", "봄날식당", ADDR + ", 1층 (행당동)", "한식"),
        row("3040000-104-2026-00002", "초록뜰카페", "서울특별시 성동구 마조로 5", "커피숍"),
        row("3040000-101-2026-00003", "별빛호프", "서울특별시 성동구 행당로 9", "호프/통닭"),
        row(
            "3040000-101-2020-00004",
            "없는가게",
            "서울특별시 성동구 행당로 1",
            "한식",
            state="폐업",
            detail="폐업",
        ),
    ]


def test_식약처_업소를_서울시_자료와_짝지어_식당_카페만_저장한다(db, tmp_path):
    run("load_mfds", str(write_mfds(tmp_path)))
    assert MfdsStore.objects.count() == 5 and not MfdsStore.objects.filter(region="부산")
    rows = license_rows()
    general = write_csv(
        tmp_path / "general.csv", [r for r in rows if r["업태구분명"] != "커피숍"], "cp949"
    )
    rest = write_csv(
        tmp_path / "rest.csv", [r for r in rows if r["업태구분명"] == "커피숍"], "cp949"
    )
    text = run(
        "match_seoul_license",
        "--general",
        str(general),
        "--rest",
        str(rest),
        "--as-of",
        "2026-12-13",
    )

    assert "     3  일치" in text and "     1  폐업·휴업" in text
    assert "식당 1 · 카페 1 · 추가 분류 필요 1" in text and "2곳을" in text
    status = {s.name: (s.match_status, s.role) for s in MfdsStore.objects.all()}
    assert status["(주) 봄날식당"] == ("matched", "restaurant")
    assert status["초록뜰카페"] == ("matched", "cafe")
    assert status["별빛호프"] == ("matched", "extra")  # 주점류는 코스 후보로 쓰지 않아요
    assert (
        status["없는가게"][0] == "closed" and status["경기 가게"][0] == ""
    )  # 서울이 아니면 대조 전

    assert sorted(Place.objects.values_list("name", flat=True)) == [
        "봄날식당",
        "초록뜰카페",
    ]  # '(주)'는 뗐어요
    place = Place.objects.get(name="봄날식당")
    assert (place.kind, place.source, place.sigungu, place.source_written_at) == (
        "restaurant",
        "mfds_seoul",
        "성동구",
        date(2026, 12, 13),
    )
    assert place.source_ids == {"mfds_seoul": "3040000-101-2026-00001"}
    assert abs(float(place.lat) - 37.5446) < 0.0001 and abs(float(place.lng) - 127.0405) < 0.0001
    assert place.policy.pet_allowed is True and place.policy.area is None


def test_load_mfds를_먼저_하지_않으면_안내한다(db, tmp_path):
    with pytest.raises(CommandError, match="load_mfds"):
        run("match_seoul_license", "--general", str(tmp_path / "x.csv"))


def test_엑셀_파일도_읽는다(db, tmp_path):
    wb = Workbook()
    ws = wb.active
    ws.append(["연번", "업소명", "업종", "지역", "업소주소"])
    ws.append([1, "봄날식당", "일반음식점", "서울", ADDR])
    path = tmp_path / "mfds.xlsx"
    wb.save(path)
    assert read_rows(path)[0]["업소명"] == "봄날식당"
    run("load_mfds", str(path))
    assert MfdsStore.objects.get().name == "봄날식당"


# endregion


# region: test_kto
LIST_ITEM = {  # 매뉴얼 v4.1 areaBasedList2 응답의 모양(값은 가상)
    "addr1": "서울특별시 성동구 왕십리로 1", "addr2": "2층", "contentid": "900001", "contenttypeid": "82",
    "mapx": "127.0405", "mapy": "37.5446", "modifiedtime": "20260224121340", "title": "초록뜰 카페",
    "lDongRegnCd": "11", "lDongSignguCd": "200", "lclsSystm1": "FD", "lclsSystm2": "FD05", "lclsSystm3": "FD050100",
}  # fmt: skip
DETAIL_ITEM = {  # detailPetTour2 응답의 모양(값은 가상)
    "contentid": "900001", "acmpyTypeCd": "전구역 동반가능", "acmpyPsblCpam": "소형·중형견",
    "acmpyNeedMtr": "목줄 착용", "etcAcmpyInfo": "- 배변봉투 지참 필수", "relaAcdntRiskMtr": "",
}  # fmt: skip


def test_관광공사_응답을_우리_장소로_바꾼다():
    got = kto.to_place_dict(LIST_ITEM)
    assert (got["kind"], got["name"], got["sido"], got["sigungu"]) == (
        "cafe",
        "초록뜰 카페",
        "서울",
        "성동구",
    )
    assert (got["lat"], got["lng"]) == (37.5446, 127.0405)  # mapy가 위도, mapx가 경도
    assert got["written_at"] == date(2026, 2, 24) and got["content_id"] == "900001"
    assert got["road_address"] == "서울특별시 성동구 왕십리로 1 2층"


@pytest.mark.parametrize(
    "lcls1, lcls2, kind",
    [
        ("AC", "AC01", None),
        ("FD", "FD05", "cafe"),
        ("FD", "FD01", "restaurant"),
        ("FD", "FD03", None),
        ("NA", "NA04", "attraction"),
    ],
)
def test_분류체계를_우리_종류로(lcls1, lcls2, kind):
    assert kto.kind_of(lcls1, lcls2) == kind


def test_쓸_수_없는_응답은_None():
    assert kto.to_place_dict({**LIST_ITEM, "mapx": ""}) is None
    assert kto.to_place_dict({**LIST_ITEM, "lclsSystm1": "AC"}) is None
    assert kto.to_place_dict({k: v for k, v in LIST_ITEM.items() if k != "title"}) is None


def test_동반_정보를_규정_원문_글로_모은다():
    text = kto.policy_text(DETAIL_ITEM)
    assert text.splitlines()[0] == "동반 유형: 전구역 동반가능" and "사고 대비사항" not in text


class FakeResponse:
    def __init__(self, body):
        self.body = body

    def raise_for_status(self):
        pass

    def json(self):
        return {"response": self.body}


def ok_body(items, total):
    return {
        "header": {"resultCode": "0000", "resultMsg": "OK"},
        "body": {"items": {"item": items} if items else "", "totalCount": total},
    }


@pytest.fixture
def fake_kto(monkeypatch, settings):
    settings.KTO_SERVICE_KEY = "test-key-not-real"
    calls = []

    def fake_get(url, params, timeout):
        calls.append((url.rsplit("/", 1)[1], params, timeout))
        if url.endswith("areaBasedList2"):
            return FakeResponse(
                ok_body(
                    [LIST_ITEM] if params["lDongRegnCd"] == "11" else [],
                    1 if params["lDongRegnCd"] == "11" else 0,
                )
            )
        return FakeResponse(ok_body(DETAIL_ITEM, 1))  # 한 건이면 목록이 아니라 사전으로 와요

    monkeypatch.setattr(kto.requests, "get", fake_get)
    return calls


def test_관광공사_명령이_목록과_상세를_이어서_저장한다(db, fake_kto):
    text = run("load_kto_pet")
    place = Place.objects.get()
    assert (place.source, place.kind, place.source_ids) == ("kto", "cafe", {"kto": "900001"})
    assert (
        place.policy.raw_policy.startswith("동반 유형: 전구역 동반가능")
        and place.policy.pet_allowed is True
    )
    assert "1곳 저장" in text
    names = [c[0] for c in fake_kto]
    assert (
        names.count("areaBasedList2") == 3 and names.count("detailPetTour2") == 1
    )  # 서울·경기·인천
    assert all(c[2] == 5 for c in fake_kto)  # 모든 호출에 5초 제한


def test_모르는_지역은_호출하기_전에_알려_준다(db, fake_kto):
    with pytest.raises(CommandError, match="모르는 지역"):
        run("load_kto_pet", "--regions", "강원")
    assert fake_kto == []  # 서버를 한 번도 부르지 않았어요


def test_관광공사_키가_없으면_안내한다(db, settings):
    settings.KTO_SERVICE_KEY = ""
    with pytest.raises(CommandError, match="KTO_SERVICE_KEY"):
        run("load_kto_pet")


def test_관광공사가_오류를_돌려주면_키를_숨기고_알린다(db, monkeypatch, settings):
    settings.KTO_SERVICE_KEY = "test-key-not-real"
    body = {
        "header": {"resultCode": "0030", "resultMsg": "SERVICE KEY IS NOT REGISTERED"},
        "body": {},
    }
    monkeypatch.setattr(kto.requests, "get", lambda url, params, timeout: FakeResponse(body))
    with pytest.raises(CommandError) as err:
        run("load_kto_pet")
    assert "0030" in str(err.value) and "test-key-not-real" not in str(err.value)


def test_네트워크가_끊겨도_키를_드러내지_않는다(db, monkeypatch, settings):
    settings.KTO_SERVICE_KEY = "test-key-not-real"

    def boom(url, params, timeout):
        raise kto.requests.ConnectionError(f"failed: {url}?serviceKey={params['serviceKey']}")

    monkeypatch.setattr(kto.requests, "get", boom)
    with pytest.raises(CommandError) as err:
        run("load_kto_pet")
    assert "ConnectionError" in str(err.value) and "test-key-not-real" not in str(err.value)


# endregion


def test_category_and_both_source_ids_survive_merge_and_reload(db, tmp_path):
    path = write_csv(
        tmp_path / "new.csv",
        [
            kcisa_row("느티공원", category="여행지", road_address="서울 성동구 A"),
            kcisa_row("느티 공원", category="여행지", road_address="서울 성동구 B"),
        ],
    )
    assert "새로 2곳" in run("load_kcisa", str(path), "--dry-run")
    assert not Place.objects.exists()
    run("load_kcisa", str(path))
    run("dedupe_places")
    p = Place.objects.get()
    assert set(p.source_ids["kcisa"]) == {"느티공원|서울 성동구 A", "느티 공원|서울 성동구 B"}
    assert "산책" in p.tags
    p.policy.pet_allowed = False
    p.policy.verified_at = date(2026, 12, 15)
    p.policy.save()
    assert "새로 0곳, 다시 저장 0곳, 유지 2곳" in run("load_kcisa", str(path))
    assert Place.objects.get().id == p.id
    p.policy.refresh_from_db()
    assert not p.policy.pet_allowed


def test_team_csv_adds_eligible_places_preserving_existing_records(db, tmp_path, api):
    existing = Place.objects.create(
        name="기존 카페",
        kind="cafe",
        source="kcisa",
        sido="서울",
        sigungu="성동구",
        lat=37.5446,
        lng=127.0405,
        road_address=ADDR,
        source_written_at=date(2025, 3, 24),
    )
    PetPolicy.objects.create(place=existing, pet_allowed=False, verified_at=date(2026, 12, 15))
    cafe_photo = "https://example.com/cafe.jpg"
    restaurant_photo = "https://example.com/restaurant.jpg"
    restaurant_second_photo = "https://example.com/restaurant-terrace.jpg"
    new_address = "서울특별시 성동구 마조로 8"
    new = kcisa_row(
        "새 식당",
        lat="37.55",
        category="식당",
        road_address=new_address,
        open_hours="정보없음",
        restrictions="정보없음",
        has_indoor="Y",
        has_outdoor="N",
    )
    path = write_csv(
        tmp_path / "places.csv",
        [
            {
                **kcisa_row("기존 카페", road_address=ADDR),
                "기본 정보_장소설명": "카페",
                "사진1_URL": cafe_photo,
                "사진2_URL": cafe_photo,
                "사진3_URL": "http://example.com/invalid.jpg",
            },
            {**new, "기본 정보_장소설명": "한식", "사진1_URL": restaurant_photo},
            {**new, "기본 정보_장소설명": "한식", "사진2_URL": restaurant_second_photo},
            {**kcisa_row("기존 카페", road_address=ADDR, lat="37.6"), "기본 정보_장소설명": "카페"},
            {**kcisa_row("호프", category="식당"), "기본 정보_장소설명": "호프,요리주점"},
            {**kcisa_row("숙소", category="펜션"), "기본 정보_장소설명": "펜션"},
        ],
    )
    review = tmp_path / "review.csv"
    args = (str(path), "--review-output", str(review))
    run("load_team_places", *args, "--dry-run")
    assert Place.objects.count() == 1
    existing.refresh_from_db()
    assert existing.photo_urls == []

    assert "새 장소 생략 2행" in run("load_team_places", *args, "--photos-only")
    assert Place.objects.count() == 1
    existing.refresh_from_db()
    assert existing.photo_urls == [cafe_photo]

    run("load_team_places", *args)
    assert [r["처리"] for r in read_rows(review)] == [
        "이미 반영",
        "신규",
        "CSV 중복 병합",
        "동일 장소·좌표 재확인",
        "주점 분류 제외",
        "범위 밖",
    ]
    assert "이미 반영 3행" in run("load_team_places", *args)
    assert Place.objects.count() == 2
    existing.refresh_from_db()
    assert existing.source == "kcisa" and existing.source_written_at == date(2025, 3, 24)
    assert not existing.policy.pet_allowed and existing.policy.verified_at == date(2026, 12, 15)
    assert existing.photo_urls == [cafe_photo]
    assert len(existing.source_ids["team_csv"]) == 1
    restaurant = Place.objects.get(name="새 식당")
    assert restaurant.kind == "restaurant" and restaurant.policy.pet_allowed
    assert restaurant.hours is None and restaurant.policy.area is None
    assert restaurant.policy.verified_at is None
    assert len(restaurant.source_ids["team_csv"]) == 2
    expected_photos = [restaurant_photo, restaurant_second_photo]
    assert restaurant.photo_urls == expected_photos
    assert api.get(f"/api/v1/places/{restaurant.id}/").data["photo_urls"] == expected_photos
    assert api.get("/api/v1/places/", {"q": restaurant.name}).data["results"][0]["photo_urls"] == (
        expected_photos
    )

    without_photos = write_csv(
        tmp_path / "legacy.csv",
        [{**kcisa_row("기존 카페", road_address=ADDR), "기본 정보_장소설명": "카페"}],
    )
    run("load_team_places", str(without_photos))
    existing.refresh_from_db()
    assert existing.photo_urls == [cafe_photo]


def test_team_csv_can_use_dog_access_flags_for_existing_place(db, tmp_path, api):
    row = kcisa_row("실내 카페", has_indoor="Y", has_outdoor="N", restrictions="실외만 동반 가능")
    path = str(write_csv(tmp_path / "areas.csv", [row]))
    run("load_team_places", path)
    place = Place.objects.get()
    assert place.policy.area == "outdoor"

    run("load_team_places", path, "--apply-area-flags", "--dry-run")
    place.policy.refresh_from_db()
    assert place.policy.area == "outdoor"
    run("load_team_places", path, "--apply-area-flags")
    run("prepare_places")
    place.policy.refresh_from_db()
    assert place.policy.area == "indoor"
    assert "실외만 동반 가능" in place.policy.raw_policy
    assert place.policy.verified_at is None
    result = api.get(f"/api/v1/places/{place.pk}/check/?area=indoor")
    assert result.data["policy"]["area"] == "indoor"
    assert "AREA_UNKNOWN" not in {reason["code"] for reason in result.data["reasons"]}


def test_mfds_export_with_incorrect_dimensions(db, tmp_path):
    import zipfile

    book = Workbook()
    book.active.append(["연번", "업소명", "업종", "지역", "업소주소"])
    book.active.append([1, "가게", "일반음식점", "서울", "서울특별시 마포구 백범로 132"])
    book.save(tmp_path / "raw.xlsx")
    with zipfile.ZipFile(tmp_path / "raw.xlsx") as src, zipfile.ZipFile(
        tmp_path / "mfds.xlsx", "w"
    ) as dst:
        for name in src.namelist():
            dst.writestr(
                name, src.read(name).replace(b'dimension ref="A1:E2"', b'dimension ref="A1"')
            )
    run("load_mfds", str(tmp_path / "mfds.xlsx"))
    assert MfdsStore.objects.count() == 1
    with pytest.raises(CommandError):
        run("load_mfds", str(write_csv(tmp_path / "wrong.csv", [{"업소명": "열 오류"}])))
    assert MfdsStore.objects.count() == 1


def test_skip_damaged_seoul_license_rows(tmp_path):
    from places.management.commands.match_seoul_license import read_licenses

    p = tmp_path / "license.csv"
    p.write_bytes(
        "사업장명,관리번호\n가게,1\n가게,".encode("cp949") + b"\x82\n" + "가게,3\n".encode("cp949")
    )
    assert [r["license_no"] for r in read_licenses(p, "일반음식점", {"가게"})] == ["1", "3"]


@pytest.mark.parametrize(
    "region,address",
    [("경기", "경기도 김포시 김포대로 70"), ("인천", "인천광역시 영종구 하늘달빛로 70")],
)
def test_add_local_license_matches_without_duplicates(db, tmp_path, region, address):
    MfdsStore.objects.create(name="동반 식당", address=address, region=region, upjong="일반음식점")
    x, y = Transformer.from_crs(4326, 5174, always_xy=True).transform(126.7, 37.55)
    path = write_csv(
        tmp_path / "localdata.csv",
        [
            {
                "관리번호": "지역-1",
                "영업상태명": "영업/정상",
                "상세영업상태명": "영업",
                "도로명주소": address,
                "사업장명": "동반 식당",
                "업태구분명": "한식",
                "좌표정보(X)": x,
                "좌표정보(Y)": y,
            }
        ],
    )
    args = ("--region", region, "--general", str(path), "--as-of", "2026-12-19")
    run("match_seoul_license", *args, "--dry-run")
    assert not Place.objects.exists()
    for _ in range(2):
        run("match_seoul_license", *args)
    place = Place.objects.get()
    assert (place.sido, place.source, place.kind) == (region, "mfds_local", "restaurant")
    assert abs(float(place.lat) - 37.55) < 0.00001
    assert abs(float(place.lng) - 126.7) < 0.00001
    assert place.policy.pet_allowed and place.policy.area is None


def test_kto_incomplete_refresh_keeps_previous_snapshot(db, settings, monkeypatch):
    settings.KTO_SERVICE_KEY = "placeholder"
    responses = iter([([LIST_ITEM], 1), ([DETAIL_ITEM], 1)])

    def fetch(*args, **kwargs):
        try:
            return next(responses)
        except StopIteration:
            raise kto.KtoError("응답 중단")

    monkeypatch.setattr(kto, "call", fetch)
    with pytest.raises(CommandError):
        run("load_kto_pet")
    assert not Place.objects.exists()


def test_kto_keeps_verified_policy_and_rejects_invalid_coordinates(db, fake_kto):
    run("load_kto_pet")
    PetPolicy.objects.update(
        verified_at=date(2026, 12, 19), verified_channel="홈페이지", pet_allowed=False
    )
    run("load_kto_pet")
    assert not Place.objects.get().policy.pet_allowed
    assert kto.to_place_dict({**LIST_ITEM, "mapy": "35.1234"}) is None
