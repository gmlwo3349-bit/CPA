# PROJECT_STATE.md — 현행 프로젝트 상태 스냅샷

기준일: 2026-12-03

## 1. 운영 기준선 (Production Baseline)
- **저장소**: `gmlwo3349-bit/CPA` (Public)
- **배포 환경**: GitHub Pages (`https://gmlwo3349-bit.github.io/CPA/`, 소스 `main /`)
- **운영 `main` HEAD**: `46d397a` (`v128.0.0`, 채널 `v128-app-ux-stable`)
- **일일 200문제 의무 복습 활성화일**: `2026-12-04` (기기 한국 로컬 날짜 기준)
- **클라우드 동기화 모드**: `existing_legacy_user_data_only` (`recordWiseMigrationEnabled: false`)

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
- **진행 중 브랜치 (Phase 0)**:
  - `docs/ai-handoff-system` (**PR #6**): 최신 `main`(`46d397a`) 기반 AI 인수인계 문서·보안 설정 및 Phase 0~3 계획 반영 (기능 변경 없음, 승인 대기)
- **승인된 후속 단계 (선행 PR 병합 후 순차 진행)**:
  - `Phase 1 — REVIEW UX & PWA`: 복습 카드 최우선화, 200문제/추가복습 구분 유지, 도구 통합·중복 정리·삭제 격리, 모바일 동선, `version.json`/`sw.js`/외부 모듈 캐시 정합성
  - `Phase 2 — PREMIUM DESIGN`: 기존 주조색 유지, 디자인 토큰·타이포·가독성·홈/통계/OCR 시각 정제 (**다크 모드는 별도 승인 전 보류**)
  - `Phase 3 — NAVIGATION`: 10개 메뉴 → 5개 목적 그룹화 검토, DOM ID/`data-tab` 보존, PC·모바일 일관성, 관련 영역 CSS 부채 점진 정리

## 3. 미해결 사항 (Known Unresolved Issues)
아래 항목은 **현행 관찰된 상태이며 Phase 0 (`docs/ai-handoff-system`) PR에서는 수정하지 않았습니다**:
1. **`version.json` 버전 불일치**: `index.html` 메타데이터는 `v128.0.0`이나 `version.json`은 `v125.0.1`에 머물러 있음 *(Phase 1 대상)*.
2. **`sw.js` 외부 자산 캐시 누락**: `sw.js`의 `assets` 세트에 `assets/v126-core.{css,js}`, `assets/v127-shadow.{css,js}`, `assets/v128-app.{css,js}`가 포함되어 있지 않아 오프라인 환경에서 v126~v128 UI/모듈이 누락될 위험이 있음 *(Phase 1 대상)*.
3. **구버전 PR #1·#2 잔존 및 v124 결함 재확인 필요**: PR #2에서 보고된 4건(구형/비활성 5회독 재예약, 저장 실패 시 FINAL NOTE 메모리 선택 불일치, 헷갈림 재학습일 분산 이동, 시험 직전 점검 수식 렌더링)의 v128 재현 여부 미확인.
4. **자동화 회귀 테스트 부재**: `main`에는 아직 `tests/` 디렉터리가 없음.
5. **실환경 미검증 경계**: 실제 Supabase 계정 로그인·RLS·충돌 해결, 실기기 PC↔iPhone 동기화, iOS Safari/PWA 설치·업데이트·스토리지 회수, 실제 Tesseract 한국어 OCR 모델 인식 정확도.

## 4. 기존 문서 인덱스 (중복 작성 금지)
- 배포·홈 화면 설치 안내: `README.txt`
- v124.1 학습과학 분석 기준·한계: `docs/v1241_science_methodology.md`
- v125.0.0 일일 200문제·YPT OCR 릴리스 QA: `docs/v125_review_ocr_release.md`
- v125.0.1 PC 캡처 UI·SVG 아이콘 패치 QA: `docs/v1251_pc_import_icons_qa.md`
