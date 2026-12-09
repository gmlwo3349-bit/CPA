# CAMO v1.0 — operational specification and validation gates

## Scope
- Approved policy: 250 unique daily regular/supplementary items from 2026-12-09; historical 200-item goal remains through Dec 8. Existing 5-review dates, data, and queue priority remain unchanged on upgrade. Future date balancing uses new quota within existing constraints. Extra practice remains optional.
- Independent closing retrieval: local 21:00 or later on creation date with known registration time and minimum 60-minute lag; late/date-only items eligible next day. No invented timestamps. Non-sample confirmed OX items only, unique ID, deterministic subject rotation. No auto-save just from opening. Correct answer and explanation shown after selection; wrong/unsure may retry once at least 10 minutes later. No retry carries beyond the closing window; regular review remains due. Older incomplete items rely on regular reviews.
- Per-item additive camoRegisteredAt (ISO time, new manual/AI registrations) and camoClosing {first,retry} data, stored only via existing save() and legacy cloud payload; no schema migration. On failed save, restore original mistake by ID and retain active question. Concurrent conflicting edits on the same mistake follow existing conflict-safe merge, not last-write-wins. Do not edit old records or regular reviewHistory, nextReview, reviewCount, memoryPlan. Closing outcomes not counted in regular/supplementary quotas or model training. Version compatibility on other devices must be checked.
- FSRS-6 long-interval reference: pinned public default parameters, rating mapping correct=Good, unsure/wrong=Again (CPA confident recall, not Anki generic recall), only single unambiguous regular event per distinct day, no same-day event ordering or manufactured first review. Default parameters not trained for CPA. Global smoothed historical success baseline grouped by date; Brier/log loss compare only subsequent observations. Not a validated full FSRS implementation; no optimized weights or scheduler activation.
- A one-extra-review exam-date comparison ranks only existing queue candidates with earlier regular records. Equal review cost and no subsequent reviews are explicitly assumed. This is not a multiday optimization or calibrated benefit estimate.
- DSR and baseline predictions are observation-only. Model cannot replace live review order without separate empirical validation and approval.

## Research support vs engineering choices
- Karpicke & Roediger 2007, doi:10.1037/0278-7393.33.4.704 (delayed initial retrieval, conditions dependent).
- Rawson & Dunlosky 2011, doi:10.1037/a0023956 (durability/efficiency, successive relearning).
- Latimier et al. 2021, doi:10.1007/s10648-020-09572-8 (spaced retrieval vs massed; expanding not universally superior).
- Cepeda et al. 2008, doi:10.1111/j.1467-9280.2008.02209.x (retention interval and spacing).
- Butler & Roediger 2008, doi:10.3758/MC.36.3.604 (corrective feedback).
- Brunmair & Richter 2019, doi:10.1037/bul0000209 (interleaving depends on similarity; subject rotation here is heuristic).
- Pan & Rickard 2018, doi:10.1037/bul0000151 (transfer; novel variants not yet implemented).
- Tabibian et al. 2019, doi:10.1073/pnas.1815156116 (memory vs review cost optimization, not implemented objective).
- FSRS-6 reference: https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm/0eb4a73e143e81ab9b1fea6c6f8e431762902956 .
- 250, 21:00, 60-minute lag, 10-minute retry and day+1 carry are user-aligned operational choices, NOT study-derived optimal thresholds.

## Next gates
1. Regression tests, actual browsers and offline cache install.
2. Actual iPhone/PC sync, data backup, verify no quota or schedule inflation, actual daily time cost.
3. Collect 7/14/30-day retention, first-response accuracy, time spent, new unseen problems; stratify by subject and prior difficulty. Compare probability calibration and log loss on held-out chronological observations against baseline and existing risk-score calibrated model. Selected review observations are not causal evidence.
4. Only after sufficient evidence, build exam-date expected marginal retention gain / estimated cost, overdue and coverage constraints, personal parameters, and prospective randomized comparisons with equal budget. Do not present uncalibrated probabilities as reliable or claim CPA score gain.
5. Keep existing live schedule until explicitly approved; revert code only after export/backup, do not erase closing or study records.
