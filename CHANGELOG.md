# CHANGELOG.md — CPA PASS TRACKER 변경 이력

세부 방법론·QA 근거는 기존 `docs/` 릴리스 문서를 참조하며, 본 문서는 `main` 기준 연대기 인덱스를 유지합니다.

## [v128.7.4] — 2026-12-04 (`style/ios-safearea-calm-v128-7-4` · 검토용)
- iPhone Dynamic Island 안전 영역 확보, 상단 상태 표시의 간결화(오류 유지), 홈 중복·장식 UI 감소 및 빠른 시작 3열 정렬.
- CSS 범위만 개선; 데이터·동기화·복습 로직 불변. iOS 실기기 시각 검증 미완료.

## [v128.7.3] — 2026-12-04 (`style/iphone-feel-v128-7-3` · UI PR 검토 대기)
- **iPhone 터치 미세 개선**: 버튼 탭 반응 160ms, 최소 조작 크기 44px, iPhone 입력 16px, safe-area 및 스크롤 위치 보정, 움직임 축소 설정 지원.
- **범위 최소화**: 기존 디자인·DOM·복습·저장·클라우드 로직 무변경, CSS에 한정한 화면 스타일 업데이트.
- **한계**: iOS Safari/PWA 실기기 검증은 병합 전 필요.

## [v128.7.2] — 2026-12-04 (`fix/analytics-restore-home-line-v128-7-2` · PR 검토 대기)
- **분석 디자인 복원**: v128.7.0의 기존 '학습 데이터 한눈에 보기' 상단 카드·차트와 통계·분석 배치를 그대로 복원.
- **홈 선 그래프**: 최근 7일 공부시간 막대그래프를 SVG 선 그래프로 교체; 약 850ms 경로 그리기, 점별 기록 확인, 미기록 날짜 연결 금지, 저동작 설정 지원.
- **무손실**: 학습 데이터·복습 로직·Supabase 동기화 및 기존 상세 분석 계산 무변경. 실브라우저 검증은 미완료.

## [v128.7.1] — 2026-12-04 (`feat/analytics-home-integrated-v128-7-1` · PR 검토 대기)
- **중복 분석 정리**: 기존 '학습시간 · 과목별 배분'에서 14일·과목별 상세 차트 유지, 별도 '학습 데이터 한눈에 보기' 삭제. 필수 복습 링 및 7일 정규 정답률은 기존 '오답 · 취약 단원'에 통합.
- **홈 요약 제공**: 오늘의 실행 현황 아래 최근 7일 공부시간 미니 차트·고유 복습 현황·통계 이동 추가, 기존 카드 디자인과 일치.
- **무손실**: 데이터/복습 일정·Supabase 동기화 미변경. 애니메이션 reduced-motion 반영, 실브라우저 검증은 병합 전 필요.

## [v128.7.0] — 2026-12-04 (`feat/analytics-visual-overview-v128-7` · PR 검토 대기)
- **통계 시각화 우선 배치**: 분석 최상단에 오늘 필수 복습 도넛(고유 문항), 최근 14일 공부시간 막대, 최근 28일 과목별 실제 공부 기록 막대, 최근 7일 정규 복습 정답률 차트를 읽기 전용으로 추가.
- **표현·접근성**: 미기록 날짜와 0시간을 구분, 과목별 시간에 미분류 열품타 전체시간을 임의 배분하지 않음, 날짜별 막대 선택 상세 및 모션 축소 지원.
- **보존·한계**: 기존 4개 상세 분석 그룹·복습 일정·저장 스키마·Supabase 동기화 불변. Chromium/WebKit 실렌더링 테스트 및 실기기 QA는 병합 전 필요.

## [v128.6.1] — 2026-12-04 (`fix/review-daily-stats-sync`)
- **홈·복습 일일 고유 복습 집계 단일화**: 읽기 전용 공통 통계 헬퍼 `v125DailyStats()`를 추가해 홈 대시보드(`renderDashboardMistakeSummary`)와 복습 화면(`#mistakeProgressText`·`#v82QueueInfo`)이 동일한 일일 고유 문항 기준(`uniqueDone = regularDone + practiceOnlyDone`)을 사용하도록 통일했습니다(정규만 집계해 76 vs 211로 어긋나던 불일치 수정).
- **의무 200 · 정규 · 보충·추가 · 반복 제외 · 대기열 분리**: 의무 200 진행률, 정규 복습 완료, 보충·추가 고유 문항, 당일 반복 횟수 제외 내역, 현재 남은 대기열을 명확히 구분 표시합니다.
- **200문제 초과 시 `+50문제 선택 추가` 수정**: 당일 완료량이 200개를 넘은 상태(예: 211개)에서 `#v82MoreReview`를 눌러도 실제 +50문항이 대기열에 추가되도록 `v82ExtraAllowance` 산식을 보정했습니다.
- **정합성·무손실**: `index.html`·`version.json` `v128.6.1`·`sw.js` `v128-6-1` 동기화. 기존 학습 데이터·5회독 일정·`localStorage`·Supabase 동기화 로직 무변경.

## [v128.6.0] — 2026-12-04 (`feat/design-s1-review` · S1 Design Foundations & Review Redesign · PR #14 MERGED)
- **디자인 토큰 체계 단일화**: `assets/v128-app.css`에 최소 12px 타이포그래피(`--cpa-text-*`), 4px 간격(`--cpa-space-*`), 데스크톱 40px·모바일 44px·핵심 판정 48px+ 컨트롤 높이 토큰을 통합했습니다.
- **복습 화면 평탄화 & 첫 화면 O/X 즉시 노출**: `#reviewPractice` 외곽 패널을 평탄화(중첩 카드 깊이 2+→1)하고, `#uxSectionBar` 1행 통합·툴바 4열 44px 균등 배치(≤360px 2×2)·`#reviewCard` 하단 메타 1줄화로 `390px` 모바일 첫 화면(스크롤 없이)에서 O/X 버튼(50px)을 바로 노출합니다.
- **데스크톱 정렬·CSS 부채 통합·버전 정합성**: `#uxJumpLinks`(`휴지통`)와 `#cpaV102OpenSearch`를 우측에 함께 정렬하고, `index.html`의 충돌 인라인 리뷰 규칙(`v75-quick-stats`, `review-practice-panel`, `cpa-v72-progress`, `cpaV125AppFeel` 리뷰 카드, `#cpaV123OpenArchive` span-2 등)을 제거하며 `index.html`·`version.json` `v128.6.0`·`sw.js` `v128-6`을 동기화했습니다.

## [v128.5.0] — 2026-12-04 (`feat/review-settings-ui` · PR #13 MERGED)
- **일일 복습량 · 추가 복습 · 우선순위 3그룹 정렬**: 데스크톱(`1024/1440px`)에서 목표 설정(`#v82DailyTarget`·단위·적용), 보조 액션(`+50문제`·`예정일 분산`·`↻ 오늘 추가 복습`·`30일 미리보기`), 진행 상태(`#v82QueueInfo`·`#v80ReviewHint`)를 3개 시각 그룹으로 분리하고 컨트롤 높이를 44px 이상으로 통일했습니다.
- **우선순위 섹션 & 모바일 단일 컬럼**: `.cpa-v122-priority`를 별도 컴팩트 카드로 분리해 `표시 순서` 줄바꿈을 방지하고, 모바일(`320~430px`)에서 단일 컬럼·46px 이상 터치 영역·8~20px 간격·하단 도크 safe-area 여백을 확보했습니다.
- **CSS 부채·버전 정합성**: `index.html` 중복 `v82` 30블록과 충돌 인라인 스타일(`.cpa-v87-*`, `.v80-review-tools`, `.cpa-v122-priority*`, `#cpaV125AppFeel`/`#cpa-v123-layout`)을 제거해 `assets/v128-app.css`로 통합하고, `index.html`·`version.json` `v128.5.0`·`sw.js` `v128-5`를 동기화했습니다.

## [v128.4.0] — 2026-12-04 (`feat/phase3-navigation` · Phase 3 · PR #12 MERGED)
- **목적 중심 5그룹 내비게이션**: 기존 10개 메뉴(DOM ID·`data-tab`·기능 불변)를 `홈 · 복습·문제 · 공부·타이머 · 성적·분석 · 일정·설정` 5개 그룹으로 통합하고, `#tabs` 단일 소스와 동기화된 문맥 하위 탭(`#cpaP3GroupTabs`)을 추가했습니다.
- **PC·모바일 일관성 및 도크 결함 수정**: 모바일 하단 5개 도크를 5그룹에 1:1 연결해 잘못된 아이콘(`daily`·`analytics`)과 `active` 0개/2개 중복 하이라이트를 수정하고, `전체 기능` 서랍을 2열 컴팩트 그리드로 정리했습니다.
- **CSS 부채·버전 정합성**: `index.html` 구형 `nav#tabs`·`.mobile-quick-nav` 중복 CSS를 제거하고 `settings`(`#books`) 설명 보완, `index.html`·`version.json` `v128.4.0`, `sw.js` `v128-4`를 동기화했습니다.

## [v128.3.0] — 2026-12-04 (`feat/phase-cd-mobile-review-refactor` · Phase C/D · PR #11 MERGED)
- **복습 흐름 리팩터링**: 문제 → O/X → 해설 → 결과 → 다음 문항 → 부가 관리(FINAL NOTE·삭제) 순으로 선형 정리(`.v80-review-nav` 분리로 전체 확인 시 재시작 버튼 표시 복구).
- **CSS 통합·중첩 제거**: `v128-app.css` 모바일(`780px`)·초소형(`360px`) 브레이크포인트 통합, 지문 내부 박스/빈 액션 도크/결과 내부 흰 바 제거, 빈 해설 1줄 요약, `index.html` 충돌 규칙 4건 정리, 전 뷰포트 flex 결과 버튼(1/2/3개) 적용.
- **정합성·무손실**: `index.html`·`version.json` `v128.3.0`, `sw.js` `v128-3` 동기화. 기존 데이터·5회독·일일 200문제·Supabase 동기화 무변경.

## [v128.2.2] — 2026-12-04 (모바일 복습 카드·옵션 레이아웃 · PR #10 MERGED)
- **스크롤/가림**: 하단 메뉴를 고려한 스크롤 여유 공간, 복습 정답/설정 자동 스크롤 위치 개선.
- **버튼/옵션**: 결과 버튼은 표시된 개수에 맞게 폭 자동 배분, 복습 옵션 서랍의 겹친 테두리·과한 여백·목표량/추가복습/30일 미리보기 배치 정리.
- **무손실**: 복습·저장·Supabase 로직 무변경. `index.html`·`version.json` `v128.2.2`, `sw.js` 캐시 `v128-2-2` 동기화.

## [v128.2.1] — 2026-12-04 (mobile review overlap fix · PR #9 MERGED)
- **모바일 복습 UI**: O/X 판단과 복습 결과 버튼의 sticky 도크를 해제해 해설을 가리지 않도록 정상 문서 흐름으로 복원. 버튼 기능·복습 데이터·5회독·일일 200문제·Supabase 로직 불변.
- **PWA**: `sw.js` 캐시 키 `v128-2-1` 및 `index.html`·`version.json`을 `v128.2.1`로 동기화.

## [v128.2.0] — 2026-12-04 (`feat/phase2-premium-design` · Phase 2)
- **디자인 토큰 통일**: 기존 네이비 주조색을 유지하면서 `v126-core.css`·`v127-shadow.css`·`v128-app.css`의 컬러·카드·버튼·`tabular-nums` 타이포그래피 통일(**다크 모드 보류 유지**)
- **지문·수식·해설 가독성**: 복습 문제 원문(`66ch`, 행간 `1.84`)·판단 근거(`68ch`, 행간 `1.8`)·MathML 수식 정렬 및 가로 오버플로 방지
- **홈 대시보드**: 기존 바로 시작하기(`#cpaV108Launcher`)의 `오답 복습` 주 행동 강조 및 모바일 `오늘의 오답 복습` 카드 최우선 배치
- **통계 위계 · 동기화 상태 · OCR**: `#analytics`에서 핵심 지표(`#cpaV126Core`) → 취약 단원(`#cpaV89Analysis`) 우선 배치(학습과학 상세 1클릭 확장), 헤더 동기화 상태 1클릭 버튼화 + 라이브 상태 도트, 열품타 OCR 단계·드롭존·보정 안내 시각 정제
- **PWA / 버전**: `index.html`·`version.json`(`v128.2.0`), `sw.js`(`v128-2`) 정합성 유지

## [v128.1.0] — 2026-12-04 (`6c58fe4`, PR #7 · Phase 1)
- **Review UX**: `#mistakes` 첫 화면 핵심 영역에 복습 문제 카드(`#reviewCard`) 최우선 배치, 상단 진행률·필터 압축 및 필수 200/추가 복습 상태 배지(`#cpaP1ModeBadge`) 추가
- **도구 통합·안전 격리**: 보조 도구를 단일 접이식 서랍(`#cpaP1ToolsDrawer`)으로 통합, 중복 오답 등록 버튼 정리, `이 복습문제 삭제` 버튼을 기본 접힘 문항 관리(`#cpaP1DangerMenu`)로 안전 격리 및 문항 전환 시 자동 닫힘
- **모바일 동선**: `<=740px` 뷰포트에서 O/X·해설 확인·정답/헷갈림/오답 판정 버튼 하단 고정 엄지 동선 적용
- **PWA / 버전 정합성**: `index.html`·`version.json`을 `v128.1.0`으로 일치시키고 `sw.js`(`v128-1`) 오프라인 캐시에 `assets/v126~v128.{css,js}` 추가
- **불변 보존**: 기존 5회독 일정, 일일 200문제 알고리즘, `cpaPassTrackerLocalV1`, Supabase `public.user_data` 레거시 동기화 무변경

## [Phase 0 Docs] — 2026-12-04 (`1a64504`, PR #6)
- 최신 `main`(`46d397a`, `v128.0.0`) 기준 AI 인수인계·거버넌스 체계 및 Phase 0~3 로드맵 구축 (`AGENTS.md`, `AI_HANDOFF.md`, `.gitignore`, `MASTER_PLAN.md`, `PROJECT_STATE.md`, `ARCHITECTURE.md`, `SECURITY.md`, `CHANGELOG.md`)

## [v128.0.0] — 2026-12-03 (`46d397a`, `3b3d996`, `cea2aed`, `bc9da94`)
- 복습 집중 모드 및 빠른 복습 툴바 추가 (`assets/v128-app.js`, `assets/v128-app.css`)
- 반응형·접근성 폴리시 적용(기존 팔레트 및 데이터 동작 보존)
- 외부 모듈 스크립트(`v126~v128.js`)를 `index.html` 인라인 스크립트 뒤 문서 말미로 배치 (`46d397a`)
- 코드 롤백 스냅샷: `archive/pre-v126-v128-main-20261203`

## [v127.0.0] — 2026-12-03 (`dd0b215`, `1d490a7`, `d139401`)
- 비파괴·관찰 전용 스마트 복습 우선순위 비교 실험 모드 추가 (`assets/v127-shadow.js`, `assets/v127-shadow.css`)
- 기존 200문제 배정 및 5회독 일정 미변경

## [v126.0.0] — 2026-12-03 (`1f4bcd5`, `e6e6c5c`, `048d57b`)
- 열품타 일별 기록 우선 규칙 기반의 공통 읽기 전용 학습 지표 패널 통합 (`assets/v126-core.js`, `assets/v126-core.css`)

## [v125.0.1] — 2026-12-03 (`ed05a79`, PR #5)
- 열품타 캡처 플레이스홀더(`▧`)를 인라인 SVG 아이콘으로 교체, 캡처/텍스트 버튼 문구 축약 및 반응형 데스크톱 배치 정돈
- 상세 QA: `docs/v1251_pc_import_icons_qa.md`
- 코드 롤백 스냅샷: `archive/pre-v1251-main-20261203`

## [v125.0.0] — 2026-12-03 (`73c057a`, PR #4)
- 2026-12-04 활성화 기준 일일 200문제 고유 복습 목표, 추가 연습(`+50`/자유) 및 당일 재연습 분리
- 3단계 앱형 열품타 캡처 OCR 가져오기, 보수적 과목명 보정 후보, 재분석 게이트 및 로컬 저장 실패 롤백
- 상세 릴리스/QA: `docs/v125_review_ocr_release.md`
- 코드 롤백 스냅샷: `archive/pre-v125-main-20261203`

## [v124.1.0] — 2026-12-03 (`fcc8746`, `9e7c3dc`, PR #3)
- OX 입력창 가로 넘침 수정 및 읽기 전용 학습과학 분석·예측 패널 추가
- 상세 방법론/QA: `docs/v1241_science_methodology.md`
- 코드 롤백 스냅샷: `archive/pre-v1241-main-20261203`

## [v124.0.0] — 2026-12-02 (`0eb65be`)
- 복습 UX, FINAL NOTE 및 시험 직전 10분 점검 모드 배포
- 코드 롤백 스냅샷: `archive/pre-v124-main-20261202`
