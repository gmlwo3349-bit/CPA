# CPA PASS TRACKER — Codex development instructions

## Context
- Korean-language study tracker for South Korea CPA exam. Current production baseline: v124.0.0 (2026-12-02).
- GitHub Pages deploys from `main`; the app is mostly one `index.html`, with `version.json` and `sw.js`.
- Includes OX mistake registration, spaced repetition, study time, exams, statistics, FINAL NOTE, math notation, and exam-day review.

## Non-negotiable data protections
1. **Never** reset, delete, silently migrate, or overwrite study data.
2. Preserve the local storage key `cpaPassTrackerLocalV1`, compact v85-format compatibility, IDs, unknown fields, and backup/restore.
3. Preserve the production Supabase `public.user_data` payload workflow and conflict detection. Record-wise migration is **disabled** and cannot be enabled without a separate explicit user request and independent migration tests.
4. Preserve the 5-review spaced-repetition schedule. Priority sorting, FINAL NOTE selection, and exam-day quick review must not implicitly change `nextReview`, `reviewCount`, or `reviewHistory`.
5. Never commit or print real user backup JSON, credentials, Supabase secrets, access tokens, or private information. Use synthetic fixtures only in automated tests.
6. Preserve Korean labels and existing functions unless a task explicitly directs a change.
7. **Do not push to or merge into main.** Use an isolated branch, PR, clear testing report, and explicit user approval before a production deploy.

## First Codex task: v124 stability audit
- Document the current code, state shape, storage, Supabase flows and boundaries before changing architecture.
- Add or expand regression tests for local load/save, 5-review scheduling, priority ordering, note selection, short math syntax, and exam-day read-only flow.
- Check desktop/mobile behavior and error handling when offline or local storage fails.
- Keep fixes narrowly scoped and test-backed. Do not conduct a broad redesign or schema migration.
- Do not claim a real PC↔iPhone/Supabase synchronization check passed from an offline mock. That requires the user's separate verification.

## Validation
- `python tests/check_baseline.py`: dependency-light source checks (Node.js optional for JS syntax validation).
- `python tests/smoke_browser.py`: optional Playwright/Chromium checks with fabricated data and no real network calls.
- Report commands, pass/fail results, unverified areas, rollback plan, and changed files for every PR.
- If intentionally changing version, keep both `index.html` metadata and `version.json` consistent.
- See `docs/CODEX_HANDOFF.md` for the acceptance criteria.
