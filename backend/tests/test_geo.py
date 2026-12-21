import random
from datetime import date

import pytest

from places.services.coords import in_capital_area, to_wgs84
from places.services.geo import bounding_box, haversine_km, latlon_to_grid
from places.services.timeutil import years_before


# region: test_geo
def test_위도_1도는_약_111km():
    assert haversine_km(37, 127, 38, 127) == pytest.approx(111.19, abs=0.05)


def test_같은_점은_0이고_방향을_바꿔도_같다():
    assert haversine_km(37.5, 127.0, 37.5, 127.0) == 0
    a = haversine_km(37.5446, 127.0405, 37.5665, 126.9780)
    b = haversine_km(37.5665, 126.9780, 37.5446, 127.0405)
    assert a == pytest.approx(b)


def test_반경_안의_점은_모두_네모_상자_안에_있다():
    rnd = random.Random(7)
    lat0, lng0, r = 37.5446, 127.0405, 3
    s, n, w, e = bounding_box(lat0, lng0, r)
    for _ in range(3000):
        lat, lng = lat0 + rnd.uniform(-0.08, 0.08), lng0 + rnd.uniform(-0.08, 0.08)
        if haversine_km(lat0, lng0, lat, lng) <= r:
            assert s <= lat <= n and w <= lng <= e


def test_서울시청은_기상청_격자_60_127():
    assert latlon_to_grid(37.5665, 126.9780) == (60, 127)


def test_제주는_서울보다_남쪽_격자():
    nx, ny = latlon_to_grid(33.4996, 126.5312)
    assert ny < 127 and nx < 60


def test_좌표계_기준점_5179():
    lat, lng = to_wgs84(1_000_000, 2_000_000)  # EPSG:5179의 원점
    assert (lat, lng) == (pytest.approx(38.0, abs=1e-6), pytest.approx(127.5, abs=1e-6))


def test_수도권_범위():
    assert in_capital_area(37.5446, 127.0405)
    assert not in_capital_area(35.1, 129.0)  # 부산


def test_윤년_날짜():
    assert years_before(date(2028, 2, 29), 2) == date(2026, 2, 28)


# endregion
