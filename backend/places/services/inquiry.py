def inquiry_text(place, cond):
    area = {"indoor": "실내", "outdoor": "야외", "any": "실내 또는 야외"}[cond.area]
    return (
        f"안녕하세요. {cond.visit_date} {cond.visit_time}에 {place.name} 방문을 계획하고 있어요. "
        f"이 시간에 반려견과 함께 {area} 구역을 이용할 수 있을까요? "
        "몸무게나 마릿수 제한, 이동장 등 필요한 준비물도 알려 주시면 감사하겠습니다."
    )
