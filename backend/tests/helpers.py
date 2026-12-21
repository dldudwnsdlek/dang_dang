"""데이터 적재 테스트가 함께 쓰는 도우미 — 가상의 CSV를 만들어 줘요"""

import csv
import io
from datetime import date
from decimal import Decimal

from pyproj import Transformer

from places.models import PetPolicy, Place
from places.services.csv_loader import COLUMN_MAP

_TO_5179 = Transformer.from_crs("EPSG:4326", "EPSG:5179", always_xy=True)


# region: helper_kcisa
def kcisa_row(name, **kw):
    """한국문화정보원 CSV의 한 줄(가상). 바꾸고 싶은 열만 영어 이름표로 넘겨요."""
    row = {
        "name": name,
        "category": "카페",
        "sido": "서울특별시",
        "sigungu": "성동구",
        "lat": "37.5446",
        "lng": "127.0405",
        "road_address": "서울특별시 성동구 왕십리로 1",
        "closed_days": "연중무휴",
        "open_hours": "매일 10:00~21:00",
        "pet_ok": "Y",
        "size": "모두 가능",
        "restrictions": "제한사항 없음",
        "has_indoor": "Y",
        "has_outdoor": "Y",
        "fee": "없음",
        "written_at": "2022-11-30",
    }
    row.update(kw)
    return {COLUMN_MAP[k]: v for k, v in row.items()}


def write_csv(path, rows, encoding="utf-8-sig"):
    head = list(rows[0])
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=head, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    path.write_bytes(buf.getvalue().encode(encoding))
    return path


# endregion


def xy_of(lat, lng):
    """위도·경도 → 서울시 인허가 표처럼 큰 평면좌표(X, Y). 테스트용 가짜 좌표를 만들 때 써요."""
    x, y = _TO_5179.transform(lng, lat)
    return f"{x:.6f}", f"{y:.6f}"


def make_place(name, lat, lng, source="kcisa", written=date(2026, 12, 1), raw=None, **kw):
    place = Place.objects.create(
        kind=kw.pop("kind", "cafe"),
        name=name,
        sido="서울",
        sigungu="성동구",
        lat=Decimal(str(lat)),
        lng=Decimal(str(lng)),
        source=source,
        source_written_at=written,
        **kw,
    )
    PetPolicy.objects.create(place=place, pet_allowed=True, raw_policy=raw)
    return place
