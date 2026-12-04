# CHANGELOG.md — CPA PASS TRACKER 변경 이력

세부 방법론·QA 근거는 기존 `docs/` 릴리스 문서를 참조하며, 본 문서는 `main` 기준 연대기 인덱스를 유지합니다.

## [Unreleased] — `docs/ai-handoff-system`
- **Docs / Security**: 최신 `main`(`46d397a`, `v128.0.0`) 기준 AI 인수인계·거버넌스 체계 구축 (`AGENTS.md`, `AI_HANDOFF.md`, `.gitignore`, `MASTER_PLAN.md`, `PROJECT_STATE.md`, `ARCHITECTURE.md`, `SECURITY.md`, `CHANGELOG.md`)
- **Non-functional**: 앱 기능·데이터·`version.json`·`sw.js` 무변경 (관측된 불일치는 `PROJECT_STATE.md` 미해결 사항에 기록)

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
