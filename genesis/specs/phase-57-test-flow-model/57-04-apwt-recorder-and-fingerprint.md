# 57-04 — playwright-appian: fingerprint reader, trace v2, mark toolbar, recording from a reached state

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: **playwright-appian** (`src/**`, `tests/**`, `planning/`), own semver →
> **v0.4.0** at 57-13. Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** with the
> `genesis-playwright-appian-dev` skill, after 57-02 = PASS; it implements the rules 57-02's As built writes down.
> Every change is **additive**: a v1 trace and every v0.3.x command keep working.

## 1. One fingerprint reader (D4, L-109)

- New module (e.g. `src/fingerprint/`): `readFingerprint(page, opts) -> Fingerprint` and
  `matchFingerprint(page, expected) -> {here: boolean, missing: Signal[], extra?: …}`.
- `Fingerprint = {place: {site?, page?, group?, recordType?, view?, report?, area}, overlay: string | null,
  landmarks: {sections: string[], tabs: string[], headings: string[]}}`. `area` is the coarse kind (`sites`,
  `tempo`, `task`, `report`, `design`, …) from 57-02's URL rules; per-instance segments (record reference, task id,
  action id, process ids) are never stored.
- Reads only after `waitForAppian` settles (the timeout is an error, not "here"). The overlay is the **top** modal
  dialog only. The dialog-title rule from 57-02 P4 (dropping a data part, if any) lives here and nowhere else.
- Landmark text is taken from the taxonomy's verified selectors (BIBLE §4; class tokens stay in the taxonomy,
  `tests/invariants/taxonomy-only.test.ts`).
- Exposed through the package's public API for generated specs (Genesis's routed specs call `matchFingerprint` at each
  checkpoint, 57-08) **and** as `apwt fingerprint --json` (prints the current page's fingerprint of a session) for
  probes and diagnostics.
- State assertions (D5) are *not* in this module: they are ordinary `expect` calls written in the screen file and run
  by the generated spec.

## 2. Trace v2 (additive)

- `playwright_appian.trace.v2` = v1 plus:
  - `landmark` on every action that starts a new page group or opens/closes a dialog (the split candidates of the
    `genesis-test-authoring` skill §4) and on `start` and `end`: the full `Fingerprint` read **before** the action and
    after it settles;
  - `marks: [{after_action: <index>, name, fingerprint, at}]` from the toolbar (§3);
  - `start_state?: {screen, state}` when the recording started from a reached state (§4).
- `apwt analyze` and `apwt generate` accept v1 and v2. A v1 reader ignores the new keys (type-tested both ways).
- Secret scrubbing (password redaction at capture, BIBLE.md:217; L-105) covers landmark text and mark names.

## 3. The mark toolbar (D16)

- Injected by the recorder into every page of the recorded context, inside a **closed shadow root** on a host element
  with a reserved attribute; positioned fixed, draggable, collapsed by default.
- Controls: *Mark state* (opens a one-line name field; Enter confirms), a shortcut (the dev picks one Appian does not
  use; documented), a small list of this recording's marks with *undo last*.
- The recorder's listener ignores every event whose composed path includes the host (no trace entry). The fingerprint
  reader ignores the host and anything inside it.
- No network calls; no write to the page's DOM outside the host; removed when recording stops.
- Tested with a bypass corpus and a positive corpus (L-088 style): clicks, keys and focus inside the toolbar never
  reach the trace; a real Appian click beside it still does.

## 4. Recording from a reached state (D11, D23)

- Method per 57-02 P7:
  - **Attach** (preferred): `apwt record start --attach <session> --start-state <screen>:<state>` starts the recorder
    on a page Genesis's routed spec already brought to the state.
  - **Fallback:** `apwt record start --route <generated-route-spec> --start-state …`: the recorder first runs the given
    route spec in its own context (no toolbar, no capture), checks the target fingerprint, then starts capturing.
- Either way the trace's first landmark must match the start state's fingerprint, or the recording does not start
  (a clear error, no partial trace).
- `--json` output for `record start --detach` and `generate` (backlog phase-51 item 11), so Genesis stops parsing
  `KEY: value` lines for the new paths.

## 5. Tests and gates

- Unit tests for URL rules (every pattern from 57-02, with ids), the dialog rule, landmark extraction (fixtures from
  57-02's evidence, scrubbed), toolbar isolation, v1/v2 compatibility.
- `npm run lint && npm run typecheck && npm test`; `npm run build` at the release only.
- `planning/DECISIONS.md` and `BIBLE.md` gain the fingerprint and toolbar entries (one home for apwt's design).

## 6. As built

*(genesis-dev fills: commits, the public API, the trace v2 schema as built, test counts, decisions, lesson candidates,
notes for 57-05/57-07/57-08.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-082", "ADR-083"]
lessons  = ["L-088", "L-101", "L-105", "L-107", "L-109", "L-117", "L-119"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-02-live-probe.md", "playwright-appian/planning/BIBLE.md", "playwright-appian/planning/DECISIONS.md"]
code     = ["playwright-appian/src/**", "playwright-appian/tests/**", "playwright-appian/package.json"]
upstream = ["57-02"]
```
