# 58-16 — Run Detail tab fixes after the post-release review (genesis v0.86.1)

> **Status:** SPEC-DRAFTED 2026-12-16. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Decision D37.
> Source: `reviews/58-10-post-release-review.md` (project-tracker `ca5f6fb`; NEEDS_CHANGES on `e540dd2e`, `19f22eb7`
> fine as shipped). Built by **genesis-dev** in the same checkout as 58-14 and 58-15, reviewed with them, released with
> them as **genesis v0.86.1**. The reviewer's tested scratch clone is `/tmp/58-10-postrev/` (the test code is in the
> report; delete the clone when this is built).

## 1. Scope

- **M1 — the regression test `e540dd2e` lacks.** The shipped "review m1" test passed 5/5 with the fix reverted. Add
  the reviewer's test (code in the report): it records the tab strip at every DOM change while leaving `/resolve`,
  and asserts no frame shows the Resolve tab gone with no tab selected. Show it failing with `e540dd2e`'s fix reverted
  and passing with it (5 runs each, as the reviewer did).
- **m1 — Flow for one frame before Documents.** Opening a finished run, or a link straight to a document
  (`/runs/:runId/docs/:docName`), draws Flow for one frame first.
- **m2 — the breadcrumb out of `/resolve` (D37: opens Flow).** On an escalated run, leaving `/resolve` by the run's
  breadcrumb changes the URL but keeps the Resolve tab. After the fix the breadcrumb lands on `/runs/:runId` with
  Flow, as a reload of that URL does.
- **The fix for m1 and m2:** as `e540dd2e` did for Resolve, work out the shown tab during render from the URL and the
  run data, and remove the three effects that switched a stored tab after the fact (the reviewer's scratch clone shows
  the change). The tab always follows the URL; the graph still renders only from the snapshot (ADR-090).
- **Nit:** `19f22eb7`'s comment says route support started in apwt 0.4.1; it started in 0.4.0.
- Each of m1 and m2 gets a DOM-recording test like M1's, shown failing without its fix.
- Out: the backend timing flake `test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` (backlog).

## 2. Gates

One step per message (L-089): `cd genesis/web && npm run lint && npm run typecheck && npm test`; then `npm run build`;
then commit `web/static/` separately and check it with `git show --stat`. Stage by file. Commit locally; never push or
tag.

## 3. Review and release

genesis-review takes this diff with 58-14 and 58-15 (from the v0.86.0 tag) and closes the post-release review's M1,
m1, m2 and the nit in `reviews/58-10-post-release-review.md` as a new round. Released with them as genesis v0.86.1.

## As built

_(filled by genesis-dev)_

## Context manifest

```toml
areas    = ["web-runs"]
adrs     = ["ADR-090", "ADR-089"]
lessons  = ["L-060", "L-089", "L-094", "L-110"]
code     = ["genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/run-detail/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/reviews/58-10-post-release-review.md", "tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
upstream = ["58-10"]
```
