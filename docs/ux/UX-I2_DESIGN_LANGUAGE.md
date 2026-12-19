# UX-I2 — CMP Design Language / Governed Tokens

Status: **PASS / LOCKED**  
Date: **2026-09-16**  
Branch: `feature/ux-fix-batch01`  
UX-I1 accepted code baseline: `9b50401661844188e3ea8c796c5bd680038af38c`  
UX-I2 code candidate: `24039ac5f7dd0c3aa67e73bbc72c0e12c87de6db`  
Standard verification candidate: `1ea01b0b2841cd4b6b1bef9f32d0e0235d2eb593`

## Decision

CMP keeps Ant Design 6 as its sole UI foundation. `antd-style` is compatible but is not installed because the existing `ConfigProvider` plus governed CSS/TypeScript tokens already meets UX-I2 requirements without production dependency churn.

UX-I2 is a governance/normalization phase, not a broad visual redesign. Density and breakpoint values are defined as opt-in references; they are not applied globally where doing so would alter the locked UX-I1 visual baseline.

## Governed contract

- `design-system/theme.ts`: typed Ant Design bridge plus foundation/breakpoint references.
- `design-system/tokens.css`: CSS token contract for brand, neutral, semantic state, typography, spacing, hierarchy, density, radius and elevation.
- `design-system/runtime-overrides.css`: narrow Ant Design/runtime compatibility rules using governed tokens only.
- `UiRuntime.tsx`: consumes `createCmpAntdTheme` instead of inline literals.

Temporary `ux-i1-accessibility-closure.css` is removed; its values are promoted into the governed contract.

## Representative consumers

Existing shared PageHeader/SectionHeader/status/diff components continue through `--cmp-*` variables; status borders and diff surfaces no longer contain one-off colors. App-shell typography, navigation group text, content width/gutters and dashboard elevation now reference governed tokens while preserving their previous numeric/color values.

Legacy `--ctic-*` aliases remain temporarily for older screens, but new shared UI must use `--cmp-*`.

## Verification

The fail-closed implementation workflow `35019596013` passed before the production patch was committed:

- production app typecheck;
- repository TypeScript;
- lint;
- production build + full frontend tests;
- Chromium at 1440×900 and 390×844;
- Playwright console/network/overflow gates;
- axe WCAG A/AA serious/critical gate.

The resulting code candidate was then checked again through the normal repository workflows on standard verification candidate `1ea01b0b2841cd4b6b1bef9f32d0e0235d2eb593`:

- Frontend Quality run `35020032804`: **PASS**;
- Browser Quality run `35020032766`: **PASS**;
- browser artifact: `cmp-browser-quality-1`;
- artifact ID: `10417486176`;
- digest: `sha256:988160936ebf99f349900e655b73f686ace7a3bec11eba45bba353823a1e1b50`.

No browser gate, axe rule, console warning or responsive condition was weakened for UX-I2.

## Scope boundary

No database/schema/backend authority change, no Storybook, no ProComponents, no second UI framework, no business workflow/route change, and no broad screen redesign.

The Product Owner accepted UX-I2 on 2026-09-16. The accepted frontend production canonical is now `24039ac5f7dd0c3aa67e73bbc72c0e12c87de6db`. Inspection of entering HEAD `5a92d0a2b5eb776ebb588be9feff287f9a179182` against this candidate found only this document and a browser-workflow verification comment; there are no intervening unreviewed production changes.

## Gate decision

**UX-I2: PASS / LOCKED.**

UX-I3 Storybook foundation is explicitly authorized under its own review checkpoint. UX-I4, CFG-2, CFG-3 and Step18B remain unstarted and out of scope.


## Commercial art direction candidate — CTIC Assurance (2026-12-18)

Owner rejected previous visual quality despite exact-SHA functional pass. Preserve Hybrid D (Caseflow, Ledger, Executive) and UX-I2 foundation; this is a route-scoped /work candidate only. Light navigation plane, navy brand mark, restrained teal selection, neutral canvas, compact filter tabs, separated queue and editorial record inspector. Use one global Ctrl+K palette, existing role-scoped routes, server SLA, semantic icons, native disclosure for record timestamps. No synthetic metrics, no new workflow actions. Reference principles: Linear design refresh (https://linear.app/now/behind-the-latest-design-refresh), IBM Carbon data table (https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines), SAP flexible column layout (https://developers.sap.com/concepts/flexible-column-layout-app/), Atlassian tooltip (https://atlassian.design/components/tooltip/examples). No external component code copied. Acceptance requires exact-SHA screenshots 1366/1440/mobile and owner review; technical PASS alone is insufficient. No global rollout or production change.


## Assurance Golden baseline and internal Application Shell — 2026-12-18

Owner selected conditional A (lock if verified). Golden /work baseline frontend 52576281eaeda2b724e18f512f40dda49b6155e5: Quality 50310338730 513/513, Browser 50310338668 191 pass/9 skip, artifact 17233098903 Desktop 1440x900 and 1366x768 reviewed; mobile inspected internally. Backend a0fe99b2 Quality 50311110037 981/981 and Harness 17/17, paired recovery. Baseline design accepted for shell continuation, not manual UAT or production. Tooltip locator passed; prior capture may precede fade-in, capture settled overlay in existing test. Preserve work composition. Shared internal shell only: light menu, configured brand, sticky independent-scroll navigation, header and one authorized Ctrl+K palette; portal theme unchanged. P.08/P.09 screen bodies remain as-is. New shell must pass existing exact-SHA CI and desktop review before proceeding. No new workflow, business change or release.


## P.08 Precision Ledger — 2026-12-18

Internal Assurance Shell baseline b9c2b990ae688905bb295a65f27f47fab9756d44 verified Frontend Quality 50331903885 PASS and Browser 50331903921 191 PASS/9 skip; artifact 17243941906 desktop 1440/1366. Contrast and mobile runtime regression closed. Work Golden remains locked. Managed ExpertsScreen candidate: one compact metrics surface with explicit unavailable data, register actions grouped with directory, primary actions in page heading, denser readable ledger, semantic avatar and record navigation, consistent profile tabs/record header. Existing filter/sort, fields, role guards, approval controls, evidence, self-service and accepted comparison remain unchanged. New exact-SHA desktop evidence required; existing dense and profile specs exercise data and navigation. Owner sees desktop only; fixture ≠ live SQL/UAT. No expansion, production, or rule change.


### P.08 exact evidence review
Frontend 2f7c5616: quality 50336488695 PASS; browser 50336488825 cancelled after repeated timeouts in existing profile tests. Artifact 17246947097 shows correct dense directory at 1440/1366, 20 total/19 active/38 approved fixture scopes. Playwright error contexts identify a shared accessible-name regression: decorative ArrowRight icon changed “Mở” to “Mở arrow-right”; existing exact-name locator waits indefinitely. Restore explicit accessible name and hide decorative icon, not weaken tests. Existing profile/development/resource tests capture populated Desktop 1440/1366 for missing owner evidence; no new test suite, fixture or workflow. P.08 visual acceptance remains OPEN until new exact-SHA evidence reviewed. Preserve prior Golden/Shell/Comparison locks.


### P.08 targeted commercial polish — 2026-12-19
Exact prior frontend 053cc0f2: CI 50343567420 PASS 191/9 skip; 22 Desktop captures artifact 17249475236. Directory, shell, golden, comparison kept locked. Narrow fixes: smaller column budgets and pinned record actions, compact single-surface development/resource summaries, Vietnamese resource labels with translation keys and preserved raw enums, explicit unknown governance summary instead of false zero or negative coverage. Source verified in backend experts.service.ts development response (planned/completed/effectiveness_pending and overdue computed server-side); current browser fixture supplies governance:null, not live discrepancy proof. No client-derived competence or overdue rule. Existing tests retain permissions, payload and record assertions; update localized accessible labels and verify unknown summary and visible training action. Exact new CI and desktop review required before final visual lock. No separate workflow or new suite.
