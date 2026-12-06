# AI_HANDOFF.md — Codex ↔ Antigravity 세션 인수인계 지침

본 문서는 여러 AI 에이전트(Codex, Antigravity 등) 간 작업 연속성을 유지하고 불필요한 재탐색·토큰 낭비를 줄이기 위한 인수인계 기준서입니다.

## 1. 현재 인수인계 스냅샷
- **갱신일**: 2026-12-06
- **최종 작업 주체**: Antigravity
- **개편 전 기준**: `main` `v128.7.8` (`10c0168`, PR #32 병합)
- **동기화 핫픽스**: 서버 payload에 실제로 저장된 필드로 완료와 서버 백업 가능 여부를 판정합니다. 합성 회귀 테스트는 `node --test tests/supabase-acknowledgment.test.cjs`로 실행합니다.
- **이번 변경 브랜치**: `ui/precision-editorial-v128-8-0` (`v128.8.0`, Precision Editorial UI 정교화 및 홈 7일 듀얼 차트)
- **직전 완료 작업**:
  - PR #14 (`v128.6.0`, S1 디자인 토큰 및 복습 화면 재설계) 병합 확인
  - 공통 일일 고유 복습 통계 `v125DailyStats()` 도입으로 홈 대시보드·복습 화면 불일치(76 vs 211) 해소, 의무 200·정규·보충·추가·반복 제외 분리 표시 및 200 초과 상태 `+50` 추가 대기열 버그 수정

## 2. 세션 시작 프로토콜 (Next Agent Start)
- 전체 복원은 교체 대상의 원본을 임시 저널에 검증 저장합니다. 작업이 중단되면 저널을 사용해 원복하며, 학습 기록 키와 v85 포맷을 유지합니다.
1. **3-파일 최소 로드**: `AGENTS.md` → `PROJECT_STATE.md` → `AI_HANDOFF.md` 순으로 읽습니다.
2. **상태 확인 1회**: `git status`, `git branch --show-current`, `git log -n 5 --oneline`으로 로컬 기준만 확인합니다.
3. **범위 고정**: 사용자 요청이 문서/UI/안정성 중 어디인지 확정하고, 해당 파일 외 탐색을 생략합니다.
4. **권한·환경 재검증 생략**: 이전 세션에서 확인된 GitHub 권한이나 외부 도구는 오류 발생 시에만 재점검합니다.

## 3. Codex ↔ Antigravity 간 역할 연계 및 토큰 최적화 기준
- 열품타 캡처 중복과 수기 기록 보존은 `node --test tests/sync-ocr-dedup.test.cjs`로 검증합니다.
| 항목 | 표준 규칙 |
|---|---|
| **문서 역할 분담** | 불변 규칙은 `AGENTS.md`, 현재 스냅샷·이슈는 `PROJECT_STATE.md`, 세션 인계는 `AI_HANDOFF.md`, 구조는 `ARCHITECTURE.md`, 보안은 `SECURITY.md`, 로드맵은 `MASTER_PLAN.md`, 이력은 `CHANGELOG.md`에 단 한 번만 기록(중복 서술 금지) |
| **대용량 HTML 접근** | `index.html` 전체 읽기 금지. `rg -n "<id-or-symbol>" index.html` 후 필요한 30~150줄 단위만 조회 |
| **패치 범위 최소화** | 새 UI/분석 로직은 가능하면 `assets/` 외부 모듈로 분리해 `index.html` diff와 컨텍스트 부담을 축소 |
| **구버전 PR 활용법** | PR #1(`codex/v124-stability-audit`)·PR #2(`codex/v124-stability-fixes`)는 v124 기준이므로 **직접 병합 금지**. 재현 케이스·회귀 테스트 아이디어만 선별해 최신 `main` 기준으로 재검증·이식 |
| **증거 요약 전달** | 긴 터미널 로그 전문 대신 실행 명령, 통과/실패 요약, 커밋 SHA, 미검증 경계만 기록 |
| **중복 작업 방지** | 이미 머지된 기능(`v124.1~v128.0.0`)과 `docs/v1241~v1251*` 내용을 새 문서에 복사하지 않고 파일 경로로 링크 |

## 4. 세션 종료 인수인계 체크리스트 (End of Session)
- 다중 탭 저장의 잠금 전환·오래된 탭·용량 오류 회귀 검증은 `node --test tests/tab-safe-storage.test.cjs`로 실행합니다.
작업을 마치고 PR을 제출할 때 아래 항목을 갱신합니다:
- [ ] 격리 브랜치에서 작업했으며 `main` 직접 커밋/푸시/자동 병합을 수행하지 않았는가?
- [ ] `PROJECT_STATE.md`의 최신 기준 커밋·활성 PR·미해결 사항을 업데이트했는가?
- [ ] `AI_HANDOFF.md`의 "현재 인수인계 스냅샷"과 "다음 권장 작업"을 갱신했는가?
- [ ] 릴리스/기능 변경이 포함되면 `CHANGELOG.md`를 갱신했는가?
- [ ] 미검증 영역(실제 Supabase, PC↔iPhone 동기화, iOS PWA, 실 OCR 모델)을 명시했는가?
- [ ] 보고를 **변경점 · 테스트 · PR · 미검증 사항**으로 간결히 정리했는가?

## 5. 다음 권장 작업
- 집중 연습과 정규 복습의 집계 경계는 `node --test tests/focus-practice-due.test.cjs`로 확인합니다.
1. **`fix/review-daily-stats-sync` (`v128.6.1`) PR 검토·병합**: 홈·복습 집계 일치 및 `+50`/자유 추가 복습 검증 확인·병합 후 iPhone Safari/PWA 및 실 Supabase 동기화 확인. 승인 시 S2(오답 등록 `#mistakeEditor`) 진행.
- OCR 다운로드 실패 복구와 시간 검증은 `node --test tests/ocr-input-retry.test.cjs`로 확인합니다.
2. **실환경 검증 및 PR #1·#2 검토**: 실기기·실서버 Supabase 동기화 검증 후 구버전 PR #1·#2 v124 결함 잔존 여부 점검 및 정리.

## 6. 최신 A안 인수인계 (2026-12-06)
- 운영 main 기준 `5581908`, PR #34~#38 병합. 최신 push CI 성공.
- 검토 대상 브랜치 `fix/ypt-stale-ocr-reset`: 비동기 OCR 초기화/이미지 교체 경쟁 조건 수정. 기존 기록 저장, Supabase, 복습 알고리즘 변경 없음. PR 검증 및 사용자 승인 전 병합 금지.
- 다음: PR의 합성 테스트 결과 확인 → 사용자 승인 → 실기기에서 초기화·재선택 및 원본 시간 대조 검증. 실제 인식률은 표본 없이 주장하지 않는다.

- A안 5단계 병합 완료(`8f866fa`). 현재 6단계 `fix/ypt-ambiguous-row-guard` 검토 대상: 모호한 행을 보수적으로 배제하며 파서·후보 점수·숫자 영역의 판정 기준을 정합화한다. CI 결과 확인 및 사용자 승인 후 병합. 다음 단계는 실제 캡처 원본과 사용자 확인값을 사용한 품질 측정(개인정보·실사용 데이터는 커밋하지 않음).

- A안 6단계 PR #40 병합 확인 (`35a8e03`, PR CI 84건 통과). 7단계 `feat/ypt-session-quality`: 확인한 OCR 비교를 선택 날짜별로 브라우저 메모리에만 누적, 과목 수 가중 일치율·평균 절대 오차 및 누락/불일치/추가 후보를 집계. 같은 날짜는 교체. 저장·동기화 없음. 실제 캡처 표본 미확보로 실측 및 브라우저 검증은 별도 필요.
