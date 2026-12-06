# Review 57-15 — fixes from 57-12 live acceptance (genesis-review, 2026-12-06)

Bases → heads (local, not pushed): genesis `ca6b158e` → `a6ebacdb` (50c4ca3b, 531a58fc [web/static], c5769b6c,
a6ebacdb [web/static]); genesis-workflows `4499b7d` → `a7fab13` (b282bcf, a7fab13); playwright-appian `408441d` →
`d60354a`. All shas resolve; the three trees are clean. Code review and gates only; live acceptance is 57-12 part 3.

What this change does: it fixes the ten 57-12 part-2 findings. The Flow map renders only a `{graph, layout}` pair
and dims every other top-level group (F3). A capture syncs `lib/` before export (F2). The prompt and checks name
screen keys (F1) and accept a reused screen that gains a state (F4). A reuse whose code lacks its `from`/`to` becomes
an update that writes them (F7). Record from here replays its start route first (F5). A flow that went on in a new
tab is refused (F6, with apwt `tabs[]`, D-121). Actions that need another role's data skip their capture replay
(F8/D50, plus a Record-dialog signal). Typed values are dropped from landmarks (F9/D51). A transition's thrown error
is classified like a ride-along (Obs).

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` | **2784 passed, 4 skipped, 1 deselected** (matches the author) |
| genesis `ruff check genesis` | All checks passed |
| web `npm run lint` / `typecheck` / `vitest run` | 0 errors (20 known warnings) / clean / **103 files, 1384 passed** |
| web fresh build `npx vite build --outDir /tmp/57-15-static` + `diff -r … web/static` | identical (bundle fresh) |
| genesis-workflows `validate_library` / `validate_skills` / `pytest workflows --ignore=workflows/_fixtures` | 19 passed / 5 passed / **730 passed** |
| playwright-appian `lint && typecheck && build && test` | clean / clean / built / **102 files, 1501 passed** (no flake on this run) |

§5.9 of the sub-spec ("Session 2 gate results and commits") is still the placeholder "filled at the end of session 2",
and §5.1 lists genesis session-2 commits as "see §5.9". The commits are c5769b6c and a6ebacdb (nit N1).

## The points the brief asked about

1. **F3:** OK. `FlowCanvas.tsx:227` keeps `{graph, layout}` in one state; every map (`stateByKey`, `groupById`,
   `startRole`, `rootId`) and both viewport effects read `laid.graph`/`laid.layout`, never the prop. The only prop
   read left is the layout effect's `layoutFlowGraph(graph)`, which is correct. The rerender test
   (`FlowCanvas.test.tsx:131`) switches between two graphs with disjoint ids. `_neighbour_cards`
   (`flow_views.py:41`) returns every other top-level group when a group is open, which is D31 ("the other groups
   stay around it as dimmed cards"). `neighbours` has one reader (`out_groups`, `flow_views.py:197`). Every edge
   endpoint `node()` returns outside the view is a top-level group, so no `group_edges` entry points at a missing
   card. The test exercises the helper only, not `graph_view` (acceptable).
2. **F7:** the meta edit is sound for ordinary files: a string- and comment-aware brace match, only the meta object
   is rewritten, and a non-literal value or a missing `defineAction({` is refused with 400. The replay proof of the
   converted item itself is honest: `code` = the library text read now and `code_sha256` = the replay's hash, so
   `_replayed_at_code` passes only when the file is still what ran. Two problems: **M1** (a setup that used the
   converted action bypasses the 51-16 m-2 staleness guard) and **m3** (the property regex is not string-aware).
   **The flagged choice** that a reuse from another state replaces the stored transition: **accepted**. An action
   declares one `from`/`to`. The review warning (`capture_checks.py:402`, "its stored transition is replaced") is
   shown at Ready, before Accept, so the person can reject. The moved transition goes through the index's `changed`
   event (`flow_store.py:292-300`: arrivals reset, lifecycle event), so it does not inherit the old edge's
   verification.
3. **F5:** OK. Without a route the spec is byte-identical by construction: `route_imports`, `_ROUTE_TS` and
   `route_body` are all empty (`graph.py` replay_spec_ts). This is pinned by
   `test_f5_the_replay_spec_runs_the_start_route_before_the_recording` (none == `[]`) and the existing 51-07 spec
   pin. The route step paths are checked (no absolute path, no `..`). `start-route.json` is written only for a v2
   trace with `start_state`, and a missing route fails the capture with its reason (`recording.py:514-519`). The
   0.5.0 gate (`recording.py:246`) refuses Start for `from_state` or `other_role_data` on an older action-capture
   (L-053), tested by `test_f5_f8_an_older_action_capture_refuses_record_from_here_and_other_role_data`. A failing
   route step is not healable but goes to the healer (**m4**).
4. **F6:** **refuse** is the right call. The replay has one `page`, and action code has no handle on a popup, so
   following a tab would need new authoring and replay support. The rule keys on the actions' `pageIndex`, not on
   `tabs[]`, so it also works on a pre-D-121 trace (the opener is then derived as the action before). Genesis
   refuses at Stop before any agent turn or QA replay (`recording.py:510`), and the workflow refuses the same in
   `generate`. The trace contract: `types.ts` `TraceTab` ↔ `TRACE_TAB_KEYS` (compiler-checked `satisfies`) ↔ the
   schema `$defs.tab`. The schema is tied in `trace-schema.test.ts` (`['tab', defs.tab, TRACE_TAB_KEYS]`). The field
   is optional and absent when no tab opened, so BIBLE §1.5 needs no bump. D-121 is recorded. The healer and the
   segment agent get `_tab_prompt_lines` for an idle tab. `Recorder.noteTab` has no real-browser test (**m6**).
5. **F8/D50:** the person signal is **justified**. The A9 R2 shape (the specialist reaches every state from its own
   `@start`) is invisible to any graph rule, since the graph has no "needs the output of" link. Without the signal
   the re-run would fail A9 the same way. It is additive (`other_role_data: bool = False`, sent only when ticked),
   deterministic, and its only effect is safe: less is proven at capture, and nothing reads as proven early. Skip
   semantics hold. The step status is `skipped` with `needs_other_role`, not failed. `verify_report` returns ok, so
   nothing is healed. `_present` sets no `unverified` for `skipped`. `_replayed_at_code` needs `passed`, so the
   items stay Draft and no replay is recorded. The transitions enter `accepted` (`flow_store.py:289`). The pack-run
   half is pinned by `test_f8_d50_…_verified_by_the_first_pack_run_that_passes_it`. Problems: the graph rule
   over-skips actions the recording itself reached (**m1**), and the review shows a skipped replay as a red
   "danger" badge (**m2**).
6. **F9/D51:** correct for headings and sections. The overlay drop writes the wrong value (**M2**). Short typed
   values give false positives (**m5**). **F1, F4, Obs: OK.** F1 names the key, and its test fails on old code. F4
   is a prompt and skill change whose accepted shape is pinned. Obs: a transition's `cause` is display and grouping
   only (`graph_adapter.py:189`, `RESULT_CAUSES`), and a transition has no `meta.after`, so it still throws and stops
   the route; the routed golden was regenerated. **F2:** the fix is right, but the new call is unprotected (**M3**).
7. **No schema change:** OK (`git diff ca6b158e a6ebacdb -- genesis/db` is empty; no m0032). The new facts live in
   run files and the capture's existing `request_json`. **L-094:** the new warning kinds (`landmark_is_typed_value`,
   `reuse_edge_written`, `needs_other_role`) reach the review through the generic `{kind, message}` list
   (`ProposalsReview.tsx:80`). `graph.json` `other_role` is read only by `other_role_proposals`. The request key is
   read only by `_analyse`. One consumer was missed: the new replay status `skipped` (**m2**). The web
   `CaptureRequest` type lacks `from_state`/`other_role_data` (**n2**). **L-105:** the new fixtures hold no secret
   (`EVAL-2026-00123`, `x`, labels only). **ADR-081/082/083:** OK. The replay runs the export of a commit (the start
   route imports from that checkout). QA only, unchanged. No credential enters `start-route.json` (keys, paths,
   labels, inputs).

## Checklist (genesis-ctx check, all three repos)

### ADRs
- [N/A] ADR-011 — no agent node added or changed; the heal and segment prompts changed text only; `validate_library` reliability lint OK.
- [OK] ADR-012 — the app never imports workflow Python: `new_tab_problem` is a deliberate copy in `graph.py` (docstring says so); Genesis has its own in `capture_checks.py:101`.
- [N/A] ADR-019 — no `CORE_MAJOR` change.
- [OK] ADR-021 — no new MCP write node; recording/replay unchanged in kind.
- [N/A] ADR-023, ADR-026, ADR-028 (one field added to an existing `/api` body; the client path is unchanged, `testing.ts:111`), ADR-029, ADR-031–ADR-035, ADR-043, ADR-045–ADR-047, ADR-049, ADR-061–ADR-063, ADR-065, ADR-068, ADR-071, ADR-074, ADR-076, ADR-078, ADR-080, ADR-084–ADR-087, ADR-089–ADR-091 — not touched.
- [OK] ADR-027 / ADR-055 — the Record dialog checkbox uses tokens (`text-fg`, `text-fg-muted`) and the same pattern as the existing *Also make a data setup* box (`RecordDialog.tsx:105`).
- [OK] ADR-050 — no lifecycle write outside the authority: transitions change through `_lifecycle_event`; items through `library.lifecycle.transition` (unchanged path).
- [OK] ADR-069 / ADR-094 — `META.skills` unchanged; `validate_library` skills check passed.
- [OK] ADR-077 — no agent-system change.
- [OK] ADR-081 — the capture replay and the start route run the committed export (`ws.export(commit, checkout)` after `sync_lib`); the start route imports `../<path>` from that checkout.
- [OK] ADR-082 — QA only; nothing new touches design objects or MCP writes.
- [OK] ADR-083 — no credential path changed; `start-route.json` holds keys, paths, labels and route inputs only.
- [OK] ADR-093 — no native `<select>`, date/time input or `window.confirm`; a checkbox is not banned and matches the existing one in the same dialog.

### Lessons
- [N/A] L-003, L-004, L-010, L-017–L-019, L-025, L-027, L-030, L-031, L-039, L-044, L-045, L-048, L-051, L-056, L-057, L-061, L-068, L-081, L-087, L-088, L-090–L-092, L-096, L-098–L-101, L-103, L-104, L-112, L-113, L-116–L-119, L-125, L-128–L-133 — not touched by this diff (no release, no SSE, no DB, no trust, no tags).
- [OK] L-089 — `web/static` committed separately (531a58fc, a6ebacdb) and a fresh build is identical.
- [VIOLATION] L-094 — the new replay status `skipped` reaches `ProposalsReview.tsx:126`, which shows anything but `passed` as danger (m2).
- [OK] L-105 — new fixtures and messages carry no secret; landmark texts still go through the capture's L-105 scan (unchanged).
- [VIOLATION] L-107 — `sync_lib` added before the capture's protected work with no `_fail` path (M3).
- [OK] L-109 — one `new_tab_problem` rule per side (Genesis and a documented workflow copy, as ADR-012 forces).
- [VIOLATION] L-110 — a setup whose replay ran a converted reuse is proven even when that action's code changed after the replay (M1).
- [OK] L-111 — the sub-spec says plainly that no live check ran (§5 header); 57-12 part 3 is open.
- [OK] L-115 — SKILL.md front matter changed only in `version`; `validate_skills` strict check passed.
- [OK] L-053 (from the brief) — `ROUTE_WORKFLOW_VERSION = (0, 5, 0)` gate at Start (`recording.py:246`), tested.

### Gates
- [OK] genesis pytest 2784/4 skipped; [OK] ruff; [OK] web lint/typecheck/vitest; [OK] web build fresh; [OK] genesis-workflows validate_library, validate_skills, pytest 730; [OK] playwright-appian lint/typecheck/build/test 1501.

## Findings

### Blockers
None.

### Majors

- M1 **A setup that used a converted reuse skips the staleness guard, so the replay "proves" code it never ran**
  (`genesis/testexec/proposals.py:251`, `:302`, `:599`). What: `apply` replaces each F7-converted proposal with
  `match: "update"` (line 251) before `by_id` is built (line 302). `_stale_reuses` checks only a used proposal whose
  match is `"reuse"` (line 599: `if used is None or used.get("match") != "reuse": continue`). Problem: a v2
  recording with a data setup S that uses a pre-57 reused action A (no `from`/`to`). Someone saves A between Stop
  and Accept. Before 57-15, `_stale_reuses` saw A's `content_hash` differ from `replay.code_sha256` and kept S Draft
  (51-16 review m-2). Now A is an `update` and is skipped. A itself correctly stays Draft (`_replayed_at_code` fails
  on the changed text). But S is approved Ready on a replay of A's old body. `_prove_used_actions` then promotes A
  through S at the new commit, a proof of code the replay never ran (L-110). Fix: in `_stale_reuses`, treat
  `used.get("edge_written")` like a reuse: stale unless `sha256_text(used["code"]) == (used.get("replay") or
  {}).get("code_sha256")`. Add a regression test: a converted reuse, its library file edited after the replay, the
  setup stays Draft and `proven` is `[]`. If skipped: the 51-16 m-2 guarantee is silently lost for every pre-57
  action a recorded setup uses, the exact population F7 targets.

- M2 **F9 turns a data-bearing dialog into "no dialog"** (`genesis/testexec/capture_checks.py:205-207`). What: when
  the overlay label contains a typed value, `drop_typed_landmarks` sets `fp["overlay"] = None`. Problem: in the
  fingerprint model `null` means *no dialog open*, and `{present: true}` means *a dialog whose label is data*
  (`flow_model.py:259-263`; the skill says to use `{"present": true}` "when the dialog title carries data"). A
  recording types `ACME Ltd` and opens the dialog `Edit vendor ACME Ltd`. The screen's required fingerprint becomes
  `{path, overlay: None}`, which is the underlying page's fingerprint. The proposal then either clashes with or
  matches the page screen, and a routed run waiting for it expects no dialog while one is open. Fix: `fp["overlay"]
  = {"present": True}`, plus a test with a typed value in an overlay label. If skipped: every dialog titled with
  typed data becomes a wrong screen.

- M3 **A failing `sync_lib` at Stop leaves the capture stuck in `recording`** (`genesis/testexec/recording.py:497`).
  What: `_analyse` now calls `ws.sync_lib()`, a `ws.change(..., typecheck=True)` commit of the whole workspace,
  outside any `try`/`_fail`. Problem: a `TypecheckError` or `WorkspaceError` (a pre-57 workspace whose files fail tsc
  against the new `lib/`, a git error) propagates out of `stop()`. The capture stays `recording`, so `active()` keeps
  returning it: every new recording for the app is refused with "a recording is already running … stop it first",
  and every Stop retries and fails the same way. Every other new step in `_analyse` (start route, tab check) fails the
  capture properly. Fix: wrap it as `try: ws.sync_lib(username=username) except Exception as e: return
  self._fail(cap["id"], "recording", f"Genesis's lib/ could not be brought up to date: {e}")`, plus a test that
  monkeypatches `sync_lib` to raise and asserts the capture is `failed`. If skipped: L-107 regression on the exact
  pre-57 path F2 is for.

### Minors

- m1 **The D50 graph rule skips actions the recording itself reached as its own role**
  (`genesis-workflows/workflows/action-capture/graph.py:659`). What: an action is marked when its `from` is in
  `other_role.states` (computed from the stored index only). Problem: the officer recorded first, so `eval:summary`
  is stored as reachable only through the officer. The specialist now records `@start → tasks:list` (new) `→
  eval:summary` (new transition, the specialist's own) `→ approve`. "Approve" and everything after are skipped,
  although this recording shows the specialist reaching that state alone, which is not what D50 words. It is safe
  (it proves less, never more), but it loses a capture proof. Fix: do not mark an action whose `from` an earlier
  proposal in this recording reaches (`to == from`).

- m2 **A skipped replay is shown red** (`genesis/web/src/features/testing/ProposalsReview.tsx:126`). `tone={replay ===
  "passed" ? "success" : "danger"}` renders "replay skipped" as danger, which contradicts D50's "skipped, never
  failed" and the warning text. Fix: neutral or warning tone for `skipped`, and add `skipped` to the web proposal
  replay type (`types/testing.ts:281`).

- m3 **`set_action_edge` matches `from:`/`to:` inside string values** (`genesis/kb/flow_model.py:1019`, `:1029`). The
  brace matcher is string-aware; the property regex is not. Case: `name: 'Set status to: "Done"'`. The regex hits
  the text inside the name, rewrites it to `to: "b:done"`, and the missing-key check then sees `to:` as present, so
  the real `to` is never added. The scanner then reports a half-declared edge. Fix: run the property search only
  over the top-level spans of the meta object outside strings (reuse `_meta_object_span`'s scanner), or refuse when
  a hit lies inside a string. Add a test with such a name.

- m4 **A failing start-route step is blamed on the first proposal** (`graph.py` `replay_outcome` `:760-776`,
  `verify_report` `:894-898`). Route steps are labelled `Reach <ref>: …` and are not in `labels`, so
  `replay_outcome` ignores them. When one fails, every proposal step reads `not-run`, `fixes` is empty, and the
  fallback targets the first proposal with the route's error. The healer is then told to fix P1 for a failure in a
  stored library action or in QA data, which is the same kind of misdiagnosis F6 fixed for tabs, and the heal passes
  are wasted (L-075). Fix: pass the route labels to `replay_outcome`, and when a route step failed return a not-ok
  report with no proposal fix and a summary naming the route step, so it escalates at once. Add a test with a
  failing route step.

- m5 **Short typed values drop structural landmarks** (`capture_checks.py:170-178`, `:189-190`). The rule is a
  substring match with a 2-character floor. Selecting `Open` or `No` drops the headings `Open items` and `Notes`.
  The warning makes it visible, but a dropped landmark that was needed for uniqueness raises a clash flag. Fix:
  match on word boundaries (or whole typed values of ≥ 4 characters for `select`).

- m6 **`Recorder.noteTab` has no real-browser test** (`playwright-appian/src/recorder/index.ts:298-313`). Only
  `withLandmarks` is unit-tested. The pageIndex lookup, `opener()` resolution and the `pendingReads` wait at stop
  are untested. `recorder-pages.test.ts` already opens real tabs. Fix: assert `trace.tabs[0]` (`page_index: 1`,
  `opener_index: 0`, the opening click's index) there. Genesis does not depend on `tabs[]` for the refusal itself,
  hence minor.

### Nits
- n1 Sub-spec §5.9 and §5.1's session-2 rows are still placeholders. Record c5769b6c / a6ebacdb (genesis) and the
  session-2 gate numbers.
- n2 `web/src/types/testing.ts:352` `CaptureRequest` lacks `from_state` (57-08) and `other_role_data` (L-011 mirror).
- n3 `FlowCanvas.test.tsx:106` — `async () => {    const onSelect = vi.fn();` lost its line break.
- n4 `graph.py:1007` calls `tab_notes(trace)` twice; bind it once.

## Not checked
- Live behaviour of every fix on QA (57-12 part 3, with the user): the F3 interactions in a browser, the F5 route
  replay, the F6 popup refusal with a real Appian "open in new tab", and the A9 cross-role pack run.
- M1 was found by reading the code (`proposals.py:251/302/599`), not reproduced with a test.
- The playwright-appian flake the author saw (`agent-act --json`) did not recur in this run.

## Verdict: NEEDS_CHANGES

Fix M1, M2 and M3, each with its regression test. The minors are worth doing in the same pass (m2 and m3 are one or
two lines each). After that, a re-review of the delta only.


---

# Re-review 57-15 — the round-1 fixes only (genesis-review, 2026-12-06)

Deltas (local, not pushed; all shas resolve, the three trees are clean): genesis `a6ebacdb` → `86c90fda` (3ca4494f
source + tests, 86c90fda `web/static` only); genesis-workflows `a7fab13` → `142df28`; playwright-appian `d60354a` →
`7f43b73` (test only). I read the three diffs and the call sites they touch (`ProposalService.apply` lines 249-251,
302, 316 and `_prove_used_actions` 659-666; `fingerprint_matches`; genesis-core `attach_healing._heal_route_fn`;
`present`'s replay copy; `_escalate_prompt`).

## Gates (re-run by the reviewer at the heads)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` | **2787 passed, 4 skipped, 1 deselected** (matches the author) |
| genesis `ruff check genesis` | All checks passed |
| web `npm run lint` / `typecheck` / `vitest run` (full) | 0 errors / clean / **1385 passed**; touched files `capture.test.tsx` + `FlowCanvas.test.tsx` 14 passed |
| web fresh build `npx vite build --outDir /tmp/57-15r2-static` + `diff -r … web/static` | identical (bundle fresh) |
| genesis-workflows `ci/validate_library.py` / `ci/validate_skills.py` / `pytest workflows --ignore=workflows/_fixtures` | 19 / 5 / **732 passed** |
| playwright-appian `vitest run tests/recorder/recorder-pages.test.ts` / lint / typecheck | **5 passed** (real browser, 9.9 s) / clean / clean |

## Round-1 findings

- **M1 — fixed.** `_stale_reuses` (`proposals.py:599-608`) now treats a used proposal with `edge_written` as a used
  reuse and calls it stale unless `sha256_text(used.code) == used.replay.code_sha256`. That comparison is the right
  one: `_reuse_edges_as_updates` (`:577`) sets `code` to the library text read at apply, so it equals the replay hash
  only while the file is what the replay ran. The library `content_hash` check would always flag a converted item,
  because the item now holds the rewritten text. The wiring holds: `proposals` is replaced with the converted list
  before `by_id` is built (`:251`, `:302`), so both `on_commit` (`:313`) and `_prove_used_actions` (`:659`, called
  with the converted `proposals`) see the update shape. The test
  `test_f7_review_m1_a_setup_that_used_a_converted_reuse_edited_since_the_replay_is_stale` fails on the old code: the
  old `match != "reuse"` skip returns `[]` where the test expects `["ACT-000009"]`. It also pins that an ordinary
  update stays skipped. It calls the method directly, not a full apply (nit r-n2).
- **M2 — fixed.** `drop_typed_landmarks` sets `{"present": True}` (`capture_checks.py:211`), which
  `fingerprint_matches` (`:76-79`) reads as "some dialog is open" and `flow_model.py:259-263` accepts. Pinned by
  `test_review_m2_…` (`overlay == {"present": True}`).
- **M3 — fixed.** `sync_lib` is wrapped, and the failure goes through `_fail(cap["id"], "recording", …)` with the
  reason and a logged traceback (`recording.py:498-503`). The broad `except` carries the required `noqa: BLE001`
  comment. `test_review_m3_…` asserts `failed`, the reason, no run started, and `active() is None`.
- **m1 — fixed.** `other_role_proposals` keeps a `reached` set seeded with `@start` and skips only an action whose
  `from` is another role's state and that no earlier proposal of this recording reached (`graph.py:658-663`).
  `test_review_m1_…` covers both directions. The edited `test_f8_only_…` fixture now never reaches the other-role
  state, so the test still checks what it checked before.
- **m2 — fixed.** A skipped replay shows a neutral badge (`badge.tsx` has a `neutral` tone) with "(another role's
  data)". The type carries `needs_other_role`. The test checks the class, a failed badge staying danger, and axe.
- **m3 — fixed.** `_top_level` blanks string contents, comments and nested brackets while keeping the length the
  same, and both the key search and the missing-key check run on that view (`flow_model.py:1005-1064`). I traced the
  scanner over an unterminated string, a `//` comment with no newline and an unclosed `/*`: each is clamped to `n`,
  and none can loop or go out of range. The tricky-name test covers a `to:` inside a name and a `from:` inside a
  nested object.
- **m4 — fixed, with a residual (r-m1).** `_replay_sync` sets `route_failed` to the first route label that did not
  pass. `verify_report` then targets `start-route`, names the step and says the proposals did not run, and the heal
  prompt says a library action cannot be patched. `test_review_m4_…` uses a real report shape. **On "is the prompt
  enough":** for correctness, yes. Nothing is blamed on a proposal or patched into one, and nothing is proven,
  because every proposal stays `not-run`. For cost, no. In genesis-core's `_heal_route_fn` (`healing.py:145-163`),
  any decision that is not `patch` becomes a restart while `max_restart` (1) remains. So a route failure still spends
  one heal turn, one full `segment` re-run and one more QA replay before the gate, and none of those can fix a stored
  action or QA data. Escalating at once would need a core change (a report flag that `_pick_verify` routes to the
  gate). That belongs in the backlog, not in this sub-spec.
- **m5 — fixed as described.** Values match as whole words with a 3-character floor. The remaining case ("Open"
  chosen and the heading "Open items") is a real whole-word match and shows the visible warning, so I accept it.
- **m6 — fixed.** The real-browser test asserts `trace.tabs` has length 1, `{page_index: 1, opener_index: 0}`, and
  that `opened_after_action` indexes the `pop@0` click.
- **n2, n3, n4 — fixed** (`CaptureRequest.from_state` / `other_role_data`; the line break; `tabs` bound once).
  **n1** stays open for genesis-dev's As built, as agreed.

## Checklist (the delta only)
- [OK] L-107 — the `sync_lib` failure now ends in `failed` (`recording.py:498-503`, `test_review_m3_…`).
- [OK] L-110 — a setup that used a converted reuse is proven only while the code read at apply is the code the
  replay ran (`proposals.py:603-607`, `test_f7_review_m1_…`).
- [OK] L-094 — the `skipped` status now reaches the web badge. The new `replay.route_failed` is read by
  `verify_report` and `heal_prompt` only. `present` does not copy it to Genesis (`graph.py:1636`), so no Genesis
  reader is missing.
- [OK] L-106 — the escalate prompt is unchanged and its answers still do what it says. It just does not name the
  route (r-m1).
- [OK] L-089 — `web/static` is in its own commit (86c90fda), and a fresh build is identical.
- [OK] ADR-011 / ADR-067 / ADR-089 — no node or edge change; the healing ladder is untouched.
- [OK] ADR-012 — still no Genesis import of workflow Python.
- [N/A] the other ADRs and lessons — the delta touches none of them (no DB, API route, trust, release or SSE change).
- [OK] Gates — all green (table above).

## Findings

### Blockers
None.

### Majors
None.

### Minors
- r-m1 **A start-route failure still costs a heal turn and a segment restart, and neither the gate nor the review
  says the route failed** (`graph.py:1446-1450` heal prompt, `_escalate_prompt` at `:1654`, `present`'s replay copy
  at `:1636`). What: every proposal reads `not-run`, the heal agent is told to restart, the ladder re-runs `segment`
  and the replay, then escalates. The gate text for `replay@healing` says the proposals "could not … replay green" and
  offers Retry, which "segments the recording again". Problem: on a route failure (a stored action broke, or the QA
  record is gone), Retry cannot help either. The person sees only the step error in `replay.error`, not that it
  happened before the recording's own steps. Fix: copy `route_failed` into `result["replay"]`, and in
  `_escalate_prompt` read `replay.json`. When `route_failed` is set, say "the replay failed on the route to the
  start state (<label>): fix that stored action or its QA data, then Retry; the proposals never ran." Record "core:
  let a verify report escalate at once" as a backlog item so the wasted restart can go later. If skipped: the cost is
  bounded (one heal turn, one restart, two replays), and the person has to work out the cause from replay.json.

### Nits
- r-n1 `_replay_sync` sets `route_failed` whenever the outcome is not `passed` and a route step did not pass. That
  includes a replay that produced no report: every step is `not-run`, so the route's first step is named, and the
  report then says "never reached the start state" for what may be a runner crash. Set it only when a route step
  `failed`, or when the report exists and no proposal step ran.
- r-n2 The M1 regression test calls `_stale_reuses` on the converted shape rather than going through `apply` with an
  edited library file. I confirmed the wiring by reading `:251/:302/:313/:659`. An end-to-end variant of
  `test_f7_a_reused_action_without_from_to_…` (edit the file after the replay; expect the setup to stay Draft and
  `proven == []`) would also pin the wiring.

## Not checked
- Live behaviour on QA (57-12 part 3, unchanged from round 1).
- Re-running the author's mutation checks: I relied on reading the old branches (M1, m1) and on the new tests
  failing against them by construction. I did not re-apply each mutation.

## Verdict: SHIP

No blockers or majors remain, and every gate is green at the heads. r-m1 and the nits can go to the 57 follow-ups or
into the As built pass. n1 (the As built) is genesis-dev's to fill now.
