from django.db import models


# region: place_models
class Place(models.Model):
    KIND = [("attraction", "여행지"), ("restaurant", "식당"), ("cafe", "카페")]

    kind = models.CharField(max_length=12, choices=KIND)
    tags = models.JSONField(default=list, blank=True)
    name = models.CharField(max_length=100, db_index=True)
    sido = models.CharField(max_length=20, db_index=True)
    sigungu = models.CharField(max_length=20, db_index=True)
    road_address = models.CharField(max_length=200, blank=True)
    lat = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)
    open_hours_raw = models.TextField(null=True, blank=True)  # 영업시간 원문 그대로
    closed_days_raw = models.TextField(null=True, blank=True)  # 휴무일 원문 그대로
    hours = models.JSONField(
        null=True, blank=True
    )  # ★ 이 문서가 더한 칸: 정리된 영업시간(검사기용)
    source = models.CharField(max_length=12)  # 대표 출처: kcisa / mfds_seoul / kto / team
    source_ids = models.JSONField(default=dict, blank=True)  # 출처별 원본 ID 목록
    source_written_at = models.DateField(null=True, blank=True)  # 자료 작성일
    is_active = models.BooleanField(default=True)
    photo_urls = models.JSONField(default=list, blank=True)  # 사용 허가를 받은 팀 수집 사진

    def __str__(self):
        return self.name


class PetPolicy(models.Model):
    """장소의 반려견 입장 규정. 원문(raw_policy)과 구조화한 값을 함께 둬요."""

    AREA = [("indoor", "실내"), ("outdoor", "야외"), ("both", "둘 다")]

    place = models.OneToOneField(
        Place, primary_key=True, on_delete=models.CASCADE, related_name="policy"
    )
    pet_allowed = models.BooleanField(null=True)  # True 가능 / False 금지 / NULL 모름
    area = models.CharField(max_length=10, choices=AREA, null=True, blank=True)
    area_source = models.CharField(max_length=120, blank=True, default="")  # 구역을 그렇게 본 근거
    extra_fee = models.BooleanField(null=True)  # 동반 추가 요금이 있나
    raw_policy = models.TextField(null=True, blank=True)  # 규정 원문
    parse_status = models.CharField(max_length=8, default="none")  # parsed / partial / none
    conflict = models.BooleanField(default=False)  # ★ 더한 칸: 출처끼리 내용이 다를 때
    verified_at = models.DateField(null=True, blank=True)  # 팀이 확인한 날
    verified_channel = models.CharField(max_length=40, null=True, blank=True)  # 홈페이지·전화 등


# endregion


# region: data_models
class SupplyItem(models.Model):
    """준비물 표준 목록 (목줄·배변봉투…). 기획서 D8"""

    code = models.CharField(max_length=20, unique=True)  # leash, poop_bag …
    name = models.CharField(max_length=20)  # 화면에 보이는 이름

    def __str__(self):
        return self.name


class PlaceSupply(models.Model):
    """어느 장소에 어떤 준비물이 필요한가 (장소 ↔ 준비물, 다대다)"""

    place = models.ForeignKey(Place, on_delete=models.CASCADE, related_name="supplies")
    item = models.ForeignKey(SupplyItem, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["place", "item"], name="uniq_place_item")]


class MfdsStore(models.Model):
    """식약처 '동반 가능 업소' 임시 보관함. 서울시 인허가와 짝을 지을 때까지 머물러요."""

    MATCH = [
        ("matched", "일치"),
        ("name_only", "이름만 일치"),
        ("not_found", "못 찾음"),
        ("closed", "폐업·휴업"),
    ]
    ROLE = [("restaurant", "식당"), ("cafe", "카페"), ("extra", "추가 분류 필요")]

    name = models.CharField(max_length=100)
    upjong = models.CharField(max_length=20)  # 일반음식점 / 휴게음식점 / 제과점영업
    region = models.CharField(max_length=10)  # 서울 / 경기 / 인천
    address = models.CharField(max_length=200)
    match_status = models.CharField(max_length=10, blank=True, choices=MATCH)  # 비어 있으면 대조 전
    license_no = models.CharField(max_length=40, blank=True)  # 서울시 관리번호
    upte = models.CharField(max_length=40, blank=True)  # 서울시 업태구분명
    role = models.CharField(max_length=12, blank=True, choices=ROLE)
    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    def __str__(self):
        return self.name


# endregion
