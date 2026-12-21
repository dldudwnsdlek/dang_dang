"""좌표 변환·범위 확인 (서울시 인허가 자료의 좌표를 지도용 위경도로)"""

from pyproj import Transformer

# region: coords
# 서울시 OA-23056·23059 좌표는 '중부원점 계열 평면좌표'예요. 팀 분석(12/13)에서
# 문화정보원 좌표와 같은 업소 22곳을 비교해 EPSG:5179가 가장 가까웠어요.
_TO_WGS84 = Transformer.from_crs("EPSG:5179", "EPSG:4326", always_xy=True)
_LOCALDATA_TO_WGS84 = Transformer.from_crs("EPSG:5174", "EPSG:4326", always_xy=True)

CAPITAL_AREA = {"lat": (36.9, 38.3), "lng": (126.0, 127.9)}  # 수도권 범위(품질 점검 기준)


def to_wgs84(x, y):
    """평면좌표(x, y) → (위도, 경도)"""
    lng, lat = _TO_WGS84.transform(x, y)
    return lat, lng


def localdata_to_wgs84(x, y):
    lng, lat = _LOCALDATA_TO_WGS84.transform(x, y)
    return lat, lng


def in_capital_area(lat, lng):
    return (
        CAPITAL_AREA["lat"][0] <= lat <= CAPITAL_AREA["lat"][1]
        and CAPITAL_AREA["lng"][0] <= lng <= CAPITAL_AREA["lng"][1]
    )


# endregion
