"""조건 검사기·점수·코스 만들기를 DB 없이 만져 보는 연습장이에요.
숫자나 날짜를 바꿔 가며 다시 실행해 보세요.   실행:  python tools/try_rules.py
"""

import os
import sys

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from courses.services.builder import Candidate, build_course_by_rule  # noqa: E402
from courses.services.scoring import score_distance, total_score  # noqa: E402
from places.services.checker import PlaceFacts, Request, check_place  # noqa: E402

# 방문 조건: 2026-12-26(토) 14시 · 실내만 · 기준 여행지에서 1km 안 (오늘은 2026-12-18)
BASE = (37.5432, 127.0381)
req = Request(
    date(2026, 12, 26), "14:00", area="indoor", radius_km=1.0, base=BASE, today=date(2026, 12, 18)
)
WEEK = {d: ("10:00", "21:00") for d in range(7)}  # 0=월 … 6=일, 매일 10~21시
NEAR = dict(lat=37.5468, lng=127.0410)  # 기준 여행지에서 500m가 안 되는 거리

print("① 조건 검사기 — 같은 조건으로 네 곳을 검사해요")
places = {
    "구름 카페 (실내·야외 다 OK)": PlaceFacts(
        pet_allowed=True, area="both", hours=WEEK, verified_at=date(2026, 12, 14), **NEAR
    ),
    "초록뜰 카페 (야외만)": PlaceFacts(
        pet_allowed=True, area="outdoor", hours=WEEK, verified_at=date(2026, 12, 14), **NEAR
    ),
    "나무집 카페 (자료가 거의 없어요)": PlaceFacts(
        pet_allowed=True, written_at=date(2022, 6, 30), **NEAR
    ),
    "달빛식당 (동반 금지)": PlaceFacts(
        pet_allowed=False, area="both", hours=WEEK, verified_at=date(2026, 12, 14), **NEAR
    ),
}
results = {}
for name, facts in places.items():
    results[name] = check_place(facts, req)
    r = results[name]
    print(
        f"  {name}\n     → {r.status} · include={r.include} · 이유={[x['code'] for x in r.reasons]}"
    )

print("\n② 점수 — 봄날식당(기획서 예시): 420m, 후기 없음")
parts = {
    "preference": 1,
    "weather": 1,
    "distance": score_distance(0.42, 1.0),
    "review": None,
    "info": 0.8,
}
print(f"  항목별 {parts}\n  → 합계 {total_score(parts)}점")

print("\n③ 코스 만들기 — 점수와 거리로 식당·카페를 골라요")
ok = results["구름 카페 (실내·야외 다 OK)"]
base = Candidate(1, "attraction", "느티공원", 82, 0.0, ok)
pool = [
    Candidate(2, "restaurant", "봄날식당", 88, 0.42, ok),
    Candidate(4, "cafe", "구름 카페", 71, 0.38, ok),
]
course = build_course_by_rule(base, pool)
for item in course["items"]:
    print(
        f"  {item['order']}번 {item['time']} {item['place']['name']} ({item['score']}점, {item['distance_m']}m)"
    )
print(f"  안내: {course['notices']} · source={course['source']}")
