"""관광공사 KorPetTourService2의 장소 목록과 동반 조건을 매핑한다."""

from datetime import date

from places.clients.kto import BASE, REGION_CODES, TIMEOUT_SEC, KtoError, call, requests

from .coords import in_capital_area

__all__ = [
    "BASE",
    "REGION_CODES",
    "TIMEOUT_SEC",
    "KtoError",
    "call",
    "requests",
    "kind_of",
    "to_place_dict",
    "policy_text",
]


# region: kto_mapping
def kind_of(lcls1, lcls2):
    """분류체계 코드 → 우리 종류. 식당·카페 코드는 팀 검증 노트북(12/13)의 구분을 따랐어요."""
    if lcls1 == "AC":  # 숙박은 이번 범위 밖(기획서 W07)
        return None
    if lcls1 == "FD":
        if lcls2 == "FD05":
            return "cafe"
        return "restaurant" if lcls2 in ("FD01", "FD02") else None
    return "attraction"


def to_place_dict(item):
    """목록 응답(areaBasedList2) 한 건 → 장소 사전. 쓸 수 없으면 None"""
    kind = kind_of(item.get("lclsSystm1"), item.get("lclsSystm2"))
    try:
        lat, lng = float(item["mapy"]), float(item["mapx"])  # 주의: mapx가 경도, mapy가 위도
    except (KeyError, TypeError, ValueError):
        return None
    if not in_capital_area(lat, lng) or not item.get("contentid"):
        return None
    parts = (item.get("addr1") or "").split()
    if kind is None or len(parts) < 2 or not item.get("title"):
        return None
    if parts[0][:2] not in REGION_CODES:
        return None
    modified = (item.get("modifiedtime") or "")[:8]  # 20260224121340 → 2026-02-24
    written = (
        date(int(modified[:4]), int(modified[4:6]), int(modified[6:8]))
        if len(modified) == 8
        else None
    )
    return {
        "kind": kind,
        "name": item["title"].strip(),
        "sido": parts[0][:2],  # '서울특별시' → '서울'
        "sigungu": parts[1],
        "road_address": " ".join(filter(None, [item.get("addr1"), item.get("addr2")])).strip(),
        "lat": round(lat, 6),
        "lng": round(lng, 6),
        "content_id": str(item.get("contentid", "")),
        "written_at": written,
    }


PET_FIELDS = [  # (화면에 보일 이름, 응답 필드)
    ("동반 유형", "acmpyTypeCd"),
    ("동반 가능 동물", "acmpyPsblCpam"),
    ("동반 시 필요사항", "acmpyNeedMtr"),
    ("기타 동반 정보", "etcAcmpyInfo"),
    ("사고 대비사항", "relaAcdntRiskMtr"),
]


def policy_text(detail):
    """상세 응답(detailPetTour2) → 규정 원문 글(원문 보존)"""
    lines = [f"{label}: {str(detail.get(f) or '').strip()}" for label, f in PET_FIELDS]
    return "\n".join(line for line in lines if not line.endswith(": ")).strip()


# endregion
