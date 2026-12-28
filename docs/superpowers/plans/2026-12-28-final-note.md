# FINAL NOTE 2.0 Implementation Plan

Goal — 복습에서 교시별 압축 교재까지 연결한다.
Architecture — 정적 JS의 순수 선별 모듈과 독립 대화상자를 분리한다. 기존 유사도와 수식 표시를 재사용한다.
Tech Stack — DOM, CSS, Node test, Playwright.
Spec — ../specs/2026-12-28-final-note-design.md

## Global Constraints
합성 데이터만 사용한다. 운영 기록, 복습 일정, 클라우드, DB, 기존 10개 경로는 그대로 둔다.

## Review Focus
- 보관된 직접 선택은 압축 후에도 유지한다.
- 보충·미래 기록을 정규 이력에 섞지 않는다.
- 유사 지문의 다른 O/X를 보존한다.
- 교환 파일의 중복 ID, 수정된 원문과 저장 실패를 처리한다.
- 좁은 화면, 긴 수식, 오프라인 재실행, 출력 누락을 확인한다.

## 1. 선별과 교환
- [x] tests/final-note.test.cjs 에서 build, select, group, import 검증을 먼저 실행해 실패를 확인한다.
- [x] assets/final-note.js 에서 읽기 전용 모델, 모드별 추천, 비교와 원문 대조를 구현한다. assets/v2043-similar.js 의 비교 함수를 공유한다.
- [x] node --test tests/final-note.test.cjs 통과 후 코어를 커밋한다.

## 2. 교재
- [x] tests/final-note-browser.cjs 로 진입·저장·출력·오프라인 시나리오를 구성한다.
- [x] index.html, assets/final-note-ui.js, assets/final-note.css 로 서재, 요약 편집, 교환, 인쇄를 연결한다.
- [x] sw.js 및 version.json 을 같은 버전으로 갱신하고 브라우저·전체 Node 회귀를 확인한다.
- [x] PROJECT_STATE.md, AI_HANDOFF.md, CHANGELOG.md 에 검증 범위를 남기고 변경 파일만 커밋한 뒤 PR을 연다.
