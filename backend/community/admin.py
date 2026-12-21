from django.contrib import admin

from .models import Report, Review


class Reports(admin.TabularInline):
    model = Report
    extra = 0
    readonly_fields = ("user", "reason", "created_at")


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("id", "place", "author", "visit_date", "hidden")
    list_filter = ("hidden",)
    inlines = [Reports]
    readonly_fields = ("dogs", "dog_count", "has_small", "has_medium", "has_large")
