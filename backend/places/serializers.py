from rest_framework import serializers

from .models import Place
from .services.policy_text import EXPLICIT_ZONE, decide_area


# region: place_serializers
class PlaceSerializer(serializers.ModelSerializer):
    lat = serializers.FloatField()
    lng = serializers.FloatField()
    area = serializers.CharField(source="policy.area", default=None)
    area_note = serializers.SerializerMethodField()
    verified_at = serializers.DateField(source="policy.verified_at", default=None)

    def get_area_note(self, place):
        """공개 원문의 동반 좌석 조건만 노출하고 팀 내부 확인 경로는 제외한다."""
        policy = getattr(place, "policy", None)
        if not policy or not policy.area or not policy.pet_allowed or policy.verified_at:
            return None
        raw = policy.raw_policy or ""
        match = EXPLICIT_ZONE.search(raw)
        if match and decide_area(raw)[0] == policy.area:
            return match[0].split(":", 1)[1].strip()
        return None

    class Meta:
        model = Place
        fields = [
            "id",
            "kind",
            "name",
            "sido",
            "sigungu",
            "road_address",
            "lat",
            "lng",
            "source",
            "source_written_at",
            "tags",
            "photo_urls",
            "area",
            "area_note",
            "verified_at",
        ]


class CheckQuerySerializer(serializers.Serializer):
    """?area=indoor&date=2026-12-26&time=14:00 를 검사하고 정리해요."""

    area = serializers.ChoiceField(choices=["any", "indoor", "outdoor"], default="any")
    date = serializers.DateField(required=False)
    time = serializers.RegexField(r"^([01]\d|2[0-3]):[0-5]\d$", default="12:00")


# endregion
