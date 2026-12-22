"""커뮤니티 화면을 채워 보는 예시 글. 실제 방문 기록이 아니므로 시연 DB에서만 실행한다."""

from datetime import datetime, time, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from common.exceptions import ApiError
from community.models import (
    Comment,
    CoursePost,
    Like,
    RecommendedCourse,
    RecommendedStop,
    Review,
)
from community.serializers import snapshot
from courses.services import planning, rehearsal
from dogs.models import Dog
from places.models import Place

# 로그인할 수 없는 예시 회원과 강아지
PEOPLE = {
    "단비아빠": ("sample-danbi@example.test", {"단비": 14.2}),
    "호두네": ("sample-hodu@example.test", {"호두": 27.5}),
    "모카언니": ("sample-mocha@example.test", {"모카": 4.2}),
    "두부랑산책": ("sample-dubu@example.test", {"두부": 6.8}),
    "감자누나": ("sample-gamja@example.test", {"감자": 11.3}),
    "구름하늘이네": ("sample-gureum@example.test", {"구름": 9.4, "하늘": 12.6}),
    "초코파파": ("sample-choco@example.test", {"초코": 31}),
    "밤이집사": ("sample-bam@example.test", {"밤이": 3.6}),
    "탄이네": ("sample-tan@example.test", {"탄이": 18.1}),
    "망고엄마": ("sample-mango@example.test", {"망고": 5.5}),
}
# 출발할 여행지, 글쓴이, 함께 간 강아지, 며칠 전, 코스 이름, 한마디,
# {순서: (별점, 후기, 좋아요 수, [(댓글 쓴 사람, 댓글)])}
COURSES = [
    (
        "북서울꿈의숲",
        "단비아빠",
        ["단비"],
        24,
        "느긋한 동네 산책",
        "멀리 안 가도 충분했어요",
        {
            1: (
                4,
                "집에서 가까워 자주 가요. 언덕이 조금 있어서 단비가 딱 기분 좋게 지칩니다. "
                "주말 낮에는 사람이 많으니 오전에 가는 걸 추천해요.",
                3,
                [],
            ),
        },
    ),
    (
        "송도센트럴파크",
        "호두네",
        ["호두"],
        21,
        "송도 물길 산책",
        "큰 개도 편하게 걸었어요",
        {
            1: (
                5,
                "산책로가 넓어서 27kg 호두랑 걸어도 옆 사람 눈치가 덜 보였어요. "
                "물가라 바람은 꽤 붑니다. 저는 귀까지 얼었는데 호두만 신났네요.",
                6,
                [("초코파파", "대형견 가족이라 이런 후기 반갑네요. 이번 주말에 가 볼게요!")],
            ),
        },
    ),
    (
        "율동공원",
        "감자누나",
        ["감자"],
        18,
        "분당 호수 한 바퀴",
        "감자 인생 첫 호수 구경",
        {
            1: (
                5,
                "호수 따라 한 바퀴 도는 길이 평평해서 걷기 좋아요. "
                "감자가 오리를 처음 보고 얼음이 됐어요ㅋㅋ 한참 서서 구경했습니다.",
                7,
                [
                    ("모카언니", "얼음 된 감자 상상하니 너무 귀여워요ㅋㅋ"),
                    ("감자누나", "꼬리만 살살 흔들더라고요ㅎㅎ"),
                ],
            ),
            3: (
                4,
                "산책하고 몸 녹이러 들렀어요. 감자가 발밑에서 금방 잠들어서 저도 오래 쉬다 왔습니다.",
                2,
                [],
            ),
        },
    ),
    (
        "인천대공원",
        "초코파파",
        ["초코"],
        16,
        "초코랑 인천대공원",
        "실컷 걷고 싶은 날 추천",
        {
            1: (
                5,
                "공원이 정말 넓어요. 두 시간 가까이 걸었는데 초코는 더 걷자고 버티고 제가 먼저 지쳤습니다. "
                "중간에 물 먹일 그릇은 꼭 챙기세요.",
                5,
                [("호두네", "저희도 항상 사람이 먼저 지쳐요ㅠㅠ")],
            ),
        },
    ),
    (
        "방화수류정",
        "두부랑산책",
        ["두부"],
        14,
        "연못 한 바퀴",
        "사진 백 장 찍고 온 날",
        {
            1: (
                5,
                "연못 옆에 앉아서 한참 쉬었어요. 두부가 가만히 있어 준 덕분에 드디어 같이 나온 사진을 건졌습니다. "
                "성곽 쪽은 계단이 있어서 작은 아이들은 안고 올라가는 게 편해요.",
                8,
                [("망고엄마", "계단 정보 감사해요. 망고는 안고 가야겠네요.")],
            ),
            3: (
                5,
                "걷고 나서 마시는 따뜻한 커피가 최고였어요. 두부는 담요 깔아 주니 얌전히 앉아 있었습니다.",
                3,
                [],
            ),
        },
    ),
    (
        "일산호수공원",
        "구름하늘이네",
        ["구름", "하늘"],
        12,
        "두 마리랑 호수공원",
        "구름이랑 하늘이 둘 다 만족",
        {
            1: (
                5,
                "두 마리를 데리고 나가면 늘 정신없는데 길이 넓어서 줄이 덜 꼬였어요. "
                "한 바퀴를 다 돌면 꽤 길어서 저희는 절반만 걷고 돌아왔습니다.",
                6,
                [
                    ("탄이네", "두 마리 산책이라니 대단하세요. 줄은 따로 쓰시나요?"),
                    ("구름하늘이네", "네, 하나씩 따로 잡아요. 팔은 좀 아픕니다ㅎㅎ"),
                ],
            ),
            2: (
                4,
                "점심시간을 조금 넘겨 가니 여유로웠어요. 두 마리라 가기 전에 전화로 먼저 여쭤봤습니다.",
                2,
                [],
            ),
        },
    ),
    (
        "월미도",
        "망고엄마",
        ["망고"],
        10,
        "망고의 첫 바다",
        "바다 냄새 맡느라 바빴어요",
        {
            1: (
                4,
                "망고 태어나서 처음 바다 본 날! 파도 소리에 놀라더니 나중에는 난간 앞에서 안 움직이더라고요. "
                "바닷바람이 세서 옷은 두 겹 입혔어요.",
                9,
                [("밤이집사", "첫 바다라니 저도 뭉클하네요. 밤이도 데려가고 싶어요.")],
            ),
        },
    ),
    (
        "물의정원",
        "단비아빠",
        ["단비"],
        8,
        "강바람 쐰 날",
        "조용히 걷고 싶을 때",
        {
            1: (
                4,
                "강을 옆에 두고 평지로 쭉 걸을 수 있어요. 겨울이라 꽃은 없지만 한적해서 오히려 좋았습니다. "
                "해 지면 금방 추워지니 일찍 움직이세요.",
                4,
                [],
            ),
            3: (
                5,
                "강변 산책 마무리로 딱이었어요. 단비 물도 먹이고 저희도 한숨 돌리고 나왔습니다.",
                3,
                [("두부랑산책", "산책하고 바로 들르기 좋은 거리인가요?")],
            ),
        },
    ),
    (
        "헤이리예술마을",
        "탄이네",
        ["탄이"],
        6,
        "탄이랑 헤이리 골목 산책",
        "골목마다 냄새 맡느라 하루 순삭",
        {
            1: (
                4,
                "건물 구경하면서 천천히 걷기 좋아요. 탄이는 골목마다 냄새 맡느라 100m 가는 데 십 분 걸렸습니다. "
                "차가 다니는 길도 있어서 줄은 짧게 잡았어요.",
                5,
                [("감자누나", "100m에 십 분ㅋㅋ 감자랑 똑같네요")],
            ),
            3: (
                5,
                "탄이가 구석 자리에서 얌전히 기다려 줘서 오랜만에 커피를 뜨겁게 마셨어요. 다음에 또 갈 것 같아요.",
                4,
                [],
            ),
        },
    ),
    (
        "서울숲",
        "모카언니",
        ["모카"],
        3,
        "모카랑 성수동 하루",
        "산책, 점심, 커피까지 걸어서 끝!",
        {
            1: (
                5,
                "아침 일찍 가니 한산해서 모카도 겁먹지 않고 잘 걸었어요. "
                "낙엽 밟는 소리가 재밌는지 일부러 낙엽 쪽으로만 가더라고요. 강아지 친구들도 많이 만났습니다.",
                9,
                [
                    ("두부랑산책", "저희도 서울숲 단골인데 마주쳤을지도 모르겠네요ㅎㅎ"),
                    ("망고엄마", "몇 시쯤 가셨어요? 소형견이라 한산할 때 가고 싶어서요."),
                    ("모카언니", "열 시쯤이요! 그때는 여유로웠어요."),
                ],
            ),
            2: (
                4,
                "산책하다 바로 걸어갈 수 있어서 편했어요. 모카는 이동 가방에 넣어 옆에 뒀더니 금방 잠들었습니다.",
                3,
                [],
            ),
            3: (
                5,
                "하루 마무리로 들렀어요. 모카도 저도 다리 쭉 뻗고 쉬었습니다. 다음에는 친구네 강아지랑 같이 오려고요.",
                6,
                [("밤이집사", "코스 그대로 따라가 볼게요. 감사합니다!")],
            ),
        },
    ),
]
# 코스 없이 남긴 후기: 장소, 글쓴이, 함께 간 강아지, 며칠 전, 별점, 후기, 좋아요 수, 댓글
VISITS = [
    (
        "청라호수공원",
        "망고엄마",
        ["망고"],
        26,
        4,
        "밤 산책으로 다녀왔어요. 길이 밝아서 무섭지 않았고 망고도 끝까지 자기 발로 걸었습니다.",
        2,
        [],
    ),
    (
        "광교호수공원",
        "구름하늘이네",
        ["하늘"],
        22,
        5,
        "구름이는 병원 다녀온 날이라 하늘이만 데려갔어요. 호수 옆 나무 길이 걷기 편하고 경치도 좋습니다.",
        4,
        [("단비아빠", "구름이 얼른 낫길 바라요!")],
    ),
    (
        "올림픽공원",
        "초코파파",
        ["초코"],
        19,
        5,
        "잔디 언덕 사이로 걷는 길이 좋아요. 초코 같은 큰 개 가족도 많이 보여서 마음이 편했습니다. "
        "주말에는 주차장이 붐벼서 대중교통이나 이른 시간을 추천합니다.",
        7,
        [],
    ),
    (
        "선유도근린공원",
        "밤이집사",
        ["밤이"],
        15,
        4,
        "다리 건너 들어가는 길부터 산책하는 기분이 나요. 밤이는 바람 소리에 놀라서 다리에서는 안고 걸었어요.",
        4,
        [("모카언니", "모카도 다리만 가면 안아 달라고 해요ㅎㅎ")],
    ),
    (
        "반포 한강공원",
        "탄이네",
        ["탄이"],
        11,
        4,
        "퇴근하고 저녁 산책하러 자주 갑니다. 자전거가 많이 다니니 줄은 짧게 잡는 게 좋아요. 야경은 역시 최고!",
        5,
        [],
    ),
    (
        "산정호수",
        "호두네",
        ["호두"],
        9,
        5,
        "호수 둘레로 걷는 길이 좋았어요. 호두가 물 냄새를 맡느라 자꾸 멈춰 서서 예상보다 오래 걸렸습니다. "
        "겨울에는 그늘진 데가 미끄러우니 조심하세요.",
        6,
        [("구름하늘이네", "미끄러운 곳 알려 주셔서 감사해요.")],
    ),
    (
        "영종도 마시안해변",
        "두부랑산책",
        ["두부"],
        5,
        5,
        "모래 밟고 신난 두부 때문에 저까지 뛰었어요. 집에 와서 발가락 사이 모래 터는 데 한참 걸렸지만 또 갈 거예요. "
        "수건이랑 물티슈는 넉넉히 챙기세요!",
        8,
        [
            ("초코파파", "모래 털기… 정말 공감합니다."),
            ("망고엄마", "수건 꼭 챙길게요. 꿀팁 감사해요!"),
        ],
    ),
    (
        "남산공원",
        "밤이집사",
        ["밤이"],
        2,
        4,
        "오르막이 있어서 밤이는 반쯤 걷고 반쯤 안겨서 올라갔어요. 그래도 위에서 보는 풍경이 좋아서 힘든 걸 잊었습니다. "
        "내려올 때는 천천히 오세요.",
        5,
        [("감자누나", "반은 안겨서 간다는 말에 웃었어요ㅋㅋ")],
    ),
]
# 글쓴이, 함께 간 강아지, 며칠 전, 제목, 한마디, 다녀온 순서대로 적은 장소
RECOMMENDED = [
    (
        "초코파파",
        ["초코"],
        20,
        "대형견이랑 마음 편히 걸은 공원",
        "길이 넓은 곳만 골랐어요. 하루에 다 돌기보다 한 곳씩 다녀오세요.",
        ["올림픽공원", "월드컵공원", "인천대공원"],
    ),
    (
        "단비아빠",
        ["단비"],
        17,
        "남양주 강변 따라 하루",
        "강 보면서 걷다가 커피 한잔하고 돌아오는 코스예요.",
        ["다산생태공원", "물의정원", "리버아일리카페"],
    ),
    (
        "탄이네",
        ["탄이"],
        13,
        "파주에서 하루 드라이브",
        "차로 움직이기 좋아요. 헤이리는 해 지기 전에 가세요.",
        ["감악산 출렁다리", "운정호수공원", "헤이리예술마을"],
    ),
    (
        "감자누나",
        ["감자"],
        9,
        "수원 성곽길 나들이",
        "많이 걷는 날이라 물이랑 간식을 넉넉히 챙겼어요.",
        ["수원화성", "방화수류정", "르코콩"],
    ),
    (
        "두부랑산책",
        ["두부"],
        4,
        "노을 보러 가는 영종도",
        "마지막에 노을까지 보고 오면 완벽해요. 바람막이 필수!",
        ["영종도 마시안해변", "마시랑카페", "왕산해수욕장"],
    ),
    (
        "모카언니",
        ["모카"],
        2,
        "소형견이랑 성수동 반나절",
        "셋 다 가까워서 이동 가방 하나면 충분했어요.",
        ["서울숲", "산도스 성수", "BACO(바코)"],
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
        for place, nickname, dogs, days, *review in VISITS:
            if found := self.find(place):
                self.review(found, nickname, dogs, days, review)
            else:
                self.stdout.write(f"{place}: 없는 장소라 후기를 건너뛰었어요.")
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

    def find(self, name, **conditions):
        return Place.objects.filter(name=name, is_active=True, **conditions).order_by("pk").first()

    def written(self, obj, days, minutes=0):
        """글마다 다른 저녁 시각에 쓴 것으로 남긴다. auto_now_add라서 저장한 뒤에 고친다."""
        day = timezone.localdate() - timedelta(days=days)
        at = datetime.combine(day, time(18)) + timedelta(minutes=obj.pk * 37 % 240 + minutes)
        type(obj).objects.filter(pk=obj.pk).update(created_at=timezone.make_aware(at))

    def publish(self, place, nickname, dogs, days, title, intro, reviews):
        base = self.find(place, kind="attraction")
        plan = base and self.plan(base, timezone.localdate() - timedelta(days=days))
        if not plan:
            self.stdout.write(f"{place}: 하루 코스를 만들 수 없어 건너뛰었어요.")
            return
        user, companions = self.person(nickname, dogs)
        course = rehearsal.save_plan(user, plan, title, f"community-sample-{days}")
        self.written(CoursePost.objects.create(course=course, intro=intro, **companions), days)
        for item in course.items.filter(order__in=reviews):
            self.review(item.place, nickname, dogs, days, reviews[item.order], course)

    def review(self, place, nickname, dogs, days, written, course=None):
        rating, content, likes, comments = written
        user, companions = self.person(nickname, dogs)
        # 겨울이라 식당과 카페는 야외 전용일 때만 밖에 앉은 것으로 적는다.
        outside = place.kind == "attraction" or place.policy.area == "outdoor"
        review = Review.objects.create(
            author=user,
            course=course,
            place=place,
            visit_date=timezone.localdate() - timedelta(days=days),
            area_used="outdoor" if outside else "indoor",
            rating=rating,
            content=content,
            dog_count=len(dogs),
            **companions,
        )
        self.written(review, days)
        others = User.objects.filter(nickname__in=PEOPLE).exclude(pk=user.pk).order_by("pk")
        Like.objects.bulk_create(Like(user=other, review=review) for other in others[:likes])
        for n, (friend, text) in enumerate(comments, 1):
            comment = Comment.objects.create(
                author=User.objects.get(nickname=friend), review=review, content=text
            )
            self.written(comment, days, minutes=n * 250)

    def recommend(self, nickname, dogs, days, title, content, names):
        places = [self.find(name) for name in names]
        if not all(places):
            self.stdout.write(f"{title}: 없는 장소가 있어 건너뛰었어요.")
            return
        user, companions = self.person(nickname, dogs)
        course = RecommendedCourse.objects.create(
            author=user, title=title, content=content, **companions
        )
        self.written(course, days)
        RecommendedStop.objects.bulk_create(
            RecommendedStop(course=course, place=place, order=order)
            for order, place in enumerate(places, 1)
        )
