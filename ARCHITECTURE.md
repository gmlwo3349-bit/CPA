# ARCHITECTURE.md — CPA PASS TRACKER 시스템 구조

본 문서는 현행 `main` (`v128.0.0`, `46d397a`)의 코드 구조와 데이터 경계를 요약합니다. 개별 릴리스의 상세 수식·QA 기록은 `docs/v1241~v1251*`를 참조합니다.

## 1. 런타임 및 파일 구성
GitHub Pages 정적 호스팅 앱이며 별도 빌드 도구를 두지 않습니다(리팩터링만을 위한 번들러 도입 금지).

| 경로 | 역할 | 변경 성격 |
|---|---|---|
| `index.html` | 핵심 SPA 본체(10개 탭, 61개 `<style>`, 59개 인라인 `<script>`, 약 1.4MB) | 데이터/핵심 로직 포함 — 최소 범위 수정 |
| `assets/v126-core.{css,js}` | 공통 비파괴 학습·복습 지표 집계(열품타 일별 우선, 중복 합산 방지) | Read-only 모듈 |
| `assets/v127-shadow.{css,js}` | 스마트 복습 우선순위 비교 실험(기존 200문제 목록/일정 미변경) | Observational-only 모듈 |
| `assets/v128-app.{css,js}` | 복습 카드 최우선 UX, 집중 모드 툴바(`#cpaV128Toolbar`), 보조 도구 서랍(`#cpaP1ToolsDrawer`), 삭제 안전 격리(`#cpaP1DangerMenu`), 모바일 하단 동선 | UI/Interaction-only 모듈 |
| `sw.js` | 네트워크 우선 앱 셸, `assets/v126~v128.{css,js}` 오프라인 캐시(`v128-1`), `version.json` no-store, 공식 공고 Web Push | PWA 네트워크 경계 |
| `version.json` | 릴리스 버전(`v128.1.0`)/요약/동기화 플래그 메타데이터 | 릴리스 디스크립터 |
| `manifest*.webmanifest`, `icon*`, `apple-touch-icon*`, `favicon*` | PWA 매니페스트 및 아이콘 자산 | 정적 자산 |

- **스크립트 로드 불변 조건**: `assets/v126~v128.js`는 반드시 `index.html`의 모든 인라인 `<script>`가 끝난 뒤 문서 말미에서 `defer`로 로드됩니다(`46d397a`).

## 2. 화면(탭) 구조
- 상단 내비게이션 `#tabs` 기준 10개 탭: `dashboard`(홈), `daily`(공부 기록/YPT OCR), `timer`(타이머), `mistakes`(오답·복습/FINAL NOTE/시험 직전 점검), `aiQuestions`(문제은행), `yptTotal`(누적시간), `scores`(성적), `analytics`(통계·분석), `calendar`(캘린더), `books`(설정). 추가 내부 섹션 `planning` 존재.
- 모바일(`<=740px`)은 하단 플로팅 바 `.mobile-quick-nav`로 주요 탭을 전환합니다.

## 3. 데이터 흐름 및 불변 경계
1. **로컬 영속화**:
   - `localStorage` 키 `cpaPassTrackerLocalV1`에 일반 JSON 또는 길이·해시 포함 v85 압축 문자열을 저장합니다.
   - 저장 시 정규화 → 복구 훅 → 직렬화·쓰기 → 재읽기 검증 → 동기화 예약 → UI 갱신 순으로 진행하며, 손상 압축 감지 시 후속 쓰기를 차단합니다.
   - IndexedDB 기기 복구 백업 및 전체 JSON 내보내기/가져오기 경로를 유지합니다.
2. **클라우드 동기화 (Supabase)**:
   - 로그인 사용자의 `public.user_data` (`payload`, `updated_at`) 레거시 경로만 사용합니다(`recordWiseMigrationEnabled = false`).
   - `cloudSafetyFetch` / `cloudSafetyResolve`가 리비전 비교·충돌 감지를 수행하며, 충돌 시 자동 덮어쓰기를 중단하고 사용자 승인 후 반영합니다.
   - 타이머 세부 결과는 기기별 저장(CSV 별도 백업)으로 클라우드 학습 기록과 분리됩니다.
3. **복습 스케줄링 경계**:
   - 정규 5회독(`v72`): 시작일 기준 1·4·8·14·21일 계획, 서로 다른 날짜의 정규 회독만 카운트.
   - 일일 200문제 목표(`v125`, 2026-12-04 활성화): 정규 예정 문항 우선 + 부족분은 최근 미노출 보충 문항으로 채움.
   - 추가 연습(`practice-v80`), 당일 재연습, 집중 복습(`cpaV101FocusPanel`), 시험 직전 10분 점검(`cpaV124ExamPanel`), shadow 비교(`cpaV127Shadow`), 집중 모드(`cpaV128Focus`)는 정규 5회독 횟수·다음 복습일을 변경하지 않습니다.
4. **서비스 워커 경계 (`sw.js`)**:
   - 동일 출처 GET 요청만 가로채며 Supabase 등 외부 API 요청은 건드리지 않습니다.
   - `version.json`은 항상 `cache: 'no-store'`로 조회합니다.

## 4. 알려진 구조적 부채 (향후 개선 대상)
- `index.html` 내 `<style>` 블록 61개(`353KB`) 및 `!important` 831회 누적, 네이비/세이지-그린 스타일 혼재 *(Phase 2~3 대상)*.
- `#tabs` 내 인라인 base64 PNG 포함으로 초기 HTML 용량 증가 *(Phase 3 대상)*.
