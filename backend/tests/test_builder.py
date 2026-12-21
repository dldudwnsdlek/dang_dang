from datetime import date

from courses.services.builder import Candidate, build_course_by_rule
from places.services.checker import PlaceFacts, Request, check_place

REQ = Request(
    visit_date=date(2026, 12, 26),
    visit_time="14:00",
    area="any",
    radius_km=1.0,
    base=(37.5446, 127.0405),
    today=date(2026, 12, 18),
)
DAYS = {d: ("09:00", "21:00") for d in range(7)}


def cand(id, kind, score, dist, **over):
    facts = dict(
        lat=37.545,
        lng=127.041,
        pet_allowed=True,
        area="both",
        hours=DAYS,
        written_at=date(2026, 12, 1),
        verified_at=date(2026, 12, 1),
    )
    facts.update(over)
    return Candidate(id, kind, f"{kind}{id}", score, dist, check_place(PlaceFacts(**facts), REQ))


BASE = cand(1, "attraction", 82, 0)


# region: test_builder
def test_식당과_카페가_모두_있으면_3칸_코스():
    pool = [cand(2, "restaurant", 88, 0.42), cand(3, "cafe", 64, 0.61)]
    out = build_course_by_rule(BASE, pool)
    assert [i["order"] for i in out["items"]] == [1, 2, 3]
    assert [i["time"] for i in out["items"]] == ["10:00", "12:00", "14:00"]
    assert out["notices"] == [] and out["source"] == "rule"


def test_식당이_없으면_2번_칸이_빠지고_안내가_붙는다():
    out = build_course_by_rule(BASE, [cand(3, "cafe", 64, 0.61)])
    assert [i["order"] for i in out["items"]] == [1, 3]
    assert out["notices"][0]["code"] == "NO_RESTAURANT"


def test_둘_다_없으면_여행지만():
    out = build_course_by_rule(BASE, [])
    assert len(out["items"]) == 1 and [n["code"] for n in out["notices"]] == [
        "NO_RESTAURANT",
        "NO_CAFE",
    ]


def test_점수가_같으면_가까운_곳을_고른다():
    pool = [cand(2, "restaurant", 80, 0.9), cand(4, "restaurant", 80, 0.3)]
    assert build_course_by_rule(BASE, pool)["items"][1]["place"]["id"] == 4


def test_제외_대상은_점수가_높아도_들어가지_않는다():
    banned = cand(2, "restaurant", 99, 0.1, pet_allowed=False)
    ok = cand(5, "restaurant", 50, 0.8)
    assert build_course_by_rule(BASE, [banned, ok])["items"][1]["place"]["id"] == 5


def test_오래된_자료는_옵션을_켤_때만():
    old = cand(6, "cafe", 70, 0.5, written_at=date(2022, 1, 1), verified_at=None)
    assert len(build_course_by_rule(BASE, [old])["items"]) == 1
    assert len(build_course_by_rule(BASE, [old], include_unverified=True)["items"]) == 2


# endregion
