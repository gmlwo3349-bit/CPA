# V206.0.3 PostgREST Egress Root-Cause Analysis & Optimization

## 1. 실측 현황 및 원인 검산 (2026-12-26 Supabase Dashboard)

| 항목 | 2026-12-26 실측값 | 비중 | 비고 |
|---|---:|---:|---|
| **PostgREST** | **1.228 GB** | **99.97%** | 사실상 전체 Egress 원인 |
| Realtime | 268.471 KB | 0.02% | 기존 기능 유지 |
| Auth | 60.123 KB | 0.005% | 기존 기능 유지 |
| Edge Functions | 55.308 KB | 0.004% | 기존 기능 유지 |
| Cached Egress | 0 | 0% | - |

- **학습 데이터 크기**: `public.user_data.payload` 약 **5.52 MB** (원문 JSON; HTTPS gzip 압축 기준 약 **1.71 MB/회**, 압축률 ~31% 추정).
- **피크일 1.228 GB 발생 메커니즘 (V206.0.1 배포 전)**:
  - 문항 응답 1회당 `cloudSafetyFetch()`(`GET payload,updated_at`, 5.52 MB) + `pushCloudState()`(`PATCH ... .select('user_id,updated_at,payload')`, 5.52 MB 에코) = **문항당 2회 전체 payload 반환**.
  - 350문항/일 기준 약 700회 전체 payload 반환 × ~1.71 MB(gzip 추정) ≈ **1.20 GB/일** (실측 **1.228 GB/일**과 일치).
- **V206.0.1(PR #112) 배포 후에도 남았던 구조적 누수**:
  1. `pushCloudState()` `UPDATE` 응답이 여전히 `.select("user_id,updated_at,payload")`로 **5.52 MB 전체를 매 저장마다 에코**. (배치 120~180회/일 → 월 ~6~9 GB 추정)
  2. `cloudSafetyFetch()`의 **5분 TTL(300s) 만료**로 동일 revision인데도 5분마다 5.52 MB 재조회.
  3. 앱 재실행(iOS PWA 리로드)·`online`·재시도·수동 `클라우드 지금 저장` 시 `updated_at` 비교 없이 전체 5.52 MB 재조회.
  4. 일일 자동 백업(`cpa_tracker_backups`)이 당일 백업 존재 확인 전에 `user_data` 전체 5.52 MB 선조회.
  5. 보조 테이블 반복 조회: 스톱워치 완료 기록(`cpa_study_timer_completed`, 60초마다 `limit(300)`), 활성 타이머(12초마다), 캘린더(`visibilitychange` 쿨다운 없음), 문제풀이 타이머(변경 없어도 2회 전체 조회), 공식 공고(앱 시작 시 2회 중복 조회).

## 2. Phase A 최적화 (V206.0.3 · 클라이언트 전용 · 운영 DB/DDL 무변경)

1. **저장 응답 payload 제거 (`pushCloudState` `UPDATE`)**:
   - PostgREST `return=minimal`은 조건부 `UPDATE`(`eq('updated_at', prev)`)에서 0행 일치 시에도 HTTP 204를 반환해 동시성 충돌 감지가 불가능합니다.
   - 대신 **`.select("user_id,updated_at").maybeSingle()`**를 적용해 응답 크기를 **5.52 MB → ~96 B(99.998% 절감)**로 줄이면서 낙관적 동시성(0행 = 충돌 재확인), `user_id` 일치, `updated_at` 엄격 증가 검증을 100% 유지합니다.
   - 최초 `INSERT`(계정당 1회)는 기존 전체 검증을 유지합니다.
   - 저장 중 추가 로컬 편집이 발생한 분기에서도 `rememberCloudRow()`를 갱신해 500ms 후속 저장의 불필요한 전체 재조회를 차단했습니다.
2. **영속 baseline + `updated_at` 우선 조회 (`cloudSafetyFetch`)**:
   - 인위적인 5분 TTL 만료를 제거하고, 매 자동 확인마다 서버의 `SELECT updated_at`(~60 B)을 직접 조회합니다.
   - 앱 재실행/PWA 콜드스타트 시에도 이미 검증된 IndexedDB baseline(`cpaV28LoadBase()`) 또는 무변경 로컬 `state`(`meta.fingerprint` 일치)와 서버 `updated_at`이 같으면 전체 payload 다운로드를 생략합니다.
   - 다른 기기에서 수정해 `updated_at`이 달라졌거나, 행이 삭제되었거나, 사용자가 `서버 기록 다시 확인`/`지금 재확인`을 누르거나, 충돌 상태이면 즉시 전체 `payload,updated_at`을 조회합니다.
   - 동일 사용자/클라이언트에서 Realtime `sbChannel` 중복 생성·해제를 제거했습니다(기존 Realtime 구독 기능 유지).
3. **일일 자동 백업 선조회 제거 (`snapshot('auto')`, `fetchConfirmedServer`)**:
   - `cpa_tracker_backups` 당일 존재 여부를 `user_data` 조회보다 먼저 확인합니다.
   - 이미 확정된 세션에서는 `SELECT updated_at` 일치 검증으로 5.52 MB 재조회를 생략합니다.
4. **보조 PostgREST 조회 절감**:
   - `cpa_study_timer_completed`: 자동 폴링 시 `gt('created_at', latestCompletedAt)` 증분 커서 적용(변경 없을 시 `[]` 2 B), 수동 버튼은 전체 `limit(300)` 유지. 자동 폴링 주기를 60s/300s(활성/유휴) 및 300s(완료)로 완화하고 `visibilitychange` 스로틀 추가.
   - `cpa_calendar_events`: 자동 복귀/온라인 동기화에 120초 쿨다운 적용(로컬 변경·수동 버튼 즉시 반영).
   - `cpa_timer_results`: 업로드·삭제 쓰기가 없으면 저장 후 2차 전체 조회 생략(조회 50% 절감).
   - `cpa_official_notices`: 초기 로드 중복 호출 제거 및 10분 캐시(수동 새로고침 시 즉시 조회).

## 3. 학습 데이터 증가 민감도 분석 (300~350문항/일, PC+iPhone 병행 기준)

> 아래 표는 `5.52 MB 원문 JSON` 기준 합성 실측 요청 횟수/바이트와 PostgREST HTTPS gzip 압축비 약 31%(2026-12-26 실측 1.228 GB 역산 기준)를 구분해 산출한 추정치입니다.

| 학습 데이터 크기 (원문 JSON) | Gzip 추정 (1회 전체 GET) | 일 4회 기기 전환 (30일 Gzip 추정) | 일 6회 기기 전환 (30일 Gzip 추정) | 일 4회 기기 전환 (30일 원문 상한) | 무료 한도(5 GB) 대비 |
|---|---:|---:|---:|---:|---:|
| **5.52 MB (현재)** | 1.71 MB | **~0.26 GB/월** | **~0.36 GB/월** | ~0.72 GB/월 | **5.2% ~ 7.2%** |
| **10.0 MB (1.8×)** | 3.10 MB | **~0.42 GB/월** | **~0.61 GB/월** | ~1.26 GB/월 | **8.4% ~ 12.2%** |
| **20.0 MB (3.6×)** | 6.20 MB | **~0.79 GB/월** | **~1.17 GB/월** | ~2.46 GB/월 | **15.8% ~ 23.4%** |
| **30.0 MB (5.4×)** | 9.30 MB | **~1.17 GB/월** | **~1.72 GB/월** | ~3.66 GB/월 | **23.4% ~ 34.4%** |

- 보조 테이블(타이머·공고·일정·프로브·PATCH 메타데이터) 합산 Egress는 월 **~50~80 MB** 수준으로 고정되어 데이터 크기 증가에 거의 비례하지 않습니다.
- 현재 5.52 MB → 20 MB(약 3.6배 성장)까지도 **별도 DB 변경 없이 월 1 GB 내외(목표 3 GB 이하)**로 무료 운영이 가능합니다.

## 4. Phase B 증분 동기화 설계 (향후 선택 과제 · 별도 DB/DDL 승인 필요)

> 현행 `recordWiseMigrationEnabled: false` 및 `public.user_data` 계약을 유지합니다. 아래 설계는 데이터가 20~30 MB 이상으로 커지거나 일 15회 이상 기기 전환이 발생할 때 별도 승인을 거쳐 검토하는 차기 단계입니다.

- **구조**: 기존 `public.user_data`를 정본 체크포인트(스냅샷 + 롤백 기준)로 유지하고, 별도 append-only 테이블 `public.user_data_deltas(user_id, seq, base_revision, new_revision, op_id, ops jsonb, created_at)` 추가.
- **멱등성**: 각 델타에 클라이언트 생성 `op_id`(UUID) 부여 및 `(user_id, op_id)` 유니크 제약으로 재시도 중복 적용 방지.
- **충돌 해결**: 기기가 마지막 `seq` 이후의 델타만 조회해 기존 `cpaV28Merge` 규칙과 동일하게 레코드 단위 적용; 델타 간격 누락·동일 레코드 충돌·체크섬 불일치 시 자동으로 기존 `user_data` 전체 조회 및 수동 충돌 해결 UI로 폴백.
- **롤백 보장**: `user_data` 정본을 항상 유지하고 기능 플래그 비활성화만으로 즉시 Phase A 경로로 무손실 복귀.
