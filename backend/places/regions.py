CAPITAL_REGIONS = ("서울", "경기", "인천")
CAPITAL_REGION = "수도권"
COURSE_REGION_PATTERN = (
    rf"^(?:{CAPITAL_REGION}|(?:{'|'.join(CAPITAL_REGIONS)})(?: [가-힣]+[시군구]){{0,2}})$"
)
