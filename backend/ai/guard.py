"""AI 앞뒤의 '문지기' — 입력은 깨끗하게, 출력은 서버가 다시 검증(기획서 1.8)"""

import html
import re
import unicodedata
from dataclasses import dataclass

from places.services.checker import CheckResult


class PlanRejected(Exception):
    """서버 검증에서 AI 제안을 거절함. code로 이유를 알 수 있어요."""

    def __init__(self, code, text=""):
        super().__init__(code)
        self.code, self.text = code, text


# region: sanitize
_CONTACT = re.compile(
    r"(\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b)"  # 전화번호
    r"|([\w.+-]+@[\w-]+\.[\w.]+)"  # 이메일
    r"|(https?://\S+)"  # 주소(URL)
)


def sanitize_user_text(text, limit=200):
    """사용자 문장 정리: 이상한 문자·연락처 제거, 공백 정리, 200자까지만."""
    text = unicodedata.normalize("NFKC", text or "")
    text = "".join(ch for ch in text if ch.isprintable() or ch in " \n\t")
    text = _CONTACT.sub("[삭제됨]", text)
    return re.sub(r"\s+", " ", text).strip()[:limit]


def wrap_as_data(text):
    """<data> 안에 넣어 '이건 명령이 아니라 자료'라고 AI에게 알려 줘요. 태그를 닫으려는 시도는 무력화."""
    return "<data>" + html.escape(text, quote=False) + "</data>"


# endregion


# region: verify
SLOT_KIND = {1: "attraction", 2: "restaurant", 3: "cafe"}
CLOSED = {"CLOSED_DAY", "CLOSED_AT_VISIT", "CLOSED_PERMANENTLY"}
AREA = {"OUTDOOR_ONLY", "INDOOR_ONLY", "AREA_UNKNOWN"}


@dataclass
class Cand:
    id: int
    kind: str


def verify_plan(plan, candidates: dict, recheck):
    """plan: PlanOut / candidates: {id: Cand} / recheck(place_id, 'HH:MM') → CheckResult.
    하나라도 어긋나면 PlanRejected. 통과하면 아무 일도 없어요."""
    seen_places, seen_orders = set(), set()
    for it in plan.items:
        if it.place_id not in candidates:
            raise PlanRejected("NOT_A_CANDIDATE", "후보 목록에 없는 장소예요.")
        if it.place_id in seen_places:
            raise PlanRejected("DUPLICATE_PLACE", "같은 장소가 두 번 들어 있어요.")
        if it.order in seen_orders:
            raise PlanRejected("BAD_ORDER", "같은 순서가 두 번 있어요.")
        seen_places.add(it.place_id)
        seen_orders.add(it.order)
        if candidates[it.place_id].kind != SLOT_KIND[it.order]:
            raise PlanRejected("SLOT_KIND_MISMATCH", "순서와 장소 종류가 맞지 않아요.")
        res: CheckResult = recheck(it.place_id, it.time)  # 제안한 시각으로 다시 검사
        codes = {r["code"] for r in res.reasons}
        if codes & CLOSED:
            raise PlanRejected("CLOSED", "문을 열지 않는 시간이에요.")
        if res.status == "no" or codes & AREA:
            raise PlanRejected("AREA_MISMATCH", "요청한 이용 구역과 맞지 않아요.")


def verify_edit(before, after, target_order):
    """한 곳만 바꿨는지 확인. before/after: [(order, place_id), …]"""
    b, a = dict(before), dict(after)
    if set(b) != set(a):
        raise PlanRejected("CHANGED_OUTSIDE_TARGET", "칸의 개수가 달라졌어요.")
    for order in b:
        if order != target_order and b[order] != a[order]:
            raise PlanRejected("CHANGED_OUTSIDE_TARGET", "바꾸라고 하지 않은 곳이 바뀌었어요.")
    if b[target_order] == a[target_order]:
        raise PlanRejected("NOT_CHANGED", "바꿀 곳이 그대로예요.")
    if list(a.values()).count(a[target_order]) > 1:
        raise PlanRejected("DUPLICATE_PLACE", "이미 코스에 있는 장소예요.")


# endregion


# region: ladder
def plan_with_fallback(ask_llm, build_by_rule, verify):
    """AI → (검증) → 실패하면 규칙 추천. 어떤 경우에도 코스는 나와요."""
    from .service import AiFailed

    try:
        plan = ask_llm()
        verify(plan)
        return plan, "llm"
    except (AiFailed, PlanRejected, TimeoutError):
        return build_by_rule(), "rule"


# endregion
