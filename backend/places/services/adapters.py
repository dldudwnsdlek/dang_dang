from .checker import PlaceFacts


# region: adapter
def facts_from_place(place) -> PlaceFacts:
    """DB의 Place(+PetPolicy)를 검사기가 읽는 PlaceFacts 상자로 옮겨 담아요."""
    policy = getattr(place, "policy", None)
    hours = None
    if place.hours is not None:  # JSON 키는 글자("0")라서 숫자로 바꿔요
        hours = {int(k): (tuple(v) if v else None) for k, v in place.hours.items()}
    return PlaceFacts(
        lat=float(place.lat),
        lng=float(place.lng),
        pet_allowed=policy.pet_allowed if policy else None,
        pet_conflict=policy.conflict if policy else False,
        area=policy.area if policy else None,
        hours=hours,
        written_at=place.source_written_at,
        verified_at=policy.verified_at if policy else None,
    )


# endregion
