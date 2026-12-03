# 57-04 — playwright-appian: fingerprint reader, trace v2, mark toolbar, recording from a reached state

> **Status:** SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D27–D30, 57-02 As built §5.3/§5.6). Repo: **playwright-appian** (`src/**`, `tests/**`, `planning/`), own semver →
> **v0.4.0** at 57-13. Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** with the
> `genesis-playwright-appian-dev` skill, after 57-02 = PASS; it implements the rules 57-02's As built writes down.
> Every change is **additive**: a v1 trace and every v0.3.x command keep working. Start from `main` (`38f87fd`), not
> from `spike/57-02`.

## 1. One fingerprint reader (D4, D27, D30, L-109)

The rules are **57-02 As built §5.3 R1–R7**, the one home for their detail; this section states what to build.

- New module (e.g. `src/fingerprint/`):
  - `readStable(page, opts) -> Fingerprint | "unsettled"` — the *identify* read (D27): R4's agreeing pairs, 300 ms gap,
    at most 6 pairs.
  - `waitForScreen(page, expected, {timeoutMs = 10000}) -> {here: boolean, last: Fingerprint, missing: Signal[]}` —
    the *expected-screen* check (D27): repeat agreeing-pair reads until `expected` matches or the timeout passes.
    `unsettled`, the login page (R5) and a timeout are never "here".
- `Fingerprint = {place: {path, area}, overlay: string | null, login: boolean, landmarks: {viewTabs: string[],
  headings: string[], sections: string[]}}`:
  - `place.path` is R1's normalised path (ids → `<id>`, query keys only, the hosting `page/<stub>` dropped before a
    `record`/`start-process`/`action`/`task`/`tasks`/`process` segment, a bare site URL resolved through the nav's
    `aria-current="page"` link). A site URL carries no record type (57-02 finding 4), so there is no `recordType`
    field read from the URL.
  - `overlay` is R2 (last visible modal `dialog`/`alertdialog`, `aria-label` or `aria-labelledby` text, screen-reader
    text stripped; never the page title). R2's data-bearing-title branch is implemented but untested on QA (57-12).
  - `viewTabs` are the view stubs in the container of the current record's `aria-current` view link (R3), not every
    `/view/` link on the page.
  - `headings` (first page heading for start-process screens) and `sections` (`aria-labelledby`, sr-only stripped) per
    R3; R6 strips `SCREEN_READER_ONLY_SUFFIX` everywhere; R7's excluded signals are never read.
- An **expected** fingerprint may carry `recordType: {key, viewStubs: string[]}`: it matches when every observed
  `viewTabs` stub is in `viewStubs` (the subset test, D30). apwt never resolves record types itself; Genesis embeds
  the set in generated specs (57-08 §3).
- Landmark text comes from the taxonomy's verified selectors (BIBLE §4; class tokens stay in the taxonomy,
  `tests/invariants/taxonomy-only.test.ts`); the toolbar host is ignored (§3).
- Exposed through the package's public API for generated specs and the recorder, **and** as `apwt fingerprint --json`
  (the current page of a session) for probes and diagnostics. The spike `spike/57-02/fingerprint.mjs` is the
  reference, not code to copy unreviewed.
- State assertions (D5) are not in this module: they are ordinary `expect` calls in the screen file, run by the
  generated spec.

## 2. Trace v2 (additive)

- `playwright_appian.trace.v2` = v1 plus:
  - `landmark` on every action that starts a new page group or opens/closes a dialog (the split candidates of the
    `genesis-test-authoring` skill §4) and on `start` and `end`: the full `Fingerprint` read **before** the action and
    after it (`readStable`, D27);
  - `marks: [{after_action: <index>, name, fingerprint, at}]` from the toolbar (§3);
  - `start_state?: {screen, state}` when the recording started from a reached state (§4).
- `apwt analyze` and `apwt generate` accept v1 and v2. A v1 reader ignores the new keys (type-tested both ways).
- Secret scrubbing (password redaction at capture, BIBLE.md:217; L-105) covers landmark text and mark names.

## 3. The mark toolbar (D16)

- Injected by the recorder into every page of the recorded context, inside a **closed shadow root** on a host element
  with a reserved attribute; positioned fixed bottom-right, draggable, collapsed by default.
- **Look as approved in 57-03 (P9, D36):** a collapsed pill (*Recording · Mark state ⌥⇧M*); expanded with the screen
  read and a one-line name field (Mark / Cancel); a confirmation with *Undo*; Mark disabled while the screen is still
  settling (D27). Neutral colours chosen here (it lives outside Genesis's tokens), legible against Appian's light
  pages, meeting 4.5:1 for text. 57-03's `recorder-toolbar.tsx` and its screenshots are the reference.
- Controls: *Mark state* (opens the name field; Enter confirms), the shortcut, a small list of this recording's marks
  with *undo last*.
- The recorder's listener ignores every event whose target is inside the host. Because the root is closed, the
  toolbar resolves its own targets from the root, not from outside `composedPath()` (57-02 P6 run 1).
- **A window capture-phase guard** (D28) stops toolbar events before Appian's listeners see them, and stops **only**
  events whose target is inside the host.
- **Styling through the CSSOM only** (constructable stylesheets or `element.style` set from script): Appian's CSP
  forbids inline styles (57-02 P6 run 1 logged 7 CSP errors).
- The shortcut keys on `e.code` (macOS Option+Shift+M gives `e.key` "Â"); default Option/Alt+Shift+M, documented.
- The fingerprint reader ignores the host and anything inside it.
- No network calls; no write to the page's DOM outside the host; removed when recording stops.
- Tested with a bypass corpus and a positive corpus (L-088 style): clicks, keys and focus inside the toolbar never
  reach the trace or Appian; a real Appian click beside it still does.

## 4. Recording from a reached state (D11, D23, D29)

- **One method: recorder-drives-the-route** (57-02 P7 T2; `--attach` is dropped).
  `apwt record start --route <module> --start-state <screen>:<state> --expect <fingerprint.json>`: one recorder
  process, signed in from a saved login (as today's recording), opens its page, imports the module's default export
  `(page) => Promise<void>` and runs it with **no capture and no toolbar**, then runs the expected-screen check
  (`waitForScreen`, D27) against `--expect`. On a mismatch it refuses to start (a clear error naming what differed,
  no partial trace). On a match it injects the listener and the toolbar into **that same page and context** and
  records; the trace's `start_state` is set and its first landmark is the start state's fingerprint.
- The route module holds label-only component calls, no login and no credentials (the recorder never holds them,
  ADR-083). Genesis's routed generator produces it (57-08 §3); 57-04 tests with a hand-written route module.
- `--json` output for `record start --detach`, `record start --route` and `generate` (backlog phase-51 item 11), so
  Genesis stops parsing `KEY: value` lines for the new paths.

## 5. Tests and gates

- Unit tests:
  - R1: every URL pattern from 57-02 with ids, the hosting-page drop, the bare-site resolution.
  - R2: the overlay rule, including the untested data-bearing-title branch with a fixture.
  - R3: view-tab extraction from the current record's container only; the subset match (every tab in the set, one tab
    outside → not here); headings and sections with R6's sr-only strip.
  - R4 / D27 (57-02 review M1): port `spike/57-02/settle-fixture.mjs` as a test — at 250 ms the plain read misses and
    `readStable` sees the dialog; at 400 ms `readStable` still sees it; at 700 ms its limit is pinned; and
    `waitForScreen` with the expected dialog sees it at 700 ms and beyond, up to its timeout. `unsettled` is never
    "here".
  - R5: a visible password input is the login page, never "here" (57-02 P8's forced-logout reads as fixtures).
  - Negative corpus (57-02 review m2, m3): add "host view stored, same view with its dialog open"; use the Create
    form's second route as its positive control.
  - Toolbar: CSP-clean styling (no inline style attribute), the window guard, bypass and positive corpora, `e.code`
    shortcut.
  - v1/v2 trace compatibility both ways; the `--route` start check refusing on a mismatch.
- Fixtures come from 57-02's evidence (signals only, scrubbed, L-105) — never from the raw reads outside git.
- `npm run lint && npm run typecheck && npm test`; `npm run build` at the release only.
- `planning/DECISIONS.md` and `BIBLE.md` gain the fingerprint, settle, toolbar and route-driven recording entries (one
  home for apwt's design); they point at 57-02 §5.3 for the rule evidence.

## 5b. Acceptance on QA (before 57-04 is BUILT)

- **Live settle re-check (57-02 review M1):** ≥ 30 arrivals at *Update Details* with `readStable` as the only read;
  every one sees the dialog.
- **Manual toolbar check (headed, by the user):** type into an Appian text field, then click the toolbar's name field;
  the trace shows exactly one input entry for that field (Appian committing on blur is expected, D28); press
  Option+Shift+M on a Mac keyboard and confirm exactly one mark. Capture only the trace's action count and types — no
  screenshot.
- **Route-driven start:** with a hand-written route module to *Update Details* open, the recorder starts there with
  the dialog still open and records 3 actions; with a wrong `--expect`, it refuses.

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
