"""커뮤니티 화면을 채워 보는 예시 글. 실제 방문 기록이 아니므로 시연 DB에서만 실행한다."""

from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from common.exceptions import ApiError
from community.models import Comment, CoursePost, RecommendedCourse, RecommendedStop, Review
from community.serializers import snapshot
from courses.services import planning, rehearsal
from dogs.models import Dog
from places.models import Place

# 로그인할 수 없는 예시 회원과 강아지
PEOPLE = {
    "콩보리맘": ("sample-kong@example.test", {"콩이": 5, "보리": 15}),
    "단비아빠": ("sample-danbi@example.test", {"단비": 14}),
    "호두네": ("sample-hodu@example.test", {"호두": 27}),
}
# 출발할 여행지, 글쓴이, 함께 간 강아지, 며칠 전, 코스 이름, 한마디, {순서: (별점, 후기)}
COURSES = [
    ("송도센트럴파크", "호두네", ["호두"], 15, "송도 물길 산책", "", {}),
    ("북서울꿈의숲", "단비아빠", ["단비"], 14, "느긋한 동네 산책", "", {}),
    ("방화수류정", "콩보리맘", ["콩이"], 13, "연못 한 바퀴", "", {}),
    (
        "방이동고분군",
        "단비아빠",
        ["단비"],
        12,
        "잔디 언덕 산책",
        "단비가 먼저 뛰어갔어요",
        {1: (5, "(예시) 잔디가 넓어 천천히 걷기 좋았어요.")},
    ),
    (
        "물의정원",
        "콩보리맘",
        ["콩이", "보리"],
        11,
        "강바람 쐰 날",
        "",
        {1: (3, "(예시) 강바람이 차가워서 짧게 걸었어요. 겨울에는 옷을 챙기세요.")},
    ),
    (
        "문화비축기지",
        "호두네",
        ["호두"],
        10,
        "탱크 사이로 걷기",
        "큰 개도 넉넉히 걸었어요",
        {1: (4, "(예시) 길이 넓어 큰 개와 걷기 편했어요.")},
    ),
    (
        "마장호수 출렁다리",
        "콩보리맘",
        ["콩이"],
        9,
        "콩이랑 숲길 산책",
        "나 콩이, 파주 다녀왔개!",
        {1: (5, "(예시) 호숫길이 평탄해서 콩이가 끝까지 걸었어요.")},
    ),
]
# 글쓴이, 함께 간 강아지, 제목, 한마디, 다녀온 순서대로 적은 장소
RECOMMENDED = [
    (
        "콩보리맘",
        ["콩이"],
        "콩이랑 갈 수 있었던 곳",
        "(예시) 식당은 테라스 자리를 달라고 했어요.",
        ["마장호수 출렁다리", "물의정원", "파주팜랜드"],
    ),
    (
        "호두네",
        ["호두"],
        "대형견도 함께한 안산 나들이",
        "",
        ["경기도미술관", "스미카츠 안산고잔본점"],
    ),
]


class Command(BaseCommand):
    help = "시연 DB의 커뮤니티에 예시 코스와 추천 코스, 장소 후기를 준비합니다."

    @transaction.atomic
    def handle(self, **options):
        rehearsal.require_rehearsal()
        emails = [email for email, _ in PEOPLE.values()]
        if User.objects.filter(email__in=emails).exists():
            self.stdout.write("이미 준비한 예시 글을 유지했어요.")
            return
        if taken := User.objects.filter(nickname__in=PEOPLE).values_list("nickname", flat=True):
            raise CommandError(f"이미 사용 중인 닉네임이 있어요: {', '.join(taken)}")
        for nickname, (email, dogs) in PEOPLE.items():
            user = User(email=email, nickname=nickname)
            user.set_unusable_password()
            user.save()
            for name, weight in dogs.items():
                Dog.objects.create(owner=user, name=name, weight_kg=weight)
        for row in COURSES:
            self.publish(*row)
        for row in RECOMMENDED:
            self.recommend(*row)
        self.stdout.write(
            f"예시 글 준비 완료 · 바로 담는 코스 {CoursePost.objects.count()}개"
            f" · 추천 코스 {RecommendedCourse.objects.count()}개"
            f" · 장소 후기 {Review.objects.count()}개"
        )

    def person(self, nickname, names):
        user = User.objects.get(nickname=nickname)
        ids = [user.dogs.get(name=name).pk for name in names]
        return user, snapshot(user, ids)

    def plan(self, base, day):
        """세 곳을 모두 채우는 가장 좁은 반경의 일정을 고른다."""
        best = None
        for radius in settings.RECO_RULES["radii"]:
            form = dict(
                region=base.sido,
                visit_date=day,
                start_time="10:00",
                tags=["산책"],
                area="any",
                include_unverified=True,
                radius_km=radius,
                base_place_id=base.pk,
            )
            try:
                found = planning.recommend(planning.conditions(form))
            except ApiError:
                return best
            if best is None or len(found["items"]) > len(best["items"]):
                best = found
            if len(found["items"]) == 3:
                break
        return best

    def publish(self, place, nickname, dogs, days, title, intro, reviews):
        base = Place.objects.filter(name=place, kind="attraction", is_active=True).first()
        plan = base and self.plan(base, timezone.localdate() - timedelta(days=days))
        if not plan:
            self.stdout.write(f"{place}: 하루 코스를 만들 수 없어 건너뛰었어요.")
            return
        user, companions = self.person(nickname, dogs)
        course = rehearsal.save_plan(user, plan, title, f"community-sample-{days}")
        CoursePost.objects.create(course=course, intro=intro, **companions)
        for order, (rating, content) in reviews.items():
            item = course.items.get(order=order)
            review = Review.objects.create(
                author=user,
                course=course,
                place=item.place,
                visit_date=course.visit_date,
                area_used="indoor" if item.place.policy.area == "indoor" else "outdoor",
                rating=rating,
                content=content,
                dog_count=len(dogs),
                **companions,
            )
            friend = User.objects.filter(nickname__in=PEOPLE).exclude(pk=user.pk).first()
            Comment.objects.create(
                author=friend, review=review, content="(예시) 주차는 어디에 하셨어요?"
            )

    def recommend(self, nickname, dogs, title, content, names):
        places = [Place.objects.filter(name=name, is_active=True).first() for name in names]
        if not all(places):
            self.stdout.write(f"{title}: 없는 장소가 있어 건너뛰었어요.")
            return
        user, companions = self.person(nickname, dogs)
        course = RecommendedCourse.objects.create(
            author=user, title=title, content=content, **companions
        )
        RecommendedStop.objects.bulk_create(
            RecommendedStop(course=course, place=place, order=order)
            for order, place in enumerate(places, 1)
        )
