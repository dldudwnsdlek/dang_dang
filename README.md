# 댕댕트립

서울 5반 8조 · SSAFY 16기 · 기획서 v1.4 기준 · 2026-12-19

서울·경기·인천에서 반려견과 방문할 장소를 찾고 하루 코스를 계획합니다. 비회원으로 만든 초안을 로그인 후 저장한 뒤 예보에 맞춰 한 곳만 바꿀 수 있습니다. 지난 코스에서는 동행한 강아지의 프로필을 선택하고 후기를 작성합니다.

**[3차 시연 가이드](docs/rehearsal.md)** · [실제 지도와 AI 교체 화면](docs/images/combo-indoor.png) · [장소 확인용 CSV](docs/verification-template.csv)

12월 21일에는 12월 26일 양재천 코스에서 시연용 오후 비 예보로 바꾼 뒤 실제 SSAFY GMS로 야외 전용 정다방 카페를 실내 동반이 가능한 카페보위그로 교체했습니다. 양재천근린공원·버거베어 프리다이너와 세 방문 시각을 유지했습니다. [공식 영업시간·동반 근거와 교체 결과](docs/verification.md#2026-12-21-카페보위그-확인)

[홈과 기상청 예보](docs/images/real-home.png) · [검색](docs/images/search-checked.png) · [상세](docs/images/detail-final.png) · [초안](docs/images/combo-preview.png) · [지난 코스](docs/images/past-checked.png) · [방문 후기](docs/images/rehearsal-review.png)

12월 20일에는 1280px와 768px에서 키보드로 추천부터 후기 작성까지 확인했습니다. [화면 6종과 검수 결과](docs/UI_6단계_검수.md)에서 시연용 예보와 지도 대신 표시되는 번호 목록을 볼 수 있습니다.

[데이터 출처와 검수](backend/data/README.md) · [구현 ERD](docs/ERD.dbml) · [단계별 진행 기록](docs/progress.md) · [시연 장소 확인 후보](docs/verification.md)

## 로컬 실행

Python 3.11 이상, Node.js 22.18 이상 22.x 또는 24.12 이상과 npm을 사용합니다. 새 환경에서는 프로젝트 루트에서 터미널 두 개를 엽니다. 기존 설치를 업데이트했다면 기존 가상환경에서 `python manage.py migrate`를 실행합니다. 기존 DB에 신규 장소를 합치는 방법은 데이터 문서를 참고합니다.

### Django

macOS와 Linux의 최초 설치 명령입니다. Windows에서는 가상환경을 만든 뒤 `.venv\Scripts\Activate.ps1`로 활성화합니다.

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -c "from pathlib import Path; import secrets; p=Path('.env'); p.exists() or p.write_text(Path('.env.example').read_text(encoding='utf-8').replace('DJANGO_SECRET_KEY=', 'DJANGO_SECRET_KEY='+secrets.token_urlsafe(48)),encoding='utf-8')"
python manage.py migrate
python manage.py loaddata places.json policies.json supplies.json
python manage.py check_places --strict
python manage.py runserver 127.0.0.1:8000
```

`loaddata`는 빈 개발 DB 초기화에 사용합니다. 같은 ID의 기존 장소와 규정을 덮어쓸 수 있습니다. `DJANGO_DB_NAME` 환경변수로 별도 SQLite 경로를 지정할 수 있습니다. 로컬 시크릿을 유지해야 서버를 다시 켠 뒤에도 로그인 갱신이 동작합니다. 루트의 `.gitignore`에서 로컬 환경 파일, DB, 대용량 원본과 설치물을 제외합니다.

문화정보원 수도권 CSV를 직접 쓰려면 [수도권 CSV 적재 절차](backend/data/README.md#수도권-csv-직접-사용)를 따릅니다. 공유 fixture에는 이 CSV로 적재할 수 있는 장소가 이미 포함돼 있습니다.

### Vue

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --strictPort
```

[댕댕트립 열기](http://127.0.0.1:5173/) · [장소 API 확인](http://localhost:8000/api/v1/places/?date=2026-12-26&time=12%3A00)

기본 API 주소는 `http://localhost:8000/api/v1`입니다. 실제 지도를 쓰려면 `frontend/.env.example`을 `frontend/.env`로 복사하고 허용 도메인을 지정한 `VITE_KAKAO_JS_KEY`만 채운 뒤 Vite를 다시 시작합니다. 키가 없어도 검색과 저장을 쓸 수 있습니다. 개발 서버 주소를 변경할 때는 서버의 `CORS_ALLOWED_ORIGINS`와 프론트의 `VITE_API_BASE_URL`을 함께 확인합니다.

## 3차 시연 시작하기

1. 위 설치를 마치고 `backend/.env`에 기상청 `KMA_SERVICE_KEY`, 관광공사 `KTO_SERVICE_KEY`, SSAFY `GMS_KEY`·`GMS_BASE_URL`·`LLM_MODEL`을 넣습니다. GMS 주소는 `/chat/completions` 앞까지의 HTTPS 기본 주소입니다. 서버용 키는 Vue에 전달하지 않습니다.
2. `frontend/.env`에는 카카오 JavaScript 키를 설정합니다. 카카오에 등록한 접속 주소와 Vite 주소를 일치시킵니다. 이번에 확인한 주소는 `http://127.0.0.1:5173`입니다. 환경 파일을 수정하면 해당 서버를 다시 시작합니다.
3. `backend`에서 `python manage.py check_integrations`로 설정 유무를 확인합니다. 일반 서버는 `DEMO_WEATHER=False`로 유지합니다. 관광공사 키는 수집과 갱신에 쓰며 기존 fixture 검색은 키 없이 가능합니다.
4. 발표 연습은 [별도 DB 생성과 시연 절차](docs/rehearsal.md)를 따릅니다. 지도와 GMS는 실서비스에 연결하고 날씨는 시연용으로 전환합니다. 실제 회원 DB에는 테스트 기록을 추가하지 않습니다.

## 기본 사용 흐름 · 12월 20일 보완

홈과 하루 코스에서 수도권 전체 또는 서울·경기·인천의 시·군·구를 선택할 수 있습니다. 시·도를 선택하면 일정도 그 시·도 안에서 구성합니다. 시·군·구는 출발 여행지에 적용하고 나머지 장소는 같은 시·도에서 반경을 확인합니다.

1. 홈에서 **성동구 · 2026-12-26 · 10시 · 산책 · 구역 모두 · 반경 3km**를 선택합니다. 요청은 비웁니다. 오래된 자료는 항상 후보에 들어갑니다. 서울숲의 자료 작성일은 2022-11-30입니다. 실제 방문 전에는 이용 조건을 재확인합니다.
2. **AI 일정 추천받기**를 누릅니다. GMS와 기상청 호출을 끄고 후기가 없는 이번 fixture에서는 서울숲 → ttitto 띠또분식 → 그레이 펭귄 커피가 점수순으로 나옵니다. 영업시간이나 구역이 미확인인 장소에는 배지가 붙습니다.
3. 코스 이름을 적고 **로그인하고 저장하기**를 누릅니다. 로그인 화면에서 새로고침한 뒤 가입하거나 로그인합니다. 복원된 이름, 장소, 시각을 확인하고 저장합니다. 새로 저장하면 상세 제목으로 포커스가 이동하고 ‘저장 완료’ 체크와 ‘내 코스에 저장했어요’ 알림이 한 번 나타납니다. 같은 탭에 보관한 초안은 저장 성공 시 비웁니다.
4. 저장 상세에서 카페의 **다른 곳 보기**를 누르고 대안을 선택합니다. 카페를 바꾸면 이전 장소명과 교체 이유가 남고 **되돌리기**로 포커스가 이동합니다. 앞 두 장소와 시각이 유지되는지 확인합니다. 되돌리면 원래 카페가 복원되고 포커스는 같은 칸의 **다른 곳 보기**로 돌아갑니다. **공유 링크 만들기**를 누르면 방문일·시간·장소를 읽기 전용으로 공개합니다. **공유 해제** 후 기존 주소는 404를 반환합니다.
5. 내 강아지에 콩이 5kg, 보리 15kg을 등록합니다. 위 조건으로 지난 토요일인 2026-12-12 일정도 저장합니다. **내 코스**에서 방향키나 End로 **지난 코스**를 선택합니다. 방문지의 **후기 쓰기**를 열고 Space로 두 마리를 선택한 뒤 실제 이용 구역과 별점, 내용을 입력합니다. 중형견·여러 마리 필터와 댓글을 확인합니다. 테스트용 후기는 별도 개발 DB에서만 작성합니다.

### 예보와 외부 연동

- 서버의 `backend/.env`에 `KMA_SERVICE_KEY`를 설정하면 [기상청 단기예보](https://www.data.go.kr/data/15084084/openapi.do)와 [기상청 중기예보](https://www.data.go.kr/data/15059468/openapi.do)를 조회합니다. 두 서비스 모두 활용 신청이 필요합니다. 단기예보 범위를 넘으면 매일 18시 발표일 기준 5~7일 뒤는 오전·오후, 8~10일 뒤는 하루 단위로 수도권 날씨와 시군별 최저·최고기온을 표시합니다. 중기예보는 강수확률 60% 이상, 비·눈 예보 또는 하루 최고기온 0℃ 이하일 때 실내를 우선합니다. 조회 실패 시 같은 방문일의 캐시를 사용합니다. 예보가 없으면 해당 점수를 빼고 계산합니다.
- 로컬 시연은 `DJANGO_DEBUG=True`, `DEMO_WEATHER=True`, `DEMO_RAIN=False`로 설정하고 서버를 재시작합니다. 저장한 코스에서 **시연 · 오후 비로 전환**을 누르면 14시 3℃·강수확률 80%로 바뀝니다. 처음에는 8℃·10%입니다. 이 설정은 개발 서버의 해당 코스에만 적용되며 전환 상태는 프로세스 캐시에 최대 24시간 보관합니다. 시연 후 `DEMO_WEATHER=False`로 되돌립니다.
- AI는 `GMS_KEY`, `GMS_BASE_URL`, `LLM_MODEL`을 모두 설정해야 호출합니다. 연결이 없으면 생성은 규칙 추천으로 진행하고 AI 교체는 원본을 유지합니다. 회원별 또는 비회원 IP별로 생성·AI 교체 합계 분당 3회, 코스별 AI 교체 하루 5회입니다.
- 최신 fixture에서 실내 좌석 동반을 명시한 카페는 카페보위그와 오늘맑음 2곳입니다. 카페보위그는 12월 21일의 공식 안내 확인을 반영했고 오늘맑음은 2022년 자료입니다. 구역 미확인 장소는 실내 필수 요청에서 제외합니다.

### 커뮤니티와 강아지 사진 · 12월 22일 추가

- 상단의 **커뮤니티**에서 바로 담는 코스, 보호자들의 추천 코스, 장소 후기를 봅니다. **모두 보기**를 누르면 각각의 목록으로 이동합니다. 다녀온 코스를 공개하고, 다른 보호자의 코스를 날짜만 골라 내 코스에 담을 수 있습니다.
- 강아지 사진은 가입할 때나 내 강아지에서 넣습니다. 넣지 않으면 크기별 아이콘을 씁니다. 파일은 Git에서 제외한 `backend/media/`에 저장합니다.
- 코드를 받은 뒤 `backend`에서 `python manage.py migrate`를 한 번 실행합니다. 새로 설치할 패키지는 없습니다.
- 연습용 커뮤니티 글은 시연 DB에서만 `python manage.py seed_community`로 만듭니다.
- 홈 배경 사진: 제주 안돌오름 비밀의 숲, ⓒ한국관광콘텐츠랩-라이브스튜디오, 공공누리 제1유형([원본](https://conlab.visitkorea.or.kr/TAP/hub/photoKoreaLibrary/detail.do?contentId=eswtIa)). 화면에는 출처를 표시하지 않으므로 이 안내를 지우지 않습니다.

## 검증

```sh
cd backend
source .venv/bin/activate
python manage.py check
python manage.py makemigrations --check --dry-run
python -m pytest
python manage.py check_places --strict
python manage.py eval_course
python manage.py eval_course --include-unverified
cd ../frontend
npm run test:unit -- --run
npm run build
npx eslint src
npx oxlint src
```

| 2026-12-19 실행 항목 | 결과 |
|---|---|
| Python 3.14.7 및 3.11.15 · Django 5.2.20 | 각각 pytest 294개 통과. 시스템 검사 통과, 대기 중인 모델 변경 없음 |
| Node 22.22.3 · Vue · Vitest | 65개 통과. 빌드와 ESLint·Oxlint 통과 |
| Python 3.11 빈 DB | fixture 3개로 객체 2,318개 복원. 실제 장소 945곳. 좌표·중복·출처·날짜 검사 통과 |
| Chrome과 별도 시연 DB | 1280px·768px·390px, 키보드와 모션 감소, 실제 지도와 GMS, 초안 복귀, 저장, 예보 전환, 교체 후 재조회, 지난 코스와 두 마리 후기·댓글·필터 확인 |
| 실제 외부 응답 | 카카오맵 타일·마커와 SDK 실패 후 재연결, 기상청 서울 격자 17시 발표 86개 시각, 관광공사 서울 카페 5곳 적재. GMS 추천 3.03~3.80초, 교체 성공 3.66~4.37초 |
| 로컬 API 응답 | DRF TestClient 3회. 12/26 정오 기본 검색 884곳, 13.0~155.0ms. 위 성동구 조건 규칙 추천 5.4~8.3ms. 외부 호출과 동시 부하 제외 |
| 고정 20건 · 5km | 기본 조건에서 세 곳 완성 0건. 오래된 자료 포함 시 15건, 시간 미확인 배지 35/35. 실내 카페 필수 5건 미완성. 양쪽 모두 제외 조건 위반 0건 |

12월 20일 추가 검수에서 프론트엔드 123개와 백엔드 295개, 총 418개 테스트를 통과했습니다. 프론트엔드 배포용 빌드도 성공했습니다.

## 실제 시연 전 확인할 항목

[장소 검수 목록](docs/verification.md)의 기준지·식당·야외 카페 규정과 토요일 영업, 카페보위그의 12월 26일 임시휴무 여부를 재확인해야 합니다. 최신 fixture의 고정 20건에서 오래된 자료 포함 시 세 곳 완성률은 85%이고 기본 조건은 0%입니다. GMS 후보 모델별 비용 비교와 고정 문장 20건 평가, 보호자 2명의 사용성 평가가 남았습니다. 현재 후기 화면은 별도 환경에서 만든 연습 기록입니다.
