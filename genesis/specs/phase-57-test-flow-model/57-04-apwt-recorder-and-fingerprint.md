# 57-04 — playwright-appian: fingerprint reader, trace v2, mark toolbar, recording from a reached state

> **Status:** BUILT 2026-12-03 (playwright-appian `408441d`, review SHIP; As built §6), with the headed manual toolbar check (§5b) and the D-118 confirmation open. SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D27–D30, 57-02 As built §5.3/§5.6). Repo: **playwright-appian** (`src/**`, `tests/**`, `planning/`), own semver →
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
- `apwt analyze` and `apwt generate` accept v1 and v2. An older apwt **refuses** a v2 trace by its version (D37,
  57-04 D-118); a reader that skips the version check ignores the new keys (type-tested both ways).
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

*(genesis-dev, 2026-12-03. Base: playwright-appian `main` `38f87fd`. No version bump, build, tag or publish: v0.4.0
ships at 57-13.)* **Status: built and reviewed (SHIP); the headed manual toolbar check (§5b) is still open, and D-118
needs the user's confirmation.**

### 6.1 Commits (playwright-appian `main`, local, not pushed)

| Commit | What |
|---|---|
| `bbb222a` | The build: `src/fingerprint/`, trace v2, the toolbar, `record start --route`, `--json`, `apwt fingerprint`, tests, D-116..D-120, BIBLE §1.5–§1.7, CHANGELOG, install smoke, `tests/e2e/probe-57-04-acceptance.ts` |
| `9741f80` | Review round 1: M1 (a detached route start past its timeout records nothing), m1 (idle guard before the route), m2 (keyboard), m3 (invariants), n1–n4, D-118/D-119 wording |
| `fdb4e05` | Re-review M2: the idle guard is off from its first line, so a document loaded after a routed start keeps the guard |
| `408441d` | Re-review 2 B1: the host builder no longer shadows the panel's `show()` |

project-tracker: the local commit that adds this As built, `evidence/57-04/acceptance.json` and `reviews/57-04-review.md`.

### 6.2 Public API as built (main entry `playwright-appian`)

- `readStable(page, {gapMs = 300, maxPairs = 6, appianTimeoutMs = 30000}) → Fingerprint | 'unsettled'`;
  `readStableDetailed(page, opts) → {fingerprint, settled, reads, at}` (`at`: the agreeing pair's first read, stamped
  after `waitForAppian`).
- `waitForScreen(page, expected, {timeoutMs = 10000, …ReadOptions}) → {here, last, missing: Signal[]}`. `missing`
  lists every differing signal (`place`, `overlay`, `viewTabs`, `recordType`, `heading`, `section`, `login`,
  `unsettled`, `timeout`).
- `matchFingerprint(expected, fp) → {here, missing}`, `placeOf(href, navPageStub?)`, `toFingerprint(raw)`,
  `settleKey`, `sameFingerprint`, `viewTabsWithin`, `generaliseOverlay` (R2's data-bearing branch), `checkExpected`.
- Types: `Fingerprint`, `FingerprintPlace`, `FingerprintLandmarks`, `ExpectedFingerprint`, `Signal`, `SignalName`,
  `MatchResult`, `ReadOptions`, `ScreenCheck`, `StableRead`.
- `Fingerprint = {place: {path, area}, overlay: string | null, login: boolean, landmarks: {viewTabs, headings,
  sections}}`. `area` is derived from `path` (`sites/<site>`, else the first segment after `/suite/`, else `''`;
  the spec did not define it). `overlay` is `''` for an unlabelled modal. `headings` is read only in an open dialog
  or on a start-process/task page (never a record header, R7).
- `ExpectedFingerprint = {place: {path, area?}, overlay: string | null | {present: true}, landmarks?: {viewTabs?,
  headings?, sections?}, recordType?: {key, viewStubs}}`.
- Recorder subpath: `Recorder` gains `toolbar?: boolean` (default true), `start({route: {route, expected,
  startState, timeoutMs?, deadlineMs?}})`, `discard(reason)`, `RouteStartError {missing, last}`, `describeMissing`,
  `withLandmarks`, `markName`, `toolbarScript`, `TOOLBAR_REMOVE_SCRIPT`; `StopResult` gains `marks` and `landmarks`.
- CLI: `apwt fingerprint [--json]` (agent session, current tab); `record start --route <module> --start-state
  <screen>:<state> --expect <file> [--expect-timeout <ms>] [--json]`; `generate --json`; `MARKS`/`LANDMARKS` in the
  stop output.

### 6.3 Trace v2 schema as built (`playwright_appian.trace.v2`)

v1 plus, all optional at the schema level (the recorder always writes them): `landmarks: {start, end}` (each a
`Fingerprint` or null); `marks: [{after_action, name, fingerprint, at}]` (`after_action` = 0-based index over the
actions in page order, -1 before any); `start_state: {screen, state}` (route starts only); and per action
`landmark: {before, after}` on a page-group start or an action whose before/after differ in place or overlay. One
schema (`$id` `playwright_appian.trace.v2`) validates v1 and v2; `loadTrace`, `analyze` and `generate` read both and
give a v2 trace the same spec as its v1 part. Agent traces stay v1. The contract is in its three homes (`types.ts`,
`trace-keys.ts`, `trace-schema.ts`), tied by `tests/core/trace-schema.test.ts`.

### 6.4 Changed

`src/fingerprint/{model,page-script,read,index}.ts` (new); `src/recorder/{landmarks,toolbar}.ts` (new);
`src/cli/route.ts` (new); `src/recorder/index.ts` (sampler, marks, route start, discard, v2 write);
`src/recorder/listener.ts` (skips toolbar events); `src/recorder/session.ts` (optional `marks`, `landmarks`,
`startState`); `src/cli/{index,sessions}.ts`; `src/cli/agent/observe-commands.ts`, `src/cli/help.ts`,
`src/agent/{protocol,runner,library}.ts` (`fingerprint`); `src/core/{types,trace-keys,trace-schema,taxonomy}.ts`
(`SELECTORS.fingerprint*`, `APPIAN_URL`); `src/generator/index.ts` (v1+v2); `src/index.ts`; `scripts/install-smoke.mjs`;
`vitest.config.ts` (coverage gates 95/95/90 on `model.ts`, `landmarks.ts`); `planning/{DECISIONS,BIBLE}.md`;
`CHANGELOG.md` (Unreleased).

### 6.5 Tests and gates

- Base 95 files / 1423 tests → **102 files / 1498 tests**, all passing (`vitest run --coverage --minWorkers=1
  --maxWorkers=4`, CI's bounds); coverage of `src/fingerprint/model.ts` and `src/recorder/landmarks.ts` is 100%.
  `npm run lint` and `npm run typecheck` clean; `npm run smoke:install` RESULT: PASS (at `bbb222a`).
- New: `tests/fingerprint/model.test.ts` (R1 over every 57-02 URL, R2 incl. the data-bearing branch, R3 subset match
  with conditional views and the vendor negative, R5 forced-logout reads, R6, the negative corpus "host view stored,
  same view with its dialog open", the P5 race read, the Create form's second route as positive control, the offline
  matrix: 0 false / 0 missed over the stable sessions); `tests/fingerprint/page-read.test.ts` (the in-page reader;
  the settle fixture ported: 250 ms plain misses / `readStable` sees, 400 ms sees, 700 ms misses (pinned),
  `waitForScreen` sees at 700 and 2000 ms, past its timeout says what differed; unsettled and login never here);
  `tests/recorder/toolbar.test.ts` (strict-CSP page; no style attribute; bypass and positive corpora; `e.code`
  shortcut with `e.key` "Â"; keyboard; undo; collapsed/expanded; rebuilt after removal and reload);
  `tests/recorder/recorder-v2.test.ts` (one input entry then a mark, a dialog landmark, the route start on the same
  page, the guard before a page's load-time window listener, a slow-loading document after a routed start, the
  refusal, a throwing route); `tests/recorder/landmarks.test.ts` (placement, marks, v1/v2 both ways);
  `tests/cli/record-route.test.ts` and `record-route-timeout.test.ts` (usage errors, `--json`, detach, refusal, the
  start timeout and its backstop, `generate --json`, `apwt fingerprint`); the invariants now cover the page scripts.
- Fixture `tests/fixtures/fingerprint/57-02-reads.json`: 327 reads derived from `evidence/57-02/reads-*.json`
  (signals only, hashes kept, no host or id); never from the raw reads outside git.
- A known flake under load: 5 s CLI tests (pre-existing ones too) time out when the machine's load average is about
  30 and vitest runs unbounded; with CI's worker bounds they pass.

### 6.6 Acceptance on QA (§5b)

Evidence: `evidence/57-04/acceptance.json` (signals only). Sessions were program-opened by Genesis's
`scripts/probes/phase57_session.py` (`state --role contracting-officer`): the credentials were only in that one
subprocess, the probe had none, the saved logins were deleted after each run. QA only, main-frame navigations pinned
to the QA host, `node dist/cli/index.js` (no `npx`), the probe in its own reaped process group (nothing left running).
Credential scan (self-test pass): 0 hits over 327 files (evidence, `src`, `tests`, `planning`).

| Check | Result |
|---|---|
| 30 arrivals at *Update Details*, `readStable` the only read | **PASS**: 30/30 saw the dialog, 0 unsettled, every one settled on the first pair |
| Route-driven start to *Update Details* with the dialog open, 3 actions | **PASS**: started with the dialog open; 3 person actions (type, click the second field, Cancel) = 4 entries (`set_value`, `set_value`, `click`, `submit`), all scoped `dialog:Update Details`; v2, `start_state` set, start landmark overlay *Update Details*. Re-run on the fixed code with a full reload after recording: Alt+Shift+M gave 1 mark, no key entry |
| Refusal with a wrong `--expect` | **PASS**: exit 1, `started: false`, the error names `overlay: expected "Update Name", got "Update Details"`, no trace |
| Headed manual toolbar check (by the user) | **PASS** (57-12 A2, 2026-12-06, on a store copy, QA = merge-assist-dev by the user's sign-off): a v2 trace with 11 actions, exactly 1 `set_value` for the typed field (dialog *Update Details*), 0 key entries, 2 marks (toolbar + Option+Shift+M), 0 toolbar events; nothing saved. Evidence `evidence/57-12/a2-57-04-headed-toolbar.json` |

The recorder ran with `--cdp` to a probe-launched headless Chromium so the probe could act as the person; the route,
check and recording code is the product path. Nothing was saved on QA (every dialog cancelled).

### 6.7 Review

`reviews/57-04-review.md` by genesis-review: round 1 NEEDS_CHANGES (M1, m1–m5, n1–n5); re-review NEEDS_CHANGES (new
M2 from the m1 fix, n6); re-review 2 NEEDS_CHANGES (new B1 from the M2 fix); **re-review 3 SHIP** at `408441d`.
Accepted as is: n5 (a CDP connection left open by `fail()`/`discard()`, as `finish()` does; library callers only) and
n6 (a start that reaches `recording` inside the parent's last 200 ms poll still records; the child's earlier deadline
makes it unreachable unless boot time eats the margin).

### 6.8 Decisions and deviations

- **D-116..D-120** in `planning/DECISIONS.md` (fingerprint reader, settle split, trace v2, toolbar, route start).
- **To confirm with the user — D-118 (review m5):** the spec asked for the v2 id and additive keys; the dev chose
  that an older apwt **refuses a v2 trace by its major** (rather than reading it and dropping landmarks), moved the
  published schema `$id` to v2 and amended BIBLE §1.5 ("a new major may also mark an additive layer a consumer must
  tell apart"). §2's "a v1 reader ignores the new keys" holds for readers that skip the version check (tested).
- **Scrubbing (review m4):** apwt does not scrub mark names or landmark texts (it holds no secret, and the reader never
  reads field values). Genesis's L-105 scan over the capture folder, trace included, does that (57-07).
- `place.area` is derived from the path (the spec named it without a rule).
- The toolbar's modifier keys (Alt, Shift) reach the page before M; the recorder logs no such key.
- A detached route start waits 120 s; the child gets that budget less min(5 s, timeout/4) (`__run --start-timeout`).
- No ADR deviation.

### 6.9 Lesson candidates

1. A probe that launches a browser and then waits for a child process with `spawnSync` blocks the Playwright
   connection that must release the child's new targets: the child's `newContext` storage-state restore aborted,
   `connectOverCDP` hung, `page.goto` timed out. Wait for children asynchronously (seen twice: the QA probe and a test).
2. Two scripts of one feature registered as init scripts both run on every later document: an "idle" copy must be
   inert by construction (off from its first line), not switch itself off at `DOMContentLoaded` (re-review M2).
3. In one ES5 page-script scope a second `function show` silently replaces the first; a page script needs a
   behaviour test of each UI state, not only of its events (re-review 2 B1).
4. A read's timestamp must be taken after the wait that precedes it, or a read that already saw a dialog is dated
   before the click that opened it (n1).

### 6.10 Notes for later sub-specs

- **57-05 (index):** store a screen's fingerprint as `ExpectedFingerprint`: `place.path` (R1 form, e.g.
  `/suite/sites/source-selection/record/<id>/view/summary`), `overlay` (string, null, or `{present: true}` + a
  dialog heading/section), `landmarks.headings` for start-process/task screens, and on record views
  `recordType: {key}` in the screen file (Genesis resolves `viewStubs` = KB `views[].url_stub` ∪ QA-observed tabs;
  apwt only tests "every observed tab ∈ viewStubs"). `area` is informational. Matching ignores `landmarks.viewTabs`
  when `recordType` is given.
- **57-07 (capture):** read `schema_version` `playwright_appian.trace.v2`; keys `landmarks.{start,end}`, per-action
  `landmark.{before,after}` (split candidates: page-group starts and place/overlay changes; may be one action late,
  never invented), `marks[].{after_action,name,fingerprint,at}` (fingerprint null when unsettled), `start_state`.
  `record start --detach --json` / `record stop --json` give `marks` and `landmarks` counts. Run the L-105 scan over
  the trace (mark names are typed text).
- **57-08 (route planner):** the route module's default export is `(page) => Promise<void>`, label-only calls, no
  login or credentials, loadable by Node (`.mjs`/`.js`/`.cjs`; a `.ts` module needs a Node that strips types). Call:
  `apwt record start --detach --json --browser chromium --state <login> --url <start page> --route <module>
  --start-state <screen>:<state> --expect <fingerprint.json> [--expect-timeout <ms>]`. The check is `waitForScreen`
  with a **10 s default** (`--expect-timeout`); a refusal is exit 1 with `{started: false, error, missing?}` (detached:
  `error` only) and no trace. Generated specs use `waitForScreen(page, expected, {timeoutMs})` from the main entry.
  Genesis's apwt subcommand allowlist and the agent skill do not list `fingerprint` yet.

### 6.11 Code-map changes

playwright-appian (not the genesis bible/03 code map): `src/fingerprint/` (the reader), `src/recorder/toolbar.ts`,
`src/recorder/landmarks.ts`, `src/cli/route.ts`; `apwt fingerprint`; the recorder writes trace v2.

### 6.12 Resume note (open items)

1. **The user's headed toolbar check (§5b)**, then record its result here (action count and types only):
   1. `cd ~/repo-gitlab/ramaswamy.u/genesis && P57_HOME=~/Genesis/runs/probe-57-04 .venv/bin/python
      scripts/probes/phase57_session.py state --role contracting-officer --name u`
   2. `cd ~/repo-gitlab/ramaswamy.u/playwright-appian && npm run build && node dist/cli/index.js record start
      --browser chromium --state ~/Genesis/runs/probe-57-04/state/u.json --url <QA site URL> --out
      /tmp/57-04-headed.json`
   3. In the window: open an evaluation and its *Update Details* dialog; type into a text field; click the toolbar
      (bottom right, `apwt ▸ 0`), *Mark state*, click its name field, type a name, Enter. Then click back into an
      Appian field and press **Option+Shift+M** once. Cancel the dialog (save nothing). Ctrl+C in the terminal.
   4. `python3 -c "import json;t=json.load(open('/tmp/57-04-headed.json'));a=[x for p in t['pages_visited'] for x in
      p['actions']];print(len(a),[x['action'] for x in a],len(t['marks']))"` — pass: exactly one input/set_value
      entry for the typed field, no key entry, 2 marks.
   5. `… phase57_session.py drop-state --name u` and delete `/tmp/57-04-headed.json`.
2. **Confirm D-118** (the refuse-by-major choice).
3. Before the 57-13 release: one suite run in the CI image (L-112); the version bump.
4. Leftovers the shell guard would not let the agents delete (no credentials; QA URLs in session files):
   `~/Genesis/runs/probe-57-04/out`, `…/out2`, `~/.playwright-appian/sessions/20261203-062428-061a`,
   `/tmp/57-04-review-probe`, `/tmp/57-04-rr3-neg`.

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-082", "ADR-083"]
lessons  = ["L-088", "L-101", "L-105", "L-107", "L-109", "L-117", "L-119"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-02-live-probe.md", "playwright-appian/planning/BIBLE.md", "playwright-appian/planning/DECISIONS.md"]
code     = ["playwright-appian/src/**", "playwright-appian/tests/**", "playwright-appian/package.json"]
upstream = ["57-02"]
```
