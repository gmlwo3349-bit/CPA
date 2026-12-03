# v125.0.1 PC UI / screenshot import patch
Release date: 2026-12-03. Daily 200-review activation remains 2026-12-04.

## Changes
- Replaced two legacy U+25A7 ▧ glyph placeholders in YPT summary and upload area with inline, accessible, stroke-based image SVG. No icon font or network dependency.
- Primary button copy: "시간 인식". Secondary action: "텍스트 분석".
- Responsive importer inner grid auto-fits at 360px min child width, so at common desktop right-column widths it becomes one readable field column instead of squeezing two ~260px panels.
- Shorter dropzone and equal-width source action buttons. Desktop study stopwatch buttons become a two-column grid without changing their IDs or handlers.
- Reduced motion media preference retained.

## Verification
- Compared generated HTML bytes with locally tested artifact: Git blob SHA b04051496b20a00906edf53cd25c0b435888f64d.
- Parsed HTML; duplicate IDs = 0, SVG icons = 2; action button labels verified.
- In-line JavaScript syntax checks PASS.
- Chromium static HTML/CSS render (scripts disabled for controlled layout QA) at 320, 390, 430, 768, 1024, 1360, 1649 px: document scrollWidth equals viewport width; vector icons and actions visibly rendered.
- Does not validate live Supabase account, server synchronization, or real OCR inference. No persistence logic changed.

## Rollback
archive/pre-v1251-main-20261203 (code backup) and separate JSON backup of user learning data as applicable.
