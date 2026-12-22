from django.contrib import admin

from .models import CoursePost, RecommendedCourse, RecommendedStop, Report, Review

SIZES = ("has_small", "has_medium", "has_large")


class Reports(admin.TabularInline):
    model = Report
    extra = 0
    readonly_fields = ("user", "reason", "created_at")


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("id", "place", "author", "visit_date", "hidden")
    list_filter = ("hidden",)
    inlines = [Reports]
    readonly_fields = ("dogs", "dog_count", *SIZES)


@admin.register(CoursePost)
class CoursePostAdmin(admin.ModelAdmin):
    list_display = ("id", "course", "intro", "hidden", "created_at")
    list_filter = ("hidden",)
    raw_id_fields = ("course",)
    readonly_fields = ("dogs", *SIZES)


class Stops(admin.TabularInline):
    model = RecommendedStop
    extra = 0
    raw_id_fields = ("place",)


@admin.register(RecommendedCourse)
class RecommendedCourseAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "author", "hidden", "created_at")
    list_filter = ("hidden",)
    inlines = [Stops]
    readonly_fields = ("dogs", *SIZES)
