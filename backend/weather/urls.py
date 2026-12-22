from django.urls import path
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.response import Response

from common.exceptions import ApiError
from places.models import Place
from places.regions import CAPITAL_REGIONS

from .service import region_weather, weather_for


class ForecastQuery(serializers.Serializer):
    date = serializers.DateField()
    place_id = serializers.IntegerField(min_value=1, required=False)
    region = serializers.ChoiceField(choices=CAPITAL_REGIONS, required=False)

    def validate(self, attrs):
        if ("place_id" in attrs) == ("region" in attrs):
            raise serializers.ValidationError("장소와 지역 중 하나를 골라 주세요.")
        return attrs


@api_view(["GET"])
def forecast(request):
    params = ForecastQuery(data=request.query_params)
    params.is_valid(raise_exception=True)
    data = params.validated_data
    if "region" in data:
        return Response(region_weather(data["region"], data["date"]))
    place = Place.objects.filter(pk=data["place_id"], is_active=True).first()
    if not place:
        raise ApiError("PLACE_NOT_FOUND", "기준 여행지를 찾을 수 없어요.", 404)
    return Response(weather_for(place, data["date"]))


urlpatterns = [path("weather/forecast/", forecast)]
