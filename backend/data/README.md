# 장소 데이터

## 2026-12-19 적재

[한국문화정보원 전국 반려동물 동반 가능 문화시설 위치 데이터](https://www.data.go.kr/data/15111389/fileData.do) · 공공데이터포털 15111389 · 파일 버전 20250324 · 다운로드 2026-12-19 · 포털 이용허락범위 제한 없음. 원본은 `backend/data/raw/kcisa.csv`에 두며 Git에서 제외합니다. 각 장소의 작성일은 CSV 행별 최종작성일입니다. 다운로드일을 팀 확인일로 사용하지 않습니다.

| 시도 | 여행지 | 식당 | 카페 | 합계 |
|---|---:|---:|---:|---:|
| 서울 | 49 | 130 | 269 | 448 |
| 경기 | 177 | 3 | 239 | 419 |
| 인천 | 49 | 1 | 28 | 78 |
| 합계 | 275 | 134 | 536 | 945 |

문화정보원 원본 70,650행 중 수도권 34,387행, 동반 가능 Y 33,237행, 대상 종류 및 좌표 통과 727행입니다. 이름과 도로명주소로 중복 18행을 제거하고 50m 안 유사 이름 3쌍을 병합했습니다. 자동 검사에서 범위 밖 좌표, 남은 유사 중복, 출처·날짜 누락은 각각 0건이었습니다.

- `places/services/csv_loader.py`에서 시설명·시도 명칭·시군구 명칭·도로명주소·위도·경도를 매핑합니다. 카테고리3의 여행지는 산책·자연, 박물관·미술관·문예회관은 문화 태그로 분류합니다. 활동 태그는 원본 분류에서 추정한 선호도 계산용입니다.
- 운영시간과 휴무일 원문을 보존합니다. 요일별 해석이 가능한 곳은 655곳입니다. 읽지 못한 시각은 시간 미확인으로 표시합니다. 임시휴무나 공휴일 예외는 현장 확인이 필요합니다.
- 반려동물 제한사항·입장 가능 크기·추가 요금·시설 구분으로 규정 원문을 구성합니다. 실내 시설만으로 실내 동반을 추정하지 않습니다. 규정 해석은 parsed 285곳, partial 660곳, none 0곳입니다. 구역이 없는 경우 JSON null을 유지합니다. 야외 284곳, 실내 1곳, 미확인 660곳입니다. ‘오늘맑음’은 2022-11-30 원문의 ‘실내 정원 좌석만 동반 가능’을 근거로 표시하며 최신 정보 확인이 필요합니다.
- 2년 초과 자료 618곳은 기본 코스 후보에서 제외합니다. 자료 작성 후 영업·동반 규정이 달라졌을 수 있습니다. 팀이 확인한 실제 장소는 아직 없습니다.

## 2차 추가 자료

2026-12-19에 내려받은 원본은 모두 `backend/data/raw/`에 두고 Git에서 제외했습니다. 위 표에는 문화정보원 706곳, 식약처·서울시 대조 순증 234곳, 관광공사 5곳을 합산했습니다.

- [식품안전나라 반려동물 동반 출입 업소](https://www.foodsafetykorea.go.kr/portal/petKorea.do)의 `mfds.xlsx`에서 업소명·업종·지역·업소주소를 사용했습니다. 전국 3,028건 중 수도권 1,579건을 임시 적재했습니다. 시트 범위가 A1로 잘못 표시돼 행을 다시 탐색합니다.
- [서울 일반음식점 OA-23056](https://data.seoul.go.kr/dataList/OA-23056/S/1/datasetView.do)의 `general.csv`와 [서울 휴게음식점 OA-23059](https://data.seoul.go.kr/dataList/OA-23059/S/1/datasetView.do)의 `rest.csv`에서 사업장명·도로명주소·업종·업태·영업상태·상세상태·관리번호·X/Y좌표를 사용했습니다. 두 파일에서 CP949로 읽지 못한 행을 각각 4건 제외하고 행 번호를 기록했습니다. 기획서의 EPSG:5179 기준으로 WGS84로 변환했습니다.
- 서울 업소 587건 중 526건 일치, 이름만 일치 26건, 미발견 35건입니다. 식당 127곳과 카페 109곳을 반영하고 추가 분류 290건은 보류했습니다. 문화정보원과 겹치는 2쌍을 병합했습니다.
- 등록 사실만으로 동반 구역을 확정하지 않습니다. 식약처 대조분의 `source_written_at`에는 목록 대조일을 넣고 화면에 ‘목록 대조’로 표시합니다. 팀이 확인한 날짜는 `verified_at`에 별도로 저장합니다.

## 3차 관광공사 적재

2026-12-19 [한국관광공사 반려동물 동반여행 서비스](https://www.data.go.kr/data/15135102/openapi.do)에서 서울 카페 5곳의 목록과 동반 정보를 조회해 반영했습니다. 목록과 상세를 모두 받은 뒤 한 번에 저장합니다. API 실패나 호출 예산 초과 시 이전 데이터를 유지합니다. 검색 시 외부 API를 호출하지 않습니다.

- `areaBasedList2`에서 `lDongRegnCd=11`, `lclsSystm2=FD05`로 제한했습니다. `contentid`는 출처 ID, `title`은 이름, `addr1`과 `addr2`는 주소, `mapy`와 `mapx`는 위도와 경도, `modifiedtime` 앞 8자리는 작성일입니다. 이미지는 제외합니다.
- `detailPetTour2`에서 `acmpyTypeCd`, `acmpyPsblCpam`, `acmpyNeedMtr`, `etcAcmpyInfo`, `relaAcdntRiskMtr`를 규정 원문으로 보존합니다. 5곳 모두 일반 반려견의 실내 동반 근거가 없었습니다. 보조견 관련 문구가 있는 2곳은 일반 동반 여부도 미확인입니다.
- 기존 940곳 DB에서는 백업 후 아래 두 명령으로 후보를 먼저 검사하고 저장합니다. 2차에서 처음 업데이트할 때는 `python manage.py prepare_places`로 문화정보원 원문의 좌석 조건도 다시 해석합니다. 이후 관광공사만 갱신할 때는 `python manage.py prepare_places --source kto`를 사용합니다. 두 경우 모두 `python manage.py check_places --strict`로 점검합니다. 1일 1회 갱신 일정은 아직 등록하지 않았습니다.

```sh
python manage.py load_kto_pet --regions 서울 --cafes --max-calls 8 --dry-run
python manage.py load_kto_pet --regions 서울 --cafes --max-calls 8
```

## 수도권 CSV 직접 사용

추가한 `data/raw/kcisa-capital-20250324.csv`는 기존 전국 원본과 31개 열에서 일치하는 수도권 9,958행입니다. `backend/`에서 반영 건수를 먼저 확인할 수 있습니다.

```sh
python manage.py load_kcisa data/raw/kcisa-capital-20250324.csv --dry-run
```

공유 fixture에는 이 CSV의 장소가 모두 들어 있습니다. 원본 ID와 병합 이력을 대조하므로 재적재해도 같은 장소가 다시 만들어지지 않습니다. 같은 날짜의 기존 정보, 비활성화 상태와 팀 확인 기록은 보존합니다. 빈 개발 DB에서 문화정보원 부분만 재현하려면 다음 순서로 실행합니다.

```sh
python manage.py migrate
python manage.py load_kcisa data/raw/kcisa-capital-20250324.csv
python manage.py dedupe_places
python manage.py prepare_places --source kcisa
python manage.py check_places --strict
```

정리 결과는 서울 209곳, 경기 419곳, 인천 78곳으로 총 706곳입니다. 그중 여행지 275곳, 카페 423곳, 식당 8곳입니다. 전체 1,397곳을 복원하려면 공유 fixture 세 개를 사용합니다.

이 CSV만 적재한 DB에서 2026-12-26 토요일 10시 출발, 구역 자유, 반경 5km로 점검했습니다. `오래된 자료도 포함`을 켜면 여행지·식당·카페를 모두 찾을 수 있는 출발지가 경기 10곳, 인천 2곳입니다. 경기와 인천의 식당은 각각 3곳과 1곳이며 모두 2년이 지난 자료여서 기본 조건에서는 두 지역의 세 곳짜리 코스가 나오지 않았습니다.

## 경기·인천 식약처 업소 추가

2026-12-21 행정안전부의 [일반음식점](https://www.data.go.kr/data/15045016/fileData.do)과 [휴게음식점](https://www.data.go.kr/data/15006730/fileData.do) 인허가 CSV를 경기 31개 시·군과 인천 11개 군·구 단위로 내려받았습니다. 식약처 목록과 정규화 상호가 일치하는 행을 `data/raw/capital-license-20261221/`에 두었습니다. 이름·도로명주소·업종이 일치하고 영업 중이며 좌표가 있는 유일한 인허가 행을 반영했습니다. 이름이 같은 기존 장소와 건물 주소 및 50m 이내 좌표가 일치하는 경우 기존 장소 ID에 인허가 출처를 추가했습니다. 문서에 명시된 EPSG:5174로 좌표를 변환했습니다.

| 시도 | 대조 | 일치 | 새 식당 | 새 카페 | 전체 신규 |
|---|---:|---:|---:|---:|---:|
| 경기 | 805 | 738 | 214 | 143 | 357 |
| 인천 | 187 | 141 | 39 | 56 | 95 |
| 합계 | 992 | 879 | 253 | 199 | 452 |

공유 fixture는 식당 387곳, 카페 735곳, 여행지 275곳입니다. 신규 장소의 방문 시간대별 영업시간과 반려견 동반 구역은 미확인으로 표시합니다.

`backend/`에서 식약처 목록을 적재한 뒤 아래 명령으로 재현합니다. `--dry-run`을 붙이면 반영 결과를 미리 볼 수 있습니다.

```sh
raw=data/raw/capital-license-20261221
python manage.py match_seoul_license --region 경기 --general "$raw/gyeonggi-general.csv" --rest "$raw/gyeonggi-rest.csv" --as-of 2026-12-19
python manage.py match_seoul_license --region 인천 --general "$raw/incheon-general.csv" --rest "$raw/incheon-rest.csv" --as-of 2026-12-19
python manage.py check_places --strict
```

## 팀 수집 식당·카페 추가

팀원이 직접 수집해 전달한 수도권 CSV 8,199행을 `data/raw/team-capital-pet-places-20261221.csv`에 보관합니다. 문화정보원과 같은 열 형식을 쓰며, 화면에 표시하는 출처는 ‘팀 수집 자료’입니다. 시설명·지역·도로명주소·위경도·분류·운영시간·동반 조건을 반영하고, `최종작성일`은 자료 작성일로 사용합니다. 팀 확인일과 확인 경로를 별도로 기록하는 `import_verified` 절차는 그대로 적용합니다.

상호·주소와 50m 이내 좌표를 대조해 기존 장소와 중복되는 행의 출처만 연결합니다. 기존 장소 ID·종류·영업 정보·동반 규정은 유지합니다. 새 장소는 동반 가능이 명시된 식당·카페에서 추가하고, 누락된 영업시간과 동반 구역은 ‘미확인’으로 표시합니다.

| 지역 | 새 식당 | 새 카페 | 신규 합계 |
|---|---:|---:|---:|
| 서울 | 203 | 2,533 | 2,736 |
| 경기 | 756 | 2,816 | 3,572 |
| 인천 | 183 | 494 | 677 |
| 전체 | 1,142 | 5,843 | 6,985 |

기존 장소에 487행을 연결했고 CSV 안의 중복 2행을 병합했습니다. 숙박 등 범위 밖 520행과 주점 120행은 제외했고, 주소·좌표·동반 근거를 재확인할 85행은 보류했습니다. 원본 행별 상태는 `data/raw/team-capital-pet-places-review-20261221.csv`에서 확인할 수 있습니다. 공유 fixture의 전체 장소는 8,382곳이며 식당 1,529곳, 카페 6,578곳, 여행지 275곳입니다.

기존 공공데이터를 적재한 뒤 `backend/`에서 아래 명령을 실행합니다. `--dry-run`을 붙이면 원본과 DB를 보존하면서 처리 결과만 확인합니다.

```sh
python manage.py load_team_places data/raw/team-capital-pet-places-20261221.csv --review-output data/raw/team-capital-pet-places-review-20261221.csv
python manage.py check_places --strict
```

### 사용 허가를 받은 장소 사진

프로젝트 루트의 `애견동반_식당카페숙소_수도권_공공데이터형식_사진포함.csv`는 팀 수집 CSV와 같은 장소에 `사진1_URL`부터 `사진3_URL`까지 더한 자료입니다. `load_team_places`로 같은 장소를 대조해 유효한 HTTPS 사진 주소를 최대 3개까지 연결합니다. 이미 등록된 장소에는 사진과 출처 ID를 추가합니다. 브라우저에서 원본 주소를 불러오고, 상세 화면에 ‘팀 수집 자료’를 표시합니다.

공유 `places.json`에 연결된 사진이 들어 있습니다. 기존 개발 DB에는 아래 명령으로 사진을 추가합니다. 기존 데이터 재생성에서도 같은 CSV를 `load_team_places`의 입력으로 사용할 수 있습니다.

```sh
cd backend
python manage.py migrate
python manage.py load_team_places ../애견동반_식당카페숙소_수도권_공공데이터형식_사진포함.csv --photos-only
```

이 사진 포함 CSV의 `장소(실내) 여부`와 `장소(실외)여부`는 반려견 동반 허용 구역으로 사용합니다. 두 열이 `Y`면 `both`, 실내만 `Y`면 `indoor`, 실외만 `Y`면 `outdoor`로 반영합니다. 이 파일을 재적재할 때는 `--photos-only` 대신 `--apply-area-flags`를 사용합니다. 구역 판정에는 두 열을 적용하고, 제한사항 원문과 별도 팀 확인 기록은 보존합니다. 다른 CSV의 적재 규칙은 그대로 적용합니다.

## 양재천 실내 교체 후보

2026-12-21에 카페보위그(Cafe BOWEG) 1곳을 공식 카페 안내와 FAQ로 확인해 공유 fixture에 추가했습니다. [서울시 일반음식점 인허가 OA-23056](https://data.seoul.go.kr/dataList/OA-23056/S/1/datasetView.do)의 `general.csv`에서 관리번호 `3210000-101-2023-00306`의 영업 상태와 1층 주소를 대조했습니다. `X좌표`, `Y좌표`를 EPSG:5179에서 WGS84로 변환한 값은 `37.480123, 127.043193`이며 양재천근린공원에서 직선거리 416m입니다. [동반 규정과 토요일 영업 확인](../../docs/verification.md#2026-12-21-카페보위그-확인)

장소·규정 fixture를 함께 복원하면 확인일·동반 구역·요일별 영업시간이 들어갑니다. 전체 장소는 8,383곳, 카페는 6,579곳입니다. 원본 CSV에서 재생성할 때에는 카페보위그를 인허가 ID로 대조해 먼저 추가하고, [확인 CSV](../../docs/verification-boweg-20261221.csv)를 `import_verified`로 적용합니다.

## 원본에서 재생성

`backend/`에서 새 DB로 실행합니다. 1차의 706곳이 이미 있는 DB는 백업 후 `load_mfds`부터 `check_places`까지만 실행할 수 있습니다. 기존 사용자·코스가 있는 DB에 연습용 장소를 섞지 않습니다.

```sh
export DJANGO_DB_NAME=import.sqlite3
python manage.py migrate
python manage.py load_kcisa data/raw/kcisa.csv
python manage.py load_mfds data/raw/mfds.xlsx
python manage.py match_seoul_license --general data/raw/general.csv --rest data/raw/rest.csv --as-of 2026-12-19
python manage.py load_kto_pet --regions 서울 --cafes --max-calls 8
python manage.py dedupe_places
python manage.py prepare_places
raw=data/raw/capital-license-20261221
python manage.py match_seoul_license --region 경기 --general "$raw/gyeonggi-general.csv" --rest "$raw/gyeonggi-rest.csv" --as-of 2026-12-19
python manage.py match_seoul_license --region 인천 --general "$raw/incheon-general.csv" --rest "$raw/incheon-rest.csv" --as-of 2026-12-19
python manage.py load_team_places data/raw/team-capital-pet-places-20261221.csv
python manage.py check_places --strict
python manage.py dumpdata places.Place -o fixtures/places.json
python manage.py dumpdata places.PetPolicy -o fixtures/policies.json
python manage.py dumpdata places.SupplyItem places.PlaceSupply -o fixtures/supplies.json
unset DJANGO_DB_NAME
```

원본 날짜가 다르면 `--as-of`에 실제 목록 대조일을 지정합니다. 관광공사 수집에는 `KTO_SERVICE_KEY`가 필요하며 응답 시점에 따라 건수가 달라질 수 있습니다. 두 환경에서 같은 ID를 사용하려면 공유 fixture를 빈 DB에 복원합니다. 기존 회원이나 저장 코스가 있는 DB에 fixture를 다시 적재하지 않습니다.

`prepare_places` 이후에는 팀에서 확인한 자료만 `import_verified`로 반영합니다. [시연 후보와 확인 항목](../../docs/verification.md)을 참고합니다. 외부 배포 전 식약처 이용 조건, 카카오맵 좌표 5곳, 규정 원문 20건의 대조가 남았습니다.
