"""로컬 설정과 실연동 점검. 키·원문·인증 URL·예외 전문은 출력하지 않는다."""

import os
from time import monotonic
from urllib.parse import urlsplit

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from dotenv import dotenv_values

from ai.service import AiFailed
from ai.workflow import Workflow
from places.services import kto
from weather import service

FIELDS = {
    "kma": ["KMA_SERVICE_KEY"],
    "kto": ["KTO_SERVICE_KEY"],
    "gms": ["GMS_KEY", "GMS_BASE_URL", "LLM_MODEL"],
    "kakao": ["VITE_KAKAO_JS_KEY"],
}


def check_kma():
    base = service.publication()
    base, rows = service.fetch_available(60, 127, base)
    parsed = service.parse_hours(rows, 60, 127, base)
    if not parsed:
        raise ValueError()
    return f"서울 격자 · {base:%Y-%m-%d %H:%M} 발표 · {len(parsed)}개 시각"


def check_kto():
    items, _ = kto.call(
        "areaBasedList2",
        settings.KTO_SERVICE_KEY,
        lDongRegnCd="11",
        numOfRows=30,
        pageNo=1,
        arrange="C",
    )
    target = next(
        (
            p
            for item in items
            if (p := kto.to_place_dict(item)) and p["sido"] == "서울" and p["written_at"]
        ),
        None,
    )
    if not target:
        raise ValueError()
    detail, _ = kto.call(
        "detailPetTour2",
        settings.KTO_SERVICE_KEY,
        contentId=target["content_id"],
        numOfRows=1,
        pageNo=1,
    )
    if (
        not detail
        or not kto.policy_text(detail[0])
        or str(detail[0].get("contentid")) != target["content_id"]
    ):
        raise ValueError()
    return "서울 목록과 동반 규정 · DB 미변경"


def check_gms():
    workflow = Workflow(probe=True)
    result = workflow.intent("공원과 식당은 그대로 두고 카페만 실내로 바꿔 줘.")
    if (
        result.mode != "edit"
        or result.replace_order != 3
        or "indoor" not in (result.area, result.cafe_area)
    ):
        raise AiFailed()
    return "실내 카페 교체 의도 확인"


def browser_key():
    value = os.getenv("VITE_KAKAO_JS_KEY")
    if value is not None:
        return value
    frontend = settings.BASE_DIR.parent / "frontend"
    value = ""
    for filename in (".env", ".env.local", ".env.development", ".env.development.local"):
        value = dotenv_values(frontend / filename).get("VITE_KAKAO_JS_KEY", value)
    return value or ""


class Command(BaseCommand):
    help = (
        "외부 서비스 설정과 응답을 구분해 점검합니다. --live를 쓰면 설정된 서버 API를 호출합니다."
    )

    def add_arguments(self, parser):
        parser.add_argument("--only", choices=list(FIELDS))
        parser.add_argument(
            "--live",
            action="store_true",
            help="기상청 최대 2회, 관광공사 최대 2회, GMS 최대 1회. GMS 크레딧이 사용됩니다.",
        )

    def handle(self, only, live, **options):
        failed = False
        checks = {"kma": check_kma, "kto": check_kto, "gms": check_gms}
        for key in ([only] if only else FIELDS):
            missing = [
                field
                for field in FIELDS[key]
                if not (browser_key() if key == "kakao" else getattr(settings, field)).strip()
            ]
            if missing:
                self.stdout.write(f"{key} · 미설정 · {', '.join(missing)}")
                failed = failed or live
                continue
            if key == "kakao":
                self.stdout.write("kakao · 키 설정됨 · 실제 지도는 허용된 브라우저 도메인에서 확인")
                continue
            if key == "gms":
                try:
                    url = urlsplit(settings.GMS_BASE_URL)
                    valid = (
                        url.scheme == "https"
                        and url.hostname
                        and url.username is None
                        and not (
                            url.query
                            or url.fragment
                            or url.path.rstrip("/").endswith("/chat/completions")
                        )
                    )
                except ValueError:
                    valid = False
                if not valid:
                    self.stdout.write(
                        "gms · HTTPS 기본 주소를 확인하세요. chat/completions 경로는 SDK가 붙입니다."
                    )
                    failed = True
                    continue
            if not live:
                self.stdout.write(f"{key} · 설정됨 · 호출 전")
                continue
            start = monotonic()
            try:
                info = checks[key]()
            except Exception as exc:
                failed = True
                cause = exc.__cause__ or exc
                status = getattr(getattr(cause, "response", None), "status_code", None)
                hint = {
                    "kma": "인증키와 단기예보 신청 상태",
                    "kto": "인증키와 동반여행 신청 상태, 응답 필드",
                    "gms": "주소와 모델의 JSON 지원, 사용 한도",
                }[key]
                self.stdout.write(
                    f"{key} · 실패 · {type(cause).__name__} {status or ''} · {hint} 확인"
                )
            else:
                self.stdout.write(f"{key} · 응답 확인 · {info} · {monotonic()-start:.2f}초")
        if failed:
            raise CommandError("설정이 없거나 응답을 확인하지 못한 항목이 있습니다.")
