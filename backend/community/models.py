from django.conf import settings
from django.db import models


class Authored(models.Model):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class Review(Authored):
    course = models.ForeignKey("courses.Course", null=True, blank=True, on_delete=models.SET_NULL)
    place = models.ForeignKey("places.Place", related_name="reviews", on_delete=models.PROTECT)
    visit_date = models.DateField()
    dogs = models.JSONField()
    dog_count = models.PositiveSmallIntegerField()
    has_small = models.BooleanField(default=False)
    has_medium = models.BooleanField(default=False)
    has_large = models.BooleanField(default=False)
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
