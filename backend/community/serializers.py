from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from common.exceptions import ApiError
from courses.models import Course
from courses.services.planning import distance
from dogs.models import Dog
from places.models import Place
from places.regions import CAPITAL_REGION, CAPITAL_REGIONS
from places.serializers import PlaceSerializer

from .models import Comment, CoursePost, RecommendedCourse, RecommendedStop, Review

SIZES = ("small", "medium", "large")
MIN_STOPS, MAX_STOPS = 2, 5


class Filters(serializers.Serializer):
    size = serializers.ChoiceField(choices=SIZES, required=False)
    multi = serializers.BooleanField(default=False)
    place = serializers.IntegerField(min_value=1, required=False)
    course = serializers.IntegerField(min_value=1, required=False)
    q = serializers.CharField(max_length=100, required=False, allow_blank=True)
    ordering = serializers.ChoiceField(
        choices=["-created_at", "-like_count"], default="-created_at"
    )


class CourseFilters(serializers.Serializer):
    size = serializers.ChoiceField(choices=SIZES, required=False)
    region = serializers.ChoiceField(
        choices=[CAPITAL_REGION, *CAPITAL_REGIONS], default=CAPITAL_REGION
    )
    favorites = serializers.BooleanField(default=False)


class ReportInput(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


def snapshot(user, ids):
    """고른 강아지가 내 강아지인지 확인하고 지금의 이름·몸무게·크기를 복사한다."""
    if len(ids) != len(set(ids)):
        raise serializers.ValidationError({"dogs": "같은 강아지는 한 번만 선택해 주세요."})
    profiles = Dog.objects.filter(owner=user).in_bulk(ids)
    if len(profiles) != len(ids):
        raise ApiError("NOT_OWNER", "내 강아지만 선택할 수 있어요.", 403)
    return {
        "dogs": [
            dict(name=d.name, weight_kg=float(d.weight_kg), size_class=d.size_class)
            for d in map(profiles.get, ids)
        ],
        **{"has_" + size: any(d.size_class == size for d in profiles.values()) for size in SIZES},
    }


class DogIds(serializers.ListField):
    child = serializers.IntegerField(min_value=1)

    def __init__(self, **kwargs):
        super().__init__(allow_empty=False, max_length=10, **kwargs)


def place_card(place):
    """목록에서 이름과 위치, 종류, 사진만 보여 줄 때 쓴다."""
    return {
        "id": place.pk,
        "name": place.name,
        "kind": place.kind,
        "sido": place.sido,
        "sigungu": place.sigungu,
        "tags": place.tags,
        "photo_urls": place.photo_urls,
    }


def place_detail(place):
    """상세 화면은 지도에 표시할 좌표까지 쓴다."""
    return PlaceSerializer(place).data


class AuthoredSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()

    def get_author(self, obj):
        return {"nickname": obj.author.nickname if obj.author_id else "탈퇴한 사용자"}

    def get_is_owner(self, obj):
        return bool(obj.author_id and obj.author_id == self.context["request"].user.pk)


class ReviewRead(AuthoredSerializer):
    place = serializers.SerializerMethodField()
    course_post_id = serializers.SerializerMethodField()
    like_count = serializers.IntegerField()
    comment_count = serializers.IntegerField()
    liked = serializers.BooleanField()
    reported = serializers.BooleanField()

    class Meta:
        model = Review
        fields = (
            "id",
            "author",
            "place",
            "course_post_id",
            "visit_date",
            "area_used",
            "rating",
            "content",
            "dog_count",
            "dogs",
            "is_owner",
            "like_count",
            "comment_count",
            "liked",
            "reported",
            "created_at",
        )

    def get_place(self, obj):
        return place_card(obj.place)

    def get_course_post_id(self, obj):
        """후기를 쓴 코스가 커뮤니티에 공개돼 있을 때만 ‘이 코스 보기’로 이어 준다."""
        post = getattr(obj.course, "post", None)
        return post.pk if post and not post.hidden else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data["is_owner"]:
            data["course_id"] = instance.course_id
        return data


class ReviewWrite(serializers.ModelSerializer):
    dogs = DogIds()
    place_id = serializers.PrimaryKeyRelatedField(
        queryset=Place.objects.filter(is_active=True), source="place"
    )
    course_id = serializers.PrimaryKeyRelatedField(
        queryset=Course.objects.all(), source="course", required=False, allow_null=True
    )
    rating = serializers.IntegerField(min_value=1, max_value=5)
    area_used = serializers.ChoiceField(choices=["indoor", "outdoor"])
    content = serializers.CharField(max_length=1000)

    class Meta:
        model = Review
        fields = ("place_id", "course_id", "visit_date", "dogs", "area_used", "rating", "content")

    def validate(self, attrs):
        user = self.context["request"].user

        def value(key):
            return attrs.get(key, getattr(self.instance, key, None))

        course = value("course")
        day = value("visit_date")
        if day > timezone.localdate():
            raise serializers.ValidationError({"visit_date": "방문일은 오늘까지 선택할 수 있어요."})
        if course and (
            self.instance is None or {"course", "place", "visit_date"}.intersection(attrs)
        ):
            if user.pk != course.owner_id:
                raise ApiError("NOT_OWNER", "내 코스에서만 후기를 작성할 수 있어요.", 403)
            if (
                course.visit_date != day
                or day >= timezone.localdate()
                or not course.items.filter(place=value("place")).exists()
            ):
                raise serializers.ValidationError(
                    {"course_id": "지난 코스의 방문일과 장소를 확인해 주세요."}
                )
        if "dogs" in attrs:
            attrs.update(snapshot(user, attrs["dogs"]))
            attrs["dog_count"] = len(attrs["dogs"])
        return attrs


class CommentSerializer(AuthoredSerializer):
    content = serializers.CharField(max_length=300)

    class Meta:
        model = Comment
        fields = ("id", "author", "is_owner", "content", "created_at")


class CoursePostRead(serializers.ModelSerializer):
    """공개한 코스. 요청 조건과 판정 기록, 코스의 내부 번호는 주인에게만 의미가 있어 빼 둔다."""

    title = serializers.CharField(source="course.title")
    visit_date = serializers.DateField(source="course.visit_date")
    author = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    review_count = serializers.IntegerField()

    class Meta:
        model = CoursePost
        fields = (
            "id",
            "title",
            "intro",
            "author",
            "is_owner",
            "visit_date",
            "dogs",
            "rating",
            "review_count",
            "created_at",
        )

    def get_author(self, post):
        return {"nickname": post.course.owner.nickname}

    def get_is_owner(self, post):
        return post.course.owner_id == self.context["request"].user.pk

    def get_rating(self, post):
        return None if post.rating is None else round(post.rating, 1)

    def to_representation(self, post):
        data = super().to_representation(post)
        show = place_detail if self.context.get("full") else place_card
        items, previous = [], None
        for row in post.course.items.all():
            items.append(
                {
                    "order": row.order,
                    "time": row.visit_time.strftime("%H:%M"),
                    "place": show(row.place),
                }
            )
            if previous:
                items[-1]["leg_m"] = round(distance(previous, row.place) * 1000)
            previous = row.place
        data["items"] = items
        data["distance_m"] = sum(i.get("leg_m", 0) for i in items)
        if data["is_owner"]:
            data["course_id"] = post.course_id
        return data


class CoursePostWrite(serializers.Serializer):
    course_id = serializers.PrimaryKeyRelatedField(queryset=Course.objects.all(), source="course")
    intro = serializers.CharField(max_length=60, allow_blank=True, default="")
    dogs = DogIds()

    def validate(self, attrs):
        user = self.context["request"].user
        course = attrs["course"]
        if course.owner_id != user.pk:
            raise ApiError("NOT_OWNER", "내 코스만 공개할 수 있어요.", 403)
        if course.visit_date >= timezone.localdate():
            raise serializers.ValidationError({"course_id": "다녀온 코스만 공개할 수 있어요."})
        if CoursePost.objects.filter(course=course).exists():
            raise ApiError("ALREADY_PUBLISHED", "이미 커뮤니티에 공개한 코스예요.", 409)
        attrs.update(snapshot(user, attrs["dogs"]))
        return attrs

    def create(self, values):
        return CoursePost.objects.create(**values)


class CopyInput(serializers.Serializer):
    visit_date = serializers.DateField()

    def validate_visit_date(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("오늘부터 고를 수 있어요.")
        return value


class RecommendedCourseRead(AuthoredSerializer):
    stops = serializers.SerializerMethodField()
    favorite = serializers.BooleanField()

    class Meta:
        model = RecommendedCourse
        fields = (
            "id",
            "title",
            "content",
            "author",
            "is_owner",
            "dogs",
            "stops",
            "favorite",
            "created_at",
        )

    def get_stops(self, course):
        show = place_detail if self.context.get("full") else place_card
        return [{"order": s.order, "place": show(s.place)} for s in course.stops.all()]


class RecommendedCourseWrite(serializers.ModelSerializer):
    title = serializers.CharField(max_length=50)
    content = serializers.CharField(max_length=300, allow_blank=True, default="")
    dogs = DogIds()
    places = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        min_length=MIN_STOPS,
        max_length=MAX_STOPS,
        error_messages={
            "min_length": f"장소를 {MIN_STOPS}곳 이상 골라 주세요.",
            "max_length": f"장소는 {MAX_STOPS}곳까지 고를 수 있어요.",
        },
    )

    class Meta:
        model = RecommendedCourse
        fields = ("title", "content", "dogs", "places")

    def validate_places(self, ids):
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("같은 장소는 한 번만 넣어 주세요.")
        found = Place.objects.filter(is_active=True).select_related("policy").in_bulk(ids)
        for pk in ids:
            place = found.get(pk)
            if not place:
                raise serializers.ValidationError("지금은 고를 수 없는 장소가 있어요.")
            policy = getattr(place, "policy", None)
            if policy and policy.pet_allowed is False:
                raise serializers.ValidationError(
                    f"{place.name}: 반려견과 함께할 수 없는 곳으로 확인됐어요."
                )
        return ids

    def validate(self, attrs):
        if "dogs" in attrs:
            attrs.update(snapshot(self.context["request"].user, attrs["dogs"]))
        return attrs

    @staticmethod
    def put_stops(course, ids):
        RecommendedStop.objects.bulk_create(
            RecommendedStop(course=course, place_id=pk, order=n) for n, pk in enumerate(ids, 1)
        )

    @transaction.atomic
    def create(self, values):
        ids = values.pop("places")
        course = RecommendedCourse.objects.create(**values)
        self.put_stops(course, ids)
        return course

    @transaction.atomic
    def update(self, course, values):
        ids = values.pop("places", None)
        course = super().update(course, values)
        if ids is not None:
            course.stops.all().delete()
            self.put_stops(course, ids)
        return course
