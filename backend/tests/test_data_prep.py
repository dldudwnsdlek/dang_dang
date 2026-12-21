import pytest

from places.services.csv_loader import read_rows, to_place_dict
from places.services.dedupe import dedupe, find_duplicate_pairs, is_same_place, normalize_name


# region: test_csv
def write(tmp_path, text, enc):
    p = tmp_path / "sample.csv"
    p.write_bytes(text.encode(enc))
    return p


@pytest.mark.parametrize("enc", ["utf-8-sig", "cp949"])
def test_인코딩이_달라도_읽는다(tmp_path, enc):
    head = "시설명,카테고리3,시도 명칭,시군구 명칭,위도,경도,도로명주소,휴무일,운영시간,"
    head += "반려동물 동반 가능정보,입장 가능 동물 크기,반려동물 제한사항,장소(실내) 여부,"
    head += "장소(실외)여부,애견 동반 추가 요금,최종작성일"
    line = "초록뜰 카페,카페,서울특별시,성동구,37.5446,127.0405,서울특별시 성동구 왕십리로 1,"
    line += "매주 월요일,화~일 10:00~21:00,Y,소형/중형,목줄,N,Y,없음,2022-06-30"
    rows = read_rows(write(tmp_path, head + "\n" + line + "\n", enc))
    place = to_place_dict(rows[0])
    assert place["name"] == "초록뜰 카페" and place["lat"] == 37.5446
    assert place["kind"] == "cafe" and place["sido"] == "서울" and place["pet_ok"] is True
    assert place["written_at"].isoformat() == "2022-06-30"
    assert "제한사항: 목줄" in place["raw_policy"] and "실내 N / 실외 Y" in place["raw_policy"]


def test_열_이름이_다르면_무엇이_없는지_알려_준다(tmp_path):
    rows = read_rows(write(tmp_path, "이름,위도\n가,1\n", "utf-8-sig"))
    with pytest.raises(KeyError, match="COLUMN_MAP"):
        to_place_dict(rows[0])


# endregion


# region: test_dedupe
def p(name, lat, lng, source):
    return {"name": name, "lat": lat, "lng": lng, "source": source}


def test_이름_정리():
    assert normalize_name("초록뜰 카페 (성수점)") == "초록뜰카페"
    assert normalize_name("봄날식당 강남점") == "봄날식당강남"


def test_같은_이름이고_50m_이내면_하나로_합치고_출처는_모두_남긴다():
    out = dedupe(
        [
            p("초록뜰 카페", 37.5446, 127.0405, "kcisa"),
            p("초록뜰카페", 37.5447, 127.0406, "mfds_seoul"),
        ]
    )
    assert len(out) == 1 and out[0]["sources"] == ["kcisa", "mfds_seoul"]


def test_이름이_같아도_300m_떨어져_있으면_다른_가게():
    assert not is_same_place(
        p("초록뜰카페", 37.5446, 127.0405, "a"), p("초록뜰카페", 37.5473, 127.0405, "b")
    )


def test_가까워도_이름이_다르면_다른_가게():
    assert not is_same_place(
        p("초록뜰카페", 37.5446, 127.0405, "a"), p("봄날식당", 37.5446, 127.0406, "b")
    )


# endregion


def test_위도_순서로_훑어도_가까운_쌍을_빠짐없이_찾는다():
    places = [
        p("가나다", 37.5000, 127.0000, "a"),
        p("가나다", 37.5001, 127.0001, "b"),  # 위 가게와 15m쯤
        p("라마바", 37.5000, 127.0000, "a"),  # 이름이 달라서 짝이 아니에요
        p("가나다", 37.6000, 127.0000, "c"),  # 11km 떨어짐
    ]
    assert find_duplicate_pairs(places) == [(0, 1)]


def test_전각_글자도_같은_이름으로_본다():
    assert normalize_name("초록뜰카페（성수점）") == normalize_name("초록뜰카페")
