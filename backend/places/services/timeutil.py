"""날짜 계산 도우미"""

from datetime import date


# region: years_before
def years_before(d: date, years: int) -> date:
    """d에서 years년 전 같은 날. 2월 29일이면 2월 28일로 맞춰요."""
    try:
        return d.replace(year=d.year - years)
    except ValueError:  # 2월 29일 → 평년
        return d.replace(year=d.year - years, day=28)


# endregion
