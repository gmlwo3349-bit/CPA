# SECURITY.md — 보안 · 데이터 보호 · 개인정보 운영 기준

## 1. 공개 저장소 전제
`gmlwo3349-bit/CPA`는 **Public 저장소**이며 `main` 브랜치가 GitHub Pages로 공개 배포됩니다.
- 학습 기록 자체는 사용자 브라우저(`localStorage`/IndexedDB)와 사용자 개인 Supabase 계정에 저장됩니다.
- 저장소에 커밋되는 모든 파일은 전 세계에 공개되므로 개인 기록·키·토큰 유입을 원천 차단해야 합니다.

## 2. 커밋·출력 절대 금지 항목
- 실제 사용자의 JSON 백업 파일(`CPA_PASS_TRACKER_backup_*.json`, `*backup*.json`) 및 개인 오답·성적 원문
- Supabase `service_role` 키, secret 키, 데이터베이스 비밀번호, 사용자 계정 비밀번호
- GitHub 토큰(`GH_TOKEN`), 세션 쿠키, `.env` 파일 및 내부 프록시 토큰
- 위 패턴은 `.gitignore`로 1차 차단하되, 커밋 전 `git status` 및 `git diff --cached`로 반드시 재확인합니다.

## 3. Supabase 및 클라이언트 보안 경계
- 클라이언트 입력은 공개 `anon` 또는 `publishable` 키만 허용합니다(`service_role`/secret 키 금지).
- 클라이언트 소스 코드에 API 키나 계정 정보를 하드코딩하지 않습니다.
- `public.user_data` 동기화는 RLS(Row Level Security) 및 리비전 조건 갱신을 전제로 하며, 충돌 발생 시 자동 덮어쓰기를 허용하지 않습니다.
- 레코드 단위 마이그레이션은 비활성 상태를 유지합니다.

## 4. Service Worker · Web Push 경계 (`sw.js`)
- 앱 셸 캐시는 쿼리 파라미터 없는 공개 경로(`index.html`)만 저장해 인증 콜백 URL 캐싱을 방지합니다.
- Web Push 알림 클릭 이동 대상은 `https:` 프로토콜의 동일 출처 또는 공식 공고 허용 도메인(`cpa.fss.or.kr`, `www.fsc.go.kr`, `fsc.go.kr`)으로 제한합니다.
- Supabase 및 외부 API 요청은 Service Worker가 가로채지 않고 통과시킵니다.

## 5. AI 에이전트 작업·테스트 보안 수칙
- 자동화 테스트·감사에는 **합성(synthetic) 픽스처만** 사용하며 외부 네트워크 요청을 차단합니다.
- 테스트 중 운영 Supabase 계정 로그인·쓰기·실제 백업 임포트를 수행하지 않습니다.
- 승인 없는 코드 수정·커밋·푸시·`main` 병합을 금지합니다.
- 보안상 위험 또는 실데이터 유입이 의심되면 작업을 즉시 중단하고 사용자에게 보고합니다.
