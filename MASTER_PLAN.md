# MASTER_PLAN.md — CPA PASS TRACKER Phase별 개선 계획

## 1. 기본 원칙 및 실행 규칙
- **무손실 불변**: 기존 학습 데이터, `cpaPassTrackerLocalV1`, Supabase 레거시 동기화, 백업, 5회독 및 일일 200문제 복습 정책, 기존 주조색·DOM ID·`data-tab` 계약을 보존합니다.
- **Phase별 격리 실행**: Phase별 독립 브랜치 및 단일 PR로 진행하며, **사용자 승인·병합 완료 후** 다음 Phase를 시작합니다.
- **점진적 개선**: 기존 코드·컴포넌트를 재사용하고 무관한 리팩터링·불필요한 빌드 도구 도입을 금지합니다.

## 2. Phase별 로드맵

### Phase 0 — AI HANDOFF *(진행 중 · `docs/ai-handoff-system`, PR #6)*
- `AGENTS.md`, `AI_HANDOFF.md`, `.gitignore` 구축
- 기존 문서(`README.txt`, `docs/v1241~v1251*`) 재사용 및 `MASTER_PLAN.md`·`PROJECT_STATE.md`에 향후 개선 계획 기록
- 구버전 PR #1·#2 직접 병합 금지
- 기능 변경 없는 문서·보안 설정 중심 독립 PR 제출

### Phase 1 — REVIEW UX & PWA *(Phase 0 병합 후 착수)*
- 복습 문제 카드(`#reviewCard`)를 첫 화면 핵심 영역에 배치
- 오늘 필수 200문제 진행률과 추가 복습(`practice-v80`) 구분 유지
- 보조 도구(시험 직전 점검·집중 복습·v127 비교·30일 미리보기·목표량/우선순위 설정) 통합 및 중복 버튼 정리
- O/X·해설·판정 버튼의 모바일 동선 최적화
- 삭제 버튼(`cpaV42DeleteActiveReview`) 안전 격리
- `version.json`·`sw.js`·외부 모듈(`assets/v126~v128.*`) 캐시 정합성 검증 및 개선
- 기존 복습 알고리즘과 5회독 일정 변경 금지

### Phase 2 — PREMIUM DESIGN *(Phase 1 병합 후 착수)*
- 기존 주조색 유지
- 앱 수준의 디자인 토큰·타이포그래피·여백·카드·버튼 통일
- 수식·지문·해설 가독성 개선
- 홈 대시보드(`#dashboard`) 행동 중심 재배치
- 통계·분석(`#analytics`) 정보 위계 및 동기화 상태 표시 개선
- 열품타 OCR 등록 화면의 시각적 완성도 유지 및 개선
- **다크 모드는 별도 승인 전 보류**

### Phase 3 — NAVIGATION *(Phase 2 병합 후 착수)*
- 10개 메뉴의 목적 중심 5개 그룹화 검토
- 기존 DOM ID·`data-tab`·기능 접근성 보존
- PC와 모바일 메뉴 구조 일관성 확보
- CSS 부채는 관련 영역에서만 점진적으로 정리

## 3. 공통 검증 기준 (VALIDATION)
- 테스트는 실제 사용자 데이터 대신 합성(synthetic) fixture만 사용
- Chromium / WebKit 기준 PC·모바일 및 `1440 · 1024 · 430 · 390 · 320px` 뷰포트 검증
- 기존 기능 회귀, 오프라인 캐시, 복습 집계 및 저장 호환성 검증
- 개선 전후 화면·클릭 수·스크롤 거리·로딩 성능 비교 수치 보고
- 미검증 항목(iPhone 실기기, 운영 Supabase 로그인·PC↔iPhone 동기화) 별도 명시
- 운영 `main` 배포 전 사용자 JSON 백업 및 코드 롤백 기준 확인
