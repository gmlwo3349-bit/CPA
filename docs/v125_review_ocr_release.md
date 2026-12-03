# CPA PASS TRACKER v125.0.0 | 2026-12-03
Activation: 2026-12-04 (device local date in Korea).
## What changed
- Daily compulsory target 200 UNIQUE recalled items; scheduled due items first, optional supplements fill shortage from not-recently-seen items with >=2-day gap (unless due).
- Unlimited opt-in extra practice by +50 or free session. If all eligible unseen items exhausted, explicit confirmation allows re-practice; repeats never count twice toward daily 200.
- Supplement and same-day repeats use practice-v80 summaries, not v72 regular review updates; existing 5-review dates/history meaning unchanged.
- App-like YPT import in three stages; screenshot dropzone, local preview, OCR corrections, editable subject selector and mobile cards.
- Conservative Hangul syllable OCR matching suggests 재무관리 for 자두관리; suspicious spellings require explicit user confirmation before saving.
- Edited OCR text requires re-analysis, existing manual/timer duplicate records not overwritten, local save failure reverts the in-memory log list.
## QA evidence
- 55 inline script syntax checks PASS; HTML static IDs unique.
- Chromium at 320/390/430/768/1024/1360/1649px PASS without document overflow; OCR candidate/text/table checks PASS.
- Synthetic day-switch test PASS: Dec 3 old rule, Dec 4 200 required; 80 due + 120 eligible supplements; 200 distinct completed.
- Optional extra +35 PASS; same-day repeat permitted only after confirmation, count remains distinct.
- Synthetic OCR user correction, reanalysis gate and local-write rollback PASS.
- No production Supabase account, real YPT OCR model download or physical iPhone-PC synchronization tests were run.
## Rollback
- Code snapshot: archive/pre-v125-main-20261203. It does not replace a JSON learning-data backup.
- Do not re-enable record-wise migration or alter public.user_data schema without explicit approval.
