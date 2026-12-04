# AI_HANDOFF.md — Codex ↔ Antigravity 세션 인수인계 지침

본 문서는 여러 AI 에이전트(Codex, Antigravity 등) 간 작업 연속성을 유지하고 불필요한 재탐색·토큰 낭비를 줄이기 위한 인수인계 기준서입니다.

## 1. 현재 인수인계 스냅샷
- **갱신일**: 2026-12-04
- **최종 작업 주체**: Antigravity (Orchestrator + Hydrogen)
- **운영 `main` 기준**: `de8ce44` (`v128.3.0`, PR #11 병합)
- **활성 작업 브랜치**: `feat/phase3-navigation` (`v128.4.0`, Phase 3 목적 중심 5그룹 내비게이션)
- **직전 완료 작업**:
  - PR #11 (`v128.3.0`, Phase C/D 모바일 복습 선형 UI 리팩터링) 병합 확인
  - 10개 메뉴 → 5그룹(`홈 · 복습·문제 · 공부·타이머 · 성적·분석 · 일정·설정`) 통합, 모바일 도크 1:1 동기화·문맥 하위 탭(`#cpaP3GroupTabs`)·2열 서랍·구 CSS 정리

## 2. 세션 시작 프로토콜 (Next Agent Start)
1. **3-파일 최소 로드**: `AGENTS.md` → `PROJECT_STATE.md` → `AI_HANDOFF.md` 순으로 읽습니다.
2. **상태 확인 1회**: `git status`, `git branch --show-current`, `git log -n 5 --oneline`으로 로컬 기준만 확인합니다.
3. **범위 고정**: 사용자 요청이 문서/UI/안정성 중 어디인지 확정하고, 해당 파일 외 탐색을 생략합니다.
4. **권한·환경 재검증 생략**: 이전 세션에서 확인된 GitHub 권한이나 외부 도구는 오류 발생 시에만 재점검합니다.

## 3. Codex ↔ Antigravity 간 역할 연계 및 토큰 최적화 기준
| 항목 | 표준 규칙 |
|---|---|
| **문서 역할 분담** | 불변 규칙은 `AGENTS.md`, 현재 스냅샷·이슈는 `PROJECT_STATE.md`, 세션 인계는 `AI_HANDOFF.md`, 구조는 `ARCHITECTURE.md`, 보안은 `SECURITY.md`, 로드맵은 `MASTER_PLAN.md`, 이력은 `CHANGELOG.md`에 단 한 번만 기록(중복 서술 금지) |
| **대용량 HTML 접근** | `index.html` 전체 읽기 금지. `rg -n "<id-or-symbol>" index.html` 후 필요한 30~150줄 단위만 조회 |
| **패치 범위 최소화** | 새 UI/분석 로직은 가능하면 `assets/` 외부 모듈로 분리해 `index.html` diff와 컨텍스트 부담을 축소 |
| **구버전 PR 활용법** | PR #1(`codex/v124-stability-audit`)·PR #2(`codex/v124-stability-fixes`)는 v124 기준이므로 **직접 병합 금지**. 재현 케이스·회귀 테스트 아이디어만 선별해 최신 `main` 기준으로 재검증·이식 |
| **증거 요약 전달** | 긴 터미널 로그 전문 대신 실행 명령, 통과/실패 요약, 커밋 SHA, 미검증 경계만 기록 |
| **중복 작업 방지** | 이미 머지된 기능(`v124.1~v128.0.0`)과 `docs/v1241~v1251*` 내용을 새 문서에 복사하지 않고 파일 경로로 링크 |

## 4. 세션 종료 인수인계 체크리스트 (End of Session)
작업을 마치고 PR을 제출할 때 아래 항목을 갱신합니다:
- [ ] 격리 브랜치에서 작업했으며 `main` 직접 커밋/푸시/자동 병합을 수행하지 않았는가?
- [ ] `PROJECT_STATE.md`의 최신 기준 커밋·활성 PR·미해결 사항을 업데이트했는가?
- [ ] `AI_HANDOFF.md`의 "현재 인수인계 스냅샷"과 "다음 권장 작업"을 갱신했는가?
- [ ] 릴리스/기능 변경이 포함되면 `CHANGELOG.md`를 갱신했는가?
- [ ] 미검증 영역(실제 Supabase, PC↔iPhone 동기화, iOS PWA, 실 OCR 모델)을 명시했는가?
- [ ] 보고를 **변경점 · 테스트 · PR · 미검증 사항**으로 간결히 정리했는가?

## 5. 다음 권장 작업
1. **Phase 3 PR 검토 (`feat/phase3-navigation`, `v128.4.0`)**: Chromium/WebKit 검증 및 PR 승인·병합 대기 후 iPhone Safari/PWA 실기기에서 하단 도크·문맥 하위 탭·2열 전체 메뉴 서랍 최종 확인.
2. **실환경 검증 및 PR #1·#2 검토**: 실기기·실서버 Supabase 동기화 검증 후 구버전 PR #1·#2 v124 결함 잔존 여부 점검 및 정리.
