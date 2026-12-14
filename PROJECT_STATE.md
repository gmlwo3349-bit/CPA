# PROJECT_STATE.md — 현행 프로젝트 상태 스냅샷

## V201.1.0 과목별 예측 검증 (PR 후보)

기준 57ac151. D안과 학습과학에서 과목·유형별 순차검증을 공유합니다. 기존 5회 전망과 합산을 제거했습니다. M1과 설정 목표의 격차 옆에 경험적 MAE를 표시하며 실제 동일 회차 총점만 유지합니다.

## V201.0.1 Data Integrity Hotfix (PR 후보)

PR #92의 HTML·version.json은 v201.0.1, 서비스워커는 cpa-pass-tracker-network-v201-0-1입니다. V200.8.1 업데이트 후 오프라인 재실행과 신구 분석 모듈 혼재를 합성 기록으로 검사합니다.

학습과학의 성적·배점·날짜·최초 응시·독립일 검증을 D안과 공유하고 시험 전 7일에 공식 과목 매핑을 적용합니다. CAMO 연구 집계만 미래 등록 문항을 제외합니다.

## V200.8.1 오답 임시저장 안전성 핫픽스 (`fix/v200-8-1-draft-safety`)

- `a3ae16f`의 `v73ScheduleDraftSave` 220ms 디바운스에서 확인된 결함 3건(마지막 입력 직후 새로고침/종료 시 유실, `visibilitychange`/`pagehide` 미저장, `v73DiscardDraft`·수정 시작/취소 시 예약 타이머 미정리로 인한 이전 임시 입력 재생성)을 최소 수정했습니다.
- `v73CancelDraftSave`·`v73FlushDraft`를 추가하고 회귀 테스트 `tests/v73-draft-safety.test.cjs` 및 브라우저 재현 검증을 통과했습니다. 학습 기록(`cpaPassTrackerLocalV1`)과 Supabase 동기화 계약은 무변경입니다.

## V200.8 UX·대비·사용성·성능 개선 후보 (`ui/v200-8`)

- `5c725cb` 기준으로 기존 B안 디자인·250문항 기준·5회독·CAMO/Shadow·학습 기록 및 Supabase 동기화 계약을 유지하며 다크/라이트 모드 대비(오답노트·문제은행·분석·캘린더·설정 하위 카드 및 라이트 모드 `.pro-page-tag`/보조 텍스트), 모바일 44px 터치 영역 및 가독 폰트 크기, 오답노트 `FINAL NOTE만 보기` 필터, 접힌 복습 필터 활성 표시, 접힌 오답노트·안내·휴지통의 지연 렌더링과 오답 입력 임시저장 디바운스를 적용했습니다.
- Node 327/327, `mobile-browser-smoke` 10/10, `v200-browser`(기본·`--shell` 10/10·`--study`·`--design` 8/8), `form-geometry-audit` 10/10(결함 0건), `pwa-browser-smoke` 10/10을 통과했습니다. 실제 iPhone Safari/PWA 및 운영 Supabase 실시간 동기화는 미검증입니다.

## V200.7.4 모바일 테마·오답노트 후보

- 모바일 헤더 액션 영역의 기존 overflow-x:auto가 메뉴 팝오버를 자를 수 있어 모바일에서 overflow를 해제하고 안전 영역·44px 터치 영역을 유지합니다. 설정에서 기존 기기별 테마 키를 공유합니다. 오답노트 펼침 배경과 모바일 정렬을 조정합니다. 실제 iPhone PWA 및 운영 Supabase 검증은 미수행이며 PR 검증 필요.

## V200.7.3 로컬 후보

- `179a148` 기준으로 대시보드 핵심 지표를 데스크톱 5열과 모바일 2+3 카드로 배치했습니다. 카드 간격은 8–10px, 모서리는 12px이며 공부시간 단위는 `시간`입니다.
- Chromium·WebKit의 320·390·1440px 라이트·다크 모드에서 잘림 여부와 합성 기록 편집 후 값 갱신을 확인했습니다. 로컬 서비스 워커 검증도 통과했습니다. 실제 iPhone PWA와 운영 Supabase는 미검증입니다.

## V200.7.2 테마 핫픽스

- 헤더 메뉴의 화면 테마에서 시스템·라이트·다크를 선택합니다. 수동 선택은 기기별로 저장되며 시스템 설정보다 우선합니다. 다크 모드의 본문·차트·탐색·복습 피드백 대비와 중첩 테두리를 조정했습니다.

## V200.7.1 로컬 후보

- 모바일 KPI·OCR 단언을 승인된 B안과 맞추고, 서비스워커 재설치 픽스처에 CAMO 통계 자산을 추가했습니다. Node 327건은 5회독 일정과 확신도 매핑, CAMO 읽기 전용 경계, 모의 동기화 계약을 포함해 모두 통과했습니다.
- Chromium·WebKit 브라우저 검사 42건과 로컬 서비스워커 검사 11건을 통과했습니다. v130.7.1의 오프라인 기록은 업데이트, 오프라인 재실행, 재연결을 거친 뒤에도 동일했습니다. 실제 iPhone PWA와 운영 Supabase는 미검증입니다.

## V200.6.0 로컬 후보

- 합성 공부 기록 3,000건 Chromium 프로파일에서 첫 화면 렌더링 중앙값이 100.9ms에서 53.6ms로, 차트가 접힌 분석 화면의 갱신은 104.5ms에서 43.7ms로 줄었습니다. 연속 탭 선택의 렌더링은 2회에서 1회로 줄었으며, 펼친 차트와 저장값은 기준판과 일치했습니다.
- CAMO 공통 표본은 양쪽에서 문항·일자별 유일한 응답만 사용합니다. Node 326건 중 321건 통과, 5건은 기준 커밋에서도 동일하게 실패했습니다. 로컬 Chromium 서비스워커 검증을 통과했습니다. 실제 iPhone PWA와 운영 Supabase는 미검증입니다.

## V200.5.2 로컬 후보

- `6b2e74e`에서 CAMO 월별 검증, 동일 표본 손실 차이와 문항 단위 구간, PFA 과신 및 복습 전이를 추가했습니다. Shadow는 기존 비용 한도에서 같은 문항 수를 비교합니다.
- 최소 표본을 충족한 실제 관측 집계만 수동 JSON으로 내보냅니다. 운영 모델 활성화와 기록·동기화 스키마 변경은 없습니다.

## V200.5.1 로컬 후보

- `fb69104` 기준으로 분석·성적·캘린더·설정에 B안을 적용했습니다. CAMO와 Shadow는 분석의 읽기 전용 연구 탭에 있으며 복습 도구의 Shadow 바로가기를 유지합니다.
- Chromium 390px 다크 모드와 1440px 라이트 모드에서 차트 선택, 성적 표, 일정 탐색, 입력창 및 설정을 확인했습니다. 합성 기록에 CAMO와 Shadow를 실행한 뒤 메모리와 로컬 기록이 동일함을 확인했습니다.
- 모델 개선은 V200.5.2로 이월합니다. 실제 iPhone PWA 및 운영 Supabase 검증은 별도입니다.

## V200.4.0 로컬 후보

- `3207e78` 기준으로 복습 응답과 화면 이동, FINAL NOTE 및 문제은행에 B안을 적용했습니다. 250문항 기준과 기존 채점·저장 경로를 유지합니다.

## V200.3.2 로컬 후보

- `ui/v200-3-2`는 V200.3.1(`7bec083`)에서 분기했습니다. 승인된 B안으로 홈·학습·내비게이션을 다듬었으며, 현재 앱 버전은 설정에서 확인합니다.
- 합성 데이터 Chromium 검증을 통과했습니다. 390px 다크 모드에서 하단 메뉴·전체 메뉴와 오프라인 재실행, 1440px 라이트 모드에서 사이드바를 확인했습니다. 두 너비에서 홈·학습·설정 이동과 기록 보존을 확인했습니다. 실제 iPhone PWA와 운영 Supabase는 미검증입니다.

기준일: 2026-12-06

## 1. 운영 기준선 (Production Baseline)
- **저장소**: `gmlwo3349-bit/CPA` (Public)
- **배포 환경**: GitHub Pages (`https://gmlwo3349-bit.github.io/CPA/`, 소스 `main /`)
- **개편 전 기준**: `main` `v128.7.8` (`10c0168`, PR #32 병합). `v128.8.0` (`ui/precision-editorial-v128-8-0`)은 Precision Editorial UI 디자인 정교화 및 홈 7일 선+도넛 듀얼 차트(색상·기능·저장·복습·동기화 로직 무변경)를 적용합니다.
- **일일 200문제 의무 복습 활성화일**: `2026-12-04` (기기 한국 로컬 날짜 기준)
- **클라우드 동기화 모드**: `existing_legacy_user_data_only` (`recordWiseMigrationEnabled: false`)
- 다중 탭 핫픽스는 같은 출처의 저장을 Web Locks로 직렬화합니다. Web Locks 미지원 환경의 동시 쓰기와 iOS PWA 권한 전환은 실기기 검증이 필요합니다.

## 2. 브랜치 · 아카이브 · PR 현황
- **롤백용 코드 스냅샷 브랜치** *(학습 데이터 JSON 백업을 대체하지 않음)*:
  - `archive/pre-v126-v128-main-20261203` (`ed05a79`, v125.0.1)
  - `archive/pre-v1251-main-20261203` (`73c057a`, v125.0.0)
  - `archive/pre-v125-main-20261203` (`fcc8746`, v124.1.0)
  - `archive/pre-v1241-main-20261203` (`0eb65be`, v124.0.0)
  - `archive/pre-v124-main-20261202` (`f33f7a7`, v122.1)
  - 태그: `archive/pre-v120-sync-experiments` (`111df3a`)
- **열린 구버전 PR (병합 금지 · 참고 전용)**:
  - **PR #1** (`codex/v124-stability-audit` → `main`, OPEN): v124 기준 `AGENTS.md`, `docs/CODEX_HANDOFF.md`, `.gitignore`, Python 검사 초안
  - **PR #2** (`codex/v124-stability-fixes` → `codex/v124-stability-audit`, OPEN): v124 기준 결함 4건 수정 및 Node 회귀 테스트(`docs/V124_STABILITY_AUDIT.md`)
- **완료된 Phase**:
  - `Phase 0 — AI HANDOFF` (**PR #6**, MERGED)
  - `Phase 1 — REVIEW UX & PWA` (**PR #7**, `v128.1.0`, MERGED)
  - `Phase 2 — PREMIUM DESIGN` (**PR #8**, `v128.2.0`, MERGED)
  - `v128.2.1` / `v128.2.2` 모바일 복습 레이아웃 Hotfix (**PR #9**, **PR #10**, MERGED)
  - `Phase C/D — MOBILE REVIEW REFACTOR` (**PR #11**, `v128.3.0`, MERGED)
  - `Phase 3 — NAVIGATION` (**PR #12**, `v128.4.0`, MERGED)
  - `일일 복습량 · 추가 복습 · 우선순위 UI/UX` (**PR #13**, `v128.5.0`, MERGED)
  - `S1 — 디자인 시스템 토큰 & 복습 화면 재설계` (**PR #14**, `v128.6.0`, MERGED)
- **진행 중 독립 브랜치**:
- 열품타 캡처 병합은 서로 다른 기기의 동일 기록만 한 건으로 합치며, 값이 다르면 충돌 확인을 요구합니다.
  - `ui/precision-editorial-v128-8-0` (`v128.8.0`): Precision Editorial UI 디자인 정교화 (PR 승인 대기).
  - `fix/analytics-restore-home-line-v128-7-2` (`v128.7.2`): 분석 v128.7.0 디자인 복원, 홈 7일 선 그래프 전환. PR 승인 대기.

## 3. 미해결 사항 (Known Unresolved Issues)
- 원자적 복원 핫픽스의 실패 주입 검증에는 `node --test tests/atomic-restore.test.cjs`를 사용합니다. iOS 저장소 한도와 앱 종료 후 복구는 실기기 검증이 필요합니다.
- *(해결됨 · Phase 1)* `version.json` 버전 불일치(`v128.1.0` 동기화) 및 `sw.js` 외부 자산 캐시 누락(`assets/v126~v128.{css,js}` 포함, `v128-1`)
1. **구버전 PR #1·#2 잔존 및 v124 결함 재확인 필요**: PR #2에서 보고된 4건의 `v128` 재현 여부 확인 및 PR 정리 여부 결정 필요.
2. **실환경 미검증 경계**: iPhone 실기기(Safari/PWA 설치·업데이트·스토리지 회수), 실제 Supabase 운영 로그인·RLS·PC↔iPhone 실시간 동기화, 실제 Tesseract 한국어 OCR 모델 인식 정확도.

## 4. 기존 문서 인덱스 (중복 작성 금지)
- 복습 대기열 핫픽스는 집중 연습 후의 정규 복습을 복원합니다. 이미 집계한 문항은 일일 200건에서 다시 차감하지 않습니다.
- 배포·홈 화면 설치 안내: `README.txt`
- v124.1 학습과학 분석 기준·한계: `docs/v1241_science_methodology.md`
- v125.0.0 일일 200문제·YPT OCR 릴리스 QA: `docs/v125_review_ocr_release.md`
- v125.0.1 PC 캡처 UI·SVG 아이콘 패치 QA: `docs/v1251_pc_import_icons_qa.md`
- OCR 핫픽스는 라이브러리 다운로드 재시도와 시간 범위 검증을 보완합니다.

## 5. A안 데이터 신뢰성 진행 (2026-12-06)
- PR #34~#38 병합 확인. main `5581908`의 YPT import safety regression push CI 성공 (run 47633582919). PR #38의 70개 자동화 테스트와 실제 캡처 정확도는 구별한다.
- 다음 작업 `fix/ypt-stale-ocr-reset`: 초기화·이미지 변경 중 지연 OCR 결과/상태 콜백 폐기, 워커 정리 후 재실행 허용. 합성 비동기 회귀 테스트 5개 추가. 기록 처리 경로 변경이므로 승인 전 병합 금지.
- 실 iPhone OCR 인식률, Safari/PWA 조작, Supabase PC↔iPhone E2E 미검증. 실제 샘플 확보 후 측정.

- A안 5단계 PR #39 병합 확인(`8f866fa`), 75개 회귀 테스트 및 main push CI 성공(run 47634095335). 6단계 `fix/ypt-ambiguous-row-guard`는 복수 과목/시간 행 배제, 파싱과 후보 점수 기준 일치, 잘못된 시간의 다음 행 차용 방지, 숫자 영역 후보 제한을 적용. 합성 회귀 테스트 9개 추가; 실제 OCR 정확도 미측정 및 승인 전 병합 금지.

- A안 6단계 PR #40 병합 확인 (`35a8e03`, PR CI 84건 통과). 7단계 `feat/ypt-session-quality`: 확인한 OCR 비교를 선택 날짜별로 브라우저 메모리에만 누적, 과목 수 가중 일치율·평균 절대 오차 및 누락/불일치/추가 후보를 집계. 같은 날짜는 교체. 저장·동기화 없음. 실제 캡처 표본 미확보로 실측 및 브라우저 검증은 별도 필요.

- A안 7단계 PR #41 병합 확인 (`630fbfa`, PR CI 91건 통과). 8단계 `fix/ypt-aggregate-consistency`: 월간 내역·홈 누적·월별 추이·진단의 월 목록 공통화, 정확월 기준 표시 수정 및 7/14일 전체시간 차트의 기존 자동 반영 시작일 적용. 과목별 기록은 보존. 회귀 테스트 8건 추가, 기존 홈 차트 3건 CI 편입. 실제 운영 데이터 및 모바일 검증 별도 필요. 집계 변경이므로 승인 전 병합 금지.

- A안 8단계 PR #42 병합 확인 (`1a285f9`, PR CI 102건 통과). 9단계 `fix/ypt-mobile-memory`: 기존 전처리 픽셀 수식 및 전역 샘플링 순서를 보존하며 ImageData 요청당 최대 1 MiB(전처리 크기 제한 내), 실패 시 캔버스 해제. 합성 픽셀 동등성/버퍼 한도/정리 테스트 6건 추가. 실제 iOS 메모리/지연 및 OCR 인식률 미측정. PWA 캐시 정책 변경 없음. 처리 경로 변경이므로 승인 전 병합 금지.

- A안 9단계 PR #43 main 병합 (`44f4fbb`, 108/108 CI). 10단계 v128.8.1 릴리스 후보: 제목/메타데이터/서비스워커 캐시 네임스페이스 일치, 전체 Node 회귀 테스트 CI 확대, 릴리스 계약 테스트 4건. 운영 배포·실기기·실계정 검증 전 완료로 표기하지 않음. B안은 복습 추천 엔진 고도화: 먼저 관찰 전용 평가의 시간 누출 제거 및 비교 검증; 200문제/5회독/동기화 보존, 실제 추천 순서 변경은 별도 승인.

- A안 v128.8.1 PR #44 및 B안 1단계 PR #45 main 병합 확인(`a71f12d`). B안 2단계 `feat/review-shadow-model-comparison`: 동일 과거 관측치로 기존 v122 점수의 재구성 대용치와 v127 위험점수 AUC 비교, 표본 기준 및 누출/중복 ID 제외, 실운영 순서·스케줄·저장 불변. 합성 테스트 7건 추가. 실제 효과 미검증, 평가 변경 승인 전 병합 금지. 상세 docs/B_REVIEW_ENGINE_PLAN.md.

- B안 2단계 PR #46 main 병합(`1ee0b29`, 전체 139/139 및 독립 13/13 CI). 3단계 `feat/review-shadow-explainability`: v127 점수 구성요소 표시, 동일 후보군 상위 최대 20개 과목별 분포 비교. 기존 수식·실제 대기열·복습 일정·저장 불변. 합성 테스트 6건 추가. 실제 화면·실사용 분포 미검증. 승인 전 병합 보류.

- B안 3단계 PR #47 main 병합(`3dfcd74`, 전체 145/145 및 독립 19/19 CI). 4단계 `feat/review-shadow-queue-preview`: 기존 적격 후보 및 잔여 의무 목표 기반의 읽기 전용 정규/보충 대기열 시뮬레이션, 8개 합성 테스트 추가. 실제 대기열 및 활성 문항, 5회독, 저장, Supabase 불변. 실제 화면과 추천 효과 미검증. 병합 및 실제 적용은 별도 승인.

- B안 4단계 PR #48 main 병합(`91be5a8`, 전체 153/153 및 독립 27/27 CI). 5단계 v128.8.2 릴리스 후보: 존재하지 않는 DOM ID 때문에 추천 실험 표시가 중단되던 결함 수정, 실제 HTML ID와 기존 대기열 함수를 이용한 모의 DOM 통합 테스트 6건, 버전·캐시 정합화. 운영 추천·일정·저장·동기화 변경 없음. 실제 실기기·추천 효과·운영 데이터 검증 및 병합 승인 별도. 대안 엔진 비활성.

- B안 PR #49 main 병합(`9207c60`, 전체 159/159 CI). C안 1단계 `fix/mobile-drawer-interference`: 전체 메뉴의 하단 도크 숨김 및 inert/aria-hidden, 키보드 포커스 복구, 메뉴 내부 스크롤 및 최소 터치 높이. 기존 기능·데이터 처리 불변. 모의 DOM/CSS 계약 테스트 5건 추가. 실제 화면 미검증으로 자동 병합 보류. docs/C_MOBILE_UI_PLAN.md.

- C안 1단계 PR #50 main 병합(`6885040`, 전체 164/164 CI). 2단계 `fix/mobile-review-flow`: 해설 및 다음 문항 시작 위치 이동, 건너뛰기 버튼을 필터 앞에 배치, 모바일 터치 높이/줄바꿈/reduced-motion 개선. 실제 복습 처리·저장·일정 불변. 모의 DOM 및 CSS 계약 테스트 6건 추가. 실제 화면 미검증으로 자동 병합 보류.

- C안 2단계 PR #51 main 병합(`42e542a`, 전체 170/170 CI). 3단계 `fix/mobile-home-study-layout`: CSS 전용 홈 주·월·누적 KPI 타이포그래피, 430px 이하 도넛/범례, 열품타 입력/검증/저장 버튼 및 360px 이하 배치 개선. 데이터 집계·OCR·확인 게이트·저장 불변. CSS 및 DOM 계약 테스트 6건 추가. 실제 화면/실기기 미검증으로 자동 병합 보류.

- C안 3단계 PR #52 main 병합(`2e5bf2f`, 전체 176/176 CI). 4단계 `perf/ui-render-dedup`: 하위 탭 DOM 재사용, 상태 표시 중복 쓰기 및 관찰자 감소, 분석 렌더 서명에 정규/보충 표시 건수 추가. 실제 계산·복습·저장·동기화 불변. 모의 DOM 테스트 5건 추가. 실기기 성능/화면 미검증으로 자동 병합 보류.

- C안 4단계 PR #53 main 병합(`7795dc0`, 전체 181/181 CI). 5단계 v128.8.3 릴리스 후보: 버전 및 PWA 캐시 정합화, Chromium·WebKit 다중 뷰포트 브라우저 검증 CI 추가(외부 요청 및 SW 차단, 합성 환경). 실제 데이터·복습·동기화 변경 없음. 브라우저 결과는 PR CI 로그 기준, 실제 실기기·실계정·PWA 오프라인·성능 미검증. 병합 전 검토.

- C안 5단계 PR #54 main 병합 확인(`299595a`, v128.8.3). PR의 YPT import safety regression 및 Review shadow regression 성공, Mobile browser smoke 실패(run 47648765510, Chromium 첫 케이스 `#tabs` 표시 검사); main push에서는 모바일 워크플로가 실행되지 않았음. 실제 메뉴 결함인지 즉시 검사 타이밍 문제인지 아직 미확정.
- 후속 `fix/c-browser-smoke-diagnostics`: 표시 상태의 제한 시간 내 대기 및 메뉴 열림/닫힘 상태 검증, 모든 10개 뷰포트·엔진 조합의 개별 실패 수집, 합성 화면 스크린샷 및 DOM/CSS 진단 아티팩트, 관련 main push CI 추가. 앱 코드·학습 기록·OCR·복습·동기화 무변경. CI 전부 성공하기 전 병합 보류. 실제 iPhone/PWA·운영 계정 검증 별도.

- C안 후속 PR #55 main 병합(`312fce3`, PR 및 main push 모바일 브라우저 CI 성공; main run 47649951614). 기존 #54 실패의 원인이 실제 UI 결함이었다고 단정하지 않음.
- PWA 후속 `test/pwa-cache-lifecycle`: 실제 Chromium Service Worker를 로컬 `/CPA/` 격리 스코프에서 실행하는 테스트 추가. 설치·필수 자산 캐시·version.json 네트워크 강제·합성 쿼리 URL 캐시 오염 방지·503 및 오프라인 앱 셸·온라인 복귀·합성 구버전 워커 교체와 타 캐시 보존을 확인하도록 구성. 제품 코드/캐시 정책/학습 데이터 변경 없음. CI 미확인; iPhone PWA 및 실제 Pages 배포, 운영 계정 검증 별도. `install`의 자산별 실패 허용(예: 일부 CSS/JS 누락 상태에서 활성화 가능)은 남은 설계 위험이며 별도 PR에서 검증/개선 여부 판단.

- PWA 1단계 PR #56 main 병합(`8af49d9`). PR run 47650492482에서 반응형 10/10, 워커 설치·version.json 네트워크 조회·쿼리 캐시 오염 방지·503 복구 통과. 브라우저 context offline 설정 후 version.json fetch가 성공하여 테스트 실패; 서비스워커 요청까지 오프라인이 적용되지 않았을 가능성은 미확정이며 제품 결함으로 단정하지 않음.
- PWA 2단계 `test/pwa-install-failure`: 로컬 서버 소켓 차단 및 실제 실패 요청 카운터로 오프라인 주입을 검증. 셸 다운로드 실패 시 이전 캐시와 워커 보존, 필수 JS 다운로드 실패 시 불완전 캐시 활성화 위험을 별도 characterization으로 기록. 후자는 알려진 위험을 출력하며 안전성 통과로 취급하지 않음. 운영 SW·학습 데이터 변경 없음. CI 및 실제 iPhone/Pages 검증 미완료.

- PWA #57 main 병합(`da3c7cb`), 브라우저 CI 실행 중 확인. PWA 3~4단계 `fix/pwa-required-precache`: 기존 v128.8.3 앱 버전은 유지하고 설치 정책 전용 새 캐시 이름 사용. 필수 HTML·CSS·JS HTTP/MIME 검증 및 캐시 쓰기 완료 후만 skipWaiting, 실패 후보 캐시 삭제, 기존 정상 캐시 유지. 선택 아이콘/manifest는 best effort. 필수 JS 장애 시 실패를 엄격하게 단언하고 복구 후 재시도 검증. 제품 SW 정책 변경으로 CI 및 사용자 검토 전 병합 보류. 네트워크 우선 런타임 자산 혼합/실제 iOS 업데이트는 별도 검증 필요.

- D안 독립 브랜치 `feat/d-evidence-analytics` (기준 `da3c7cb`): 공식 배점·회차·날짜 검증, 동일 회차 510점 실측 합계와 설정 목표 차이, 과목·유형별 시간순 직전값/4회 중앙값 MAE 비교 및 표본 부족 예측 보류, 분석 접이식 UI 구현. 합성 테스트 10건 및 반응형 브라우저 검사 추가. 실제 예측 성과 미검증, 학습/복습/동기화/저장 무변경. PWA 안정화 및 병합 검토 선행. docs/D_EVIDENCE_ANALYTICS_PLAN.md.

- PR #58 main 병합(`8f03280`), main push Node 통과/브라우저 PWA 구버전 교체 검증 실패. D안 #59는 기존 191/191 Node·10/10 화면 검증 확인 후 최신 main과 통합; PWA 테스트 보완 및 전체 CI 성공 전 병합 금지.

- PR #59 main 병합(`c1715ad`), Node 및 Chromium/WebKit/PWA CI 성공(PR 47652560488, main push 47652779370). PR #60 main 병합(`7349930`), Node 200/200(main push 47653227747). v128.9.0 통합 릴리스 후보는 제목/메타·version.json·캐시 이름 및 릴리스 계약/문서만 변경. 기존 데이터·복습·동기화 계산 유지. 신규 PR CI와 실제 Pages/iPhone/운영 계정은 별도 확인. docs/V128_9_0_RELEASE_QA.md.

- v128.9.0 PR #61 main 병합(`c66925a`); PR/main Node·Review shadow·Mobile/PWA CI 성공. E~H 통합 후보 v128.9.1: 공개 Pages 파일 검증 도구, D 계산 모듈 분리, 분석 날짜별 인덱스 최적화, 회차별 누락 과목 및 성적 이동 UI. 기존 학습 기록·저장·동기화·OCR·복습 정책 유지. 새 CI, 실제 배포·iPhone·실계정 및 실성능 미검증. docs/E_H_OPERATIONAL_QUALITY.md.

- CAMO v1.0 / v129.0.0 후보: 2026-12-09부터 고유 일일 목표 250, 기존 5회독 및 과거 200 목표 보존. 별도 당일 마감 인출 및 저장 검증, FSRS-6 참고 모델 시간순 비교와 단일 시험일 개선량 관찰. 운영 순서와 데이터 동기화 계약 유지. 실제 개인 성능·실기기 동기화 미검증. docs/CAMO_V1_DESIGN.md.
