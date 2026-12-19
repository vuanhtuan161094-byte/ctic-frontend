# P09-UX01 — Application Precision Ledger
Scope: existing feature branch, frontend presentation only. Backend checkpoint 4d345b737898b4088852d4a883c7da2ecb54e12a unchanged.
Controlled source reviewed locally: P.09 v1.3 (2025-11-11), §§4.1.1–4.1.4; F.01-P.09.02 VI/CN and F.01B-P.09.01 VI/EN. No private source copied into repository. 
- Display declared site count separately from known detail; no invented 1 or silent replacement by 0. No changes to submission, validation, manday or approval calculations.
- Preserve original application state filter semantics, show the underlying application status alongside review workflow state; no API/RBAC changes.
- Scoped Assurance tokens, compact list and actions, filter result count and reset; existing next-action handler and eligibility unchanged; record label mirrors action.
- Motion: EM02 scoped code-link color only; reduced-motion supported. No global rollout.
- Existing application-workspace and 10-year fixture test extended. Exact-SHA CI and visual acceptance pending; do not claim UX09-01 locked until screenshots at 1440/1366 reviewed. No production, no main merge.

## Visual readback refinement
Exact baddf91a CI 50461843570/50461843573 PASS; artifact 17299458400 SHA256 verified. Compared native 1440/1366 against 17293337289. 1366 displayed three-line application IDs, overly verbose site discrepancy and narrow search. Scoped corrective changes: redistribute code/action/status widths, short separate declared/detail site labels with mismatch icon, compact count strip, improve search width and cell padding. Existing site discrepancy and next-action rights unchanged. Fresh exact-SHA visual acceptance remains OPEN; no backend or business changes.

## Commercial baseline LOCK — 2026-12-19
Exact frontend 685eeb0c, backend 4d345b73. Quality 50464515192 PASS 513/513; browser 50464515215 PASS; artifact 17300637340 digest c3930c795e73ab93498af9f3d696ed11b0ed6e8ca6590fb13b0fb3c883f72109 verified. Inspected 1440/1366 dense 53 application screens and 1366 detail; site warning compact, filters and actions fit, codes remain visible over two lines on long fixture IDs. Lock technical commercial baseline; not owner UAT, fixture gaps remain. No further polish unless regression.
