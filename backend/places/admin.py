from django.contrib import admin

from .models import MfdsStore, PetPolicy, Place, PlaceSupply, SupplyItem


class PetPolicyInline(admin.StackedInline):
    model = PetPolicy


class PlaceSupplyInline(admin.TabularInline):
    model = PlaceSupply
    extra = 0


@admin.register(Place)
class PlaceAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "sigungu", "source", "is_active")
    list_filter = ("kind", "sigungu", "source")
    search_fields = ("name", "road_address")
    inlines = [PetPolicyInline, PlaceSupplyInline]


@admin.register(MfdsStore)
class MfdsStoreAdmin(admin.ModelAdmin):
    """'이름만 일치'인 곳을 모아 사람이 살펴보는 관리자 검토 목록으로도 써요."""

    list_display = ("name", "region", "upjong", "match_status", "role")
    list_filter = ("region", "match_status", "role")
    search_fields = ("name", "address")


admin.site.register(SupplyItem)
