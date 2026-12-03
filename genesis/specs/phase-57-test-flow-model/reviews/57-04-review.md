# Review 57-04 — playwright-appian base 38f87fd, change bbb222a (genesis-review, 2026-12-03)

What this change does: it adds one screen-fingerprint reader (`src/fingerprint/`: `readStable`, `waitForScreen`,
the R1–R7 model and the D30 view-stub subset match), exported from the main entry and as `apwt fingerprint`. The
recorder now writes `playwright_appian.trace.v2` (v1 plus `landmark`, `landmarks`, `marks`, `start_state`), samples
the page with `readStable` while it records, and injects a "Mark state" toolbar (closed shadow root, window
capture-phase guard, one constructable stylesheet, Alt/Option+Shift+M on `e.code`). `record start --route
--start-state --expect` drives a route module on the recorder's own signed-in page, checks the screen and refuses on
a mismatch; `--json` is added to `record start` and `generate`.

Reviewed: `git diff 38f87fd..bbb222a` (one local commit, `bbb222a0`, 37 files), the call sites of `loadTrace`,
`Recorder.start`/`stop`, `startDetached`/`runSession` and the trace-version constants in playwright-appian, genesis
(`genesis/integrations/apwt/client.py`, `genesis/testexec/recording.py`) and genesis-workflows; the tests of the
changed code; 57-04 §1–§5b, 57-02 As built §5.3 R1–R7 and §5.6, 57-01 D27–D30. The dev's acceptance evidence is
`evidence/57-04/acceptance.json` (uncommitted).

## Checklist

### ADRs
- [N/A] ADR-011 — reliability trio: no workflow agent node changed (playwright-appian only).
- [N/A] ADR-019 — `CORE_MAJOR`: genesis-core untouched.
- [N/A] ADR-021 — gate policy: no workflow graph changed.
- [N/A] ADR-026 — localhost bind: no server added. The toolbar uses Playwright bindings, not a socket.
- [N/A] ADR-028 — `/api`: no Genesis endpoint.
- [N/A] ADR-029 — registry trust: no registry entry. Genesis's apwt subcommand allowlist does not yet know `fingerprint` (fails closed; a 57-05+ concern, see Not checked).
- [N/A] ADR-031, ADR-032, ADR-033, ADR-034, ADR-045 — chat and credits: untouched.
- [N/A] ADR-046 — install path: unchanged (no version bump; 0.4.0 at 57-13).
- [N/A] ADR-047, ADR-049, ADR-061, ADR-062, ADR-063, ADR-065, ADR-068, ADR-069, ADR-074, ADR-076, ADR-078, ADR-084, ADR-085, ADR-087, ADR-091, ADR-094 — none of their surfaces is in this diff.
- [N/A] ADR-077 — agent-system rules: no agent config changed; this review ran without `--trust-all-tools`.
- [N/A] ADR-080 — monorepo layout: playwright-appian is its own repo (51-01 D19).
- [N/A] ADR-081 — test workspace: no Genesis catalog or workspace code. The route module is a file the caller gives; 57-08 places it.
- [OK] ADR-082 — QA only, app data through the UI only. The acceptance ran on QA as the contracting-officer test user; the recorded actions were typing into the *Update Details* dialog and Cancel, so nothing was saved (`acceptance.json` notes). The probe pins main-frame navigations to the QA host (`tests/e2e/probe-57-04-acceptance.ts:54-71`). The recorder itself has no host pin, as in 0.3.x; Genesis controls `--url`.
- [OK] ADR-083 — credentials never reach the recorder or the route. `--route` runs on a page signed in from `--state` (`src/recorder/index.ts:366-372`); the route module type is `(page) => Promise<void>` with no credential argument (`src/cli/route.ts:76-86`), and the help says "no credentials" (`src/cli/index.ts:150-152`). The route is arbitrary Node code in the recorder process: the accepted Phase-52 isolation risk, unchanged.
- [N/A] ADR-086 — Kiro start: untouched.
- [N/A] ADR-089 — escalation gate: untouched.

### Lessons
- [N/A] L-017, L-045, L-113, L-116 — chat/Kiro trust: untouched.
- [N/A] L-025, L-027 — ruff pins: no Python change.
- [N/A] L-030, L-089 — genesis web bundle: no web change.
- [N/A] L-044 — ACP surface: untouched.
- [N/A] L-051, L-056, L-057, L-099, L-119 — release, pins, tarball fetch: no release in this sub-spec (0.4.0 at 57-13). The local commit holds every changed file (`git status --short` clean after build and test).
- [N/A] L-061, L-091, L-096, L-103, L-125, L-128, L-130 — finalizers, SQLite, routes, path-from-id, mtime: none in this diff.
- [N/A] L-081 — no new default that turns a job on or a new stored home. (The recorder writing v2 by default is covered under "additive compatibility" below and m5.)
- [N/A] L-087, L-092, L-098, L-100 — docs migration, pytest layout, pip, CI variables: none.
- [OK] L-088 — the toolbar's guard has a bypass corpus (`tests/recorder/toolbar.test.ts:164` "bypass corpus: clicks, typing, Enter, Escape, focus, wheel and drag…") and a positive corpus (`:197` "positive corpus: a click, typing and a key on the page beside the toolbar…"), on a strict-CSP page, with page listeners on window capture, window bubble, document and body. Gaps: both corpora install the guard before the page's listeners, so the routed start's late injection is untested (m1), and keyboard activation is in neither corpus (m2).
- [N/A] L-090 — no table layout.
- [OK] L-094 — consumers of the changed contract: `loadTrace` is the one version gate (`src/generator/index.ts:51-57`); the other writers stay v1 by design (`src/agent/log-to-trace.ts:281`, `src/recorder/consolidate.ts:546`, which `withLandmarks` lifts to v2). Genesis reads traces leniently (`genesis/testexec/recording.py:386-391`) and parses `record start`/`stop` as `KEY: value` or `--json` dicts (`genesis/integrations/apwt/client.py:302-336`), so the added `MARKS`, `LANDMARKS`, `marks` and `landmarks` keys are additive. genesis-workflows holds only a v1 fixture. No reader checks `schema_version == v1`.
- [OK] L-101 — the probe runs the built CLI with `process.execPath` (`tests/e2e/probe-57-04-acceptance.ts:174`), not `npx`; I ran every CLI call as `node dist/...` or `npx --no-install`.
- [N/A] L-104 — reaping: the probe ran in the genesis harness's process group (`acceptance.json` "what"); no new daemon type in apwt.
- [OK] L-105 — scrub. The fingerprint reads labels and link targets only, never an input value (`src/fingerprint/page-script.ts:1-8`, and `textOf` takes `textContent`, which carries no input value); `tests/fingerprint/page-read.test.ts:96` asserts no title, header or value. The fixture `tests/fixtures/fingerprint/57-02-reads.json` has no `http`, host or id (`grep -c http` = 0; ids are `<id>`). The dev reports a 0-hit scan over 175 files with the self-test passing; I did not re-run it (Not checked). Mark names are not scrubbed (m4).
- [VIOLATION] L-107 — every error path must reach a terminal state. The route refusal does: `driveRoute`'s `fail` closes the context, and the browser unless over CDP (`src/recorder/index.ts:406-412`), and the session turns FAILED (`tests/cli/record-route.test.ts:184`). The detached start timeout does not: the parent reports "did not start", but the child goes on to record and writes a trace (M1).
- [OK] L-109 — one reader: the recorder (`src/recorder/index.ts:15-16`), `apwt fingerprint` (`src/agent/runner.ts:555-558`), the public API (`src/index.ts:191-216`) and the acceptance probe (`probe-57-04-acceptance.ts:24`) all use `src/fingerprint/`. `TOOLBAR_HOST_ATTR` has one home that the listener imports (`src/recorder/listener.ts:21`). One small re-declaration of the shape: n2.
- [OK] L-110 — what ran: I ran lint, typecheck, build, the full suite with coverage and the install smoke myself at `bbb222a` (Gates). Live acceptance claims rest on the dev's evidence file.
- [OK] L-111 — live acceptance is still open: the headed manual toolbar check (57-04 §5b, second bullet) has not been done. This review does not count it as passed.
- [N/A] L-112 — no release commit here. Before the 57-13 release, run the suite once in the CI image: the new real-browser tests need Chromium, and they skip if it is missing (`describe.skipIf(!browserInstalled)`).
- [N/A] L-115 — no SKILL.md change.
- [OK] L-117 — the product's own shapes: the acceptance ran the product CLI path (`record start --detach --json --cdp … --state <saved login> --url … --route … --expect …`), with a negative control that must fail (a wrong `--expect` refused, exit 1, no trace). The only harness substitution is `--cdp` to a probe-launched headless Chromium in place of `--browser chromium` headed, so the probe could act.
- [N/A] L-129, L-131 — memory: untouched.

### BIBLE invariants and the brief's checks
- [OK] Lean main entry: `src/fingerprint/read.ts` imports only types from `@playwright/test` plus `../wait.js`, which the main entry already exports. `tests/invariants` (lean runtime, dual build) passes.
- [VIOLATION, minor] Taxonomy-only: `page-script.ts` builds `[class*="…"]` itself, and the invariant does not scan the new modules (m3).
- [OK] Label-only output: the generator is unchanged; a v2 trace generates the same spec as the v1 trace inside it (`tests/recorder/landmarks.test.ts:170`). The fingerprint never emits a locator.
- [OK] Trace contract in three places: `types.ts`, `trace-keys.ts` (seven new key maps, `satisfies Presence<…>`) and `trace-schema.ts` (seven new `$defs`), tied by `tests/core/trace-schema.test.ts:121-131`.
- [OK, not guarded] ES5 page scripts: my copy of the architecture invariant's checks over `FINGERPRINT_SCRIPT`, `toolbarScript()` and `TOOLBAR_REMOVE_SCRIPT` finds no ES2015+ syntax, and each parses with `new Function`. The invariant does not include them (m3).
- [OK, deviation to record] Additive compatibility: v1 traces load and generate byte-for-byte as before (`landmarks.test.ts:163`, the golden spec); every 0.3.x command and output line is unchanged, and only keys were added; the install smoke passes. An older apwt refuses a v2 trace, which goes beyond §2's "a v1 reader ignores the new keys" (m5).
- [OK, with nit] Landmark placement versus 57-04 §2: `withLandmarks` (`src/recorder/landmarks.ts:77-110`) puts `landmark` on every page-group start and on every action whose before/after reads differ in place or overlay. That set includes every dialog open and close, plus place changes inside a group, so it is a superset of §2's split candidates. `landmarks.start`/`end` are set; `start` is the checked fingerprint on `--route`. `before`/`after` come from the sampler (the last stable read at or before the action, the first after it and no later than the next), so a fast person's change lands one action late and is never invented (`landmarks.test.ts:74`). Marks get `after_action` over the actions in page order. Timestamp detail: n1.

### Gates (run by me at `bbb222a`, tree clean)
- [OK] `npm run lint` (eslint + prettier) — clean.
- [OK] `npm run typecheck` — both tsconfigs clean.
- [OK] `npm run build` — clean (needed by `tests/cli`; dist is git-ignored, and `git status --short` stays empty).
- [OK] `npx --no-install vitest run --coverage` — **101 files, 1486 tests passed**; thresholds met (`src/fingerprint/model.ts` and `src/recorder/landmarks.ts` at 100/100/100). The act.test.ts flake did not occur.
- [OK] `npm run smoke:install` — RESULT: PASS (including "generate --json prints one document", "record start --route alone is a usage error: exit 2", "the main entry exports the fingerprint reader").
- [N/A] genesis pytest/ruff, genesis web, genesis-workflows gates — no change in those repos.

## Findings

### Blockers
None.

### Majors
- M1 **A detached `--route` start that times out still records, and nothing bounds the route** (`src/cli/sessions.ts:127`, `:168-180`). What: on the 120 s start timeout, `startDetached` reports `did not start` (exit 1, `{started: false}`) and writes the stop file. But `runSession` reads the stop file only after `recorder.start()` has returned. A child still inside the route or `waitForScreen` therefore goes on to `recording`, sees the stop file, stops and writes a v2 trace at `--out`. The session ends STOPPED with reason `requested`, not FAILED. Concrete case, run at `bbb222a` (`/tmp/57-04-review-probe/detach-timeout.mjs`: a route that waits 6 s, start timeout 2 s, a shared `PLAYWRIGHT_APPIAN_HOME`): `parent exit code: 1`, then 12 s later `session status: stopped | reason: requested` and `trace exists: true total_actions=0`. Genesis is told the recording never started, yet the session reads as a normal stop with a trace at the path it gave, contrary to D-120's "no trace written". A route that never settles has no deadline in the child, so that child and its browser context never end. I inferred that case from the code and did not run it. The new branch has no test. Fix: (1) in `runSession`, right after `recorder.start()` returns, if the stop file exists, close the recorder without writing a trace and transition to `failed` ("start timed out"); this needs a small `Recorder` close-without-trace path, or `stop()` with a no-write flag. (2) Give the child the same deadline: race `route(page)` plus `waitForScreen` against the remaining start budget inside `driveRoute`, so a hung route throws `RouteStartError` and reaches `fail()`. (3) Add a `tests/cli/record-route.test.ts` case that calls `startDetached(..., timeoutMs)` with a slow route and asserts FAILED, no trace, and the child gone. If skipped: Genesis 57-08's Record-from-here sees a stray empty recording after a slow route, or leaks a recorder.

### Minors
- m1 **On `--route` the window guard is installed after the page's own scripts** (`src/recorder/index.ts:372`, `:379-392`; D-119 "installed before any page script"; BIBLE §1.7). What: on a routed start the document already exists. The toolbar's init script only reaches later documents, so the guard goes in through `inject()` after Appian's scripts have run. Any window capture-phase listener the page registered at load then sees toolbar events. Concrete case (`/tmp/57-04-review-probe/route-guard.mjs`): a page that registers `window.addEventListener('click', …, true)` at load, a no-op route, then a click on the toolbar gives `page window-capture listener saw: ["wc:DIV:toolbar"]`. Document-level and element listeners are still stopped, so the exposure is limited to window-capture listeners, and I don't know whether Appian has any. The routed start is the path that opens on a modal dialog. Fix: `context.addInitScript(toolbarScript)` with the guard idle (built off, no host) **before** `driveRoute`, so every document the route reaches gets the guard first; switch it on after the check. Alternatively, correct D-119/BIBLE §1.7 to say "on every new document" and add the late-injection case to the bypass corpus. If skipped: the D28 claim is false on the one path 57-08 uses.
- m2 **The toolbar's buttons do nothing from the keyboard** (`src/recorder/toolbar.ts:199`, `:232-241`). What: a click is resolved through `root.elementFromPoint(e.clientX, e.clientY)`. A keyboard-made click (Enter or Space on a focused button) has `clientX = clientY = 0`, which hits nothing in the root. Concrete case (`/tmp/57-04-review-probe/probe.mjs`, part B): Tab from the page field puts focus in the toolbar host (`true`), and Enter then Space leave the toggle at `"apwt ▸ 0"`, still collapsed. *Undo last* has no shortcut, so a keyboard-only user cannot undo. Fix: when `e.detail === 0`, take the target from `root.activeElement`; add one keyboard case to each corpus.
- m3 **The new page scripts sit outside the taxonomy-only and ES5 invariants, and one builds a class selector** (`src/fingerprint/page-script.ts:20`, `:93`, `:102`; `tests/invariants/taxonomy-only.test.ts` file list; `tests/invariants/architecture.test.ts:70-74`). What: `srOnly: '[class*="${SCREEN_READER_ONLY_SUFFIX}"]'` is a class-substring selector built outside `taxonomy.ts`. The invariant's own scanner, run over the file, reports `class attribute selector: "[class*=\"${}\"]"`. The `/record/<id>/` and `/view/<stub>` URL patterns are hard-coded although `APPIAN_URL` exists for that. Neither `src/fingerprint/page-script.ts` nor `src/recorder/toolbar.ts` is in the taxonomy scan or the ES5 check, although 57-04 §1 names the taxonomy invariant. Fix: add `SELECTORS.screenReaderOnly` (with a `// verified:` line) and the two URL patterns to `APPIAN_URL`; add `FINGERPRINT_SCRIPT` and `toolbarScript()` bodies to the ES5 `scripts` list and `page-script.ts` to the taxonomy scan (with the agent page-script style exemption for its literals if needed).
- m4 **Mark names are not scrubbed, though 57-04 §2 says scrubbing covers them** (`src/recorder/landmarks.ts:55-63`; `src/recorder/index.ts:278`). What: `markName` only trims and caps, so whatever a person types into the name field lands verbatim in `trace.marks[].name`, and so does a field label that holds data in `landmark` texts. The recorder holds no secret to scrub against, so the only real control is Genesis's L-105 scan over the capture folder. Fix: say so in 57-04 §6 As built and in D-119, naming who scrubs and where (the 57-07/57-08 capture path runs `scan` on the trace before commit), instead of leaving §2's sentence unmet.
- m5 **A spec deviation is recorded as a user decision** (`planning/DECISIONS.md:110` D-118; `CHANGELOG.md` "Changed"; `src/core/trace-schema.ts:11`). What: 57-04 §2 says "A v1 reader ignores the new keys". The build instead makes an older apwt refuse a v2 trace by its major, and it changes the published schema's `$id` to `…trace.v2`. D-118's "Who" column says "User (Genesis 57-04 §2)", but the refuse-by-major choice and the BIBLE §1.5 amendment were the dev's. The choice is sound: an old generator cannot silently drop landmarks. But it needs the user's yes. Fix: mark D-118 "Agent, 2026-12-03, to confirm" and list it under 57-04 §6 decisions/deviations for confirmation.

### Nits
- n1 **Observation time is the settle time, not the read time** (`src/recorder/index.ts:247`). What: a pair whose two reads straddle an action but still show the old screen (the P5 race, where the call starts late) is stamped after the action. On a page-group start, `landmark.after` can then be the screen before the click. Fix: stamp `at` with the time of the agreeing pair's first read (return it from `readStableDetailed`).
- n2 `src/cli/agent/observe-commands.ts:194-203` re-declares the `{settled, reads, fingerprint{…}}` shape inline instead of `import type { StableRead }` (one home, L-109).
- n3 `GUARDED_EVENTS` (`src/recorder/toolbar.ts:31-63`) has no `pointercancel`, `touchmove` or `dragstart`, and `drag` is cleared only on `pointerup`. After a `pointercancel` the next page mousedown is swallowed once.
- n4 BIBLE §2.6 (`planning/BIBLE.md:95`) still says the trace id `playwright_appian.trace.v1` is unchanged; the recorder now writes v2.
- n5 `driveRoute`'s `fail()` in CDP mode closes the context but not the CDP connection (`src/recorder/index.ts:408-410`). The CLI exits, so this matters only to a library caller of `Recorder`.

## Not checked
- The headed manual toolbar check (57-04 §5b): an Appian field typed then the toolbar field clicked gives one input entry, and Option+Shift+M on a Mac keyboard gives one mark. It needs the user and is **not passed**.
- Whether Appian 26.x registers window capture-phase listeners (m1's real exposure), and the toolbar on a routed Appian page: the acceptance's routed recording had the toolbar injected but never clicked it.
- The credential scan over the 57-04 evidence and probe output: the dev reports 0 hits over 175 files with the self-test passing; not re-run by me.
- The case of a route that never returns in a detached child (M1 part 2): inferred from code, not run.
- The 57-04 evidence file is uncommitted in project-tracker; acceptance claims rest on it.
- The suite in the CI image (L-112): not run; run it before the 57-13 release.
- Genesis's apwt subcommand allowlist and agent skill do not list `fingerprint` yet: out of scope for 57-04, needed before an agent uses it.
- A side effect of my probing: one finished (stopped, 0-action) test session folder was left at `~/.playwright-appian/sessions/20261203-062428-061a` (my first probe run used the default home). The shell guard denied its deletion; it is harmless and the user may delete it.

## Verdict: NEEDS_CHANGES

Fix M1, with a test, before 57-04 is BUILT. m1–m5 should be fixed or answered in the As built; m5 needs the user's
confirmation. Re-review scope: `git diff bbb222a..<fix>` plus the new test, the gates, and the probe
`/tmp/57-04-review-probe/detach-timeout.mjs`, which should then report FAILED, no trace and the child gone.

---

# Re-review 57-04 — fix 9741f80 on bbb222a (genesis-review, 2026-12-03)

What the fix does: a detached `--route` start gets a child-side deadline (`record __run --start-timeout` = the
parent's timeout less min(5 s, timeout/4)), and `runSession` discards a start that returns after the parent gave up
(`Recorder.discard`, FAILED, no trace) (M1). On `--route` an idle copy of the toolbar guard becomes a context init
script before the route runs (m1). Keyboard clicks act on the focused control (m2). The page script takes its class
selector and URL patterns from the taxonomy, and both invariants now cover the new page scripts (m3). D-118 and D-119
are reworded (m4, m5). `StableRead.at` dates a read by the agreeing pair's first read (n1), observe-commands imports
`StableRead` (n2), three more events are guarded (n3), and BIBLE §2.6 is fixed (n4).

Reviewed: `git diff bbb222a..9741f80` (15 files, +317 −47), the full `toolbar.ts` page body, `Recorder.start`,
`inject`, `installToolbar` and `driveRoute` in `src/recorder/index.ts`, and `startDetached`/`runSession` in
`src/cli/sessions.ts`. I also re-ran my first-round probes and wrote one new probe for the m1 fix.

## Gates (run by me at 9741f80, tree clean)
- [OK] `npm run lint` clean; `npm run typecheck` clean; `npm run build` clean.
- [OK] `npx --no-install vitest run --coverage`: **102 files, 1496 tests passed**, thresholds met. Both new
  `record-route-timeout.test.ts` cases passed (4.3 s and 1.4 s).
- [OK] `npm run smoke:install`: RESULT: PASS.

## Status of the first-round findings
- M1 **fixed.** The probe `/tmp/57-04-review-probe/detach-timeout.mjs`, run with a fresh `PLAYWRIGHT_APPIAN_HOME`
  (`/var/folders/…/rv-apwt-home-9GifQi`), gave: `parent exit code: 1 | trace exists right after: false`, then 12 s
  later `session status: failed | error: the start did not finish within 1500 ms` and `trace exists: false`. The
  session folder holds only `recorder.log`, `session.json` and `stop`, and `ps -ww` shows no `record __run` process
  (pid 9632 gone). A hung route cannot keep the child alive: `record __run` ends with
  `process.exit(await runSession(...))` (`src/cli/index.ts:276`). Both halves are tested: the child's own deadline
  (`record-route-timeout.test.ts` "a slow route…", which checks FAILED, the child's message, the pid gone and no
  trace) and the backstop (a real `record __run` child with the stop file already written, which checks FAILED, no
  trace and no `_debug.json`). One small race window is left: n6.
- m1 **fixed for the first document, but the fix breaks later documents** (new major M2 below). My first-round probe
  `route-guard.mjs` now gives `page window-capture listener saw: []`, and the new recorder-v2 route case pins that
  result with a positive control.
- m2 **fixed.** `toolbar.ts:248` takes `root.activeElement` when `e.detail === 0`. My probe with Enter alone
  (`probe-enter.mjs`) leaves the toggle at `"apwt ▾"` (open). The first-round probe pressed Enter and then Space on
  the toggle, which opens it and closes it again, so its "collapsed" result is now the correct outcome. The test
  "keyboard: Tab into the toolbar, Enter and Space…" asserts `calls` = `['mark', 'undo']`, and that the page hears
  only its own button's Tab.
- m3 **fixed.** `srOnly: SELECTORS.screenReaderOnly`, which already has a `// verified:` line
  (`taxonomy.ts:407-409`). `APPIAN_URL.recordPattern` and `viewPattern` match the old literals.
  `architecture.test.ts` checks `FINGERPRINT_SCRIPT`, `toolbarScript()` normal and idle, and `TOOLBAR_REMOVE_SCRIPT`.
  The taxonomy invariant now scans `read.ts` and checks page-script's `BODY` for `---`, `[class` and the URL
  fragments, and the rest of that module with the generic scanner. My `es5.mjs` probe still parses all three scripts.
- m4 **answered.** D-119 now says apwt does not scrub mark names or landmark texts, and that Genesis's L-105 scan over
  the capture folder (57-07) does. The As built must repeat it, as the dev says it will.
- m5 **answered.** D-118 "Who" reads "Agent (Genesis 57-04 dev), 2026-12-03, **to confirm with the user**" and names
  the three choices the dev made. It still needs the user's yes, recorded in the As built.
- n1 fixed (`read.ts`: `at` is stamped after `waitForAppian`, just before the evaluate, and the agreeing pair's first
  `at` is returned). n2, n3 and n4 fixed as described. n5 is accepted as is: only a library caller is affected, and
  `discard()` behaves the same way in CDP mode.

## New findings

### Majors
- M2 **On a routed recording, any document loaded after the start loses the toolbar guard and Mark state**
  (`src/recorder/toolbar.ts:107`, `:110`, `:268-269`; `src/recorder/index.ts:414`). What: the idle script is a
  context init script for the whole recording, not just for the route. On a new document during recording, both init
  scripts run at commit, in the order they were added. (1) The idle script finds no `__apwtToolbar`, installs the
  guard with `off = false`, and defers `start()` to `DOMContentLoaded`, because `readyState` is `loading`. (2) The
  normal script finds `__apwtToolbar` and calls `restore()`, which sets `off = false` and builds the host. `inject()`
  on `framenavigated` does the same. (3) At `DOMContentLoaded`, the idle script's `start()` sets `off = true`. From
  then on the guard passes everything. Nothing turns it back on: the collector's re-inject probe checks only the
  listener (`LISTENER_ALIVE_EXPR`), so the toolbar stays visible but is dead. Concrete case: the new probe
  `/tmp/57-04-review-probe/route-nav-slow.mjs` records, clicks a link to a full navigation to `/two`, whose body loads
  a script the server delays by 1.5 s, then clicks the toolbar and presses Alt+Shift+M in a page field. Results:
  - unrouted control: page window-capture saw `["kd:AltLeft","kd:ShiftLeft"]`, `marks: 1`.
  - routed: page window-capture saw `["wc:DIV:toolbar","kd:AltLeft","kd:ShiftLeft","kd:KeyM"]`, `marks: 0`.

  With a page that has no slow script (`route-nav.mjs`), `DOMContentLoaded` fires before `inject()`'s evaluate, which
  turns the guard back on, so both trials pass. The failure therefore depends on timing, and Appian's
  script-heavy documents are the slow case. The same sequence runs in a new tab during a routed recording, through
  the context `page` event. In the failing state, D28 no longer holds (all page listeners see toolbar events, not
  only window-capture ones), the shortcut reaches the page as typing, and no mark is recorded. This is worse than the
  m1 gap it replaces, and it sits on the path that 57-08's Record-from-here uses. The recorder-v2 route case tests
  only the routed document itself, so it cannot catch this.
  Fix: make idle mean "off from the first line", not "turn off at DOMContentLoaded". Write `var off = !!cfg.idle;`
  and `function start() { if (!cfg.idle) window.__apwtToolbar.restore(); }`, so the idle copy never changes `off`
  after install. Add a regression test: a routed `Recorder.start`, then a full navigation (or a new tab) to a page
  whose `DOMContentLoaded` is delayed by a slow blocking script; a toolbar click must not reach a page window-capture
  listener, and Alt+Shift+M must give one mark. If skipped: on any full navigation or new tab in a routed
  recording, Appian sees toolbar events and the person's marks are silently lost.

### Nits
- n6 **A start that reaches `recording` inside the parent's last poll interval still records** (`src/cli/sessions.ts`
  `startDetached` → `waitFor`, which polls every 200 ms; `runSession` checks the stop file once). What: if the child
  saves `recording` after the parent's last read but before the parent writes the stop file, the parent reports "did
  not start", and the child's 300 ms stop poll then does a normal stop: STOPPED `requested`, with a trace. The child's
  earlier deadline makes this window unreachable unless the child's boot time (node start, CDP connect,
  `newContext`) is close to the margin (5 s at the default 120 s). Fix, if wanted: after writing the stop file, the
  parent re-reads the session once and reports the real state. Or it writes a distinct "abandon" file that the
  recording poll also treats as `discard`. Related: with a short timeout (my probe uses 2 s, so the margin is 500 ms),
  boot time uses up the margin, and the parent prints its generic "timed out waiting for the recorder" instead of the
  child's reason. The outcome is still correct (FAILED, no trace).

## The QA acceptance evidence (`evidence/57-04/acceptance.json`, run at bbb222a's code)
It no longer covers the code that will ship. The fix changes what runs inside Appian on the route start. The idle
guard is now an init script that runs before Appian's own scripts on every routed document, and during loading it is
live: it listens on every guarded event and swallows the shortcut. The fix also wraps `goto` and the route in a
deadline race, which applies under `--detach`, the mode the acceptance used. The M2 fix will change the same script
again. **Re-run the same acceptance probe after the M2 fix** (`tests/e2e/probe-57-04-acceptance.ts`: the routed
match, the wrong-`--expect` refusal and the recording on the driven page). If possible, add one step that clicks the
toolbar (or presses the shortcut) after an Appian navigation in the routed recording, because the first acceptance
never clicked the toolbar on the routed page.

## Not checked
- The headed manual toolbar check (57-04 §5b) is still open and **not passed**. It needs the user.
- Whether Appian 26.x registers window capture-phase listeners, and how often a routed Appian recording does a full
  navigation or opens a new tab. M2's size on QA depends on both. The probe shows the mechanism on a local page.
- The credential scan over the evidence was not re-run. There is no new evidence yet.
- The suite in the CI image (L-112) was not run. Run it before the 57-13 release.
- Side effects of my probes: temporary folders under `$TMPDIR` (`rv-apwt-home-*`, `rv-detach-*`, `rv-*`). They use a
  fresh `PLAYWRIGHT_APPIAN_HOME`, so `~/.playwright-appian` is untouched.

## Verdict: NEEDS_CHANGES

M1, m2, m3 and the nits are fixed, and m4 and m5 are answered. The m1 fix adds M2: the idle guard turns the real
guard off on later documents of a routed recording. Fix M2 with its regression test, then re-run the QA acceptance
probe. m5's D-118 still needs the user's confirmation in the As built, and the §5b headed check stays open.
Re-re-review scope: `git diff 9741f80..<fix>`, the new test, the gates, `/tmp/57-04-review-probe/route-nav-slow.mjs`
(the routed trial should show no `wc:DIV:toolbar`, no `kd:KeyM` and `marks: 1`), and the new acceptance evidence.

---

# Re-review 2 57-04 — fix fdb4e05 on 9741f80 (genesis-review, 2026-12-03)

Scope: M2 and n6. Reviewed `git diff 9741f80..fdb4e05` (5 files, +74 −10), the whole `PAGE_BODY` around the change,
the new recorder-v2 test, the gates, my M2 probe, and the updated acceptance evidence.

## Gates (run by me at fdb4e05, tree clean, load average ~3.5)
- [OK] `npm run lint` clean; `npm run typecheck` clean; `npm run build` clean.
- [OK] `npx --no-install vitest run --coverage --minWorkers=1 --maxWorkers=4`: **102 files, 1497 tests passed**.
  The new test "--route, then a full navigation to a slow-loading page…" passed (8.2 s); both
  `record-route-timeout.test.ts` cases passed (7.0 s, 1.1 s).

## M2: fixed
- The probe `/tmp/57-04-review-probe/route-nav-slow.mjs` (on the fresh `dist/`) now gives the same result for both
  trials: unrouted `["kd:AltLeft","kd:ShiftLeft"] | field "" | marks: 1`, routed
  `["kd:AltLeft","kd:ShiftLeft"] | field "" | marks: 1`. No `wc:DIV:toolbar`, no `kd:KeyM`.
- The mechanism is right: the idle copy starts with `off = !!cfg.idle` (`toolbar.ts:114`) and has no deferred start,
  so on a later document only `restore()` (the normal init script, or `inject()`) changes `off`, and it sets it to
  `false` at once. During the route the idle guard now passes everything, which also removes the "live during
  loading" behaviour my first re-review flagged for the QA run.
- The regression test covers the failing shape (full navigation, `DOMContentLoaded` delayed 1.5 s, toolbar click,
  shortcut in a page field, one mark). I did not re-run it against 9741f80. The dev reports it failed there with
  `['DIV', 'kd:KeyM']`, which matches my first-round probe result.
- The `record-route-timeout.test.ts` budget change (8 s parent, 6 s child, 15 s route) keeps the test's meaning:
  the child still gives up first, and the message and timing assertions moved with it.

## n6: accepted
I agree with recording it as accepted in the As built. The outcome in the reachable case (short timeout) is FAILED
with no trace, and the window at the default timeout needs boot time close to 5 s.

## New finding

### Blockers
- B1 **The toolbar's panel and name field never hide any more** (`src/recorder/toolbar.ts:130` and `:275`). What:
  the fix adds `function show()` (build the host and observe) in the same function scope as the existing
  `function show(e, yes)` (toggle the `hidden` class). Function declarations hoist and the later one wins, so
  `render()`'s `show(ui.panel, open)`, `show(ui.nameRow, open && naming)` and `show(ui.list, …)` now call the
  host builder, which ignores its arguments. Concrete case: the probe `/tmp/57-04-review-probe/panel-toggle.mjs`
  builds the toolbar and clicks the toggle twice with the real mouse.
  - at 9741f80 (control, `toolbar.ts` from that commit): after build `Mark state` and the name row are hidden; the
    first click shows `Mark state` (name row still hidden); the second hides it again.
  - at fdb4e05: `Mark state` and the name row (`State name, Enter to mark`) are visible from the start and stay
    visible after both clicks; only the toggle's text changes (`apwt ▸ 0` → `apwt ▾` → `apwt ▸ 0`).
  The toolbar sits over the Appian page in every recording, so it always covers more of the page than intended, and
  "collapse" does nothing. No test checks visibility, which is why the 1497 tests pass. The dev's note that a double
  click on Mark state "produced a second mark once focus stayed in the toolbar" appeared with this commit and fits an
  always-visible name row. The bypass-corpus change in `toolbar.test.ts:176` may be hiding this symptom.
  Fix: rename the new function (for example `showHost`) at `:272`, `:275` and in `restore()`. Add a real-browser
  assertion in `toolbar.test.ts` that the panel and the name row are not displayed while collapsed, that the toggle
  shows the panel with the name row still hidden, and that Mark state shows the name row. Then put the bypass corpus
  back on Mark state, or keep the handle only if the original target still makes a second mark after the rename,
  and say why. If skipped: every recording ships with a toolbar that cannot collapse and a name field that is
  always shown.

## Acceptance evidence
`acceptance.json` shows the routed run at the M2 code with `marksAfterReload: 1` and four action entries, none a key
entry. It says the run was on "the working tree on 9741f80, committed as the next 57-04 commit"; I did not check that
this tree was byte-equal to fdb4e05. The B1 rename does not touch the guard, the route or the shortcut path, so
I do not need the QA probe re-run for it. The headed §5b check must run after B1, because B1 is exactly what a person
sees.

## Not checked
- The headed manual toolbar check (57-04 §5b): still open, not passed. It needs the user, after B1.
- The new recorder-v2 test against 9741f80 (dev's claim, consistent with my first-round probe).
- The suite in the CI image (L-112). Run it before the 57-13 release.
- Side effects of my probes: `/tmp/57-04-review-probe/panel-toggle.mjs` and `old/toolbar-9741f80.{ts,mjs}`; the
  repo's `dist/` was rebuilt in place (`npm run build`, git-ignored); `~/.playwright-appian` untouched.

## Verdict: NEEDS_CHANGES

M2 is fixed and tested, and n6 is accepted. The fix adds B1: a second `show` function overrides the panel's
show/hide, so the toolbar never collapses. Rename it, add the visibility test, and re-check the bypass corpus.
Next scope: `git diff fdb4e05..<fix>`, the gates, and `/tmp/57-04-review-probe/panel-toggle.mjs fix` (it should
match `old`) plus `route-nav-slow.mjs` (both trials unchanged).

---

# Re-review 3 57-04 — fix 408441d on fdb4e05 (genesis-review, 2026-12-03)

Scope: B1 only. Reviewed `git diff fdb4e05..408441d` (2 files, +26 −4), the gates, the new test (with a negative
control), and my two probes.

## Gates (run by me at 408441d, tree clean)
- [OK] `npm run lint` clean (eslint + prettier); `npm run typecheck` clean (both tsconfigs).
- [OK] `npx vitest run --coverage --minWorkers=1 --maxWorkers=4`: **102 files, 1498 tests passed**
  (`/tmp/57-04-review-probe/rr3-vitest.log`). `toolbar.test.ts --reporter=verbose`: 9/9 passed, the new test ran
  (not skipped).

## B1: fixed
- The host builder is now `showHost` (`toolbar.ts:271-276`, with the comment on why), and `show(e, yes)` at `:130` is
  the only `show`. I listed every named function declaration in `PAGE_BODY`: no other name is declared twice.
- `/tmp/57-04-review-probe/panel-toggle.mjs fix` (on `dist/`, built at 13:05 with `showHost` in it, before the
  13:06 commit; tree clean) matches `old` line for line: after build `markVisible:false, nameRowVisible:false`;
  toggle x1 `markVisible:true, nameRowVisible:false`; toggle x2 `markVisible:false, nameRowVisible:false`.
- `route-nav-slow.mjs`: both trials unchanged from Re-review 2: unrouted and routed both
  `["kd:AltLeft","kd:ShiftLeft"] | field "" | marks: 1`.
- Regression test "collapsed by default: the panel shows on the toggle, the name field on Mark state, and both hide
  again": negative control run by me. In a copy of 408441d (`/tmp/57-04-rr3-neg`) with `toolbar.ts` from fdb4e05,
  it fails with `expected [ true, true ] to deeply equal [ false, false ]` (the first assertion), and the other 8
  toolbar tests pass. It passes at 408441d.
- Bypass corpus: the dev's answer holds. `toolbar.ts:253-255` opens the name row on the first Mark state click and
  calls `confirmName()` on the second, which always calls `mark()` (`:150-154`), so a double click there is a real
  mark under correct visibility too. The corpus still sends a single click, typing and Escape through Mark state
  (`toolbar.test.ts`, before the handle steps), and the comment now says why the handle takes the rest.

## New findings
None.

## Not checked
- The headed manual toolbar check (57-04 §5b): still open, **not passed**. It needs the user, now that B1 is fixed.
- The suite in the CI image (L-112). Run it before the 57-13 release.
- The QA acceptance was not re-run for B1. I agree it is not needed: 408441d renames one function and touches no
  guard, route or shortcut code. I did not check that the acceptance tree was byte-equal to fdb4e05.
- Side effects: `/tmp/57-04-rr3-neg` (a copy of the repo with a `node_modules` symlink) is left; the shell guard
  denies `rm -rf`, and the user may delete it.

## Verdict: SHIP

B1 is fixed with a regression test that fails on the old code, the gates are green, and both probes give the expected
results. This verdict covers the code only. The §5b headed check, m5's user confirmation of D-118 in the As built and
the CI-image run (L-112) are still open, and the As built must say so.
