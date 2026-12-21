"""식약처 '동반 가능 업소' ↔ 서울시 인허가 짝짓기 (기획서 3.3 ③)

식약처 표에는 '어느 가게가 동반 출입을 등록했나'만 있고, 위치와 영업 여부가 없어요.
서울시 인허가 표에는 위치(좌표)와 영업상태가 있어요. 두 표에서 같은 가게를 찾아 짝을 지어요.
"""

import re
from collections import Counter, defaultdict

from .dedupe import normalize_name

# region: match_keys
DISTRICT = r"(?:\S+[시군]\s+\S+구|\S+[시군구])"
REGION = r"서울특별시|경기도|인천광역시"
ROAD = re.compile(
    rf"^((?:{REGION})\s+{DISTRICT}(?:\s+\S+[읍면])?\s+\S+(?:대로|로|길)\s+\d+(?:-\d+)?)(?=[(,\s]|$)"
)
SIGUNGU = re.compile(rf"^(?:{REGION})\s+({DISTRICT})\s")
MEAL_UPTE = (
    "한식",
    "일식",
    "중국식",
    "경양식",
    "외국음식전문점(인도,태국등)",
    "분식",
    "패밀리레스트랑",
)
CAFE_UPTE = ("커피숍", "까페", "카페")


def road_key(address):
    """'서울특별시 마포구 토정로 39, 1층 (합정동)' → '서울특별시마포구토정로39' (건물번호까지만)"""
    m = ROAD.match((address or "").strip())
    return re.sub(r"\s+", "", m[1]) if m else ""


def sigungu_of(address):
    m = SIGUNGU.match((address or "").strip())
    return m[1] if m else ""


def role_of(upte):
    """서울시 업태구분명으로 식당·카페를 가려요. 나머지(주점류 포함)는 '추가 분류 필요'"""
    if upte in MEAL_UPTE:
        return "restaurant"
    if upte in CAFE_UPTE:
        return "cafe"
    return "extra"


# endregion


# region: match_stores
def match_stores(stores, licenses):
    """stores: [{name, upjong, address}], licenses: [{name, upjong, address, is_open, x, y, …}]

    결과는 stores와 같은 순서의 [{"status", "license"}]예요. 상태는 네 가지:
      matched   이름·도로명주소·업종이 같고, 영업 중이고, 좌표가 있고, 짝이 딱 하나
      closed    같은 가게인데 폐업·휴업
      name_only 이름만 같거나(주소 다름), 짝이 둘 이상이라 사람이 봐야 함
      not_found 서울시 자료에서 못 찾음(좌표가 비어 위치를 모르는 경우 포함)
    """

    def key(row):
        return (normalize_name(row["name"]), road_key(row["address"]), row["upjong"])

    open_idx, closed_idx, by_name = defaultdict(list), defaultdict(list), defaultdict(list)
    for lic in licenses:
        k = key(lic)
        (open_idx if lic["is_open"] else closed_idx)[k].append(lic)
        by_name[k[0]].append(lic)
    store_count = Counter(key(s) for s in stores)

    results = []
    for s in stores:
        k = key(s)
        live = open_idx.get(k, []) if k[1] else []
        if len(live) == 1 and store_count[k] == 1:  # 양쪽 모두 딱 하나일 때만 믿어요
            lic = live[0]
            ok = str(lic["x"]).strip() and str(lic["y"]).strip()
            results.append(
                {"status": "matched" if ok else "not_found", "license": lic if ok else None}
            )
        elif not live and k[1] and closed_idx.get(k):
            results.append({"status": "closed", "license": closed_idx[k][0]})
        elif by_name.get(k[0]):
            results.append({"status": "name_only", "license": None})
        else:
            results.append({"status": "not_found", "license": None})
    return results


# endregion
