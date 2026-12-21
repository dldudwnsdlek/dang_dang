"""API를 불러 보는 연습용 도구 — 파이썬 기본 기능만 써서 따로 설치할 것이 없어요.

사용법:  python tools/call_api.py 방법 주소 [칸=값 ...] [--auth] [--save]

  python tools/call_api.py GET /places/ kind=cafe             # GET은 칸=값이 주소 뒤 조건이 돼요
  python tools/call_api.py POST /auth/login/ email=a@b.com password=연습용비번 --save
  python tools/call_api.py GET /users/me/ --auth              # 저장한 access 토큰을 붙여서 불러요
  python tools/call_api.py POST /auth/token/refresh/ refresh=@refresh   # @refresh = 저장해 둔 refresh 토큰

  칸:=값      값을 글자가 아니라 숫자·true/false·JSON으로 보내요 (예: weight_kg:=15.0)
  --auth      저장해 둔 access 토큰을 Authorization 헤더에 붙여요
  --save      응답에 access·refresh가 있으면 tools/.saved_tokens.json 에 저장해요
  --base 주소  기본값 http://127.0.0.1:8000/api/v1
"""

import json
import sys
from pathlib import Path
from urllib import error, parse, request

SAVED = Path(__file__).with_name(
    ".saved_tokens.json"
)  # 연습용 토큰 보관 파일 (.gitignore에 있어요)
DEFAULT_BASE = "http://127.0.0.1:8000/api/v1"


def load_saved():
    return json.loads(SAVED.read_text(encoding="utf-8")) if SAVED.exists() else {}


def parse_args(argv):
    """['POST', '/dogs/', 'name=콩이', 'weight_kg:=5', '--auth'] → 방법, 주소, 칸 모음, 옵션"""
    flags, words, base = set(), [], DEFAULT_BASE
    it = iter(argv)
    for a in it:
        if a == "--base":
            base = next(it, DEFAULT_BASE).rstrip("/")
        elif a in ("--auth", "--save"):
            flags.add(a)
        else:
            words.append(a)
    if len(words) < 2:
        raise SystemExit(__doc__)
    method, path, pairs = words[0].upper(), words[1], {}
    saved = load_saved()
    for w in words[2:]:
        if ":=" in w:
            key, _, val = w.partition(":=")
            pairs[key] = json.loads(val)
        elif "=" in w:
            key, _, val = w.partition("=")
            pairs[key] = saved.get(val[1:], "") if val.startswith("@") else val
        else:
            raise SystemExit(f"'{w}' 는 칸=값 모양이 아니에요 (예: name=콩이)")
    return method, path, pairs, flags, base


def main(argv):
    sys.stdout.reconfigure(encoding="utf-8")
    method, path, pairs, flags, base = parse_args(argv)
    url, body, headers = base + path, None, {"Accept": "application/json"}
    if method in ("GET", "DELETE", "HEAD"):
        if pairs:
            url += "?" + parse.urlencode(pairs)
    else:
        body = json.dumps(pairs).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if "--auth" in flags:
        access = load_saved().get("access")
        if not access:
            raise SystemExit("저장된 토큰이 없어요. 먼저 로그인할 때 --save 를 붙여 주세요.")
        headers["Authorization"] = "Bearer " + access

    try:
        with request.urlopen(request.Request(url, body, headers, method=method), timeout=20) as r:
            status, reason, raw = r.status, r.reason, r.read()
    except (
        error.HTTPError
    ) as e:  # 400·401·404처럼 '서버가 정상적으로 거절한' 경우도 내용을 보여 줘요
        status, reason, raw = e.code, e.reason, e.read()
    except error.URLError:
        raise SystemExit(
            "서버에 연결할 수 없어요. 다른 터미널에서 runserver를 켰는지 확인해 보세요."
        )

    print(f"HTTP {status} {reason}")
    if raw:
        data = json.loads(raw.decode("utf-8"))
        print(json.dumps(data, ensure_ascii=False, indent=2))
        if "--save" in flags and isinstance(data, dict) and "access" in data:
            keep = {k: data[k] for k in ("access", "refresh") if k in data}
            SAVED.write_text(json.dumps({**load_saved(), **keep}), encoding="utf-8")
            print("(토큰을 tools/.saved_tokens.json 에 저장했어요)")


if __name__ == "__main__":
    main(sys.argv[1:])
