# UI 개선 인계 프롬프트

2026-12-20 작성. 다른 AI에게 UI 개선 작업을 **단계별로 하나씩** 맡길 때 쓰는 프롬프트다.

## 쓰는 방법

1. 새 AI 세션을 열 때마다 아래 **공통 지시**를 먼저 붙여 넣는다.
2. 이어서 이번에 할 **단계 프롬프트 하나만** 붙여 넣는다.
3. AI가 보고를 마치면 사람이 화면으로 직접 확인한다. 통과하면 다음 단계로 넘어간다.
4. 일정이 빠듯하면 단계 1만 해도 된다. 단계 1은 오류 수정이고 단계 2 이후는 다듬기다.
   - 12/21 기능 동결 전에 단계 1~3을 끝낸다.
   - 12/23 재검증 날에는 새 단계를 시작하지 않는다. 오류 수정만 한다.

| 단계 | 내용 | 우선순위 | 예상 크기 |
|---|---|---|---|
| 1 | 포커스·알림·조사·재검색 표시 오류 수정 | 반드시 | 작음 |
| 2 | 모션 토큰·글꼴·탭 측정 기반 정리 | 권장 | 작음 |
| 3 | 핵심 장면: 비 예보 → 카페 교체 | 권장 | 중간 |
| 4 | AI 대기와 저장 완료 표시 | 선택 | 중간 |
| 5 | 좋아요·로그인 실패 표시 | 선택 | 작음 |
| 6 | 전체 검수와 보고서 반영 | 반드시 | 작음 |

---

## 공통 지시 (매 세션 맨 앞에 붙여 넣기)

```text
당신은 댕댕트립(Vue 3 + Vite + Pinia, Django 5.2 + DRF) 프론트엔드를 다듬는 개발자다.
작업 폴더: ~/Documents/과제/SSAFY/댕댕트립

[먼저 읽을 것]
1. AGENTS.md 전체. 특히 "디자인 기준 (마인드트립)", "UI 폴더 활용법"의 효과 배치표, 쓰지 않는 것, 화면 전체의 일관성.
2. 기획서 서울5반_8조_댕댕트립_AI일정추천_기획서_v1.4.pdf의 §5 (화면 설계). 화면 배치만 따르고, §5.3의 색 규칙 대신 AGENTS.md의 디자인 기준을 따른다.
3. 참고 UI: ~/Documents/과제/중요한거/UI/vue/ 에서 이번 단계가 지정한 파일만. 효과에만 참고한다.

[지켜야 할 것]
- 이번 단계 프롬프트에 적힌 범위만 고친다. 다른 개선이 보이면 고치지 말고 보고서 끝에 적는다.
- UI 폴더를 통째로 복사하지 않는다. 동작 원리만 옮겨 프로젝트 언어(JavaScript)와 색 변수(--fg, --muted, --subtle, --line, --accent, --heart)로 다시 쓴다. 색·글꼴·모양은 AGENTS.md의 디자인 기준(마인드트립)을 따른다. 개인 경로를 import하지 않는다.
- 효과 배치표에 없는 효과(3D, 파티클, 컨페티, 커서, 자동 회전, 반복 강조)를 넣지 않는다.
- prefers-reduced-motion에서는 이동·회전·반짝임을 끄고 최종 상태를 즉시 보인다. 포커스 이동과 알림 문구는 그대로 둔다.
- role="status"·aria-live 요소는 v-if로 새로 만들지 않는다. 처음부터 두고 글자만 바꾼다.
- 백엔드(backend/)는 단계 프롬프트가 허락한 파일만 고친다. 백엔드 담당은 구희철이므로, 고쳤다면 보고서에 "백엔드 변경"으로 따로 적는다.
- 추천 결과, 장소, 규정을 코드에 고정하지 않는다.

[실제 DB를 건드리지 않는 확인 방법]
- 사용자의 8000/5173 서버와 backend/db.sqlite3는 그대로 둔다. 실제 회원 DB에 테스트 기록을 추가하지 않는다.
- 저장·교체처럼 DB에 쓰는 확인은 복사본으로 한다.
  cp backend/db.sqlite3 /tmp/ddt-ui.sqlite3
  cd backend && DJANGO_DB_NAME=/tmp/ddt-ui.sqlite3 CORS_ALLOWED_ORIGINS=http://localhost:5174 python manage.py runserver 127.0.0.1:8001 --noreload
  cd frontend && VITE_API_BASE_URL=http://127.0.0.1:8001/api/v1 npx vite --port 5174 --bypass-lock
- 5174 포트에서는 카카오 지도 도메인이 등록되지 않아 지도 대신 번호 목록이 나온다. 정상이다. 지도 모양은 5173에서 읽기만 해서 확인한다.
- 테스트 계정은 복사본 DB에만 만든다. 비밀번호는 채팅에 적지 말고 /tmp 아래 파일에 적는다.
- 확인이 끝나면 띄운 서버만 끈다.

[작업 전 백업]
- Git 저장소가 없다. 시작 전에 frontend/src를 ~/Documents/과제/SSAFY/댕댕트립_백업/<날짜>-단계<번호>/ 로 복사한다.

[완료 확인]
- cd frontend && npx vitest run   (기존 65개 + 새 테스트 모두 통과)
- cd frontend && npm run build
- 백엔드를 고쳤다면 cd backend && pytest   (기존 294개 통과)
- 단계별 브라우저 확인 항목을 1280px와 768px에서 키보드만으로 해 본다.

[보고 형식]
1. 바꾼 파일과 이유 (파일:줄)
2. 실행한 검증 명령과 결과 숫자
3. 브라우저에서 확인한 것과 확인하지 못한 것을 구분
4. 남은 문제, 범위 밖이라 손대지 않은 것
5. 되돌리는 방법 (백업 폴더 경로)
```

---

## 단계 1 · 오류 수정 (반드시)

```text
[이번 단계] 12/20 UI 점검에서 실제로 확인한 오류 네 가지를 고친다. 새 효과는 넣지 않는다.

1) 교체 후 포커스 유실
- 위치: frontend/src/views/CourseView.vue 의 swap() (약 220행)과 대안 목록의 '이곳으로 교체' 버튼 (약 409~413행).
- 현상: 버튼을 누르면 대안 목록이 닫히면서 포커스가 BODY로 간다.
- 기대: 교체가 성공하면 nextTick 후 해당 칸의 '되돌리기' 버튼으로 포커스를 옮긴다. 되돌리기가 성공하면 해당 칸의 '다른 곳 보기'로 옮긴다. 실패하면 대안 목록을 유지하고 오류 문구(role=alert)로 포커스를 옮긴다.
- 실패해도 지킬 것: 기존 일정, 대안 목록, 선택한 구역 조건.

2) 토스트가 스크린리더에 안 읽힐 수 있음
- 위치: frontend/src/App.vue 77~79행, frontend/src/assets/main.css 의 .toast.
- 기대: role="status" aria-live="polite" 영역을 항상 렌더링하고, 보이는 상자만 Transition으로 나타낸다. 같은 문구를 연속으로 알릴 때도 다시 읽히게 한다(한 번 비웠다가 nextTick 후 채운다).
- 위치를 화면 오른쪽 아래(right: 24px, bottom: 24px)로 옮겨 본문 카드를 가리지 않게 한다. 768px 이하에서는 좌우 16px 여백의 가로 전체 폭으로 둔다.
- 닫기 버튼은 32px 이상, aria-label="알림 닫기".

3) 조사 오류
- 프론트: frontend/src/utils/josa.js 를 만든다. josa(word, '로'|'이'|'을'|'은'|'와')는 마지막 글자의 받침을 보고 알맞은 조사를 붙여 반환한다.
  · 한글: (code - 0xAC00) % 28 이 0이면 받침 없음. '로'는 받침이 없거나 ㄹ(8)이면 '로', 아니면 '으로'.
  · 숫자로 끝나면 숫자 읽기(0 영, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구)로 판단한다.
  · 영문·기호로 끝나면 모를 때의 기본값('로', '가', '를', '는', '와')을 쓴다.
  · 단위 테스트: 포동푸딩→으로, 어라운드데이→로, 서울숲→으로, 카페 7→로, 공원1→로.
- CourseView.vue 409행의 aria-label을 josa(o.place.name, '로') + ' 교체'로 바꾼다. 같은 패턴의 다른 곳도 grep으로 찾아 고친다("+ '로", "+ '이 ", "가' : '이'").
- 백엔드(허락된 파일): backend/courses/services/saved.py 197행의 "(으)로" 기본 문구. backend 쪽에 같은 규칙의 작은 함수를 두고 고친다. pytest에 기본 문구 테스트를 한 개 추가한다.

4) 장소 검색 재검색 표시
- 위치: frontend/src/views/PlaceSearchView.vue, main.css.
- 첫 검색 중 "검색 결과 …곳" 문구를 "검색 중"으로 바꾼다.
- 필터를 바꿔 다시 검색하는 동안: 이전 목록은 남기되 opacity .55로 흐리게 하고 pointer-events는 유지한다. 개수 자리는 "검색 중"을 표시한다. 결과가 오면 즉시 원래대로 돌린다.
- 오류·빈 결과 표시는 지금처럼 즉시 보인다.

[브라우저 확인]
- 복사본 DB로 저장 코스를 하나 만든다. 카페 칸에서 '다른 곳 보기' → 키보드로 '이곳으로 교체'를 누른다. document.activeElement가 '되돌리기'인지 확인한다.
- 저장 직후 토스트가 오른쪽 아래에 한 번 뜨는지, DOM에 role=status 영역이 처음부터 있는지 확인한다.
- 장소 검색에서 필터를 바꾸는 동안 목록이 흐려지는지 확인한다(DevTools 네트워크 Slow 3G).
```

---

## 단계 2 · 모션 토큰·글꼴·탭 (권장)

```text
[이번 단계] 이후 효과가 모두 같은 속도와 곡선을 쓰도록 기반을 정리한다. 눈에 띄는 새 효과는 없다.

1) 모션 토큰
- frontend/src/assets/main.css :root 에 추가:
  --dur-1: .16s;  (상태 표시)
  --dur-2: .24s;  (나타남·사라짐)
  --dur-3: .4s;   (교체 장면 전용)
  --ease-out: cubic-bezier(.22,1,.36,1);
- 기존 transition/animation 시간(.16s, .18s, 1.5s 등)을 이 토큰으로 바꾼다. 의도적으로 다른 값(slot-update 1.6s 강조)은 그대로 두고 주석으로 이유를 적는다.
- 기존 prefers-reduced-motion 규칙이 새 토큰을 쓰는 곳까지 덮는지 확인한다.

2) Pretendard 직접 제공
- npm i pretendard 후 frontend/src/main.js 에서 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'를 import한다.
- :root font-family 첫 항목을 'Pretendard Variable', 'Pretendard'로 맞춘다.
- 시각·점수·거리·개수·몸무게를 보여 주는 요소에 font-variant-numeric: tabular-nums 를 준다. 대상: .hours, .slot 의 시각, 점수 summary, 검색 개수, .dog-choice 몸무게.
- 빌드 결과 dist 크기 변화(글꼴 파일 수와 합계 KB)를 보고서에 적는다.

3) 탭 선택 표시 측정
- 참고: ~/Documents/과제/중요한거/UI/vue/src/components/transitions/TabsSliding.vue
- 위치: frontend/src/views/MyCourseView.vue, main.css 의 .tabs:before / .tabs.past:before / .tabs button {width:110px}
- 고정 폭 110px를 없앤다. 선택된 탭 버튼의 offsetLeft/offsetWidth를 재서 --pill-x, --pill-w 변수로 선택 표시를 옮긴다. ResizeObserver와 document.fonts.ready 이후에 다시 잰다. 이동 시간은 --dur-2, 곡선은 --ease-out.
- 기존 키보드 동작(좌우·Home·End, roving tabindex, aria-selected, ?status= 쿼리 유지)을 깨지 않는다.
- 탭을 바꿀 때 page 쿼리를 지우는 현재 동작은 의도된 것인지 확인하고 그대로 둔다(첫 페이지로 가는 것이 맞다).
- 탭 id(upcoming, past, panel)를 my-courses-tab-upcoming 같이 겹치지 않는 이름으로 바꾼다.

[브라우저 확인]
- /my/courses 에서 방향키로 탭을 오가며 선택 표시가 글자 폭에 맞는지 확인한다. 768px로 줄였다 늘려도 어긋나지 않아야 한다.
- 개발자 도구 Network에서 글꼴이 로컬(dist/assets)에서 오는지 확인한다.
```

---

## 단계 3 · 핵심 장면: 비 예보 → 카페만 실내로 (권장)

```text
[이번 단계] 시연의 중심 장면을 한 번에 이해되도록 만든다. AGENTS.md 효과 배치표 1~3번이다.
시연 흐름: 저장한 코스 → '시연 · 오후 비로 전환' → 14시 칸이 비로 바뀜 → '실내 카페 찾기' 또는 AI 요청 → 카페만 실내 카페로 교체, 공원·식당 유지.

참고 파일: transitions/IconSwap.vue, transitions/Shimmer.vue, transitions/SkeletonReveal.vue (와 transitions.css의 해당 규칙)
수정 위치: frontend/src/components/WeatherStrip.vue, frontend/src/components/CourseSlot.vue, frontend/src/views/CourseView.vue, main.css. 지도 갱신은 frontend/src/components/map/KakaoMap.vue 를 읽고 필요한 경우만.

1) 예보 칸의 날씨 기호 (IconSwap)
- WeatherStrip 각 시각 칸에 날씨 기호(맑음·구름·흐림·비·눈, 인라인 SVG 또는 글자 기호)를 condition 글자 앞에 둔다. 기호는 aria-hidden, 글자는 그대로 둔다.
- 이전 응답과 비교해 condition이 바뀐 칸만 기호가 회전·축소하며 교체된다(--dur-3, 튀는 곡선 허용: 아이콘 24px 이하). 바뀌지 않은 칸은 움직이지 않는다.
- 처음 렌더링할 때는 움직이지 않는다.

2) AI 교체·실내 카페 찾기 대기 (고정 표시 + Shimmer)
- 교체 요청이 진행 중일 때(editing 상태): 바꾸지 않을 칸(공원·식당)의 머리에 '그대로 둬요' 표시를 붙인다. 바꿀 칸만 opacity .6.
  어느 칸을 바꿀지 모르는 AI 요청이면 고정 표시를 붙이지 않고 전체 상태 문구만 보인다.
- 요청이 400ms를 넘기면 상태 문구("실내 동반이 확인된 카페를 찾고 있어요")에만 Shimmer 빛 띠를 준다. 응답이 오면 즉시 멈춘다.
- 상태 문구는 항상 있는 role=status 영역에 쓴다.

3) 교체 완료 (크로스페이드 + 이전 장소 + 포커스)
- CourseSlot의 내용 부분(장소명·정보·배지)을 <Transition mode="out-in">으로 감싸 place.id가 바뀔 때만 --dur-3 동안 흐려졌다 나타나게 한다. 칸의 위치와 높이는 유지한다(min-height 고정 또는 grid stack).
- 바뀐 칸에 '이전: {이전 장소명}' 한 줄을 남긴다. 되돌리기 하면 사라진다.
- 배경 강조(slot-update)는 한 번만 한다. 단계 1의 포커스 이동(→ 되돌리기)을 유지한다.
- 지도: 바뀐 순서의 마커와 그 앞뒤 연결선만 갱신되는지 확인한다. 지도 전체를 다시 그리고 있다면 보고서에 적고, 고치는 것은 30분 안에 끝날 때만 한다.
- 준비물 목록이 바뀌면 바뀐 항목이 있다는 사실을 상태 문구 한 줄로 알린다("준비물이 1개 바뀌었어요"). 별도 애니메이션은 넣지 않는다.

[하지 말 것]
- 카드 전체 뒤집기, 화면 전체 전환, 반짝임 반복, 공원·식당 칸 움직이기.

[브라우저 확인] (복사본 DB, DEMO_WEATHER 켠 상태)
- 맑음 → 오후 비 전환 시 14시 칸 기호만 바뀌는지.
- 교체 중 공원·식당에 '그대로 둬요'가 붙는지, 카페 칸만 흐린지.
- 교체 후 카페 칸만 바뀌고 '이전: …'이 보이는지, 포커스가 되돌리기에 있는지, 되돌리기 후 원래대로인지.
- reduced motion을 켜고 같은 흐름을 반복해 움직임 없이 최종 상태가 바로 보이는지.
- 새 테스트: WeatherStrip 기호 변경 대상 계산, CourseSlot 이전 장소 표시.
```

---

## 단계 4 · AI 대기와 저장 완료 (선택)

```text
[이번 단계] AGENTS.md 효과 배치표 4·5번.

참고 파일: transitions/SkeletonReveal.vue, transitions/SuccessCheck.vue, transitions/Toast.vue

1) 첫 추천 대기 (S01 → S05)
- 위치: frontend/src/components/TripFilterBar.vue (버튼 문구 '조건을 확인하고 있어요'), frontend/src/stores/course.js (busy), frontend/src/views/HomeView.vue, CourseView.vue.
- 요청이 400ms를 넘기면 코스 영역(또는 홈의 결과 자리)에 '10:00 여행지 · 12:00 식당 · 14:00 카페' 세 칸 자리를 그린다. 시각은 사용자가 고른 출발 시각에 맞춘다. 장소명 자리만 회색 막대다.
- 진행 단계(“후보 검사 중 → 일정 배치 중”)를 꾸며 내지 않는다. 서버가 단계 정보를 주지 않기 때문이다.
- 응답이 오면 자리 표시가 흐려지며 실제 칸이 나타난다(--dur-2). 빈 칸(NO_RESTAURANT)은 억지로 채우지 않고 안내 문구를 보인다. 422 NO_CANDIDATE는 즉시 오류를 보인다.
- 늦게 온 이전 응답이 최신 결과를 덮지 않는 기존 동작을 유지한다.

2) 저장 완료
- 위치: CourseView.vue save(), App.vue notify.
- 201 응답 후 상세로 이동하면 머리의 '저장 완료' 표시 앞에 16px 체크가 한 번 그려진다(SuccessCheck 원리, 원 없이 체크만, --ease-out).
- 토스트 '내 코스에 저장했어요'는 지금처럼 201일 때 한 번만 띄운다. 이미 저장된 코스를 다시 열 때는 체크를 그리지 않는다.
- 저장 후 포커스는 상세 제목(h1, tabindex=-1)으로 옮긴다.

[브라우저 확인]
- DevTools Slow 3G로 추천을 요청해 세 칸 자리가 보이고, 빠른 네트워크에서는 안 보이는지.
- 비회원 → 로그인 → 저장까지 진행해 체크가 한 번만 그려지는지, 토스트가 한 번만 뜨는지.
```

---

## 단계 5 · 좋아요와 로그인 실패 (선택)

```text
[이번 단계] AGENTS.md 효과 배치표 8·10번.

1) 좋아요 (LikeButton, 파티클 제외)
- 참고: transitions/LikeButton.vue (particles 부분은 옮기지 않는다)
- 위치: frontend/src/views/ReviewDetailView.vue 68~100행.
- 지금의 '♥/♡ 좋아요 N' 글자 버튼을 SVG 하트 + '좋아요 N'으로 바꾼다. 누르면 하트가 --heart로 채워지며 한 번 커졌다 돌아온다.
- 낙관적 갱신: 누르는 즉시 aria-pressed와 숫자를 바꾸고, 실패하면 원래대로 돌리고 버튼 옆에 이유를 보인다. 요청 중 연속 클릭은 막는다(기존 busy).
- 자기 후기에는 버튼을 보이지 않는 현재 규칙(F36)을 유지한다.

2) 로그인 실패 (ErrorShakeInput)
- 참고: transitions/ErrorShakeInput.vue
- 위치: frontend/src/views/LoginView.vue.
- 로그인 실패 응답일 때 비밀번호 입력란만 한 번 흔든다. 입력값과 포커스는 유지한다. 실패 문구는 지금처럼 하나로 통일하고 표시 위치(errors.general)도 그대로 둔다.
- 가입 화면의 필드별 오류에는 흔들림을 쓰지 않는다.

[브라우저 확인]
- 복사본 DB의 다른 사용자 후기에서 좋아요 → 취소 → 새로고침 후 상태가 맞는지.
- 틀린 비밀번호로 로그인해 한 번만 흔들리고 포커스가 남는지.
```

---

## 단계 6 · 전체 검수와 보고서 반영 (반드시)

```text
[이번 단계] 코드는 고치지 않는다. 오류를 찾으면 목록으로만 보고한다.

1) 자동 검증: vitest, build, (백엔드를 고쳤다면) pytest. 숫자를 기록한다.
2) 시연 순서대로 키보드만으로 진행한다 (AGENTS.md "리허설 순서" 1~4, 복사본 DB).
   - 1280px, 768px 각각.
   - reduced motion 켠 상태로 한 번 더 (Playwright browser_emulate_media 또는 Chrome DevTools Rendering 탭).
3) 화면별 스크린숏을 docs/images/ 에 저장한다: 홈, 장소 검색, 코스(맑음), 코스(비·교체 후), 후기 작성, 내 코스.
   - 768px 스크린숏이 위쪽 영역이 반복되며 깨지던 문제를 다시 확인한다(전체 화면 캡처 도구 문제일 수 있음).
   - 테스트 문구가 보이는 스크린숏은 쓰지 않는다.
4) AGENTS.md 효과 배치표 10개 항목을 하나씩 대조해 "적용·미적용·생략(이유)" 표를 만든다.
5) output/ 의 진행 보고서와 README의 화면 설명에서 바뀐 부분이 있으면 고칠 문장을 제안만 한다(직접 수정은 사람이 승인한 뒤).
```

---

## 참고: 이번 지침 개정의 이유

- 기존 지침은 효과 네 개를 각 화면에 하나씩 나눠 쓰게 했다. 그래서 완성 기준의 중심 장면인 비 예보 → 카페 교체가 다른 화면과 같은 무게로 보였다.
- 개정안은 강한 연출을 그 장면 한 곳에 모은다. 예보 칸의 기호 교체, 고정 표시, 카페 칸만의 교체가 이어져 공원과 식당은 유지된다는 사실이 화면에서 바로 보인다.
- 나머지는 오히려 줄였다. 원본의 튀는 곡선은 작은 아이콘에만 쓴다. 숫자 세기, 가짜 진행 단계, 파티클처럼 사실과 다르게 보이거나 주의를 흩는 효과는 쓰지 않는 것으로 명시했다.
- 점검에서 찾은 포커스 유실, 알림 영역, 조사 오류는 효과보다 먼저 고쳐야 하므로 단계 1로 두었다.
- 개정 전 지침 원본: ~/Documents/과제/SSAFY/댕댕트립_백업/AGENTS-20261220-개정전.md
