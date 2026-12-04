# Review 57-07 — base genesis `85709819`, genesis-workflows `43c3f12` (genesis-review, 2026-12-04)

Heads reviewed: genesis `aa099eeb` (commits `1a588e03`, `a3120a3e`, `48f22de9`, `9ecda79a`, `aa099eeb`, all
resolved), genesis-workflows `6ffe6b3`. Both trees clean at review time.

**What this change does.** A v2 recording now builds the flow model. The `action-capture` 0.4.0 agent proposes
screens and states from the trace's landmarks and marks. Genesis scans the capture folder for passwords at Stop,
raises the D34 program flags at the finalizer, and applies the person's resolutions at Accept. Apply writes the
`screens/*.ts` files in the same commit, records provenance, view tabs, arrivals and replays, and re-indexes.
Flow-map merge, split and deprecate requests become `graph` captures that use the same review and apply path. D40
labelled assertions and the D39 `kb_stubs_missing` warning come with it.

## Checklist

### ADRs
- [OK] ADR-010 — `graph.json` / `outline.json` are files in the run folder (`recording.py` `prepare`, `GRAPH_SNAPSHOT`); the capture doc holds pointers and small proposals only.
- [OK] ADR-011 — the segment node keeps its validator + trio; `flow_problems` / `action_flow_code_problems` feed the validator (`graph.py` ~1330–1354); `validate_library` reliability lint passed.
- [OK] ADR-012 — the app never imports workflow Python; `capture_checks.py` carries its own trace helpers (module docstring says so).
- [N/A] ADR-019 — no CORE_MAJOR or library contract change.
- [OK] ADR-021 — nothing is written before the person accepts; graph proposals are a capture reviewed then applied (`propose_graph_change` → `ready`, `_apply_graph` after `decide`).
- [N/A] ADR-023, ADR-024 — no engine change; flow-store writes are sync in the app process as before.
- [N/A] ADR-026 — no bind or auth change.
- [OK] ADR-027 / ADR-055 — `CapturesPanel` reuses `Badge` and existing tokens; no new dependency.
- [OK] ADR-028 — `POST /api/applications/{app}/testing/graph-proposals` and `…/captures/{id}/apply` stay under `/api`; the web client goes through `testingApi`.
- [N/A] ADR-029, ADR-031, ADR-032, ADR-033, ADR-034, ADR-045 — no chat, trust, credit or MCP change.
- [N/A] ADR-035 — no run input file change (`graph_path` is a program-written file, like `library_path`).
- [OK] ADR-036 / ADR-037 — the KB is read only for record types and url stubs (`capture_facts`); no SAIL stored.
- [N/A] ADR-041, ADR-042, ADR-043, ADR-046, ADR-047, ADR-049, ADR-050, ADR-054, ADR-060, ADR-061, ADR-062, ADR-063, ADR-065, ADR-068, ADR-070, ADR-071, ADR-072, ADR-073, ADR-074, ADR-075, ADR-076, ADR-078, ADR-084, ADR-085, ADR-087, ADR-088, ADR-090, ADR-091 — areas not touched by this diff.
- [OK] ADR-069 / ADR-094 — action-capture 0.4.0 declares its skill in META and `workflow.yaml`; `validate_library` "skills check passes".
- [OK] ADR-077 — no agent-system change; this review ran without `--trust-all-tools`.
- [OK] ADR-080 — no new internal dependency; no version bump (the release is 57-13).
- [OK] ADR-081 — screen files are committed in the per-app workspace through `TestWorkspace.change` (one commit with the actions, `proposals.py` ~277–287, ~339); `genesis.db` holds the index only.
- [OK] ADR-082 / ADR-083 — Genesis adds no browser path; the arrival checks run inside the workflow's existing QA-pinned replay (`graph.py` ~580–596). **Not verified live.**
- [N/A] ADR-086 — no Kiro launch change.
- [N/A] ADR-089 — no gate change (but see m1: "accept" at the escalation gate can pass an invalid proposal through).
- [OK] ADR-093 — no native control added in web.

### Lessons
- [N/A] L-003, L-018, L-118 — no SSE change.
- [OK] L-004 — the new state lives in SQLite (`kb_test_states.assertion_labels_json`), not JSON files.
- [OK] L-010 — see ADR-028.
- [N/A] L-017, L-019, L-031, L-044, L-045, L-048, L-051, L-068, L-087, L-088, L-098, L-099 (no version-keyed behaviour beyond the new `FLOW_WORKFLOW_VERSION`/`FLOW_INDEX_VERSION` constants, which follow L-099), L-100, L-113, L-116, L-117, L-119, L-124, L-131, L-133.
- [OK] L-011 / L-109 — web types `CaptureArrival`, `GraphProposal`, `GraphResult`, `CaptureFlag.detail`, `StateInspector.assertions.labels`; fixtures `capture-graph.json` (recorded by `test_a_merge_proposal_is_reviewed…` via `record(...)`), `flow-state.json`, `capture-flagged.json`; `phase57-contract.ts` checks them.
- [OK] L-023 — `renamed_arrivals` skips non-mapping and ref-less entries; tested with `"not an arrival"` and `{"ref": "no-state-ref"}` in `test_a_v2_results_arrivals_reach_the_evidence…`.
- [OK] L-025 / L-027 — ruff pinned as before; `ruff check genesis` clean.
- [N/A] L-026 — no async node writes.
- [OK] L-030 — this change touches `web/**`.
- [OK] L-039 — `FlowIndexStore.screens()` serves `assertion_labels` on the same rows the inspector reads.
- [OK] L-042 — the stored graph reaches the agent as `graph.json`, the trace outline as `outline.json`.
- [N/A] L-056, L-057, L-111 (live acceptance is planned for 57-12; said below), L-112 (release is 57-13).
- [OK] L-061 — the finalizer still scopes to `KIND`; graph captures are skipped by `reconcile_capture` (`capture_finalizer.py` 143–176).
- [OK] L-064 / L-076 — one segment turn with a program-built outline (`trace_outline`).
- [OK] L-081 — legacy captures keep their shape: `proposals_from_run` copies `FLOW_KEYS` only when present (`capture_finalizer.py` 73–75); the screen path runs only when a `screen` proposal exists.
- [OK] L-083 — `create-evaluation.trace.v2.json` is derived from playwright-appian's recorder trace and read by apwt 0.4.0 `analyze`/`generate` (As built §7.8).
- [OK] L-089 — `npx vite build --outDir /tmp/57-07-static` + `diff -r /tmp/57-07-static web/static` → identical (fresh bundle).
- [N/A] L-090 — no table layout change.
- [OK] L-091 — `record_arrival` / `record_replay` take `BEGIN IMMEDIATE` first (`flow_store.py` 450, 477).
- [N/A] L-092 — no new `tests/__init__.py`.
- [OK] L-094 — capture kind `graph` reaches `VALID_CAPTURE_KINDS`, `_LISTED_KINDS`, discard, `Capture.kind`, `CapturesPanel`, `CAPTURE_KIND_LABEL`, `KIND_LABELS`; `unsettled_mark` reaches `CAPTURE_FLAG_KINDS`, the web const and `outcomes.json` (`test_the_outcome_lists_have_one_home…`).
- [N/A] L-096 — the graph-proposals route existed (57-06); `test_each_literal_route_is_answered_by_its_own_handler` still passes.
- [N/A] L-101 — no new npx call in product code.
- [N/A] L-102 — m0031 amended in its `CREATE TABLE` (no rebuild). D38 precondition checked read-only: main and userb both `max(version)=30` (`sqlite3` URI `mode=ro`).
- [OK] L-103 — the new column lives on `kb_test_states`, deleted with its screen as before.
- [N/A] L-104 — no new process.
- [OK] L-105 — `runner.secret_files` scans every file of `captures/<id>/`, zips and the HTML report opened, every `_forms` encoding; a hit scrubs and fails; an unreadable file counts as a hit; a scan error fails the capture (`recording.py` `_secret_scan`). Tested (escaped password in a mark name; fail-closed scan).
- [VIOLATION] L-107 — mostly kept (the capture-check failure fails the capture, `capture_finalizer.py` 192–197; the graph proposal's store failure fails it), but the fallback write is unprotected (m2).
- [OK] L-110 — a renamed action keeps its replayed `code` (its hash) and writes `applied_code`, where only exact `'<screen>:<state>'` literals in the rename map differ (`rewrite_refs`); a graph merge re-saves through `create_many`, so changed code goes back to Draft (As built §7.8).
- [OK] L-115 — `validate_skills` 5 passed (strict YAML front matter).
- [OK] L-122 — see L-094.
- [N/A] L-125, L-130, L-132 — not touched.
- [OK] L-128 — partly: `TestWorkspace.change` keeps every path inside the workspace (`_safe_rel`), but the screen key is not checked as one plain segment (m1).
- [N/A] L-129 — no memory evidence.

### Gates (re-run by me at the reviewed heads)
- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` → **2638 passed, 4 skipped, 1 deselected** in 16:51.
- [OK] `cd genesis && .venv/bin/ruff check genesis` → All checks passed.
- [OK] `cd genesis/web && npm run lint` → 0 errors, 20 warnings (pre-existing, none in `features/testing`); `npx --no-install tsc --noEmit -p .` → clean; `npx --no-install vitest run` → 95 files / **1298 passed**.
- [OK] `npm run build` freshness → `web/static` identical to a fresh build (L-089 form above).
- [OK] `cd genesis-workflows && ../genesis/.venv/bin/python ci/validate_library.py` → LIBRARY VALIDATION PASSED (19); `pytest -q workflows --ignore=workflows/_fixtures` → **703 passed**.
- [N/A] `cd playwright-appian && …` — playwright-appian is not in this diff.

## Findings

Two reviewer probes (`/tmp/probe57/test_probe57.py`, outside the repo, built on the repo's own fixtures `real`,
`_first`, `_flagged`, `screen`, `act`) reproduce B1 and M1. Both fail at HEAD.

### Blockers

- **B1 — A flag raised only by the apply-time re-check can never be resolved** (`genesis/testexec/proposals.py:213-216`, `genesis/api/testing.py:891-894`, `proposals.py:88-104`).
  What: session 3's change 1 re-runs `check_proposals` at apply, so a screen that another capture applied after
  this one went Ready now raises `matches_existing_screen` (409 `flag_open`). But resolutions are validated by
  `resolution_problems` against the **stored** proposals' flags, both in the route and in `apply`, and nothing stores
  the re-checked flags.
  Problem: this is exactly the case change 1 targets. Two recordings of the same new screen are Ready, and #1 is
  applied. Applying #2 gives 409 `matches_existing_screen`. Applying #2 with
  `resolutions={"S1": {"matches_existing_screen": "reuse_instead"}}` gives 400 "proposal S1 has no flag
  'matches_existing_screen'". Probe output: `LibraryError: proposal S1 has no flag 'matches_existing_screen'`. After
  the 409, the stored flags are still `[]`, so the review also shows nothing to resolve. The only ways out are to
  reject the screen (which also forces rejecting every action through it) or to discard the recording. Also,
  `apply_resolutions` reads each flag's `detail` (for example `reuse_instead`'s target screen) from the stored
  proposal, so the target would be missing even if validation passed.
  Fix (smallest): in `apply`, run the re-check first (`check_proposals` on the stored proposals against `flow`),
  then run `resolution_problems` and `apply_resolutions` against the **re-checked** proposals. In the route, drop
  the duplicate pre-check, or make it do the same thing. When the 409 comes from a flag the re-check raised, store
  the re-checked proposals on the capture (CAS on `row_version`) so the review shows the flag and its `detail`.
  Regression test: extend `test_apply_checks_the_screens_again_when_the_graph_changed_since_ready` so that it then
  applies with `reuse_instead` and gets the states on `update-details`, with no `screens/details-twice.ts`.
  If skipped: every "graph changed since Ready" case strands the recording.

- **B2 — An ordinary multi-line state check makes the whole apply fail with "edited by hand?"** (`genesis/kb/flow_model.py:811-813` `_assertions_text`, `:855-857` `_STATE_LINE`, `ScreenFile.parse`; `genesis/testexec/capture_apply.py:297-301`; genesis-workflows `workflows/action-capture/graph.py:980-993` `_check_problems`).
  What: `screen_file_text` writes each check's TypeScript source exactly as given. `screen_files` then parses that
  text back through `ScreenFile.parse`, which reads one state per line. The workflow validator accepts any check up
  to 2000 characters that starts with `async (page) =>`, including one that spans lines. The skill does not tell
  the agent to keep a check on one line.
  Problem: the agent proposes `{"Msg shown": "async (page) => {\n  await expect(page.getByText(\"x\")).toBeVisible();\n}"}`,
  which is a natural way to write a check. `screen_file_text` writes a three-line state entry, and
  `ScreenFile.parse` refuses it: "the screen file is not in the form Genesis writes (edited by hand?)" (reproduced
  with the module directly). Apply returns 400 for a file Genesis wrote itself. The person cannot fix it from the
  review, and the trio never retries because the validator passed. Every test check is one line (`CHECK` in
  `test_capture_apply.py:26`), so no test exercises this.
  Fix (smallest): in the workflow's `_check_problems`, refuse a check that contains a newline, with a message
  saying "one line" (the trio retries), and say so in the skill's *Screens and states* section. In Genesis,
  `screen_file_text` / `ScreenFile.add_state` should raise a clear `ValueError` for a newline in a check (a
  trust-boundary check with the right message). Collapsing newlines is not a safe alternative because it changes
  template-literal semantics. Tests: one per side.
  If skipped: a typical recording with a state check cannot be applied.

### Majors

- **M1 — An arrival that never ran a stored state's checks is recorded as a passing state arrival** (`genesis/testexec/capture_apply.py:348-361, 378-386`).
  What: `with_checks` is built only from the accepted screen proposals' own `assertions`. The workflow forbids
  re-proposing a stored state's checks on a reuse (`graph.py:1072-1073`: "a stored state keeps its checks"), so a
  reused stored state with checks never appears in `with_checks`. Its arrival is then recorded with
  `state_key=…, state_ok=None`. `record_arrival` treats that as "a route-verified state with no checks" and stores
  `ok=True` for the state (`flow_store.py:458-463`).
  Problem: `_first` creates `update-details:filled` with the check "Instructions shown". A second recording reuses
  `update-details` and reaches `filled`, and its replay arrival is `here: true`. After apply, `evidence(state,
  update-details:filled).arrivals` holds `{ok: True, data_key: 'capture:2', source: 'capture'}` (probe output),
  although that state's check never ran. A third recording adds a second data key, which is enough for D4's
  "different data" rule to verify a state whose checks were never run. The first recording does it correctly: its
  test asserts that `filled` gets no state arrival ("its checks did not run").
  Fix: after the re-index, decide from the index. For example, build `with_checks` as
  `{f"{s['key']}:{st['key']}" for s in store.screens(app_uuid) for st in s["states"] if st.get("has_assertions")}`,
  or pass in `flow["screens"]` refreshed after the commit. Regression test: the probe above (reuse a stored checked
  state, arrival `here: true` → no state arrival).
  If skipped: capture replays inflate state evidence for exactly the states that declare checks.

### Minors

- **m1 — The screen and state keys from `result.json` are not checked before they become a path** (`genesis/testexec/capture_apply.py:293`, `ScreenFile`/`screen_file_text`).
  What: `path = f"screens/{key}.ts"` uses the proposal's `key` as written by the run. Only the workflow's validator
  checks `_KEY`, and the ADR-089 escalation gate's *accept* lets a refused output through. `_safe_rel` keeps the path
  inside the workspace, but a key such as `../lib/x` still writes `lib/x.ts`. L-128: an id used in a path must be
  checked as one plain segment where it is used.
  Fix: in `screen_files`, refuse a `key` or state key that does not match `flow_model._KEY` (the regex already
  exists), as a problem. One test.

- **m2 — `propose_graph_change`'s L-107 fallback can itself raise and leave the capture `analysing` for good** (`genesis/testexec/proposals.py:388-393`).
  What: when `set_status(ready)` raises (a DB error), the `except` block calls `set_status(failed)` with no
  protection. If that write fails too (the same DB fault), the original error is replaced and the capture stays
  `analysing`. No finalizer settles kind `graph`, and `analysing → discarded` is not an edge
  (`testexec_store.py _CAPTURE_EDGES`), so nobody can remove it.
  Fix: wrap the fallback in its own `try/except` that logs it and re-raises the original error. Simpler still: let
  `CaptureStore.create` insert a `graph` capture already `ready` with its proposals in one statement, so there is
  no window. The existing test `test_a_graph_proposal_that_cannot_be_stored_fails_its_capture` covers only the case
  where the second write succeeds.

### Nits
- none.

### Things you asked me to check
1. **Re-check at apply.** The check is wired in correctly: a new duplicate raises its flag and nothing is written
   (`test_apply_checks_the_screens_again…`). But the flag it raises cannot be resolved (B1). Legacy captures (no
   screen proposals) skip it: `flow is None` and no resolutions, so `_resolve` is not called. `_first` now goes
   through the checked path.
2. **`renamed_arrivals`.** Correct: the renames are collapsed (`_collapsed`), rejected screens are dropped, and
   malformed entries are skipped. It is tested through the finalizer and apply, and through `new_screen`. The
   separate problem of which arrivals count as state evidence is M1.
3. **`propose_graph_change` fails the capture.** Yes when the second write succeeds (tested); see m2 when it does
   not.
4. **Web.** Graph captures are listed and labelled, and Accept all posts `accept_all` (library.test.tsx "57-07: a
   Flow-map change…", with axe). Types and the recorded fixture match the backend; the contract check covers them.
5. **`gapi` fixture.** Linking the session's installed `node_modules` and committing its lockfile is sound. It
   keeps the real `tsc` and scanner, and the graph tests ran in the full suite without hanging.
- **D12.** Legacy shapes are kept: `proposals_from_run` adds the flow keys only when present, `check_proposals`
  returns actions and setups unchanged, and a capture without screens follows the old apply path. The only
  difference is that the stored doc is re-written as itself and new items get `capture_id`, which 57-05 §2
  intended. The workflow's v1 prompt, rules, replay spec and outcome are byte-identical to 0.3.1 per the author's
  one-off comparison. I did not re-run that comparison; the 703 workflow tests include the v1 cases.

## Not checked
- Live acceptance: no real `segment` turn on a real v2 recording, no apwt 0.4.0 recorder toolbar on QA, no replay arrivals on QA. This is planned for 57-12 on its own port against a store copy (D38: the fleet was not restarted, and I made no fleet or store write).
- The Proposals panel's graph label and screen proposals in a real browser, in either theme (jsdom + axe only).
- One CI run in the CI image (L-112). The release is 57-13.
- Concurrency between two simultaneous applies of the same new screen: the re-check and `screen_files`' `exists()` run outside the workspace lock. Single-user and not probed.
- The v1 byte-identity script the author ran (not re-run).

## Verdict: NEEDS_CHANGES

Fix B1, B2 and M1, each with its regression test. m1 and m2 are small enough to do in the same pass. All gates are
green at these heads.

---

## Re-review — genesis `2c513d16` (on `aa099eeb`), genesis-workflows `4b7e2ce` (on `6ffe6b3`) (genesis-review, 2026-12-04)

Both trees clean. I read the fix diffs (`git diff aa099eeb 2c513d16`, `git diff 6ffe6b3 4b7e2ce`) and the code around
them (`ProposalService.apply` / `_resolve`, `check_proposals`, `screen_files`, `record_capture_evidence`, the route's
`_call` mapping, `CapturesPanel`). No web change, no migration.

### Earlier findings
- **B1 — fixed.** `apply` now runs `_recheck` (`check_proposals` against the index as it is now) first, then
  `resolution_problems` and `_resolve` on the re-checked proposals (`proposals.py` ~213–222), so a flag's `detail`
  (the `reuse_instead` target) comes from the re-check. `check_proposals` drops stored flags and decides afresh
  (`capture_checks.py:160`), so the stored flags cannot linger. On `flag_open`, `_store_rechecked` stores the
  re-checked proposals when the flag kinds differ, via the new `CaptureStore.set_proposals` (one `UPDATE … WHERE
  row_version=? AND status='ready'`, L-091). A lost race is logged and the refusal stands. The route's duplicate
  pre-check is gone. `LibraryError` still maps to 400 with `problems` (`_call`), and `CaptureFlagOpen` is caught
  before it. The web invalidates on any error (`useTestingMutation` `onError`), so after the 409 the card reloads
  the stored flag and the new `row_version`. Test: `test_apply_checks_the_screens_again_when_the_graph_changed_since_ready`
  now asserts the stored flag and its detail, then resolves with `reuse_instead`. The result has no
  `screens/details-twice.ts`, and the action targets `update-details:open`. My probe passes.
- **B2 — fixed on both sides.** Workflow: `_check_problems` refuses `\n` or `\r` with the message "must be on one
  line", so the trio retries. There is a parametrized case in `test_action_capture_workflow.py`, and the skill's
  *Screens and states* section says so. Genesis: `_assertions_text` raises a `ValueError` that names the labels. It
  covers both `screen_file_text` and `ScreenFile.add_state`, and `screen_files` turns the error into a problem (400).
  `ScreenFile.parse` splits on `"\n"` only, so no other separator matters. Test:
  `test_a_multi_line_check_or_a_bad_key_is_refused_with_its_reason`.
- **M1 — fixed.** `with_checks` is now seeded from `store.screens(app_uuid)` states with `has_assertions`. This
  runs after the commit's `_flow_reindex`, so a stored checked state counts as checked. If the index read fails, no
  arrival is recorded and the reason goes to `missed` (fail safe). Test:
  `test_an_arrival_at_a_stored_state_with_checks_is_a_screen_arrival_only` (my probe). The author reports that a
  mutation made it fail. I did not repeat the mutation.
- **m1 — fixed.** `flow_model.plain_key` (`_KEY`) checks the screen key in `screen_files` before the path is built,
  and the state keys in `screen_file_text` and `add_state`. Tested with `../lib/x`: refused, and no file is written.
- **m2 — fixed in the backend.** The fallback is wrapped, and the original error is re-raised. `_discard` accepts an
  `analysing` graph capture with no run. Test:
  `test_a_graph_capture_left_analysing_reports_the_first_error_and_can_be_discarded`. The UI does not offer it yet
  (m3).

### New findings
- **m3 (minor) — The UI cannot discard a graph capture stuck in `analysing`** (`web/src/features/testing/CapturesPanel.tsx`, `discardable`).
  `discardable` is `recording || failed || gated`, and `gated` needs `run_status === "awaiting_input:gate"`. A graph
  capture has no run, so the Discard button the backend now allows is never shown. It is reachable only through the
  API. This happens only after two DB writes fail in a row. Fix: add `|| (capture.status === "analysing" &&
  capture.kind === "graph" && !capture.run_id)` (no confirm, since no run is cancelled), plus a Vitest case. It can
  wait for the next web change in Phase 57.
- **nit — The apply route's docstring is now wrong** (`genesis/api/testing.py`, `apply_capture`: "nothing is stored
  on either refusal"). A `flag_open` refusal now stores the re-checked flags. Reword it in the next pass.
- **nit — `_store_rechecked` compares flag kinds, not details.** If only a flag's `detail` changed (for example
  another screen now matches), the review shows the old detail, while apply uses the new one. This is harmless
  because apply always uses the re-checked detail. Comparing `(kind, detail)` would make the review exact.

### Gates (re-run by me at these heads)
- `genesis`: `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` → **2641 passed,
  4 skipped, 1 deselected** (17:09). `ruff check genesis` → All checks passed.
- Reviewer probes `/tmp/probe57/test_probe57.py` → **2 passed** (B1, M1).
- `genesis-workflows`: `pytest -q workflows --ignore=workflows/_fixtures` → **704 passed**. `validate_library` →
  PASSED (19). `validate_skills` → PASSED (5).
- Web: not re-run, since nothing under `web/` changed after `aa099eeb` (`git diff --stat` lists only `genesis/` and
  `tests/`). The first review's web results still hold.

### Not checked (unchanged from the first review)
Live acceptance (57-12), real-browser UI, a CI-image run (L-112), concurrent applies of the same new screen, and a
repeat of the M1 mutation. D38: no fleet restart and no store write. This pass added no migration, so the stores
were not re-read.

## Re-review verdict: SHIP

All five findings are fixed, each with a regression test, and every gate is green. m3 and the two nits do not block.
