# AI_HANDOFF.md — Codex ↔ Antigravity 세션 인수인계 지침

## V209.0.0 학습 품질 및 용량 점검 (PR 후보)

PR #121의 f33fdca 후속 작업입니다. PostgREST 마지막 시뮬레이션은 테스트 VM 내부의 Math를 한 번 바인딩해 문자별 전역 조회를 줄였습니다. 실제 지문 계산과 동기화 경로는 유지했습니다. 모의 백업 조회는 요청한 두 필드만 반환합니다. Windows 고정 해시 대상 3개 파일은 LF를 유지하고, WebKit 기기 기록 테스트는 문항이 보인 뒤 읽기 시간을 잽니다.

하루 325문항, 기기 전환 4회, 재실행 10회에서 전체 조회 4회, 리비전 확인 90회, 묶음 업데이트 57회입니다. 전체 조회당 5.52 MiB를 가정하면 응답 본문은 30일 약 662.62 MiB입니다. 같은 크기의 일일 백업 30개는 원본 JSON 기준 165.6 MiB입니다. [Supabase 무료 요금제](https://supabase.com/pricing)의 DB 500 MB와 파일 저장소 1 GB는 별도이며 백업 테이블은 DB에 속합니다. Egress 5 GB에는 다른 서비스 사용량도 고려해야 합니다. 실제 DB 크기와 총전송량은 이 추정만으로 알 수 없습니다. 백업 삭제나 보존 기간 변경은 하지 않았습니다.

74bb238 기준. 실전 연습에서 최근 7일 반복 오답 추천, 14일 이상 지연 인출, 신규 대기시간, 정답·확신도·기록 불일치를 읽기 전용으로 확인합니다. 동일 일자 중복 기록은 판정에서 제외합니다. 정답 불일치와 해설 누락은 자동 수정하지 않습니다. 신규 데이터·클라우드 요청을 추가하지 않고 원본 JSON 및 기기 키의 바이트 수와 전체 조회·일일 사본 가정치를 표시합니다. 회차 저장 실패 시 결과 JSON을 직접 저장할 수 있으며 기존 연습 기록과 검토 자료의 별도 백업을 제공합니다. 기존 CAMO 300/350, 5회독, 중요 예외, 마감, Supabase 402 및 전송량 보호, 백업 복원 유지. 공식 조문 검증·운영 Supabase 사용량·실기기 검증 별도.

## V208.1.0 핵심어별 백지복습 (PR 후보)

main 5ba6bbf에서 분기했습니다. CPA208:run: 회차의 details[].recall에 문항 버전과 핵심어별 평가를 저장합니다. progress는 최신순으로 읽어 성공/평가 횟수, 실패 횟수와 최근 결과를 계산합니다. 부분은 성공률 분모에만 포함하고 미평가는 집계하지 않습니다. 재시험은 미달 빈칸만 시간 제한 없이 다시 냅니다. 수식만 있거나 안전한 후보가 부족하면 출제에서 제외합니다. tests/practice208-browser.cjs는 서버 차단 후 재시험·출력·원본 보존을 검사합니다. 실물 iPhone과 운영 Supabase는 미검증입니다.

## V208.0.0 모의고사와 백지복습 (PR 후보)

main 4039b71에서 분기했습니다. assets/practice208.js는 FINAL NOTE의 study·range·group을 재사용합니다. practice208-ui.js는 CPA208:run: 및 CPA208:reviewed 로컬 키만 사용합니다. 검토한 자료도 원문 기준이 바뀌면 제외합니다. 정규 복습·CAMO·Supabase 쓰기 경로를 호출하지 않습니다. 선택 필드 practiceKeywords는 기존 문항 편집기를 통해 저장합니다. tests/practice208-browser.cjs는 합성 오프라인 테스트이며 CPA_NOTE_PDF 경로를 지정하면 Chromium PDF 12개를 생성합니다. 실기기 iPhone과 운영 Supabase는 미검증입니다.

## V207.2.0 하루 시작과 시험용 확정본 (PR 후보)

PR #117 병합본 672cd47에서 분기했습니다. assets/final-note.js의 study는 기존 교재 편집과 별도로 정규·보충·마감 기록을 투영합니다. 일별 보충 횟수를 순서로 복원하지 않습니다. 경량 JSON은 최근 5개 기록 단위이며 누적 통계는 기간과 무관합니다. 최근 N일은 오늘 포함, 전날은 어제 하루입니다. 기간 지정 시 하루 시작은 기간 안의 기록으로 오답·신규·헷갈림을 판정하고 FINAL NOTE는 기존 선택 옵션을 다시 적용합니다. 두 화면 모두 분량 제한을 유지합니다. PR #118 합성 3문항 A4 Chromium PDF에서 공백 제외 전체 4,703자·6쪽, 압축 2,343자·5쪽, 암기 264자·4쪽을 확인했습니다. Chromium·WebKit에서 JSON 대상 ID를 대조했습니다. 분석 JSON은 교재 가져오기 대상에서 제외합니다.

합성 검증에서 Git LF 사본 Node 491개, Chromium·WebKit 교재 및 오프라인 검사, Chromium PWA 19건이 통과했습니다. Windows CRLF 체크아웃에서 고정 해시 2건이 달라져 LF로 검증했습니다. PDF 5건 25쪽의 텍스트 경계를 검사했습니다. 실기기 iPhone과 운영 Supabase는 확인하지 않았습니다.

## V207.1.0 하루 시작 (PR 후보)

main 4670044에서 분기한 feat/v207-day-start. assets/final-note.js의 morning은 정규·구형·보충 이력과 보충 wrongAttempts, 일자별 마감 및 구형 마감의 first/retry를 확인합니다. 등록은 createdAt 우선이며 유효한 등록일이 없으면 camoRegisteredAt을 기기 날짜로 환산합니다. 현재 남아 있는 지문만 표시하고 스케줄과 클라우드에는 쓰지 않습니다.

합성 검증에서 Node 487개, Chromium·WebKit의 tests/final-note-browser.cjs와 Chromium PWA 19개 시나리오가 통과했습니다. 실기기 iPhone, 운영 계정과 배포는 확인하지 않았습니다.

## V207.0.0 FINAL NOTE 과목별 단권화 (PR 후보)

기준 main 5cebccd, 브랜치 feat/v207-final-note. assets/final-note.js는 읽기 전용 선별·그룹화·교환 검증, assets/final-note-ui.js는 서재·편집·인쇄를 담당합니다. v2043 유사도와 기존 MathML 표시를 재사용합니다. IndexedDB CPA_FINAL_BOOK_V1의 books 저장소에서 리비전 비교 후 한 트랜잭션으로 교체합니다. 교재 창에서 복습 단축키 전파를 차단합니다.

- 교환 파일 cpa-final-book-v1은 기존 v122 내보내기와 별도입니다. items의 id와 basis를 보존하고 concept, summary, cue, pin만 편집합니다. 원문과 메모가 포함되니 개인 파일로 관리하세요. 중복·불일치가 있으면 전체 적용을 중단합니다.
- 합성 검증에서 node --test tests/*.test.cjs 485개, node tests/final-note-browser.cjs Chromium·WebKit, node tests/pwa-browser-smoke.cjs 19개가 통과했습니다. 기존 모바일 테스트는 두 엔진의 320·390·430·1024·1440px에서 확인했습니다.
- 복습 일정과 학습 저장 경로 변경 없음. 실제 백업, 운영 Supabase, 실기기 iPhone, 배포는 검증 범위에 포함하지 않았습니다.

## V206.0.4 보안 안정화 패치 (PR 후보)

- 브랜치 `fix/v206-0-4-security-hardening` (`origin/main` `052ce08`, V206.0.3 병합본 기준).
- D1: `renderScores`/`renderLogs`/`renderYptTotal`/차트/목표 설정 출력 이스케이프 및 `data-delete-*` 이벤트 위임 전환(동적 인라인 `onclick` 제거).
- D2·D5: `clearCloudAuthSession()`·`teardownCloudChannel()` 추가, `onAuthStateChange`의 `SIGNED_OUT`/계정 전환 정리 및 `stModule` 채널 해제(로컬 학습 기록 무삭제).
- D3: `isForbiddenSupabaseSecretKey()`로 `sb_secret_` 및 `service_role` JWT 저장·전송 전 거부(비밀값 비출력, `anon`/`sb_publishable_` 호환).
- D4: `#importFile`을 40 MB 제한 + `cpaV64PreviewRestore`(`cpaV19CommitRestore`) 안전 복원 경로로 통합.
- D6: 숨김 탭 재시도 만료 시 `cpaV34RetryDeferred` 상태 표시 및 복귀 즉시 재시도; `#cpaV34RetryNow` 강제 전체 확인 유지.
- 검증: `node --test tests/v20604-security-hardening.test.cjs` 및 전체 CI. 운영 DB RLS·실기기 iPhone PWA 미검증, 병합·배포는 소유자 승인 대기.

## V206.0.3 PostgREST 전송량 근본 최적화 (PR #114 병합 완료)

- 브랜치 `perf/v206-0-3-postgrest-egress` (`origin/main` `2c855a0`, PR #113 병합본 기준). PR #113(`v206.0.2`, 402 일시 중지) 위에 중복 작업 없이 PostgREST 최적화만 독립 적용했습니다.
- `pushCloudState()` `UPDATE` 응답을 `.select("user_id,updated_at")`로 축소(~96B)하고 `expectedRevision` 기준 낙관적 동시성·`user_id` 일치·`updated_at` 증가 검증을 유지합니다.
- `cloudSafetyFetch()`는 5분 TTL 만료를 제거하고 메모리/IndexedDB baseline(`cpaV28LoadBase`)/무변경 로컬 `state`와 서버 `SELECT updated_at`을 우선 비교합니다. `cpaV28AutoCheck(force, fullFetch)`로 쿨다운 우회와 강제 전체 조회를 분리했습니다.
- 일일 자동 백업(`snapshot('auto')`), 스톱워치 완료 증분 커서, 캘린더 120초 쿨다운, 문제풀이 타이머 무변경 2차 조회 생략, 공고 시작 중복 조회 제거를 적용했습니다.
- 회귀 테스트: `node --test tests/postgrest-egress-optimization.test.cjs tests/supabase-egress.test.cjs tests/supabase-acknowledgment.test.cjs`. 분석 문서: `docs/V206_POSTGREST_EGRESS_ANALYSIS.md`. 운영 DB/DDL 변경·PR 병합·배포는 소유자 승인 대기.

## V206.0.2 서버 사용 제한 대응 (PR #113 병합 완료)

- Supabase REST 402 응답 시 해당 클라이언트의 자동 동기화와 타이머 조회를 15분간 보류한다. 기기 기록 백업 안내와 수동 재확인을 제공한다.
- 타이머 조회 실패 시에도 조회 간격을 유지한다. 로컬 학습 저장, 동기화 충돌 보호, CAMO 규칙과 DB 스키마는 유지한다.
- 한도 복구와 실사용 전송량은 별도 확인이 필요하다. 서버 타이머의 오프라인 동작은 지원하지 않는다.

## V206.0.1 클라우드 동기화 전송량 절감 (PR 후보)

기기 기록은 즉시 저장합니다. 직전 서버 확인본의 JSON 길이가 524,288자 이상이면 자동 업로드를 마지막 변경 후 20초 또는 첫 변경 후 60초 중 빠른 시점에 시도합니다. 백그라운드 전환 시 즉시 전송을 시도하나 완료가 보장되지 않습니다. 다른 기기로 옮기기 전에 ‘클라우드 지금 저장’으로 완료를 확인하세요.

같은 사용자와 클라이언트에서 5분 이내 서버 확인본 한 건만 메모리에 둡니다. 자동 조회 시 updated_at 일치를 확인하고 변경·만료·수동 확인·충돌 시 전체 조회합니다. 모든 쓰기는 기존 updated_at 조건과 응답 payload 검증을 유지합니다. 외부 쓰기도 반드시 updated_at을 갱신해야 합니다. 기기 저장 형식, 복습 배정, 백업 및 복원, DB, RLS는 그대로입니다.

합성 회귀는 tests/supabase-egress.test.cjs와 tests/supabase-acknowledgment.test.cjs에서 확인합니다. 실기기 전환·운영 전송량·조직 사용 제한 해소는 별도 확인 대상입니다.

## V206.0.0 균형 복습 (PR 후보)

1828449 기준. 2026-12-27부터 첫 정규 복습은 등록 다음 날까지 후보가 됩니다. 기존 저장 일정은 일괄 변경하지 않습니다. 새 등록의 분산 지연을 없앴습니다. 새 기기별 설정 CPA_V206_PRIORITY_MODE는 균형 복습으로 시작하며 취약 개념·예정일 정렬도 선택할 수 있습니다. 기존 설정 키는 보존합니다.

기본 300개 중 첫 복습 60개(전날 등록분 최대 40개 우선), 일반·유지 40개를 확보하고 재학습을 채웁니다. 재학습 내에서는 이틀 이상 지연된 지문을 먼저 처리합니다. 남는 자리는 첫 복습 100개까지 우선 배정한 뒤 다른 기한 도래 지문으로 돌립니다. 그룹별 누적 배정량과 오늘의 정규 완료 기록으로 매 답변 후 순서를 재계산합니다. 예정일 경과 수를 별도 표시합니다. 배정은 완료 보장이 아닙니다.

선택 추가 50개, 자유 연습, 5회독 보관, 중요 지문 유지, CAMO 마감과 Supabase 계약은 유지합니다. 합성 검증은 node --test tests/review-coverage.test.cjs 로 실행합니다. 실기기, 실계정 동기화, 시험 성과 개선은 별도 검증 대상입니다.

## V205.0.1 활성화 및 붙여넣기 핫픽스 (PR 후보)

922a3b6 기준. 복습 정책 시작일을 2026-12-22로 앞당깁니다. 기존 일자별 이력·저장 계약·Supabase 불변. 빈 지문·해설의 공백 및 남은 O/X 선택값은 붙여넣기를 막지 않습니다. 작성 중인 문항은 유효한 입력 확인 후 명시적 동의로 교체하고, 수정 중에는 기존 오답을 보호합니다. 입력 초기화는 과목·단원·교재를 유지하며 미저장 입력만 지웁니다. HTML·version.json·SW 캐시는 v205.0.1로 정합화합니다. 실기기 및 운영 계정은 별도 검증 대상입니다.

## V205.0.0 첫 복습과 5회독 전부 정답 (PR 후보)

2026-12-23부터 기본 목표 300개, 선택 추가 50개까지 적용합니다. 12월 4일과 9일부터 적용했던 200개와 250개는 이전 날짜에 유지됩니다. 취약 개념 우선에서는 재학습을 먼저 배정하고, 오늘 이미 마친 첫 정규 복습을 빼고 하루 80개까지 우선 배정합니다. 첫 복습은 등록 후 3일 내에 후보가 되며 7일 이상 대기한 기한 도래 지문을 보호합니다. 예정일 우선은 명시적 정렬 선택입니다. 수동 자유 연습과 마감은 별도입니다. 배정은 처리 보장이 아닙니다.

오답노트의 ‘5회독 전부 정답’에 서로 다른 날 정규 5회 이상을 마치고 과거 정규·보충·마감 이력이 모두 정답으로 확인된 지문을 모읍니다. 횟수가 맞지 않거나 헷갈림이 있으면 계속 출제합니다. ‘계속 복습’ 선택은 같은 목록을 유지하고 기존 일정으로 다시 출제하며 전용 필터도 제공합니다. 선택 시에만 문항에 keepInReview=true를 저장하고 해제 시 해당 속성을 제거합니다. FINAL NOTE, 원본 일정, 정규 회독수와 마감 이력은 그대로 둡니다. 별도 데이터 이전은 없습니다.

기준 c4bb935. assets/review-coverage.js에서 보관 판정, 첫 복습 기한과 정렬을 함께 계산합니다. 로컬 합성 검증은 node --test tests/*.test.cjs로 실행합니다. tests/review-coverage-browser.cjs는 모바일 브라우저 테스트에 포함되며, 8765 포트에서 별도로 실행할 수도 있습니다. iPhone PWA와 실계정 동기화는 미검증입니다. 운영 반영은 병합 승인 후 진행합니다.

## V201.6.3 미사용 오답 원인 분류 제거 (PR 후보)

수동 원인 선택, 목록의 빠른 원인 편집, 해설 원인 라벨, 원인별 분포 및 원인×단원 패널과 해당 계산/이벤트를 제거합니다. 기존 `mistakeCause`와 `category`는 삭제·일괄 수정하지 않으며 일반 편집의 필드 매핑에서도 제외합니다. 신규 오답은 호환용 빈 원인 값을 사용하고 이전 임시저장의 원인 입력만 무시합니다. 정오답 이력 기반 취약단원 정밀 분석(최근 30일), 단원 추천, 구체적인 틀린 이유·함정·해설·메모 및 기존 CAMO·250·5회독·마감·저장·동기화 계약은 유지합니다. v201.6.3 메타데이터/캐시 동기화. 합성 정적/격리 검증 후 PR CI 및 실제 기기는 별도 확인합니다.

## V201.6.2 수동 중요도 편향 제거 (PR 후보)

사용자 승인에 따라 수동 중요도 입력과 집중 복습의 중요도 상 필터를 제거했습니다. 기존 `importance` 필드는 삭제하거나 일괄 수정하지 않으며, 신규 오답은 호환용 중 값을 저장합니다. 기존 오답 편집 시 중요도를 덮어쓰지 않습니다. 정규/보충 대기열의 우선도, 홈·단원 추천, 집중 복습, V36 및 V201.3 대기열 미러, V127 읽기 전용 비교에서 수동 중요도 효과를 중립화했습니다. 복습 관측은 과거 중요도별 읽기 전용 분류로 유지합니다. 기존 CAMO 산식, 250문항·5회독·당일 마감, 기존 예정일/학습 이력/저장 키와 Supabase 동기화 계약은 유지합니다. 버전·SW 캐시는 v201.6.2입니다.

합성 280문항에서 중요도만 변경한 반례, 250개 선정 및 점수/순서 동등성, 운영 대기열과 미러 일치, 메타데이터 보존을 `tests/review-importance-neutral.test.cjs`로 검증합니다. 사전 격리 JS 단언 48개 통과. 전체 Node/브라우저 CI, 실제 iPhone/PWA 및 운영 동기화는 아직 미검증입니다. 병합·배포는 별도 승인 대상입니다.

## V201.6.1 분석 화면 UI 정리

딥 네이비 공통 토큰과 번호형 아코디언을 재사용합니다. 상세 카드 01~05, 복습 현황 내부, 연구·검증 구획을 정리했습니다. 집계·계측·CAMO·250·5회독·마감·예정일·중요도·Supabase는 변경하지 않습니다.

## V201.6.0 복습 관측 (배포 전 후보)

통계의 복습 현황에서 도달률·최초 기한/현재 예정일 적체·장기 미복습을 읽기 전용 집계합니다. 복습 및 마감 시간은 계정별 기기 로컬에만 별도 계측하고 누락·충돌을 표시합니다. CAMO·250·5회독·중요도·예정일·학습 이력 및 Supabase 동기화는 변경하지 않습니다. 구현 브랜치 후보이며 병합·배포하지 않았습니다. 오늘 집계는 부분일로 표시하며, P75에는 종료된 완전 계측일만 반영합니다. 과거 OX 선택값에서 정답 공개 순서를 추론하지 않습니다.

## V201.5.2 브랜드 표시 수정

사이드바와 모바일 전체 메뉴에서 v42 아이콘을 사용합니다. 탭 제목은 CPA PASS TRACKER로 고정하고 내부 버전과 캐시는 v201.5.1로 유지합니다.

## V201.5.1 브랜드 아이콘 교체 (PR 후보)

승인된 원본 SVG/PNG를 사용하여 PWA 일반·Maskable, Apple Touch Icon 및 파비콘을 교체합니다. v42 자산 경로 및 서비스워커 캐시를 갱신하며 이전 v41 파일은 보존합니다. 학습 기능·저장·동기화·복습 정책은 변경하지 않습니다. 실제 iPhone 홈 화면 아이콘 갱신은 별도 확인이 필요합니다.

## V201.5.0 학습분석 통합과 실전 시험 전략 (개발 중)

PR #97 보완분은 홈·분석에서 `cpaStudySnapshot`을 공유합니다. 기존 `yptRecordedMonths`·`yptMonthSum` 합계에서 시작일 이전·귀속 불명, 월별·일별 중복, 동일 기록 중복, 기타 제외액을 구분합니다. 과목별 조회는 실제 `logs`만 사용하며 목표 대입 후에도 다른 과목의 과락을 확인합니다. 관련 합성 회귀 18개와 Chromium 화면 4개가 통과했습니다. 사용자 백업이 없어 운영 데이터 대사는 미검증입니다.

독립 브랜치 `feature/v201-5-0-exam-strategy`, 기준 `a32cff0`. `assets/v2015-strategy.js`는 시험 유형별 최초 응시와 타이머, `assets/v2015-study.js`는 기간별 시간, `assets/v2015-strategy-ui.js`는 분석 탭 표시만 담당합니다.

- 배점과 과락은 `examMax`·`examCut`, 교시는 기존 리포트의 `cpaExamPeriods`를 사용합니다. 타이머 원본 설정과의 대사는 `tests/v2015-strategy.test.cjs`에서 확인합니다. 과목별 분포는 선형 보간, 총점 시나리오는 동일 유형·날짜·회차의 완전한 최초 응시 5회 이상에서 경험적 순위 올림입니다. 합격확률은 계산하지 않습니다.
- `cpa_timer_results_v1`에서 삭제 ID·중복·불완전 기록을 제외합니다. 시험 유형, 종료 후 경과 시간, 교시 안의 과목별 배분은 알 수 없습니다.
- 기존 주간 이관 함수에 집계 시작일·종료일 옵션을 추가했습니다. 시작 주의 월별 추정은 12월 31일부터만 포함하므로 이전 전체 누적과 차이가 날 수 있습니다. 확정 월은 일별로 교체하며 전환 월 이관분 뒤의 자동 집계와 월 보정을 분리합니다. 주간·월간 총량은 일별·과목별·예측 입력으로 만들지 않습니다.
- 합성 회귀는 `node --test tests/v2015-strategy.test.cjs`, 브라우저는 `tests/pwa-browser-smoke.cjs`에서 확인합니다. 기존 분석 경로와 내부 버전 정보는 유지합니다.

## V201.4.0 학습성과 통합 예측 연구 (개발 중)

PR #96 보완 시 최초 응시일을 입력 시각 필터보다 먼저 확정해 재응시 승격을 차단했습니다. 직전 28일에 이용 가능한 `logs`와 `yptDaily`는 각각 비어 있지 않은 ID가 중복되면 해당 표본을 제외합니다. 두 회귀 사례를 포함해 예측 테스트 8개가 통과했습니다. 패널에는 당시 분류 미저장에 따른 M4·M5 장기 보류 가능성과 입력 시각 누락에 따른 시점 재구성 한계를 표시합니다.

브랜치 `feature/v201-4-0-integrated-prediction`, 기준 `9264d74`. `assets/v2014-prediction.js`와 `assets/v2014-prediction-ui.js`를 분리했습니다. `node --test tests/v2014-prediction.test.cjs`와 `node tests/pwa-browser-smoke.cjs`로 확인하세요. 실제 iPhone PWA·운영 Supabase는 미검증입니다.

- 시험 당일 제외, 독립 회차 직전 4개 점수와 완료 7·28일 과목 시간. YPT 총량과 과목 합계 불일치, 누락 일자, 알려진 사후 작성 성적은 제외합니다.
- M4는 복습 당시 과목이 확인되는 이력에서 시험일 CAMO 유지율을 문항별 평균합니다. M5는 당시 단원까지 확인되는 이력의 전일 기준 V201.2 지표를 V201.3과 같은 방법으로 집계합니다. 현재 문항 필드로 보완하지 않습니다.
- 학습 표본 8개부터 이전 순차 오차만 누적해 λ(0.1, 1, 10)를 MAE로 선택하고 12개부터 외부 검증합니다. 절편 제외 Ridge, 훈련 구간 표준화, 점수 범위 제한. 변수 제거는 동일 표본으로 재학습합니다.
- 후보별 기준 모델과의 공통 시험 및 여섯 모델 교집합을 분리합니다. 20회 이상에서 M0·M1 중 MAE 우수 기준 대비 10% 이상 개선, RMSE 비악화, MAE 개선 폭의 양측 95% 구간 하한이 양수여야 충족합니다. 순환 블록 길이는 검증 수의 세제곱근 올림, 짝지은 재표집 2,000회마다 기준을 다시 선택합니다.

## V201.3.0 과목별 추가 공부시간 배분 비교 (PR 후보)

PR #95 대기열 변경 시 `node --test tests/v2013-allocator.test.cjs`로 운영 `v82DueQueue`와 문항 ID·순서 및 CAMO 중앙값·P75 예상시간을 대사하세요.

기준 `ea162bd`, 브랜치 `feature/v201-3-0-allocator`. `assets/v2013-allocator.js`(DOM/저장소 비의존 순수 계산), `assets/v2013-allocator-ui.js`, `tests/v2013-allocator.test.cjs`를 확인하세요. HTML·`version.json`은 `v201.3.0`, 서비스워커 캐시는 `cpa-pass-tracker-network-v201-3-0`입니다. 실제 iPhone PWA·운영 Supabase는 미검증입니다.

## V201.2.0 취약단원 정밀 분석 (PR 후보)

기준 7e180a7. assets/v2012-topics.js와 tests/v2012-topics.test.cjs를 확인하세요. 등록일은 createdAt과 camoRegisteredAt 중 확인되는 가장 늦은 현지 날짜를 사용합니다. 둘 다 없거나 값이 잘못된 문항은 새 분석에서 제외합니다. 실제 iPhone·운영 Supabase는 미검증입니다.

## V201.1.0 과목별 예측 검증 (PR 후보)

feature/v201-1-0-forecast. assets/v1289-evidence-core.js의 forecast와 tests/v201-forecast.test.cjs를 참조하세요. V201.0.1에서 업데이트 및 신구 자산 혼재를 검증합니다. 실제 iPhone PWA·운영 Supabase는 미검증입니다.

## V201.0.1 Data Integrity Hotfix (PR 후보)

PR #92의 HTML·version.json은 v201.0.1, 서비스워커는 cpa-pass-tracker-network-v201-0-1입니다. V200.8.1 업데이트 후 오프라인 재실행과 신구 분석 모듈 혼재를 합성 기록으로 검사합니다.

기준 6db2243. tests/v201-integrity.test.cjs와 D안·CAMO 연구 대시보드 테스트 17건 통과. 등록일 없는 기존 문항은 유지하므로 과거 존재 여부는 확인할 수 없습니다. 실제 기기·운영 동기화 미검증.

본 문서는 여러 AI 에이전트(Codex, Antigravity 등) 간 작업 연속성을 유지하고 불필요한 재탐색·토큰 낭비를 줄이기 위한 인수인계 기준서입니다.

## V200.8.1 인수인계

- 브랜치 `fix/v200-8-1-draft-safety` (`origin/main` `a3ae16f` 기준). HTML·`version.json`은 `v200.8.1`, 서비스워커 캐시는 `cpa-pass-tracker-network-v200-8-1`입니다.
- `index.html`의 `v73CancelDraftSave`/`v73FlushDraft`가 `visibilitychange(hidden)`·`pagehide`·`beforeunload` 시 대기 중인 220ms 임시저장을 플러시하고, `v73DiscardDraft`·`beginMistakeEdit`·`cancelMistakeEdit` 시 타이머를 정리합니다. 회귀 테스트는 `node --test tests/v73-draft-safety.test.cjs`입니다.

## V200.8 인수인계

- 브랜치 `ui/v200-8` (`origin/main` `5c725cb` 기준). HTML·`version.json`은 `v200.8`, 서비스워커 캐시는 `cpa-pass-tracker-network-v200-8`입니다.
- `assets/v128-app.css` 하단 `/* v200.8: ... */` 블록에 다크/라이트 대비·폰트·44px 터치 영역·캘린더/문제은행/오답노트 스타일을 모았습니다.
- `assets/v128-app.js`에 접힌 복습 필터 요약 활성 표시를 추가했고, `index.html`에 `#mistakeListFinalOnly`(FINAL NOTE만 보기), 접힌 `#mistakeArchiveDisclosure`/`#v76ReviewGuide`/`#v75Settings` 지연 렌더링 및 `v73ScheduleDraftSave` 디바운스·수식 미리보기 분리를 적용했습니다.
- 실제 iPhone Safari/PWA 설치·업데이트, 운영 Supabase 동기화, 실제 OCR 표본은 별도 검증 필요합니다.

## V200.7.4 인수인계

`assets/v128-app.css`의 모바일 헤더 overflow 및 오답노트 summary, `assets/v128-app.js`의 테마 상태 공유, 설정 `#cpaThemeSettings`를 확인하세요. `node tests/v200-browser.cjs --design`에 터치·안전영역·설정 연동·펼침 확인을 추가했습니다. 실제 iPhone PWA는 별도 확인합니다. HTML·version.json·SW 캐시는 v200.7.4 후보입니다.

## V200.7.3 인수인계

KPI 배치는 `assets/v128-app.css`의 `.cpa-home-metrics`에서 관리합니다. `.cpa-home-times`는 분석 화면 갱신에 사용하며, 목표 점수와 공부 기록은 기존 편집 경로에서 갱신됩니다. HTML·버전 파일은 `v200.7.3`, 오프라인 캐시는 `cpa-pass-tracker-network-v200-7-3`입니다.

## V200.7.2 인수인계

테마 설정은 `cpa-pass-tracker-theme`에 기기별로 저장합니다. `data-cpa-theme`이 다크 CSS의 적용 기준입니다. `node tests/v200-browser.cjs --design`으로 전환과 재로딩을 검증합니다. 실제 iPhone PWA와 운영 Supabase 검증은 별도입니다.

## V200.7.1 인수인계

`358519b`에서 분기했습니다. 실제 이전 빌드 검증을 재실행하려면 `632e419`의 격리 사본 경로를 `CPA_PWA_PRIOR_DIR`에 지정하고 기존 `tests/pwa-browser-smoke.cjs`를 실행합니다. 사본을 지정하면 v130.7.1에서 작성한 합성 오프라인 기록을 업데이트 후 비교합니다.

## V200.6.0 인수인계

일반 화면 갱신은 펼친 분석 차트만 렌더링합니다. 차트를 펼치거나 분석 탭에 돌아오면 현재 기록을 다시 읽습니다. 직접 호출하는 `renderCharts()`는 전체 차트를 갱신합니다. `perf/v200-6`은 `4cd48c1`에서 분기한 로컬 후보입니다.

## V200.5.2 인수인계

분석의 연구 탭에서 기존 CAMO 모델을 직접 실행합니다. 새 통계 모듈은 UI보다 먼저 로드되며 서비스워커 캐시에 포함됩니다. 시간순·공통 표본·문항 군집 기준은 `docs/V200_PLAN.md`에 있습니다. 실제 기기 및 운영 계정은 미검증입니다.

## V200.5.1 인수인계

차트와 표, 입력창의 표시를 정리했습니다. 분석의 연구 탭은 기존 CAMO·Shadow 실행 경로를 사용합니다. HTML·버전 파일은 `v200.5.1`, 서비스워커 캐시는 `cpa-pass-tracker-network-v200-5-1`입니다. 모델 개선은 V200.5.2 범위입니다.

## V200.4.0 인수인계

V200.4.0은 `ui/v200-4`의 로컬 후보입니다. O/X 선택 직후 정오답과 해설을 표시하며 기존 다음 문항 버튼으로 기록합니다. HTML·버전 파일과 서비스워커 캐시를 맞췄습니다.

## V200.3.2 인수인계

- 기준은 `7bec083`입니다. `assets/v128-app.css`에 화면별 B안 스타일을 적용하고 기존 화면 경로와 기록 처리 계약을 유지했습니다. HTML·`version.json`은 `v200.3.2`, 서비스워커 캐시는 `cpa-pass-tracker-network-v200-3-2`입니다.
- 390px·1440px 합성 브라우저 검증을 완료했습니다. 커밋까지만 진행하는 범위이므로 PR과 배포는 보류입니다.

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

- C안 후속 #55 main 병합 및 push 모바일 CI 성공(`312fce3`). 다음 브랜치 `test/pwa-cache-lifecycle`의 `node tests/pwa-browser-smoke.cjs` CI 로그 확인 → 실패 시 원인 분리 → 통과 후 검토/병합. 합성 Chromium 테스트는 실제 iPhone·Pages·Supabase 검증을 대체하지 않는다. 제품 SW 정책은 그대로 유지한다.

- PWA #56 main 병합(`8af49d9`), PR CI의 오프라인 version.json 조회 차단 검사 실패. 다음 브랜치 `test/pwa-install-failure` CI 확인: 로컬 origin transport 차단의 유효성, 앱 셸 실패 시 구버전 보존, 핵심 JS 실패 시 위험 재현 여부를 분리한다. 실제 설치 정책 수정은 이후 별도 검증 PR로 진행. 실기기·실계정 검증 별도.

- PWA #57 병합(`da3c7cb`), `fix/pwa-required-precache`에서 필수 자산 설치 게이트 및 실패 후 재시도 구현. `tests/pwa-browser-smoke.cjs` 결과를 확인하고 정책 변경 검토 후 병합. 현재 앱 표시 버전 유지, 캐시 이름에 설치 정책 리비전 추가. 실제 iPhone/Pages/계정 검증 별도.

- D안 `feat/d-evidence-analytics`: 성적 근거/동일 회차 총점/순차 비교 벤치마크 패널. `node --test tests/d-evidence-analytics.test.cjs` 및 브라우저 smoke 확인 후 PWA 안정화와 충돌 여부 검토. 운영 예측 효과·실기기 미검증. 별도 승인 전 병합 금지.

- PR #58 main 병합(`8f03280`), main push Node 통과/브라우저 PWA 구버전 교체 검증 실패. D안 #59는 기존 191/191 Node·10/10 화면 검증 확인 후 최신 main과 통합; PWA 테스트 보완 및 전체 CI 성공 전 병합 금지.

- PR #59 main 병합(`c1715ad`), Node 및 Chromium/WebKit/PWA CI 성공(PR 47652560488, main push 47652779370). PR #60 main 병합(`7349930`), Node 200/200(main push 47653227747). v128.9.0 통합 릴리스 후보는 제목/메타·version.json·캐시 이름 및 릴리스 계약/문서만 변경. 기존 데이터·복습·동기화 계산 유지. 신규 PR CI와 실제 Pages/iPhone/운영 계정은 별도 확인. docs/V128_9_0_RELEASE_QA.md.

- v128.9.0 PR #61 main 병합(`c66925a`); PR/main Node·Review shadow·Mobile/PWA CI 성공. E~H 통합 후보 v128.9.1: 공개 Pages 파일 검증 도구, D 계산 모듈 분리, 분석 날짜별 인덱스 최적화, 회차별 누락 과목 및 성적 이동 UI. 기존 학습 기록·저장·동기화·OCR·복습 정책 유지. 새 CI, 실제 배포·iPhone·실계정 및 실성능 미검증. docs/E_H_OPERATIONAL_QUALITY.md.

- CAMO v1.0 / v129.0.0 후보: 2026-12-09부터 고유 일일 목표 250, 기존 5회독 및 과거 200 목표 보존. 별도 당일 마감 인출 및 저장 검증, FSRS-6 참고 모델 시간순 비교와 단일 시험일 개선량 관찰. 운영 순서와 데이터 동기화 계약 유지. 실제 개인 성능·실기기 동기화 미검증. docs/CAMO_V1_DESIGN.md.
