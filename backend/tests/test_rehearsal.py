from datetime import date
from unittest.mock import patch

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from accounts.models import User
from courses.models import Course, CourseEdit
from courses.services import saved
from dogs.models import Dog
from places.models import Place

from .test_trip import COURSES, OPTIONS, PLACES, places, post


@pytest.fixture
def demo(places, settings, monkeypatch):
    settings.DEBUG = True
    settings.DEMO_WEATHER = True
    monkeypatch.setenv("DEMO_PASSWORD", "visitor-18#abc")
    park = places["느티공원"]
    park.name = "양재천근린공원"
    park.save()
    return park


def test_rehearsal_mode_adds_nothing_to_home_places(api, demo, settings):
    data = api.get(PLACES + "recommendations/?date=2026-12-26").json()
    assert list(data) == ["results"] and data["results"][0]["id"] == demo.id
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("prepare_rehearsal")
    assert not User.objects.exists()


def test_past_trip_is_idempotent_and_not_a_review(demo, settings):
    counts = Place.objects.count()
    with patch("django.utils.timezone.localdate", return_value=date(2026, 12, 24)), patch(
        "ai.clients.gms.complete"
    ) as gms:
        call_command("prepare_rehearsal")
        call_command("prepare_rehearsal")
        gms.assert_not_called()
    u = User.objects.get()
    assert u.check_password("visitor-18#abc")
    assert set(u.dogs.values_list("name", "size_class")) == {("콩이", "small"), ("보리", "medium")}
    assert u.courses.get().visit_date == date(2026, 12, 20)
    assert u.courses.get().items.count() == 3
    assert Place.objects.count() == counts and not u.is_staff


def test_sample_community_stays_in_rehearsal_db(demo, api, settings, monkeypatch):
    from community.management.commands import seed_community as sample
    from community.models import CoursePost, RecommendedCourse, Review

    review = {1: (5, "걷기 좋았어요.", 2, [("단비아빠", "저도 가 볼게요.")])}
    course = (demo.name, "모카언니", ["모카"], 9, "모카랑 산책", "다녀왔어요", review)
    monkeypatch.setattr(sample, "COURSES", [course, ("없는 공원", *course[1:])])
    visit = ("호두네", ["호두"], 5, 4, "넓어서 좋았어요.", 1, [])
    monkeypatch.setattr(sample, "VISITS", [(demo.name, *visit), ("없는 공원", *visit)])
    picks = ("호두네", ["호두"], 3, "함께한 곳", "", [demo.name, "구름 카페"])
    monkeypatch.setattr(sample, "RECOMMENDED", [picks, (*picks[:5], ["없는 곳", demo.name])])
    settings.DEMO_WEATHER = False
    with pytest.raises(CommandError):
        call_command("seed_community")
    assert not User.objects.exists()
    settings.DEMO_WEATHER = True
    for _ in range(2):
        call_command("seed_community")
    counts = [m.objects.count() for m in (CoursePost, RecommendedCourse, Review)]
    assert counts == [1, 1, 2] and User.objects.count() == len(sample.PEOPLE)
    # 최근에 쓴 글부터 보이고 댓글은 후기보다 나중에 달린다.
    latest, first = api.get("/api/v1/reviews/").json()["results"]
    assert (latest["rating"], first["like_count"], first["comment_count"]) == (4, 2, 1)
    comment = Review.objects.get(pk=first["id"]).comments.get()
    assert comment.review.created_at < comment.created_at < timezone.now()
    # 예시 회원으로는 로그인할 수 없다.
    assert not any(user.has_usable_password() for user in User.objects.all())
    card = api.get("/api/v1/community/courses/").json()["results"][0]
    assert (card["title"], card["review_count"], card["rating"]) == ("모카랑 산책", 1, 5.0)


def test_demo_does_not_claim_existing_account(demo, jihyun, settings):
    settings.DEMO_EMAIL = jihyun.email
    for command in ["prepare_rehearsal", "reset_ai_limits"]:
        with pytest.raises(CommandError):
            call_command(
                command, **({"email": jihyun.email} if command == "reset_ai_limits" else {})
            )
    assert not Dog.objects.exists() and not Course.objects.exists()


def test_reset_does_not_delete_history_or_lift_normal_limits(api, demo, settings):
    call_command("prepare_rehearsal")
    course = Course.objects.get()
    assert course.visit_date < timezone.localdate()
    item = course.items.last()
    CourseEdit.objects.create(
        item=item, old_place=demo, new_place=item.place, method="ai", old_area="any"
    )
    assert saved.edits_left(course) == 4
    api.force_authenticate(course.owner)
    for _ in range(3):
        assert post(api, OPTIONS, "recommendations/").status_code == 200
    assert post(api, OPTIONS, "recommendations/").status_code == 429
    with pytest.raises(CommandError):
        call_command("reset_ai_limits", email="stranger@example.test")
    call_command("reset_ai_limits", email=course.owner.email)
    assert post(api, OPTIONS, "recommendations/").status_code == 200
    assert saved.edits_left(course) == 5 and item.edits.count() == 1
    settings.DEMO_WEATHER = False
    assert saved.edits_left(course) == 4
    with pytest.raises(CommandError):
        call_command("reset_ai_limits", email=course.owner.email)


def test_widening_is_preview_only_until_owner_selects_confirmed_cafe(jihyun_api, places):
    from .test_trip import save_body

    target = places["구름 카페"]
    target.lat = "37.556800"
    target.save()
    api = jihyun_api
    course = post(api, save_body(places)).json()
    path = f"{COURSES}{course['id']}/items/3/"

    def options(radius):
        return api.get(path + "alternatives/", {"area": "indoor", "radius_km": radius})

    assert options(4).status_code == 400
    assert not options(1).json()["results"]
    assert target.pk in [i["place"]["id"] for i in options(2).json()["results"]]
    assert Course.objects.get().radius_km == 1
    payload = dict(area="indoor", place_id=target.pk)
    assert api.put(path, payload, format="json").status_code == 422
    assert Course.objects.get().radius_km == 1 and not CourseEdit.objects.exists()
    payload["radius_km"] = 2
    updated = api.put(path, payload, format="json").json()
    assert updated["radius_km"] == 2
    assert updated["items"][2]["place"]["id"] == target.pk
    for old, new in zip(course["items"][:2], updated["items"][:2]):
        assert (old["place"], old["time"], old["order"]) == (
            new["place"],
            new["time"],
            new["order"],
        )
    assert options(1).status_code == 400 and CourseEdit.objects.count() == 1
