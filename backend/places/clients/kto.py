from urllib.parse import unquote

import requests

BASE = "https://apis.data.go.kr/B551011/KorPetTourService2"
# 법정동 시도 코드. 서울 11은 매뉴얼 예시에 나와요. 경기 41·인천 28은 ldongCode2로 한 번 확인하세요.
REGION_CODES = {"서울": "11", "경기": "41", "인천": "28"}
TIMEOUT_SEC = 5


# region: kto_call
class KtoError(Exception):
    pass


def call(operation, key, **params):
    """한 번 호출해서 item 목록과 전체 개수를 돌려줘요. 인증키는 화면에 찍지 않아요."""
    query = {
        "serviceKey": unquote(key.strip()),
        "MobileOS": "ETC",
        "MobileApp": "DangdangTrip",
        "_type": "json",
        **params,
    }
    try:
        res = requests.get(f"{BASE}/{operation}", params=query, timeout=TIMEOUT_SEC)
        res.raise_for_status()
        data = res.json()["response"]
        code = str(data["header"]["resultCode"])
        if code != "0000":
            raise KtoError(
                f"{operation} 응답 오류 {code if code.isdecimal() and len(code)<=5 else '미상'}"
            )
        items = (data["body"].get("items") or {}).get("item") or []
        if isinstance(items, dict):
            items = [items]
        if not isinstance(items, list) or not all(isinstance(i, dict) for i in items):
            raise KtoError("관광공사 자료 형식 오류")
        return items, int(data["body"].get("totalCount") or 0)
    except (requests.RequestException, ValueError, KeyError, AttributeError, TypeError) as e:
        raise KtoError(f"{operation} 호출 실패: {type(e).__name__}") from None
