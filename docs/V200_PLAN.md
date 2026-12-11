# v200 frontend modernization plan

Baseline: `feat/v200-modernization` started clean at `632e419` (PR #86), matching GitHub `main`. HTML metadata and `version.json` identify v130.7.1. The worker cache is `cpa-pass-tracker-network-v130-7-1`. Use the runtime and version metadata when historical handoff records differ.

## Audit findings

- `index.html` is 1,451,561 bytes and contains 71 style blocks alongside markup and inline business logic. The deferred assets extend the page through shared globals and DOM IDs. Moving a view can change initialization order and trigger coupled code. Preserve the current script order and characterize each view before extraction.
- The inline styles and `assets/v128-app.css` both style review controls and mobile navigation, with high-specificity selectors, important declarations and overlapping media rules. Review tools and FINAL NOTE spacing were repaired in the baseline release. Treat those fixes, drawer and dock stacking, safe-area insets, keyboard-open forms and narrow chart layouts as regression targets. Verify computed styles before removing overrides or asserting a current layout defect.
- `renderAll()` already routes by active tab. Its Analytics branch runs Dashboard, Scores and Mistakes renderers together, and `renderCharts()` invokes three chart renderers. Measure repeated computation, subtree replacement, chart redraws and input focus retention before optimizing. Existing render-dedup tests cover cases where repeated notifications should retain nodes and where a changed breakdown must redraw.

## Features, state and regression coverage

| Surface | Dependencies and contracts | Existing checks |
|---|---|---|
| Home, study records, YPT OCR, timer and cumulative time | Study logs and confirmed imports feed totals and charts. Timer detail stays device-local with a separate CSV path. Preserve OCR staging, confirmation and deduplication. | `home-dual-chart`, `mobile-home-study-layout`, `ypt-*`, `ocr-input-retry`, `sync-ocr-dedup` |
| Review, mistake editor, problem bank, FINAL NOTE and exam checks | Stable question IDs, queue and form state, five-pass schedule fields, dated unique targets and separate practice ledgers. Preserve OX confidence and timing metadata; isolated closing-review records use `camoReviewClosingV1` alongside legacy `camoClosing`. | `focus-practice-due`, `mobile-review-flow`, `mobile-browser-smoke.cjs` |
| Scores, Analytics, CAMO and Shadow | Score and exam data plus study and review history feed existing projections. Keep CAMO research and Shadow comparisons read-only, and preserve Shadow exclusion and candidate rules. | `analytics-window-equivalence`, `d-evidence-analytics`, `camo-*`, `ypt-review-shadow-*`, `ui-render-dedup` |
| Calendar, planning, books and settings | Stored plans, notices, resources and preferences. Preserve existing routes, controls, backups and restore entry points. | `mobile-browser-smoke.cjs`, `form-geometry-audit.cjs`, `atomic-restore` |
| Navigation, persistence, sync and PWA | Ten existing routes and internal planning section; active-tab and drawer focus state. v85 and legacy JSON, IndexedDB recovery, multi-tab writes, legacy Supabase payload and versioned offline app shell. | `mobile-drawer-interference`, `tab-safe-storage`, `supabase-acknowledgment`, `atomic-restore`, `pwa-install-policy`, `pwa-browser-smoke.cjs`, `pages-release-verification` |

Test names omit `.test.cjs` where applicable. The baseline Node suite passed. Browser geometry, runtime profiles, real iPhone PWA and live Supabase were outside this static audit.

## Phases and acceptance criteria

1. **Capture a baseline.** Run the full Node suite and CI browser scripts in Chromium and WebKit. Record screenshots and computed colors at 320, 390, 430, 740, 768, 1024 and 1440 CSS pixels. Profile startup, tab switches, chart filters and review answer-to-next using the same small and large synthetic histories for all future comparisons. Capture DOM contracts and expected state changes for every route.
2. **Consolidate layout and CSS by surface.** Start with navigation and review controls, then forms and analytics. Use existing palette values and compare computed foreground, background and state colors. Pass geometry checks at the baseline widths with no unexpected horizontal document scrolling, clipped controls or dock overlap. Keep primary touch targets at least 44 × 44 CSS pixels, preserve focus and reading order, and verify safe-area, drawer, keyboard and reduced-motion behavior.
3. **Extract and optimize presentation incrementally.** Retain existing controller and state entry points while moving one view at a time. Remove measured redundant work while retaining redraws when inputs change. On comparable repeated runs, show reduced work on the targeted action without regressing startup or interaction timings beyond baseline measurement variation. Require matching synthetic queue order, review outcomes, historical daily counts, CAMO and Shadow results, and normalized backup round trips. Read-only navigation and analytics must leave persisted study data untouched.
4. **Release and verify.** Run all Node and browser suites. Validate first install, offline reopen, offline edits and reconnect, and upgrade from v130.7.1 with consistent HTML, assets and worker cache. Exercise conflict and failure handling with mocked sync. Before release approval, separately verify Safari and installed PWA on iPhone plus approved test-account login, RLS and PC-to-iPhone sync with synthetic data. Confirm Pages serves a consistent release after deployment.

## V200.3.1 approved design

Concept B is the approved production visual direction. Use its muted navy and warm neutral surfaces, 18 px card radius, 11 px control radius, 999 px badges, restrained typography and consistent spacing. Use the system color preference for dark mode and keep text and controls readable in both modes.

Apply the shared styles through `assets/v128-app.css`. The production review retains its existing judgment, confidence, answer and grading paths. The four choices span the available width in two columns on mobile and four on desktop. The prototype is a visual reference. Its state, metrics and handlers stay outside production.

## V200.5.2 CAMO research

- Keep research manual and isolated from scheduling, grading, sync and learning storage. Reuse the prior-day FSRS calibration and BKT/PFA evaluation outputs. Report chronological monthly metrics by cohort. Compare across models only where item, date and decisive outcome match.
- Report paired loss differences against the same prior-day overall baseline. Use 600 deterministic item-cluster bootstrap draws for exploratory 95% intervals. Suppress estimates below 20 responses or 10 items and omit intervals when item means have no variation. The intervals do not account for dependence across items or establish causal effects.
- Report PFA mean prediction minus observed accuracy by probability band and next observed correct retrieval by prior outcome and elapsed days. Retention is conditional on the app's historical review timing and observed responses.
- Compare Shadow cost and gain only with full baseline coverage and equal optional counts. The existing cost ceiling and single-review projection still govern the comparison. Any displayed gain is a model projection.
- Offer an explicit aggregate JSON download after a manual run produces supported observations. Do not backfill snapshots, store them automatically, or include item identifiers. Snapshots describe the available local history as of the run.

## Rollback

Keep each phase independently revertible and record the last verified SHA, version and worker cache. Stop rollout on state mismatch, sync conflict regression, inaccessible controls or mixed-version offline assets. Revert the affected PR on an isolated branch and release the known-good UI, matching assets and metadata through the normal approval process with a fresh cache namespace. Verify online update and offline reopen with an existing synthetic store. Keep browser study storage and Supabase payloads intact. Use existing backup and recovery tools only for a separately authorized data-recovery operation.
