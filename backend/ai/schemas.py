"""AI가 돌려줘야 하는 JSON의 '모양'. 모양이 다르면 서버가 받지 않아요."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from places.regions import COURSE_REGION_PATTERN


# region: schemas
class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")  # 모르는 칸이 있으면 거절


class IntentOut(_Strict):
    """intent_v1 — 사용자의 문장을 조건으로 바꾼 결과"""

    mode: Literal["create", "edit", "unknown"] = "create"
    replace_order: int | None = Field(default=None, ge=1, le=3)
    cafe_area: Literal["any", "indoor", "outdoor"] | None = None
    region: str | None = Field(default=None, pattern=COURSE_REGION_PATTERN, max_length=30)
    visit_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: str | None = Field(default=None, pattern=r"^[01]\d:[0-5]\d$")
    radius_km: Literal[1, 2, 3, 5] | None = None
    area: Literal["any", "indoor", "outdoor"] = "any"
    tags: list[str] = Field(default_factory=list, max_length=5)
    want_lunch: bool = True
    want_cafe: bool = True


class PlanItem(_Strict):
    order: int = Field(ge=1, le=3)
    place_id: int
    time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


class PlanOut(_Strict):
    """plan_v1 — 하루 코스 제안"""

    items: list[PlanItem] = Field(min_length=1, max_length=3)
    reason: str = Field(max_length=120)


class EditOut(_Strict):
    """한 곳 바꾸기 제안"""

    order: int = Field(ge=1, le=3)
    new_place_id: int
    explanation: str = Field(max_length=120)


# endregion


class Explanation(_Strict):
    explanation: str = Field(min_length=1, max_length=120)
