from django.conf import settings
from django.db import models


class Authored(models.Model):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class WithDogs(models.Model):
    """글을 올릴 때의 이름·몸무게·크기를 복사해 둔다. 프로필을 고치거나 지워도 그대로 남는다."""

    dogs = models.JSONField()
    has_small = models.BooleanField(default=False)
    has_medium = models.BooleanField(default=False)
    has_large = models.BooleanField(default=False)

    class Meta:
        abstract = True


class Review(Authored, WithDogs):
    course = models.ForeignKey("courses.Course", null=True, blank=True, on_delete=models.SET_NULL)
    place = models.ForeignKey("places.Place", related_name="reviews", on_delete=models.PROTECT)
    visit_date = models.DateField()
    dog_count = models.PositiveSmallIntegerField()
    area_used = models.CharField(max_length=10)
    rating = models.PositiveSmallIntegerField()
    hidden = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)


class Comment(Authored):
    review = models.ForeignKey(Review, on_delete=models.CASCADE, related_name="comments")


class Reaction(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    review = models.ForeignKey(Review, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True
        constraints = [
            models.UniqueConstraint(fields=["user", "review"], name="unique_%(class)s_per_review")
        ]


class Like(Reaction):
    pass


class Report(Reaction):
    reason = models.CharField(max_length=300)


class CoursePost(WithDogs):
    """‘바로 담는 코스’. 다녀온 코스를 주인이 공개한 글이고 일정은 그 코스에서 읽는다."""

    course = models.OneToOneField("courses.Course", on_delete=models.CASCADE, related_name="post")
    intro = models.CharField(max_length=60, blank=True)
    hidden = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class RecommendedCourse(Authored, WithDogs):
    """‘보호자들의 추천 코스’. 직접 가 본 장소를 골라 순서대로 엮은 글이다."""

    title = models.CharField(max_length=50)
    hidden = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)


class RecommendedStop(models.Model):
    course = models.ForeignKey(RecommendedCourse, on_delete=models.CASCADE, related_name="stops")
    place = models.ForeignKey("places.Place", on_delete=models.PROTECT)
    order = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["order"]
        constraints = [
            models.UniqueConstraint(fields=["course", "order"], name="unique_stop_order"),
            models.UniqueConstraint(fields=["course", "place"], name="unique_stop_place"),
        ]


class Favorite(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    course = models.ForeignKey(
        RecommendedCourse, on_delete=models.CASCADE, related_name="favorites"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "course"], name="unique_favorite_per_course")
        ]
