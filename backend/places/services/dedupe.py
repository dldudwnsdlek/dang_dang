"""출처가 다른 같은 장소 합치기 — 기획서 3.3 ⑤ dedupe_places"""

import re
import unicodedata
from difflib import SequenceMatcher

from .geo import haversine_km


# region: normalize
def normalize_name(name: str) -> str:
    """공백·괄호 속 글자·'점'을 없애 비교하기 쉽게 만들어요."""
    name = re.sub(r"\([^)]*\)", "", unicodedata.normalize("NFKC", name or ""))
    name = re.sub(r"\s+", "", name)
    name = re.sub(r"점$", "", name)
    return name.lower()


# endregion


# region: same_place
def is_same_place(a: dict, b: dict, max_m=50, min_ratio=0.8) -> bool:
    """이름이 비슷하고(80% 이상) 50m 이내면 같은 장소로 봐요."""
    meters = haversine_km(a["lat"], a["lng"], b["lat"], b["lng"]) * 1000
    if meters > max_m:
        return False
    na, nb = normalize_name(a["name"]), normalize_name(b["name"])
    return na == nb or SequenceMatcher(None, na, nb).ratio() >= min_ratio


# endregion


def dedupe(places: list) -> list:
    """같은 장소는 먼저 나온 것 하나만 남기고, 출처 목록(sources)은 모두 보존해요."""
    kept = []
    for p in places:
        for k in kept:
            if is_same_place(k, p):
                k["sources"].append(p["source"])
                break
        else:
            kept.append({**p, "sources": [p["source"]]})
    return kept


# region: find_pairs
def find_duplicate_pairs(places: list, max_m=50) -> list:
    """같은 장소로 보이는 (i, j) 쌍을 모두 찾아요. 위도 순으로 줄 세워 가까운 것끼리만 견줘요."""
    order = sorted(range(len(places)), key=lambda i: places[i]["lat"])
    pairs = []
    for pos, i in enumerate(order):
        for j in order[pos + 1 :]:
            if (places[j]["lat"] - places[i]["lat"]) * 111_000 > max_m:
                break  # 위도 차이만으로도 50m를 넘으면 그다음은 볼 필요가 없어요
            if is_same_place(places[i], places[j], max_m=max_m):
                pairs.append((i, j))
    return pairs


# endregion
