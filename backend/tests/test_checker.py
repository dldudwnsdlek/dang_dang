from datetime import date

from places.services.checker import PlaceFacts, Request, check_place, usable

ALL_DAYS = {d: ("09:00", "21:00") for d in range(7)}
BASE = (37.5446, 127.0405)


def place(**kw):
    d = dict(
        lat=37.5480,
        lng=127.0420,
        pet_allowed=True,
        area="both",
        hours=ALL_DAYS,
        written_at=date(2026, 12, 14),
        verified_at=date(2026, 12, 14),
    )
    d.update(kw)
    return PlaceFacts(**d)


def req(**kw):
    d = dict(
        visit_date=date(2026, 12, 26),
        visit_time="14:00",
        area="any",
        radius_km=1.0,
        base=BASE,
        today=date(2026, 12, 18),
    )
    d.update(kw)
    return Request(**d)


def codes(res):
    return {r["code"] for r in res.reasons}


def test_모두_확인된_곳은_조건_충족():
    res = check_place(place(), req())
    assert (res.status, res.include) == ("ok", "yes") and usable(res)


def test_01_영업시간만_미확인이면_시간미확인_배지와_함께_포함():
    res = check_place(place(hours=None), req())
    assert res.status == "check" and res.badges == ["시간 미확인"] and usable(res)


def test_02_영업시간_미확인이어도_동반_금지면_제외():
    res = check_place(place(hours=None, pet_allowed=False), req())
    assert res.status == "no" and not usable(res, include_unverified=True)


def test_03_방문_요일이_휴무면_제외():
    hours = {**ALL_DAYS, 5: None}  # 토요일 휴무
    res = check_place(place(hours=hours), req())
    assert res.status == "no" and "CLOSED_DAY" in codes(res)


def test_04_동반_여부가_불분명하면_옵션을_켜도_제외():
    res = check_place(place(pet_allowed=None), req())
    assert res.status == "check" and "PET_UNCLEAR" in codes(res)
    assert not usable(res, include_unverified=True)


# region: test_checker_example
def test_05_실내_필수인데_구역을_모르면_제외():
    res = check_place(place(area=None), req(area="indoor"))
    assert "AREA_UNKNOWN" in codes(res) and not usable(res, include_unverified=True)


def test_06_실내_필수인데_야외_전용이면_조건_불일치():
    res = check_place(place(area="outdoor"), req(area="indoor"))
    assert res.status == "no" and "OUTDOOR_ONLY" in codes(res)


def test_07_실내_필수이고_실내_동반이_확인되면_허용():
    for area in ("indoor", "both"):
        assert usable(check_place(place(area=area), req(area="indoor")))


# endregion


def test_08_구역을_요청하지_않았다면_구역_미확인은_안내만_하고_포함():
    res = check_place(place(area=None), req(area="any"))
    assert res.status == "check" and res.badges == ["구역 미확인"] and usable(res)


def test_09_반경을_넘으면_제외():
    res = check_place(place(lat=37.60, lng=127.10), req())
    assert res.status == "no" and "OUT_OF_RADIUS" in codes(res)


def test_10_좌표가_없으면_일정에서_제외():
    res = check_place(place(lat=None, lng=None), req())
    assert "NO_COORD" in codes(res) and not usable(res, include_unverified=True)


def test_11_오래된_자료는_옵션을_켤_때만_포함():
    res = check_place(place(written_at=date(2022, 5, 1), verified_at=None), req())
    assert res.status == "check" and res.include == "option"
    assert not usable(res) and usable(res, include_unverified=True)


def test_날짜_기준을_주지_않으면_오래된_자료를_따로_표시하지_않는다():
    old = dict(written_at=date(2022, 5, 1), verified_at=None)
    assert check_place(place(**old), req(stale_years=None)).status == "ok"
    assert check_place(place(written_at=None, verified_at=None), req(stale_years=None)).include == (
        "yes"
    )
    res = check_place(place(**old, pet_allowed=None), req(stale_years=None))
    assert codes(res) == {"PET_UNCLEAR"} and not usable(res)


def test_방문_시각을_정하지_않으면_영업시간을_보지_않는다():
    closed = {d: None for d in range(7)}
    for hours in (closed, None):
        assert check_place(place(hours=hours), req(visit_time=None)).status == "ok"
    assert check_place(place(pet_allowed=False), req(visit_time=None)).status == "no"


def test_불일치가_확인필요보다_먼저다():
    res = check_place(place(pet_allowed=False, hours=None), req())
    assert res.status == "no" and codes(res) == {"PET_BANNED"}


def test_닫는_시각은_영업_끝이다():
    assert check_place(place(), req(visit_time="20:59")).status == "ok"
    assert "CLOSED_AT_VISIT" in codes(check_place(place(), req(visit_time="21:00")))


def test_밤을_넘기는_영업시간():
    night = {d: ("18:00", "02:00") for d in range(7)}
    assert check_place(place(hours=night), req(visit_time="23:30")).status == "ok"
    assert check_place(place(hours=night), req(visit_time="01:00")).status == "ok"
    assert check_place(place(hours=night), req(visit_time="12:00")).status == "no"


def test_기준_장소_자신은_거리_검사를_건너뛴다():
    assert check_place(place(lat=37.5446, lng=127.0405), req(base=None)).status == "ok"
