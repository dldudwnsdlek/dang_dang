"""AI 호출 결과를 '믿을 수 있게' 만드는 부분 — 파싱·재시도·실패 단계"""

import json
import re

from pydantic import ValidationError


class AiFailed(Exception):
    """AI가 쓸 만한 답을 주지 못함(시간 초과·모양 불일치 등)"""


# region: parse
def parse_json_text(raw: str) -> dict:
    """AI가 ```json … ``` 처럼 감싸서 보내도 JSON만 꺼내요."""
    text = raw.strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if m:
        text = m.group(1).strip()
    return json.loads(text)


# endregion


# region: ask
def ask_structured(call, schema, retries=1):
    """call(시도번호) → 문자열. 모양이 틀리면 retries번 더 물어보고, 그래도 안 되면 AiFailed."""
    last = None
    for attempt in range(retries + 1):
        raw = call(attempt)  # 시간 초과 등은 call 안에서 AiFailed로 바뀌어 올라와요
        try:
            return schema.model_validate(parse_json_text(raw))
        except (ValidationError, ValueError) as e:  # JSON 아님 / 모양 불일치
            last = e
    raise AiFailed(f"AI 답이 약속한 모양이 아니에요: {type(last).__name__}") from last


# endregion
