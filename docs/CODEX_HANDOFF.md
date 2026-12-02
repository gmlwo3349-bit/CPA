# CPA PASS TRACKER — Codex handoff / v124 stability audit

Date: 2026-12-02

## Current production reference
- Repository: `gmlwo3349-bit/CPA`
- Production `main`: `v124.0.0` (baseline commit `0eb65be2a7d2346d16f7301b594ddb1037f768be`)
- Previous code rollback: `archive/pre-v124-main-20261202` (v122.1). This does **not** back up learning data.
- `test-v124` is a pre-release test branch; this audit uses `codex/v124-stability-audit`.
- Existing Supabase `public.user_data` remains authoritative for legacy cloud syncing. No record-wise migration is active.
- GitHub Pages serves a single static HTML entry; do not add a build tool merely for the sake of refactoring.

## Risk-ranked audit checklist
1. **Critical — local/cloud data safety.** Investigate `cpaPassTrackerLocalV1`, v85 compression, unknown-field retention, load/import/export, IndexedDB recovery copies, `cloudSafetyFetch` / `cloudSafetyResolve` and `user_data` conflict checks. No production connection in automated tests.
2. **Critical — 5-round reviews.** Check schedule updates and repeat/uncertain answer handling. Sorting or filtering must never mutate dates/history.
3. **High — priority queue.** `cpaV1222FairQueue` must not drop, duplicate or starve eligible records. Cover 200+ synthetic mistakes and date-first vs weakness-first modes.
4. **High — FINAL NOTE.** Select all/search results (even when 30 items are visible); toggle during review; export/print; preserve `nextReview`, `reviewCount`, `reviewHistory`.
5. **High — exam-day mode.** Up to 12 prompts, answer reveal on action, never write review progress.
6. **Medium — math.** Test Unicode, `[[beta_i]]`, `[[frac(a,b)]]`, existing LaTeX, safe output and iPhone font fallbacks.
7. **Medium — mobile/PWA.** Verify narrow screen navigation, service-worker offline behavior, version badge and update handling.

## Required Codex deliverable
- Data-flow/architecture map: important state keys, persistence order, cloud conflict transitions, and DOM modules.
- Ranked issue list with affected data, reproduction steps, severity, and confidence.
- Automated regression tests and minimal fixes, on a branch/PR. Do **not** merge to `main`.
- Explicit list of unverified conditions, especially actual Supabase login and PC↔iPhone sync.

## Release acceptance
- No data loss in a fabricated JSON roundtrip; stable IDs, unknown fields, and history.
- Failures to store locally do not clear edits or report success.
- Offline/unavailable Supabase does not erase local work; sync conflicts require explicit resolution.
- Sort/note/exam-day interactions leave stored scheduling unchanged.
- Static checks and simulated desktop/mobile browser tests pass.
- Before any future production merge: user JSON backup, real iPhone and PC sanity checks, and documented code rollback plan.

## Explicitly out of scope for this first task
- UI overhaul, record-wise Supabase migration, data auto-correction, replacing the review algorithm, importing real user backups, introducing an API key in client code.
