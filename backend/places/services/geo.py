"""거리·반경·기상청 격자 계산 — 외부 라이브러리 없이 파이썬 기본 기능만 써요."""

from math import asin, cos, floor, log, pi, radians, sin, sqrt, tan

# region: haversine
EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1, lng1, lat2, lng2):
    """두 지점 사이의 직선거리(km) — 하버사인 공식"""
    p1, p2 = radians(lat1), radians(lat2)
    d_phi = p2 - p1
    d_lam = radians(lng2 - lng1)
    a = sin(d_phi / 2) ** 2 + cos(p1) * cos(p2) * sin(d_lam / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(a))


# endregion


# region: bbox
def bounding_box(lat, lng, radius_km):
    """반경 안의 점이 반드시 들어 있는 '네모 상자'. DB에서 먼저 걸러 내는 용도예요."""
    d_lat = radius_km / 111.32
    d_lng = radius_km / (111.32 * cos(radians(lat)))
    return lat - d_lat, lat + d_lat, lng - d_lng, lng + d_lng


# endregion


# region: kma_grid
def latlon_to_grid(lat, lng):
    """위도·경도 → 기상청 단기예보 격자 (nx, ny). 람베르트 정각원추도법."""
    re = 6371.00877 / 5.0  # 지구 반지름 ÷ 격자 간격(5km)
    d = pi / 180.0
    slat1, slat2 = 30.0 * d, 60.0 * d  # 표준 위도 2개
    olon, olat = 126.0 * d, 38.0 * d  # 기준점의 경도·위도
    xo, yo = 43, 136  # 기준점의 격자 좌표

    sn = log(cos(slat1) / cos(slat2)) / log(tan(pi / 4 + slat2 / 2) / tan(pi / 4 + slat1 / 2))
    sf = tan(pi / 4 + slat1 / 2) ** sn * cos(slat1) / sn
    ro = re * sf / tan(pi / 4 + olat / 2) ** sn
    ra = re * sf / tan(pi / 4 + lat * d / 2) ** sn
    theta = lng * d - olon
    if theta > pi:
        theta -= 2 * pi
    if theta < -pi:
        theta += 2 * pi
    theta *= sn
    nx = floor(ra * sin(theta) + xo + 0.5)
    ny = floor(ro - ra * cos(theta) + yo + 0.5)
    return int(nx), int(ny)


# endregion
