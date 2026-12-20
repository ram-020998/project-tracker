# 58-17 — A finished run's Flow tab (genesis v0.86.2)

> **Status:** SPEC-DRAFTED 2026-12-18. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Decision D39.
> Built by **genesis-dev**, reviewed by **genesis-review** (with a real-browser probe), released by **genesis-release**
> as **genesis v0.86.2** (web only; no migration; genesis-workflows, playwright-appian and genesis-fleet unchanged).
> A regression shipped in v0.86.1 by 58-16.

## 1. The defect (reproduced 2026-12-18 on demo-v1, run `r-20b1380e524f`)

Opening a finished run lands on Documents and the URL becomes `/runs/<id>/docs/<output>`. Clicking **Flow** changes the
URL to `/runs/<id>` and at once back to `/runs/<id>/docs/<output>`; Documents stays selected (probe
`/tmp/probe-run-tabs.cjs`: still Documents 3 s after the click). Flow cannot be reached on a finished run.

Cause (code at genesis `v0.86.1`):
- `DocumentsTab.tsx:354-356` auto-opens the output document whenever no document is selected:
  `if (!selected && !tool && outputPath) onSelect(outputPath)`, and `onSelect` navigates to `/docs/<output>`.
- `RunDetailPage.tsx:94` lets a `/docs/…` URL force the tab: `shownTab = … selectedDoc ? "documents" : …`.
- `onTabChange` (`RunDetailPage.tsx:96-102`) stores Flow and navigates to `/runs/<id>` to drop the document; during
  that change the Documents panel is still mounted for a render, sees no selection, and re-opens the output. 58-16's
  seed (a finished run starts on Documents, D37 m1) makes every finished run start there, so every exit bounces.
- The 58-16 tests and review ran in jsdom with stubbed documents and no Flow click after an auto-opened output (L-110).

## 2. The fix

- The Documents tab auto-opens the output **once, on its first view, and only while it is the shown tab**; clearing the
  selection by leaving the tab never re-triggers it. Prefer a rule the page owns (e.g. the page decides the output on
  first view and passes it down; or a once-per-mount ref plus an `isShown` prop) over a second effect race; record the
  choice. A live run's "select the output as soon as it exists" (55-09) keeps working while Documents is shown.
- The URL keeps winning (D37): `/runs/<id>/docs/<name>` still shows Documents; leaving it shows Flow and stays there.
- Check every other way into Flow from a finished run (L-094): the Flow tab, Documents → "Open in step"
  (`/runs/<id>/node/<id>`), the breadcrumb, Back after a document, a direct `/runs/<id>/node/<id>` link. Each lands on
  and stays on Flow.

## 3. Tests and gates

- DOM-recording tests (the 58-16 style: record the tab strip and the URL at every change) on a finished run with an
  output document, each shown failing at `v0.86.1` and passing with the fix: click Flow → Flow stays, URL `/runs/<id>`;
  "Open in step" → Flow with the node; Back from a document → Flow; a live run still auto-opens the output on Documents.
- Real-browser probe (add `scripts/probes/phase58-17-run-tabs.mjs`, based on `/tmp/probe-run-tabs.cjs`): the same
  paths against a served build with a finished run (a fixture or a real store copy), 1280 px, light; it fails at
  `v0.86.1`.
- Gates, one step per message (L-089): `cd genesis/web && npm run lint && npm run typecheck && npm test`; `npm run
  build`, then commit `web/static/` separately and check it with `git show --stat`. Stage by file.

## 4. Review and release

- **genesis-review** on the diff from `v0.86.1`: the cause is fixed, not the symptom; each test fails without the fix;
  the probe runs in a real browser and passes; ADR-090 (the graph renders only from the snapshot) holds.
- **genesis-release:** genesis **v0.86.2** (all four versions, ADR-080; no migration); one CI run before the release
  commit (L-112); tag and push on the user's yes; watch the tag pipeline to the end before calling it green; `gsm
  restart --all` on the user's yes; check `/openapi.json` 0.86.2 and the probe's path on main.

## 5. For genesis-docs (backlog, D39)

1. **The healing workflows never record their deliverable's state pointer**, so their escalation gate refuses Accept
   at a verify escalation although the file exists: `technical-design-analysis` (`_render_document`,
   `graph.py:403`, confirmed live), likely `feature-breakdown-analysis` (`breakdown.html`) and `ux-design-analysis`
   (`analysis.html`). Fix: record the pointer (`record_artifact`) in the assemble step; tests drive the real assemble
   instead of injecting `state["artifacts"]` (L-083). genesis-workflows v0.30.1.
2. **Chat read a gate's `options` (`["reject"]`) as its available actions** and told the user only Reject was offered,
   while `allowed` offered retry, stop, rerun and restart: Chat should read `allowed` for a standard escalation gate.
3. **D38's hand-edited gate event** on demo-v1 (`run_events` seq 61114, run `r-20b1380e524f`): the one event that
   differs from what the gate raised; the backup is `/tmp/demo-v1-genesis-before-r20b-accept.db` (move it somewhere
   kept, or let it go).

## As built

_(filled by genesis-dev)_

## Context manifest

```toml
areas    = ["web-runs"]
adrs     = ["ADR-090", "ADR-089"]
lessons  = ["L-060", "L-089", "L-090", "L-094", "L-110"]
code     = ["genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/run-detail/components/docs/DocumentsTab.tsx", "genesis/web/src/features/run-detail/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-16-run-detail-tab-fixes.md", "tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
upstream = ["58-16"]
```
