"""SSAFY GMS의 OpenAI 호환 Chat Completions 호출."""

import openai
from django.conf import settings

from ..service import AiFailed


# region: client
def make_client():
    """키와 주소는 settings(.env)에서만 읽어요. 코드에 직접 적지 않아요."""
    return openai.OpenAI(
        base_url=settings.GMS_BASE_URL,
        api_key=settings.GMS_KEY,
        timeout=8.0,  # 8초 안에 못 받으면 포기
        max_retries=0,  # 재시도는 우리가 직접(ask_structured) 한 번만
    )


def sampling(model, temperature):
    # SSAFY GMS에서 기본 샘플링 값만 허용하는 모델은 temperature를 생략한다.
    return {"reasoning_effort": "none"} if model == "gpt-6-luna" else {"temperature": temperature}


def chat_text(client, *, system, user, model, temperature=0.3):
    """AI에게 묻고 '글자 답'만 돌려줘요. 어떤 호출 오류든 AiFailed 하나로 바꿔요."""
    try:
        res = client.chat.completions.create(
            model=model,
            **sampling(model, temperature),
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        )
    except openai.OpenAIError as e:
        raise AiFailed(f"GMS 호출 실패: {type(e).__name__}") from e
    return res.choices[0].message.content


# endregion


def complete(*, system, user, timeout, max_tokens, temperature=0):
    try:
        with make_client() as client:
            response = client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
                **sampling(settings.LLM_MODEL, temperature),
                response_format={"type": "json_object"},
                timeout=timeout,
                max_completion_tokens=max_tokens,
            )
            return (
                response.choices[0].message.content or "",
                response.usage.prompt_tokens,
                response.usage.completion_tokens,
            )
    except (openai.OpenAIError, IndexError, AttributeError, TypeError) as e:
        raise AiFailed("GMS 응답 실패") from e
