from django.utils import timezone
from rest_framework import serializers

from common.exceptions import ApiError
from courses.models import Course
from dogs.models import Dog
from places.models import Place

from .models import Comment, Review

SIZES = ("small", "medium", "large")


class Filters(serializers.Serializer):
    size = serializers.ChoiceField(choices=SIZES, required=False)
    multi = serializers.BooleanField(default=False)
    place = serializers.IntegerField(min_value=1, required=False)
    ordering = serializers.ChoiceField(
        choices=["-created_at", "-like_count"], default="-created_at"
    )


class ReportInput(serializers.Serializer):
    reason = serializers.CharField(max_length=300)


class AuthoredSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()

    def get_author(self, obj):
        return {"nickname": obj.author.nickname if obj.author_id else "탈퇴한 사용자"}

    def get_is_owner(self, obj):
        return bool(obj.author_id and obj.author_id == self.context["request"].user.pk)


class ReviewRead(AuthoredSerializer):
    place = serializers.SerializerMethodField()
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
        return {"id": obj.place_id, "name": obj.place.name}

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data["is_owner"]:
            data["course_id"] = instance.course_id
        return data


class ReviewWrite(serializers.ModelSerializer):
    dogs = serializers.ListField(
        child=serializers.IntegerField(min_value=1), allow_empty=False, max_length=10
    )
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
            ids = attrs["dogs"]
            if len(ids) != len(set(ids)):
                raise serializers.ValidationError({"dogs": "같은 강아지는 한 번만 선택해 주세요."})
            profiles = Dog.objects.filter(owner=user).in_bulk(ids)
            if len(profiles) != len(ids):
                raise ApiError("NOT_OWNER", "내 강아지만 선택할 수 있어요.", 403)
            attrs["dogs"] = [
                dict(name=d.name, weight_kg=float(d.weight_kg), size_class=d.size_class)
                for d in map(profiles.get, ids)
            ]
            attrs["dog_count"] = len(ids)
            for size in SIZES:
                attrs["has_" + size] = any(d.size_class == size for d in profiles.values())
        return attrs


class CommentSerializer(AuthoredSerializer):
    content = serializers.CharField(max_length=300)

    class Meta:
        model = Comment
        fields = ("id", "author", "is_owner", "content", "created_at")
