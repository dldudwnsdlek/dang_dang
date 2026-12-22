from django.conf import settings
from rest_framework import serializers

from common.exceptions import ApiError
from places.models import Place
from places.regions import CAPITAL_REGIONS, COURSE_REGION_PATTERN

AREAS = ["any", "indoor", "outdoor"]


class Conditions(serializers.Serializer):
    region = serializers.RegexField(COURSE_REGION_PATTERN, required=False, max_length=30)
    base_place_id = serializers.IntegerField(min_value=1, required=False)
    visit_date = serializers.DateField()
    start_time = serializers.RegexField(
        r"^([01]\d):[0-5]\d$",
        default="10:00",
        error_messages={"invalid": "같은 날에 세 곳을 방문하려면 19:59까지 출발해 주세요."},
    )
    tags = serializers.ListField(
        child=serializers.CharField(max_length=20), max_length=10, default=list
    )
    area = serializers.ChoiceField(choices=AREAS, default="any")
    radius_km = serializers.IntegerField(default=1)
    # 오래된 자료도 늘 후보에 넣는다. 끄는 값은 자료 품질을 평가할 때만 쓴다.
    include_unverified = serializers.BooleanField(default=True)
    message = serializers.CharField(max_length=200, allow_blank=True, default="", write_only=True)
    cafe_area = serializers.ChoiceField(choices=AREAS, required=False)

    def validate_radius_km(self, value):
        if value not in settings.RECO_RULES["radii"]:
            raise ApiError("RADIUS_OUT_OF_RANGE", "반경은 1, 2, 3, 5km 중에서 선택해 주세요.")
        return value

    def validate(self, attrs):
        if set(self.initial_data) - self.fields.keys():
            raise serializers.ValidationError("지원하지 않는 요청 항목이 있어요.")
        if "region" not in attrs:
            base_id = attrs.get("base_place_id")
            if not base_id:
                raise serializers.ValidationError(
                    {"region": "수도권 지역 또는 기준 여행지를 선택해 주세요."}
                )
            sido = Place.objects.filter(pk=base_id).values_list("sido", flat=True).first()
            attrs["region"] = sido if sido in CAPITAL_REGIONS else "서울"
        return attrs


class Replacement(serializers.Serializer):
    place_id = serializers.IntegerField(min_value=1)
    area = serializers.ChoiceField(choices=AREAS, required=False)


class ManualReplacement(Replacement):
    radius_km = serializers.ChoiceField(choices=settings.RECO_RULES["radii"], required=False)


class Slot(Replacement):
    order = serializers.IntegerField(min_value=1, max_value=3)
    time = serializers.RegexField(r"^([01]\d|2[0-3]):[0-5]\d$", required=False)


class SaveCourse(Conditions):
    base_place_id = serializers.IntegerField(min_value=1)
    title = serializers.CharField(max_length=50)
    items = Slot(many=True, allow_empty=False, max_length=3)

    def validate(self, attrs):
        super().validate(attrs)
        items = attrs["items"]
        orders = [i["order"] for i in items]
        if (
            orders != sorted(set(orders))
            or orders[0] != 1
            or items[0]["place_id"] != attrs["base_place_id"]
            or len({i["place_id"] for i in items}) != len(items)
        ):
            raise serializers.ValidationError(
                {"items": "기준 여행지와 중복되지 않는 방문 순서를 확인해 주세요."}
            )
        return attrs


class Title(serializers.Serializer):
    title = serializers.CharField(max_length=50)


class AlternativeQuery(serializers.Serializer):
    radius_km = serializers.ChoiceField(choices=settings.RECO_RULES["radii"], required=False)
    area = serializers.ChoiceField(choices=AREAS, required=False)


class EditMessage(serializers.Serializer):
    message = serializers.CharField(max_length=200)


class DemoForecast(serializers.Serializer):
    rain = serializers.BooleanField()
