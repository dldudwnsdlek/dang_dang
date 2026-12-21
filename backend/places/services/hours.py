"""영업시간 글 → 검사기가 읽는 표 (기획서 3.3 ⑥ '영업 정보 정리')

공공데이터의 영업시간은 사람이 읽으라고 쓴 '글'이에요. 예) "화~일 09:00~18:00"
검사기(checker.py)는 요일마다 {"1": ["09:00", "18:00"], "0": None} 같은 '표'를 읽어요.
이 파일이 글 → 표 변환을 맡아요. 처음 보는 모양이면 억지로 맞추지 않고 None(= 모름)을 돌려줘요.
"""

import re

DAY = "[월화수목금토일]"
DAYS = "월화수목금토일"

# region: hours_open
_DAY_SPEC = rf"{DAY}(?:\s*~\s*{DAY})?"  # '토' 또는 '화~일'
_SEGMENT = re.compile(
    rf"(매일|{_DAY_SPEC}(?:\s*,\s*{_DAY_SPEC})*)\s*(\d{{1,2}}):(\d{{2}})\s*~\s*(\d{{1,2}}):(\d{{2}})"
)


def _hhmm(hour, minute):
    h, m = int(hour), int(minute)
    if h > 24 or m > 59 or (h == 24 and m != 0):
        return None
    return f"{h:02d}:{m:02d}"


def _days(token):
    """'매일' → 0~6, '화~일' → 1~6, '수~월' → 2,3,4,5,6,0, '수, 금~월' → 2,4,5,6,0 (월요일=0)"""
    if token == "매일":
        return list(range(7))
    days = []
    for part in token.split(","):
        first, *rest = re.findall(DAY, part)
        start = DAYS.index(first)
        end = DAYS.index(rest[0]) if rest else start
        days += [(start + i) % 7 for i in range((end - start) % 7 + 1)]
    return days


def parse_open(text):
    """'월~금 10:00~22:00, 토~일 10:00~21:00' → {0: [..], …}. 모르는 모양이면 None"""
    text = (text or "").strip()
    spans, pos = {}, 0
    for m in _SEGMENT.finditer(text):
        if text[pos : m.start()].strip(" ,"):  # 사이에 모르는 글(예: '하절기')이 끼어 있으면 포기
            return None
        pos = m.end()
        open_t, close_t = _hhmm(m[2], m[3]), _hhmm(m[4], m[5])
        if open_t is None or close_t is None:
            return None
        for d in _days(m[1]):
            if d in spans:  # 같은 요일이 두 번 나오면 헷갈리니 포기
                return None
            spans[d] = [open_t, close_t]
    if text[pos:].strip(" ,") or not spans:
        return None
    return spans


# endregion


# region: hours_closed
NO_CLOSED = {"", "연중무휴", "무휴", "없음", "정보없음"}
HOLIDAY_WORDS = ("법정공휴일", "공휴일", "신정", "설날", "추석", "명절", "연휴", "당일", "설")


def parse_closed(text):
    """'매주 월요일' → ({0}, True). 이해 못 한 글이 남으면 (집합, False)"""
    text = (text or "").strip()
    if text in NO_CLOSED:
        return set(), True
    closed, rest = set(), text
    for m in re.finditer(rf"매주\s*((?:{DAY}(?:요일)?\s*(?:[~,·/]\s*)?)+)", text):
        for a, b in re.findall(rf"({DAY})(?:요일)?\s*(?:~\s*({DAY}))?", m[1]):
            closed.update(_days(a + ("~" + b if b else "")))
        rest = rest.replace(m[0], " ")
    rest = re.sub(r"\d+월\s*\d+일", " ", rest)  # '1월1일' 같은 날짜
    for word in HOLIDAY_WORDS:  # 명절·공휴일 휴무는 이번 버전에서 다루지 않아요(한계)
        rest = rest.replace(word, " ")
    understood = not re.sub(r"[\s,·/]", "", rest)  # 지우고도 글이 남으면 '둘째 주 월요일' 같은 것
    return closed, understood


# endregion


# region: hours_parse
def parse_hours(open_text, closed_text=""):
    """영업시간 글 + 휴무일 글 → {"0": None, "1": ["09:00", "18:00"], …} 또는 None(모름)

    요일 키가 아예 없으면 '그 요일은 모름'이에요. None이면 '쉬는 날'이에요.
    """
    spans = parse_open(open_text)
    closed, understood = parse_closed(closed_text)
    if spans is None or not understood:
        return None
    table = {}
    for d in range(7):
        if d in closed:
            table[str(d)] = None
        elif d in spans:
            table[str(d)] = spans[d]
    return table or None


# endregion
