# 57-02 — Live probe on QA: fingerprint, recorder toolbar, take-over (gate)

> **Status:** DONE 2026-12-02. The verdict is PASS (As built §5.1), and the user must confirm D-57-02-1..4 before
> 57-04 builds on them. Spec drafted 2026-12-02. Repos: genesis (`scripts/probes/phase57_*`), playwright-appian (a throw-away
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

*(genesis-dev, 2026-12-02. Base revisions: genesis `017349c7`, playwright-appian `main` `38f87fd`, project-tracker
`5298c32`.)*

### 5.1 Verdict

**PASS. The gate is open for 57-04..57-11, with the rule changes in §5.3.** The probe found no FAIL or PARTIAL
that breaks D4, D5, D11 (Record from here) or D16. Four findings change how 57-04 builds the work. None changes a
decision, but each is a deviation from 57-04's current text, and the user should confirm them:

1. **Settle (P5).** A plain `waitForAppian` read is not enough. Its ~150 ms quiet window ended once before a
   dialog-opening click had sent its first server call, so the read saw the page without the dialog. That was 1 of
   353 plain reads: 323 in the stability sessions, each taken just after an immediate read, plus 30 taken as the
   first read after the click in the re-check. The reader must read until **two consecutive reads agree**
   (§5.3 R4). On QA that rule never needed its retry. A deterministic fixture shows that the retry catches a first
   call that starts up to 400 ms after the click, and that the rule misses one that starts at 700 ms (R4's limit).
   D4's "read only after `waitForAppian` settles" stands; only the recipe is stronger.
2. **The toolbar (P6).** Appian's CSP blocks inline styles. The toolbar must be styled through the CSSOM only. A
   closed shadow root hides its nodes from `composedPath()` outside it, so the toolbar finds its own target from the
   root. Appian's listeners, and not only the recorder's, must never see a toolbar event, so 57-04 §3 needs a
   window capture-phase guard, not just a listener filter.
3. **Take-over (P7).** Use **recorder-drives-the-route** (57-04 §4's fallback), not "attach to an apwt session"
   (57-04 §4's preferred method). `Recorder.start` always opens a new browser context. Over CDP, it reached the
   driven URL but lost the open dialog (T1). Starting the recorder's own listener on the very page that a route
   drove records correctly from the reached state (T2). Attaching to an apwt session daemon would need a
   remote-debugging port on a signed-in QA browser, and the probe did not test that path end to end.
4. **The record-type landmark (P1, P3; review m4).** Views are conditional per record, so the record type is
   identified by its KB view stubs. Genesis stores the type's full stub set, and a read matches when every observed
   view tab is in that set (R3). This changes 57-04 §1's `Fingerprint` shape: a site URL carries no record type, and
   the landmarks gain a view-stub kind.

### 5.2 Probe table

Stable-settle sessions: A2 (a fresh contracting-officer login) and C (the contracting specialist). Plain-settle
sessions: A and B (two more fresh officer logins). There were 332 reads over 13 screen kinds and the login page.
`summary-stable.json` holds the verdict's numbers and `summary.json` holds all sessions.

| # | Result | Evidence (in `evidence/57-02/`) |
|---|---|---|
| P1 | **PASS** | `summary-stable.json` `p1_records`: on 8 record screens × 3 records (plus a 4th record reached from a My Workspace card for the summary and Factors views), place + overlay are identical on every record. The landmark candidates that differ are data and are listed as hashes. One more finding: the **visible view-tab set is conditional per record**. Records 3 and card1 show 2 more evaluation views (`_30fhDw`, `_KJy-Pg`), so the tab set cannot be compared for equality (rule R3). |
| P2 | **PASS** (with R1) | `summary-stable.json` `p2_sessions_routes` (sessions A2 and C): every screen on one record reads identically in both sessions and by every route (`per_record_identical` all true). `summary.json` adds sessions A and B, with the same result except one read: *Update Details* on record 1 in session A, the P5 race. The full URL is route-dependent for 4 screens: the site page bare (no page stub) vs by nav link (`page/my-activities`); a record or start form hosted under `page/evaluations` vs `page/my-activities`. Rule R1 (resolve the bare URL, drop the hosting page stub) removes all four differences. |
| P3 | **PASS** | `p3_clashes`: 4 pairs share place + overlay. 3 are real clashes, each separated by one landmark: evaluation vs vendor summary (view tabs), *Create Evaluation* vs *Set up Approach* (first heading), validation-error vs *Set up Approach* (first heading). The 4th pair, Create form vs its validation-error state, is one screen in two states, which D5 handles (a state assertion), not a clash. Over the full read × screen matrix in the stable sessions: **0 false matches, 0 missed matches**. |
| P4 | **PASS** | `p4_dialogs`: *Update Details* (from the summary), *Update Name* (Record Actions view) and *Continue Setup* (a wizard, Factors view) all open in a dialog. The URL is unchanged on every read (the raw path equals the host screen's path on the same record). The overlay is the static action title on all 3 records, with no record data in the label. The page title is not a safe signal: *Continue Setup* titles the page "Evaluation wizard". No data-bearing dialog title exists on QA, so the "drop the data part" rule is written (R2) but **untested**. |
| P5 | **Plain `waitForAppian`: FAIL. R4 adopted, PASS on what ran** | `summary.json` `p5_settle`: an immediate read differs from the settled one 10/10 on 7 screen-routes, so reading without a settle is wrong. Plain `waitForAppian` missed the *Update Details* dialog once (session A, record 1, attempt 2, `settleMs` 159 against ~600 elsewhere): 1 of 353 plain reads. The race did not recur in sessions A2 and B, or in the re-check `p5-d.json` (60 arrivals at the same screen with one read right after the click, alternating plain and R4: 30/30 each saw the dialog). R4's retry never fired on QA (`stable_reads` 2 every time). Its retry path is shown by the deterministic fixture `spike/57-02/settle-fixture.mjs` (no QA): with the first server call delayed 250 ms or 400 ms after the click, plain misses the dialog and R4 sees it after 3 reads. At 700 ms both miss, which is R4's documented limit (§5.3 R4). |
| P6 | **PASS** (run 2; run 1 FAIL) | `toolbar-t1.json`: the recorder ran over CDP with the spike toolbar. The flow was 7 actions with 3 marks (typed name + button, shortcut, typed name + Enter with the modal dialog open). The trace has 13 entries (the 7 clicks + navigates + the dialog submit) and **no toolbar event, key press or mark text**. Each mark carries its name + fingerprint, and the fingerprint with and without the toolbar is identical. The same flow in fresh contexts with and without the toolbar gave identical fingerprints and 0 page console errors. The generated spec (7 steps, 0 TODOs) **replayed green without the toolbar**. Run 1 (`toolbar-a.json`): inline styles caused 7 CSP console errors, and the button and Enter marks were lost to the closed root. Both were fixed (finding 2). |
| P7 | **PASS** via recorder-drives-the-route; product `Recorder` take-over **FAIL** | `takeover-t1.json`: the route (label-only `createAppianPage` calls) reached *Update Details* open. T1: `Recorder({cdpEndpoint}).start` opened its own page at the same URL with **no dialog** (`sameOverlay: false`). T2: the spike attach on the driven page recorded 3 actions (6 trace entries). The trace starts at the attach point, the first action is scoped to `dialog 'Update Details'`, the route's own clicks are absent, and `validateTrace` is ok. |
| P8 | **PASS** | `summary.json` `p8_live`: 15/15 wrong-screen controls say "not here", and each was decided as follows. Evaluation vs vendor summary: view tabs (the live run used an earlier "share one stub" variant of R3; the offline matrix uses the final R3). *Update Details* vs *Update Name*: the **place**, because the two dialogs sit on different views. Create form vs task form: the heading. Summary vs Factors: the place. No live control turns on the overlay alone. The overlay's separation is shown by the offline matrix instead: the stored summary vs reads of its own *Update Details* dialog gave 0 false matches in the stable sessions. Each pair had a positive control on another record. For the Create form there is no second record, so its live positive control compares a read with itself; the offline matrix covers that screen's second route (`positive_misses` 0). 4/4 forced-logout reads say "not here". Appian keeps the screen's URL and shows its login form, so **the URL alone would have said "here"**, and R5 catches it. |

Screens probed (≥ 8 required; 13 kinds): site page, Evaluations list, Vendors list, evaluation summary, Factors
view, Record Actions view, three record actions in a dialog, the *Create Evaluation* start form (two routes), its
validation-error state, a task form (*Set up Approach* from My Tasks), a vendor summary (a second record type), and
the login page.

**Not probed, with the reason:** a related action opened as a page (none of this app's record actions opens as a
page on QA); feature 6's *Update Evaluation* action and TC-000008's "from solicitation" path (not on QA: the
Solicitation section is empty, so the two-route form is Create Evaluation from My Workspace vs from Evaluations); an
Appian `/tasks/` task URL (this app's My Tasks opens start-process forms); a second application (Genesis has test
users only for this one, and it already has site pages and dialog-launched actions); a human driving a headed
window (P6 and P7 used Playwright's CDP input, the same trusted-event path the recorder's listener sees).
**Recommended manual check for 57-04's real toolbar:** record with the visible toolbar. Type into an Appian text
field, then click the toolbar's name field. Note whether Appian commits the value on that blur and whether the trace
shows one input. The probe flow had no typed Appian field before a mark. Also press the shortcut on a macOS keyboard
(Option+Shift+M gives `e.key` "Â", so the guard keys on `e.code`).

### 5.3 Fingerprint rules for 57-04

- **R1 Place.** Take the URL path. Replace the one segment after `record`, `start-process`, `action`, `task`, `tasks`
  or `process` with `<id>`. Keep query keys only. When `page/<stub>` is followed by one of those kinds, drop it: it
  is the tab you came from, not the screen. A bare `/suite/sites/<site>` resolves to the page stub of the site
  navigation's `aria-current="page"` link. Examples: `/suite/sites/source-selection/page/evaluations`,
  `/suite/sites/source-selection/record/<id>/view/_n_87YA`, `/suite/sites/source-selection/start-process/<id>?parameters`.
- **R2 Overlay (the dialog-title rule).** The overlay is the `aria-label` of the last visible `[role=dialog]` or
  `[role=alertdialog]` with `aria-modal=true`, in document order, or its `aria-labelledby` text, or *none*. Strip screen-reader-only text first. Never use the
  page title. When proving stability, a label that differs between two records' arrivals is data: the screen then
  uses *dialog present* plus one landmark inside the dialog (its first heading or a section). This branch is untested
  on QA.
- **R3 Landmarks (the landmark rule).** A landmark is required only on a clash, and one per screen sufficed.
  - On a record view, the landmark is the **record type**, as one rule (D-57-02-4). apwt reads the view-tab stubs:
    the links in the container of the current record's `aria-current` view link, not every `/view/` link on the
    page. Genesis stores the record type's **full** view-stub set from the KB (`views[].url_stub`, conditional views
    included). A read matches when **every observed view tab is in the stored set**. In the probe the KB resolved
    150/150 evaluation-record reads (71/71 in the stable sessions; ADR-079), and the rule gave 0 false and 0 missed
    matches. The vendor record type is in another application's KB: until a cross-app lookup exists, the stored set
    is the observed one, which held for all vendor reads. That fallback can miss a record that shows more views than
    the recorded one (review m8). 57-04 must use the KB set whenever the type resolves, and otherwise store the union
    of the tabs seen while recording.
  - On a start-process screen (a start form or a task form), the landmark is the **first page heading**.
  - Section labels (`aria-labelledby`, sr-only stripped) are the third kind.
- **R4 Settle.** Wait for `waitForAppian` and read. Then pause 300 ms, wait again and read again. The screen is
  settled when two consecutive reads agree on place, overlay, view tabs, headings, sections and login form. Stop
  after 6 pairs and report *unsettled*, which is never "here". **Limit:** the rule tolerates a first server call
  that starts up to about the gap plus one quiet window after the action (measured: caught at 400 ms, missed at
  700 ms). A later first call reads as the page before the action.
- **R5 Login.** A visible password input means the login page, which matches no screen.
- **R6 Text.** Strip Appian's screen-reader-only text (`SCREEN_READER_ONLY_SUFFIX` in `taxonomy.ts`) from every
  label. A validation error otherwise prefixes section labels with "This section contains errors".
- **R7 Not used.** The page title (a record's title, a process name, or a label different from the dialog's), the
  record header, `_cId` ids, and the start-process opaque id. That id read the same in 4 sessions and for both
  users, but its stability across a redeploy is unknown.

**Take-over method: recorder-drives-the-route.** One recorder process, signed in from a saved login, runs the route
on its own page with no capture and no toolbar. It reads the fingerprint (R4), refuses to start on a mismatch, then
injects the listener and the toolbar into that same page and context. This is T2's mechanism inside the recorder.
**The route is an importable function** `(page) => Promise<void>`: label-only component calls, no login, the page
already signed in from the saved login. 57-08's routed generator produces it. A generated Playwright spec cannot be
used as is, because its `beforeEach` signs in with credentials (D-114) and the recorder must never hold them. 57-04
§4 changes accordingly: the fallback becomes the method, and `--attach <session>` is dropped unless a later need
justifies a CDP port on a signed-in browser.

### 5.4 Commits

| Repo | Commit | What |
|---|---|---|
| genesis | `44e48eee` (local, not pushed) | `scripts/probes/phase57_session.py`: the harness. It opens program-owned sessions, saves logins, runs bounded probes with pid records and reaps them, replays with credentials in one subprocess, scans with a self-test, and cleans up. `phase57_probe.mjs`: the P1–P8 driver and the P5 re-check. `phase57_analyse.py`: raw reads → evidence and the verdict numbers. |
| playwright-appian | `0fd9414` on branch `spike/57-02` only (local; `main` stays `38f87fd`) | `spike/57-02/{fingerprint,toolbar,attach-recorder,settle-fixture}.mjs` and a README. `main` is untouched. |
| project-tracker | the local commit that adds this As built | `evidence/57-02/` (12 files), this As built and `reviews/57-02-review.md` |

### 5.5 Method and safety

- **QA only (ADR-082).** The QA host comes from `ApwtFactory` and the test users from `TestSettingsService`.
- **Credentials (ADR-083 (3)).** Each session was opened with `apwt open --login` and kept with `state-save`, the
  recording recipe. The credentials were only in that one subprocess's environment and in the replay subprocess's.
  The saved logins (4 in all) were deleted after their runs.
- **Host pin.** Every probe main-frame navigation off the QA host is aborted.
- **Own install (L-101).** apwt and Playwright come from the app workspace's own install (0.3.1):
  `node_modules/.bin` and `npx --no-install`.
- **Reaping (L-104, L-107).** Every Node probe ran in its own process group, recorded in `.pids` and reaped in a
  `finally`. A tool timeout once SIGKILLed the wrapper itself, so its `finally` never ran. The next `reap` found the
  group gone and cleared the record, and `ps` showed no browser left.
- **No application data was written.** All reads were navigation. Dialogs were cancelled. The Create form was
  submitted empty, and Appian's client-side validation kept it open. The wizard was closed. No design object was
  touched. The recorder logs a `submit` when *Update Details* is cancelled. That is the form event of the Cancel
  button. No dialog field was filled or changed (the traces have no input action), so the record could not have
  received a new value. This is inferred, not audited (review "Not checked").
- **Scrub (L-105, L-129).**
  - `scan` covered every form of both test users' passwords and usernames: raw, JSON, `\u`-JSON, XML/HTML, zips,
    base64 zips in HTML and case-folded usernames. Over the evidence, this file, the probe scripts and the spike
    folder it found 0 hits.
  - Its self-test planted each form and detected all of them, with a clean control file (L-088).
  - `scrub_dir` scrubbed the replay's output folder.
  - The hashes in the evidence are HMAC-SHA256 with a random key made for that analysis run and never stored
    (review m7), so a short hashed text cannot be confirmed with a dictionary.
  - Every raw text in the evidence was reviewed by hand: only design labels and stubs remain, with no host, person
    name or record title.
- **Leftovers outside git (review m6).** `phase57_session.py cleanup` deleted the exploratory apwt session folder
  (snapshots and a failure screenshot from the first look at the app), the probe session home and the workspace's
  git-ignored `output/p57`. The raw reads stay in `~/Genesis/runs/probe-57-02/raw`, outside git, because they hold
  QA page text and traces. Delete them with `phase57_session.py cleanup --raw` once this gate is accepted.

### 5.6 Decisions and deviations

- **Confirm these (none changes D1–D26):**
  - **D-57-02-1:** the R4 stable settle (finding 1).
  - **D-57-02-2:** the toolbar's window guard and CSSOM styling (finding 2).
  - **D-57-02-3:** recorder-drives-the-route, with the route as an importable function from 57-08 (finding 3).
  - **D-57-02-4:** one record-type rule, the KB's full view-stub set with every observed tab in it (finding 4).

  These change 57-04 §1 (the `Fingerprint` shape and the settle), §3 (the guard and the styling) and §4 (the
  method). The record-type landmark puts ADR-079's KB link in the matching, so 57-05's index needs each record
  type's view stubs. Those are already in `kb_objects.metadata_json`.
- **Requirements handed to 57-04 §5 (review M1, m2, m3):**
  - Port `spike/57-02/settle-fixture.mjs` as a unit test. At 250 ms the plain read misses and R4 sees the dialog;
    at 400 ms R4 still sees it; at 700 ms the limit is pinned.
  - In 57-04 acceptance, repeat the live re-check with `readStable` as the only read: 30 or more arrivals at
    *Update Details*.
  - Add a "host view stored, same view with its dialog open" pair to the negative corpus.
  - Use the second route as the Create form's positive control.
  - Implement R4's *unsettled → never here*. The spike's `matches()` now does this.
- **No ADR deviation.**

### 5.7 Lesson candidates

1. `waitForAppian`'s quiet window can end before a click's first server call, so a state check needs two agreeing
   reads, not one settled read (P5). A race seen once in hundreds of live arrivals is proven with a deterministic
   fixture that delays the call, not by more live runs: the live re-check never met it again.
2. Appian's CSP has no `'unsafe-inline'` for styles. Injected UI must style through the CSSOM. A closed shadow root
   hides its nodes from outside `composedPath()`, so the toolbar must find its target from the root (P6 run 1).
3. `Recorder.start` always calls `newContext()`, even over CDP. "Record from here" must capture on the page that the
   route drove (P7 T1).
4. Appian URLs carry the hosting page stub, and a bare site URL carries none. Record views are conditional per
   record. Neither the raw URL nor the visible tab set identifies a screen without R1 and R3.
5. After a session loss Appian keeps the screen's URL and shows the login form. An "am I here?" check keyed on the
   URL alone passes on the login page (P8).

### 5.8 Review

`reviews/57-02-review.md`, by genesis-review, gave **SHIP** on re-review.
- **First round: NEEDS_CHANGES.** M1 was that P5's R4 claim was not shown by what ran. It was fixed by the live
  re-check `p5-d.json`, the deterministic `settle-fixture.mjs` and the relabelled P5 row. m1–m7 and n1–n6 were also
  fixed.
- **Re-review: SHIP.** All gates, the scan, its self-test and the fixture were re-run green. The one new minor, m8
  (R3's no-KB fallback with conditional views), is answered in R3. n7 (probe-only operator paths) is accepted.
- **Open for the user:** confirm D-57-02-1..4, and fold §5.6's requirements into 57-04 §5 (genesis-spec or the
  57-04 dev).

### 5.9 Code-map changes

None in product code. The probe scripts are `genesis/scripts/probes/phase57_*` (throw-away, the regression record of
this proof), and the spike lives on playwright-appian branch `spike/57-02`.

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-082", "ADR-083"]
lessons  = ["L-101", "L-104", "L-105", "L-107", "L-117", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "playwright-appian/planning/BIBLE.md"]
code     = ["genesis/scripts/probes/**", "playwright-appian/src/**"]
upstream = []
```
