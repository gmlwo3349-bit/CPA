# CPA PASS TRACKER v124.1.0-rc — Learning science and UI QA

## Scope
- **UI**: The OX registration panel previously applied both 100%-width textareas and direct-child side margins, overflowing the visible panel. Scoped CSS computes width minus the existing 20px (mobile: 15px) side margins; input and explanation are not clipped.
- **Read-only analytics**: A new panel under 통계·분석 reads scores, daily records, and scheduled reviews. No changes to saved state, review allocation, Supabase user_data, or the 5-review scheduler.
- **Scientific basis**: Dunlosky et al. (2013), *Psychological Science in the Public Interest*, doi:10.1177/1529100612453266; Cepeda et al. (2006), *Psychological Bulletin*, doi:10.1037/0033-2909.132.3.354; Roediger & Butler (2011), *Trends in Cognitive Sciences*, doi:10.1016/j.tics.2010.09.003.

## Metrics and limitations
1. **Study time**: seven-day recorded daily seconds using the same precedence as `yptCombinedDaySeconds` (a YPT daily total takes precedence over subject logs for a given day). Historical monthly baselines without day-level attribution are deliberately not converted to fabricated daily figures. Missing day-level entries do not prove zero hours.
2. **Retrieval success**: correctly recalled scheduled results divided by scheduled results; excludes `practice-v80` repetitions. At least ten events required before displaying a recent 30-day rate.
3. **Spacing**: observed scheduled review success after 1–2, 3–7 or 8+ days from a previous dated regular review. At least ten observations per interval bucket required to display a rate. Groups are selected by scheduling and difficulty; this is descriptive, not causal.
4. **Weak subtopics**: recent 30-day scheduled results; display only if at least five events from at least three distinct questions are available for a subtopic.
5. **Score trend**: percent of subject-specific maximum; group by subject and exam kind. If a named exam round repeats, only the first instance is treated as independent. Show latest three tests and, once six exist, the preceding-three comparison.
6. **Experience-based next-score reference**: four-test rolling median; forward-only backtest predicts each observation using strictly earlier observations. Require nine independent records within the same subject and exam kind, five prior backtest errors, and a test within 90 days. Shown error margin is max(8 percentage points, 80th percentile absolute backtest errors). **Not** a 95% confidence interval, validated probability, passing likelihood, or an educationally validated individualized model.
7. **Cross-signal context**: show study-log hours and scheduled recalls during the seven days preceding each of the latest exam records for the same subject. No causal inference or unvalidated multi-signal weighting.

## Local checks
- 55 inline JavaScript scripts: `node --check` passed.
- Chromium screen widths: 320, 390, 430, 768, 1024, 1360, 1649 px: textareas fit their panel and document width remains within viewport.
- Synthetic-state tests: seven-day YPT precedence prevents double counting; `practice-v80` is excluded from scheduled recall metrics; independently timed scores produce a forecast only when enough observations exist; analytics does not mutate supplied state.
- Layout sweep: eight tabs at screen widths 320–1649 px. Bank tab bar intentionally scrolls horizontally at 320 px rather than widening the document.
- **Not verified**: actual user's Supabase account, iPhone ↔ PC sync, production GitHub Pages service-worker behavior. Test only on a separate branch with a JSON backup before considering production.

## Release
Do not merge into `main` without checking PC/iPhone and existing data. Preserve main v124.0.0 and its code rollback branch.
