# 57-02 — Live probe on QA: fingerprint, recorder toolbar, take-over (gate)

> **Status:** SPEC-DRAFTED 2026-12-02. Repos: genesis (`scripts/probes/phase57_*`), playwright-appian (a throw-away
> spike branch or `spike/` folder; nothing merged to `main` from here). Parent: `specs/phase-57-test-flow-model.md`.
> Built by **genesis-dev**. **Gate (D25):** nothing in 57-04..57-11 may rely on the fingerprint recipe until this
> sub-spec's verdict is PASS. On FAIL or PARTIAL, stop and hand back to genesis-spec with the evidence.

## 1. Purpose

57-01 §3.3 is code-read only (the Appian platform repo, apwt, the parser). This probe proves on the real QA
environment, with the product's own shapes (L-117), that:

1. the screen fingerprint (D4) is **stable** across arrivals and **unique** across screens;
2. the recorder toolbar (D16) is isolated: it changes neither Appian's behaviour, the trace nor the fingerprint;
3. apwt can (or cannot) take over a page Genesis already drove, for Record from here (D11, D23).

## 2. Setup

- **Environment:** the single QA environment only (ADR-082). No dev comparison (D25).
- **Application:** the Evaluation application of feature 6 (`_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416`) as the
  main subject; add a second application with a site page and a related action in a dialog if one exists on QA.
- **Sessions:** program-opened, QA-pinned, signed in as the app's test users (ADR-083); credentials never reach an
  agent or the evidence. Run apwt from the workspace install with `npx --no-install` (L-101).
- **Screens (at least 8):** a site page; a record list; a record summary view; a second record view of the same type;
  a related action opened in a dialog (*Update Evaluation*); the same related action opened as a page if the app has
  one; a start form (Create Evaluation); a task form; a validation-error state on a form; a form reached by two routes
  (TC-000008's "from solicitation").
- **Reader:** a spike implementation of the D4 reader in playwright-appian (`readFingerprint(page)`): `waitForAppian`,
  then place (URL stubs, ids stripped), overlay (top `role=dialog[aria-modal=true]` `aria-label`), candidate landmarks
  (section `aria-labelledby` text, `role=tab[aria-selected=true]` text, visible headings). It records every candidate
  signal, not just the chosen ones, so the analysis can see what varies.

## 3. Probes

| # | Probe | Pass |
|---|---|---|
| P1 | **Stability, records:** read each screen on ≥ 3 different records (different ids and data) | place + overlay identical on every read; landmark candidates that differ are listed as data |
| P2 | **Stability, sessions and arrivals:** read each screen in 2 fresh sessions and, where possible, by 2 different routes | identical required signals |
| P3 | **Uniqueness:** compare the required signals of all probed screens; for each clash, find a static landmark that separates it | no clash remains after at most one landmark per screen; each clash and its landmark listed |
| P4 | **Dialogs:** open the related action in a dialog; confirm the URL does not change and the overlay reads the action title; check whether the title carries record data (e.g. a record name) | URL unchanged; overlay static, or the data part identified and a rule written to drop it |
| P5 | **Settling:** read immediately after each action with and without `waitForAppian`; repeat 10× per screen | with `waitForAppian`, 0 differing reads |
| P6 | **Toolbar isolation:** inject the spike toolbar (shadow DOM + a shortcut); record a 6–10 action flow with 3 marks; replay the generated spec without the toolbar | the trace holds no toolbar event; marks carry name + fingerprint; the fingerprint with and without the toolbar is identical; Appian behaves the same (same outcome, no console error from the page) |
| P7 | **Take-over:** drive a route with a generated spec to a known state, then start the recorder on that same browser/page (CDP attach or apwt's own session); record 3 actions | the recorder captures from the reached state with its start state named; or a documented FAIL with the reason |
| P8 | **Negative control (L-117):** read a deliberately wrong screen against a stored fingerprint, and a screen after a forced logout | both report "not here" |

## 4. Output

- Evidence in `specs/phase-57-test-flow-model/evidence/57-02/`: per-screen JSON of every read (signals only, no field
  values), the clash table, toolbar and take-over notes. Scrub every file for secrets and personal data before commit,
  including decoded zips and escaped forms (L-105); no screenshots that show user data.
- **Verdict** in this file's As built: PASS / PARTIAL / FAIL per probe, plus:
  - the final fingerprint rules (URL patterns, the dialog-title rule, the landmark rule), which 57-04 implements;
  - the take-over method (attach vs recorder-drives-the-route, 57-04 §4);
  - any decision that must change (hand back to genesis-spec).
- Probe scripts stay in `scripts/probes/` (they are the regression record of this proof).

## 5. As built

*(genesis-dev fills: commits, the probe table with results, evidence paths, the verdict, the rules for 57-04,
decisions, lesson candidates, Resume note.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-082", "ADR-083"]
lessons  = ["L-101", "L-104", "L-105", "L-107", "L-117", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "playwright-appian/planning/BIBLE.md"]
code     = ["genesis/scripts/probes/**", "playwright-appian/src/**"]
upstream = []
```
