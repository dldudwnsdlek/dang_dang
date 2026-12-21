"""공공데이터 CSV 읽기 — 인코딩 자동 판별 + 열 이름 대응표(COLUMN_MAP)"""

import csv
import logging
from datetime import date

# region: read_rows
ENCODINGS = ("utf-8-sig", "cp949")  # 공공데이터 CSV는 이 둘 중 하나인 경우가 대부분이에요


def detect_encoding(path):
    """파일을 조금씩 끝까지 읽어 보며 글자가 깨지지 않는 인코딩을 찾아요."""
    last = None
    for enc in ENCODINGS:
        try:
            with open(path, newline="", encoding=enc) as f:
                while f.read(1 << 20):
                    pass
            return enc
        except UnicodeDecodeError as e:
            last = e
    raise last


def iter_rows(path, *, skip_damaged=False):
    """서울시 자료에서만 손상된 행 번호를 기록하고 해당 행을 제외한다."""
    if skip_damaged:
        with open(path, "rb") as f:
            try:
                f.readline().decode("utf-8-sig")
                encoding = "utf-8-sig"
            except UnicodeDecodeError:
                encoding = "cp949"
    else:
        encoding = detect_encoding(path)
    with open(
        path, newline="", encoding=encoding, errors="replace" if skip_damaged else "strict"
    ) as f:
        reader = csv.DictReader(f)
        for row in reader:
            if skip_damaged and any("�" in str(v) for v in row.values()):
                logging.getLogger(__name__).warning(
                    "%s %d행 인코딩 손상으로 제외", path, reader.line_num
                )
                continue
            yield row


def read_rows(path):
    """작은 파일은 한꺼번에 읽어요. .xlsx(엑셀)도 읽을 수 있어요."""
    if str(path).lower().endswith(".xlsx"):
        from openpyxl import load_workbook

        book = load_workbook(path, read_only=True, data_only=True)
        try:
            sheet = book.worksheets[0]
            # 식품안전나라의 엑셀 파일은 실제 행 수와 무관하게 범위를 A1로 표시한다.
            sheet.reset_dimensions()
            rows = sheet.iter_rows(values_only=True)
            head = next(rows, ())
            return [
                {k: ("" if v is None else str(v)) for k, v in zip(head, row)}
                for row in rows
                if any(row)
            ]
        finally:
            book.close()
    return list(iter_rows(path))


# endregion


# region: column_map
# 한국문화정보원 '반려동물 동반 가능 문화시설 위치 데이터'(15111389)의 실제 머리글이에요.
COLUMN_MAP = {
    "name": "시설명",
    "category": "카테고리3",
    "sido": "시도 명칭",
    "sigungu": "시군구 명칭",
    "lat": "위도",
    "lng": "경도",
    "road_address": "도로명주소",
    "closed_days": "휴무일",
    "open_hours": "운영시간",
    "pet_ok": "반려동물 동반 가능정보",
    "size": "입장 가능 동물 크기",
    "restrictions": "반려동물 제한사항",
    "has_indoor": "장소(실내) 여부",
    "has_outdoor": "장소(실외)여부",
    "fee": "애견 동반 추가 요금",
    "written_at": "최종작성일",
}
SIDO_SHORT = {"서울특별시": "서울", "경기도": "경기", "인천광역시": "인천"}
KIND_OF = {  # 카테고리3 → 우리 종류
    "여행지": "attraction",
    "박물관": "attraction",
    "미술관": "attraction",
    "문예회관": "attraction",
    "카페": "cafe",
    "식당": "restaurant",
}


def to_place_dict(row, column_map=COLUMN_MAP):
    """CSV 한 줄 → 우리 이름표(name, lat, …)가 붙은 사전. 빠진 열은 바로 알려 줘요."""
    missing = [src for src in column_map.values() if src not in row]
    if missing:
        raise KeyError(f"CSV에 없는 열: {missing} — COLUMN_MAP을 확인하세요")
    r = {ours: (row[src] or "").strip() for ours, src in column_map.items()}
    return {
        "name": r["name"],
        "kind": KIND_OF.get(r["category"]),
        "tags": (
            ["산책", "자연"]
            if r["category"] == "여행지"
            else ["문화"] if KIND_OF.get(r["category"]) == "attraction" else []
        ),
        "sido": SIDO_SHORT.get(r["sido"], r["sido"]),
        "sigungu": r["sigungu"],
        "road_address": r["road_address"],
        "lat": _number(r["lat"]),
        "lng": _number(r["lng"]),
        "open_hours_raw": r["open_hours"],
        "closed_days_raw": r["closed_days"],
        "pet_ok": r["pet_ok"] == "Y",
        "raw_policy": _raw_policy(r),
        "written_at": _day(r["written_at"]),
    }


def _number(text):
    try:
        return round(float(text), 6)
    except ValueError:
        return None


def _day(text):
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def _raw_policy(r):
    """여러 열에 흩어진 규정을 사람이 읽는 글 한 덩어리로 모아 둬요(원문 보존)."""
    lines = [
        ("제한사항", r["restrictions"]),
        ("입장 가능 크기", r["size"]),
        ("추가 요금", r["fee"]),
    ]
    text = "\n".join(f"{k}: {v}" for k, v in lines if v)
    if r["has_indoor"] or r["has_outdoor"]:
        text += f"\n시설 구분: 실내 {r['has_indoor'] or '-'} / 실외 {r['has_outdoor'] or '-'}"
    return text.strip()


# endregion
