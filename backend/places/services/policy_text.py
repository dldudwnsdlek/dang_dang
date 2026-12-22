"""반려견 규정 원문 → 구역·준비물·요금·확인 수준 (기획서 3.3 ⑥ prepare_places)

원문은 사람이 쓴 글이라 제각각이에요. 여기서는 '분명히 쓰여 있는 것'만 뽑고,
애매하면 비워 둬요(모르면 모른다고 한다). 특히 '실내 시설이 있다'는 사실만으로는
'강아지가 실내에 들어갈 수 있다'고 보지 않아요.
"""

import re

CSV_AREA_SOURCE = "팀 수집 CSV의 반려견 동반 구역"

# region: supply_items
# (코드, 화면에 보일 이름, 규정 글에서 찾을 낱말들) — 기획서 D8 '준비물 목록'
SUPPLY_ITEMS = [
    ("leash", "목줄", ("목줄", "리드줄")),
    ("poop_bag", "배변봉투", ("배변봉투", "배변 봉투")),
    ("manner_belt", "매너벨트", ("매너벨트", "매너 벨트")),
    ("muzzle", "입마개", ("입마개",)),
    ("carrier", "이동장", ("이동장", "케이지", "캐리어")),
    ("stroller", "유모차", ("유모차",)),
    ("harness", "하네스", ("하네스", "가슴줄")),
    ("registration", "동물등록증", ("동물등록",)),
    ("vaccination", "예방접종 증명", ("예방접종",)),
    ("diaper", "기저귀", ("기저귀",)),
]
# endregion

# region: policy_area
OUTDOOR_ONLY = re.compile(r"(?:야외|실외)\s*(?:에서만|만|전용)")
FACILITY = re.compile(r"시설 구분:\s*실내\s*([YN])\s*/\s*실외\s*([YN])")
# 구역 뒤에 동반 허용이 직접 명시돼야 한다. 시설 유무, 목줄 규정은 근거로 쓰지 않는다.
EXPLICIT_ZONE = re.compile(
    r"^(?:동반 유형|제한사항|기타 동반 정보):[ \t]*"
    r"(?P<area>전\s*구역|실내\s*[·,/]\s*(?:야외|실외)|실내|야외|실외)"
    r"(?:\s*(?:정원|테라스))?(?:\s*좌석)?(?:에서만|만)?\s*(?:반려(?:견|동물)\s*)?동반\s*가능(?=\s*$|[,.])",
    re.MULTILINE,
)
NEGATIVE_ZONE = re.compile(r"(?:실내|야외|실외|전\s*구역)[^\n,]{0,15}(?:불가|금지|불허|안\s*됨)")


def ambiguous_pet_evidence(text):
    # 보조견에 대한 안내만으로 일반 반려견 동반이 허용된다고 판단할 수 없다.
    return bool(NEGATIVE_ZONE.search(text) or re.search(r"(?:보조견|안내견)", text))


def decide_area(text):
    """규정에 명시한 구역만 사용한다. 구역에 대한 설명이 서로 충돌하면 비워 둔다."""
    if ambiguous_pet_evidence(text):
        return None, ""
    explicit = {}
    for match in EXPLICIT_ZONE.finditer(text):
        label = match["area"]
        area = {"실내": "indoor", "야외": "outdoor", "실외": "outdoor"}.get(label, "both")
        explicit[area] = match[0].split(":", 1)[1].strip()
    if explicit:
        if len(explicit) > 1 or ("outdoor" not in explicit and OUTDOOR_ONLY.search(text)):
            return None, ""
        area, source = next(iter(explicit.items()))
        return area, f"원문에 '{source}'"
    if m := OUTDOOR_ONLY.search(text):  # 글에 '야외만'이라고 분명히 적힌 경우
        return "outdoor", f"원문에 '{m[0]}'"
    if (m := FACILITY.search(text)) and (m[1], m[2]) == ("N", "Y"):  # 실외 공간만 있는 시설
        return "outdoor", "실외 공간만 있는 시설(실내 N · 실외 Y)"
    # 실내 시설이 있다(Y)고 해서 실내 동반 가능으로 보지 않아요 → area는 비워 둬요
    return None, ""


# endregion


FEE_LINE = re.compile(r"추가 요금:\s*(.+)")


def analyze_policy(raw):
    """규정 원문 → {"area", "area_source", "supplies", "extra_fee", "parse_status"}"""
    text = raw or ""
    area, source = decide_area(text)

    supplies = [code for code, _, words in SUPPLY_ITEMS if any(w in text for w in words)]

    extra_fee = None
    if m := FEE_LINE.search(text):
        fee = m[1].strip()
        if fee in ("없음", "무료"):
            extra_fee = False
        elif re.search(r"\d|원", fee):
            extra_fee = True

    body = FACILITY.sub("", text)
    body = re.sub(r"(제한사항|입장 가능 크기|추가 요금)\s*:", "", body).replace("정보없음", "")
    if area:
        status = "parsed"
    elif body.strip():
        status = "partial"  # 규정 글은 있지만 구역을 알 수 없어요
    else:
        status = "none"
    return {
        "area": area,
        "area_source": source,
        "supplies": supplies,
        "extra_fee": extra_fee,
        "parse_status": status,
    }
