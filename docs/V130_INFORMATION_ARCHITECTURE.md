# CPA PASS TRACKER — v130 information architecture
Decision date: 2026-12-10. Baseline: v129.1.3 / ad79a5c0. This is a design and migration contract, not a runtime release.
User direction: use kicpa.io as a visual/UX reference based on user-provided screenshots; simplify home, prioritize visual information, reduce sections and integrate genuinely useful analyses. Do not copy site content or build a new past-exam database. Keep existing palette, prefer compact rectangular controls.

## Target navigation
Six primary destinations, plus secondary settings. Preserve the ten existing routes and internal IDs as compatibility destinations until all navigation and search tests pass.
| Primary destination | Existing routes | Default task | Secondary access |
|---|---|---|---|
| 홈 | dashboard | daily review progress, study totals, recent trend | study action shortcuts; latest comparable score; exam notice link |
| 복습 | mistakes | today’s review | register, archive; options and trash on demand |
| 문제은행 | aiQuestions | existing exam and AI question sets | existing import and results |
| 학습 기록 | daily, yptTotal, timer, books (catalog only) | record study time | period selector, both existing timers, textbook/round management |
| 분석 | analytics, scores | concise actionable overview | scores, weak areas, study time, existing advanced CAMO / Shadow |
| 캘린더 | calendar | month/date and study history | schedule edit and official notices |
| 설정 (secondary) | books (settings only) | data safety | backup/recovery, alerts, display, version |

## Inventory and disposition (observed in baseline index.html)
| Existing area | Decision |
|---|---|
| .cpa-home-metrics; daysLeft, targetTotalMetric, weekStudyHours, monthStudyHours, totalStudyTime | retain original values and IDs; compact D-day/goal and three time KPIs |
| .cpa-home-trends; #dashboardMistakesPanel; #cpaVizHome | promote review first; show progress and one CTA, keep one 7-day study trend |
| dashMistakeProgress, dashMistakeDue, dashMistakeDone, dashMistakeTotal, dashMistakeSubjects | preserve render contract; show mandatory done/target and progress; remaining queue/subject breakdown accessible in details |
| .dash-study-card | retain today time and subject distribution as compact visual; detailed records in study route |
| #cpaV108Launcher | consolidate shortcuts; reuse existing navigation/focus handlers |
| #cpaFocusPanel, #cpaV36PlanPanel, #cpaV63ForecastFold | remove from default home, retain reachable advanced reference until dependency/usage audit; no new recommendation engine |
| #dashOfficialNotices | compact notice entry; never suppress unread/health warnings |
| daily: study timer, YPT import, manual record, history | keep workflows; default study record; import and manual entry on demand |
| yptTotal: weekly archive, monthly totals, day records | use one time overview with periods; retain original import and archive access |
| timer: subject and exam timer, timer history | retain modes; move duplicate performance charts to analysis only after source equivalence check |
| books: catalog/editor, #cpaV86Health, #v76BackupGroup, #v76AlertsGroup, #v76AppSettingsGroup | separate study catalog from settings navigation; do not clone forms or move before listener audit |
| scores: entry/history, target settings, subject analysis | retain entry/history and target editing; consolidate duplicate analyses under analytics |
| analytics: #v76StudyGroup, #v76ScoresGroup, #v76ReviewGroup, #v76PracticeGroup | replace default all-sections view with concise summary and focused subviews; one canonical chart per distinct metric |
| analytics: #cpaV89Analysis, CAMO dashboard, Shadow comparison | advanced research access retained; no change to algorithms or observation collection |
| analytics: weekly plans, recommended principles, overlapping briefings | suppress default exposure; keep old data and reachable diagnostic tools until dependency check |
| mistakes: #reviewPractice, #camoClosingPanel | preserve exact review and closing behavior; primary question-first view |
| mistakes: registration, archive, extra options, 30-day preview, FINAL NOTE, trash | explicit secondary paths; preserve access and current operation |
| aiQuestions: existing exam bank, AI bank/import/sets/results | preserve existing scope; no new data collection |
| calendar: day record, events, official notices and push | retain calendar and warning access; link global settings rather than duplicate controls |

## Analysis metric contract
Default overview answers only: recent comparable actual scores vs target, subject gaps, weak topics supported by observations, study time allocation and trend, review progress. Separate recorded facts from inference. Missing data is displayed as missing, never zero-filled or converted into a predicted score. Only compare score rounds using existing comparable-round rules. Canonical study time uses existing YPT-first deduplicated source functions; no replacement calculations or fabricated values. Avoid causal claims about time and score correlations. No new closing-review accuracy or timing statistics.

## Implementation order
1. v130.0: inventory and migration contract (this document; no app version bump).
2. v130.1: home-only visual hierarchy, real existing metrics, review-first, compact notices, no dead links.
3. v130.2: primary navigation integration using existing routes; preserve mobile drawer, focus, search and shortcuts.
4. v130.3: review and problem-bank focused modes.
5. v130.4: study time, timers and book catalog integration.
6. v130.5: consolidated score, weak-area and study-time analysis, advanced CAMO access.
7. v130.6: calendar and secondary settings.
8. v130.7: cross-route consistency and regression; only then consider deletion of redundant code.

## Non-negotiable gates
- Preserve state schema, local storage, backup/import/export, Supabase user_data sync and conflict protection; no migration or user data deletion.
- Preserve 250 unique daily reviews, same-day wrong/uncertain closing selection, retry rules, spaced five-stage schedule, CAMO observation-only comparison, current question bank and scoring semantics.
- Reuse stable IDs/listeners; do not duplicate active forms, timers or state-bearing elements. Audit hidden destinations and deep links.
- Separate layout changes from algorithm changes; no automatic activation of alternative scheduling.
- Every UI PR: full CI (YPT, review shadow, browser smoke); new focused geometry/navigation tests; inspect screenshots where available. Verify 320–390px phone, tablet, desktop, both supported engines; touch targets, focus, no overflow, accessibility, data preservation.
- Bump runtime HTML/version.json/service worker together for runtime releases only. Confirm main CI and actual deployed version independently; never infer production success from PR CI.
- Actual iPhone/real-account sync must be explicitly distinguished from isolated synthetic tests.
