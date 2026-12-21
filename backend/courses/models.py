from django.conf import settings
from django.db import models


class Course(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="courses"
    )
    title = models.CharField(max_length=50)
    visit_date = models.DateField()
    base_place = models.ForeignKey("places.Place", on_delete=models.PROTECT)
    radius_km = models.PositiveSmallIntegerField(default=1)
    include_unverified = models.BooleanField(default=False)
    share_token = models.CharField(max_length=32, unique=True, null=True)
    request_digest = models.CharField(max_length=64, blank=True)
    request_key = models.CharField(max_length=80, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "request_key"], name="unique_course_request")
        ]


class CoursePreference(models.Model):
    course = models.OneToOneField(
        Course, on_delete=models.CASCADE, primary_key=True, related_name="preference"
    )
    start_time = models.TimeField()
    preferences = models.JSONField()


class CourseItem(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="items")
    order = models.PositiveSmallIntegerField()
    slot = models.CharField(max_length=10)
    visit_time = models.TimeField()
    place = models.ForeignKey("places.Place", on_delete=models.PROTECT)
    area = models.CharField(max_length=10)
    status = models.CharField(max_length=8)
    score = models.PositiveSmallIntegerField()
    score_detail = models.JSONField()
    check_result = models.JSONField()

    class Meta:
        ordering = ["order"]
        constraints = [
            models.UniqueConstraint(fields=["course", "order"], name="unique_course_order"),
            models.CheckConstraint(
                condition=models.Q(order__range=(1, 3)), name="valid_course_order"
            ),
        ]


class CourseEdit(models.Model):
    item = models.ForeignKey(CourseItem, on_delete=models.CASCADE, related_name="edits")
    old_place = models.ForeignKey("places.Place", on_delete=models.PROTECT, related_name="+")
    new_place = models.ForeignKey("places.Place", on_delete=models.PROTECT, related_name="+")
    old_area = models.CharField(max_length=10)
    method = models.CharField(max_length=8, default="button")
    explain_source = models.CharField(max_length=10, default="template")
    explanation = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
