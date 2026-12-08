# Review 57-16 — genesis base `3b75108b`, genesis-workflows base `9704c89` (genesis-review, 2026-12-08)

What this change does: an action may now start from several states. The index holds one transition per (action,
start) pair, keyed `action:<ACT>@<from_ref>` through one Python parser and one web twin, and m0032 rebuilds
`kb_test_transitions` and rewrites stored keys. A reuse from a new start adds the start (D53). `reuse_instead` takes
the person's state map, pre-filled by Genesis (D54). The replay spec compiles again (P3-F1, action-capture 0.6.0,
`ROUTE_WORKFLOW_VERSION` 0.6.0). A refused test-user login answers 409 (P3-m1), and a losing apply's `stale_write` says
why (P3-Obs). Code review only: no server was started, and QA, main and userb were not touched.

Commits reviewed (all exist, local only): genesis `4ea213c5`, `0f2817db`, `f0ccf620`, `f58ae0ad`, `6d18263b`
(web/static only), `4bdd35de`; genesis-workflows `bae15f9`, `f51c294`. playwright-appian: not touched.

## Gates (run by me)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` (full, foreground-equivalent, 18 m 36 s) | **2809 passed, 5 skipped**, exit 0 (matches As built) |
| `ruff check genesis` | All checks passed |
| web `npm run lint` | 0 errors, 20 warnings (pre-existing, untouched files) |
| web `npm run typecheck` | clean |
| web `vitest run` | **104 files / 1392 passed** |
| bundle | `git show --name-only 6d18263b`: 85 files, all under `web/static/`; no other commit touches `web/static/`. A fresh `vite build --outDir /tmp/57-16-static`, then in a later call `diff -rq` against `web/static`: **identical**; `git status` clean |
| m0032 on a read-only online backup of main (`GENESIS_M0032_REAL_COPY=1 … test_flow_migration_m0032.py -s`) | 4 passed; v31 → v32, 75 tables, counts unchanged (main has 0 transitions/flows, so real key rewrite still unproven, as As built says) |
| genesis-workflows `ci/validate_library.py` | 19 passed |
| genesis-workflows `ci/validate_skills.py` | 5 passed (strict front matter) |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | **737 passed** |
| genesis-workflows `ruff check workflows/action-capture` | clean |

Mutations I re-ran (each on the working copy, restored from a `/tmp` copy, `PYTHONDONTWRITEBYTECODE=1`, never git
checkout; `git status --short` empty after each):

| Mutation | Result |
|---|---|
| P3-F1: `graph.py` line 639 back to `"as object); }});"` | both `test_p3_f1_*` fail ✔ |
| D54: `_rekey(p, target, renames)` (the map ignored) | `test_d54_reusing_a_list_…` fails (`CaptureFlagOpen`) ✔ |
| D53: `changed` compares `source_hash` instead of `body_hash` | `test_d53_a_second_capture_…` fails ✔ |
| P3-m1: `except ApwtLoginFailed` → `except KeyboardInterrupt` | `test_p3m1_…` fails ✔ |
| D53/L-103: in `_replace_transitions`, skip the DELETE when the action still has another kept pair (a removed start keeps its row) | **230 passed** over `test_flow_index`, `test_capture_apply`, `test_flow_api`, `test_capture_checks`, `test_testexec_planner`, `test_flow_migration_m0032` (every test file that touches transitions) ✘ → M1 |
| D54/§2.4: `rename_actions`'s new setup branch disabled (`elif False:`) | **90 passed** over `test_capture_apply`, `test_capture_checks`, `test_flow_api` (the only files that test `rename_actions`/`reuse_instead`) ✘ → M2 |

## Checklist

### The brief's specific points
1. **D53 one parser (L-109) / consumer list (L-094)** — OK. A grep of `genesis/**/*.py` for `partition(":")`,
   `split(":", 1)`, `"action:"`, `startswith("action:")` finds only state-ref splits (`ref.partition(":")` in
   `graph_adapter.py:128,143`, `routed.py:180,240,595`, `route_service.py:261`, `capture_apply.py` merge/split
   helpers), `routed.py:211-228`'s own import-map keys, and `routed.py:256` (import-map keys, as As built says). Readers
   use `parse_transition_key`: `flow_store._element` (`flow_store.py:389`), `flow_views._transition_dto:53`,
   `planner.TransitionFact.kind/item_key:94-99`, `routed.py:215,574`, `recording.py:611`,
   `capture_checks.action_starts`, `capture_apply.graph_files:569`, `proposals._pair_key_renames`. Builders use
   `transition_key`: the held-issue key (`flow_store.py:315`), `record_capture_evidence` (`capture_apply.py:446`).
   `_transition_rows`' SQL builds the same form (`flow_store.py:671`), pinned by
   `test_d53_a_from_list_yields_one_transition_per_start_and_the_keys_round_trip`. Opaque consumers checked:
   `graph_adapter.lifecycles:120-126` and `:193`, `api/testflow.run_steps:427`, `route_service.py:56`, `pack_service`,
   `regression_packs`. Web: a grep of `web/src` (excluding tests, fixtures and `/dev`) for hand parsing finds only
   state-ref splits (`Inspector.tsx:39`, `FlowMapPage.tsx:97,162`, `PlanPanel.tsx:45-46`, `derive.ts:104`). The
   key readers go through `flow/transition-key.ts`, with parity against `transition-keys.json`, which the Python test
   writes. m0032's `_pair` hand-checks `startswith("action:")`/`"@"`. That is acceptable, since a frozen migration must
   not import app code that can change later.
2. **m0032** — OK. `m0032_action_starts.py`: `foreign_keys_off=True` (runner `_apply_with_foreign_keys_off`, L-102);
   `INSERT … SELECT {_COPY} … ORDER BY id` keeps ids; `UNIQUE (action_id, from_ref)`, `setup_id INTEGER UNIQUE`, the
   CHECK and all FKs match m0031's DDL (`m0031_test_flow.py:114-133`) except the dropped `action_id UNIQUE`; the three
   `ix_*` indexes are re-created; `sqlite_sequence` high-water mark kept. Keys are rewritten before the rebuild, while
   one row per action still holds. Idempotent: the rebuild skips on `body_hash`, and the rewrite skips keys with
   `@`, as `test_v31_to_v32_…` shows by re-running it. The migration is registered at `migrations/__init__.py:40,42`.
   `git diff --stat 3b75108b HEAD -- genesis/db/migrations/m0031*` is empty, so m0031 is frozen.
   `test_without_foreign_keys_off_the_rebuild_would_drop_the_evidence` proves the mechanism matters.
3. **`_replace_transitions`** — the reset rule is OK (`flow_store.py:296-307`: reset only on `body_hash` or `to_ref`
   change; mutation-checked). The removed-start deletion is correct in code (`:309-319`, `ident` includes `from_ref`,
   evidence cascades via `kb_test_graph_evidence.transition_id … ON DELETE CASCADE`), but **no test covers it** → M1.
   The NULL `body_hash` carry-over → m1.
4. **Capture** — add (not replace): OK (`proposals.py:627-638`, `add_action_from`; test + mutation). `reuse_to_differs`
   + `as_new_action`: OK (`capture_checks._action_flags`, `proposals._reuses_as_new`,
   `test_d53_a_reuse_that_ends_elsewhere_…`). `rename_actions` with a list `from`: OK (`capture_apply.py:299-304`).
   Setups' `ends_at`: built (`:305-308`) but **untested** → M2. `rewrite_refs` dedup: OK
   (`test_d53_add_action_from_and_the_body_hash`). Split moves only named pairs: OK
   (`capture_apply.py:560-581`, `test_d53_a_split_moves_only_the_pairs_it_names`). There is one gap in the split's
   check of stale keys → m2. Flow steps follow a merge or split: OK (`proposals.py:519-529`, `_pair_key_renames`,
   `rewrite_step_keys`, `test_d53_a_merge_renames_…`).
5. **D54** — rule order OK (`capture_checks.reuse_state_map:319-348`, `test_d54_the_suggested_state_map_…`); refusal of
   an absent map (`proposals.py:108-112`) and a bad map (`capture_apply.reuse_map_problems`, missing / unknown /
   not-on-target / target not stored) OK; `_rekey` by the map and mapped states removed (`capture_apply.py:127-143`,
   mutation-checked); web `Select` from `@/shared/ui` (ADR-093), Accept gated by `resolutionComplete`, jest-axe in the
   D54 test; fixture `flag-matches-existing-screen.json` recorded from a real flag (L-011). Edge gaps → m3, m4.
6. **P3-Obs** — OK. `api/testing.stale_write` adds `message` only when the exception carries a string `message`;
   `StaleWriteError`/`DomainError` define none (`domain/errors.py:15,83-98`), so every other caller keeps
   `{error, expected, actual}`, asserted in `test_p3_obs_…` (`set(stale_write(StaleWriteError(...)).detail) ==
   {"error","expected","actual"}`); `error-stale.json` unchanged.
7. **Deviations** — all acceptable:
   - `FLOW_INDEX_VERSION` 2 → 3: the base already had 2 (`-FLOW_INDEX_VERSION = 2` in the diff), so 3 is the only
     value that forces the re-index the spec intends.
   - No transition Deprecate: `graph_proposal`'s `deprecate` accepts only a screen key or a state ref
     (`capture_apply.py:521-527`). There is nothing to keep, and building a per-pair Deprecate would be new scope for
     genesis-spec.
   - Inspector rows unchanged: `Inspector.tsx:40-49`. An "in" row shows `from <start>`, and an "out" row starts at the
     inspected state, so two pairs of one action read apart.
   - D54 and P3-Obs in one commit: the hunks interleave in `proposals.py`. It is a history matter only.
8. **Regression tests and mutations** — the six claimed mutations hold (four re-run above). The two missing tests
   are M1 and M2.
9. **Gates** — all green (table above).
10. **Versions** — OK. action-capture is 0.6.0 in `graph.py` META (`:94`), `workflow.yaml:3` and `registry.json`.
    genesis-test-authoring is 0.7.0 in `SKILL.md:9` and `skills-registry.json`. `META.skills` = `workflow.yaml` `skills`
    = `[genesis-test-authoring, playwright-appian]` (ADR-094, `validate_library` green). `ROUTE_WORKFLOW_VERSION =
    (0, 6, 0)` (`recording.py:97`), tested with 0.4.0/0.5.0 refused.

### ADRs (union of both repos' `genesis-ctx check`)
- [N/A] ADR-001, 003, 005, 006, 007, 014, 015, 017 (Python only; the web is TS as before), 018, 020, 022, 023, 024,
  026, 029, 030, 031, 032, 033, 034, 035, 036, 037, 038, 039, 041, 042, 043, 045, 046, 047, 048, 049, 054, 055, 056,
  057, 058, 059, 060, 061, 062, 063, 065, 067, 068, 069, 070, 071, 072, 073, 074, 075, 076, 078, 084, 085, 086, 087,
  088, 089, 090, 091 — the diff touches no graph topology, agent node, chat, KB sync, Hub, stage, story, schedule,
  memory, report server, Kiro launch or system-item path.
- [OK] ADR-010 — state unchanged; flags and maps live in the capture's stored proposals doc.
- [OK] ADR-011 — action-capture's agent nodes unchanged; `validate_library` reliability lint passed.
- [OK] ADR-012 — the app never imports workflow Python. The P3-F1 test imports `genesis.testing.scan_recording`
  from the workflow's own test, as the other real-node tests do.
- [OK] ADR-019 — no `CORE_MAJOR` change.
- [OK] ADR-021 — no new MCP write node.
- [OK] ADR-027 / ADR-093 — `CaptureDetails.StateMap` uses `Select` from `@/shared/ui`; the only native control in
  the diff is the existing split dialog checkbox (`ProposalActions.tsx:181`, unchanged line); ESLint 0 errors.
- [OK] ADR-028 — no new endpoint; the web reads through the existing hooks.
- [OK] ADR-050 — no SDLC entity status change; flow lifecycles stay in `FlowIndexStore`.
- [OK] ADR-077 — no agent-system change.
- [OK] ADR-080 — unreleased; versions unbumped in genesis (57-13 releases).
- [OK] ADR-081 — test code stays files; the index is a catalog; `as_new_action` writes a new library file through
  `create_many`.
- [OK] ADR-082 — no execution or QA change; no live session run.
- [OK] ADR-083 — `LOGIN_REFUSED_MESSAGE` names only the role (`recording.py:62`); the test asserts no credential text.
- [OK] ADR-094 — `META.skills` = `workflow.yaml` `skills`; validate_library green.

### Lessons
- [N/A] L-003, 004, 006, 009, 010, 013, 017, 018, 019, 020, 021, 022, 023, 024, 026, 029, 030, 031, 033, 039, 042, 044,
  045, 048, 049, 051, 056, 057, 061, 064, 068, 075, 076, 087, 088, 090, 092, 096, 098, 099, 100, 101, 104, 105, 106,
  113, 115 (SKILL.md front matter unchanged except `version`; strict check green), 116, 117, 118, 119, 124, 128, 129,
  130, 131, 132, 133 — not in the diff's reach.
- [OK] L-011 — fixtures edited key-only; `contract_fixtures.record` now also compares transition keys by value;
  `transition-keys.json` parity; `flag-matches-existing-screen.json` recorded from a real flag.
- [OK] L-025 / L-027 — ruff pinned, unchanged.
- [OK] L-053 — `ROUTE_WORKFLOW_VERSION` 0.6.0 refuses 0.5.0 for Record from here and other-role data.
- [OK] L-081 — `reuse_instead` without `states` is refused. Nothing released takes the old form (D54 is unreleased).
- [OK] L-089 — the bundle commit is alone, checked with `git show --name-only`; I ran the fresh build and the diff in
  separate calls.
- [OK] L-091 — `rewrite_step_keys` takes `BEGIN IMMEDIATE` before reading (`regression_packs.py:320`).
- [VIOLATION→M2] L-094 — the consumer list is right, but one of the writers it adds (setups' `ends_at` in
  `rename_actions`) has no test.
- [OK] L-102 — `foreign_keys_off=True`, ids kept, FK check by the runner; tested with and without.
- [VIOLATION→M1] L-103 — a removed start deletes its row and evidence in the replace transaction (code OK), but
  nothing tests it.
- [OK] L-107 — P3-m1's capture ends `failed` with the reason (test asserts it).
- [OK] L-108 — no terminal-write change.
- [OK] L-109 — one Python home, one web twin, parity test (point 1).
- [OK] L-110 — mutations were run on copies, never with git checkout. The replay hash still proves converted reuses,
  because `code` is the replayed text.
- [OK] L-111 — As built and this review both say the live part-4 re-run is still open.
- [OK] L-112 — the P3-F1 bracket check always runs; the TS parse skips without node (As built: checked with
  `PATH=/usr/bin:/bin`, the CI image itself not run).
- [OK] L-125 — the real-store copy uses SQLite online backup from `mode=ro`.

## Findings

### Blockers
none.

### Majors
- M1 **A removed start deleting its pair has no test** (`genesis/kb/flow_store.py:309-319`). What: the replace loop
  deletes the row (and, by cascade, the evidence) of a pair whose start left the file's `from` list (57-16 §2.3, L-103).
  Problem: with the DELETE skipped whenever the action still has another kept pair, every test that touches
  transitions still passes (230 passed). A later change to `existing`/`keep` keying would let a dropped start live on
  as a plannable, `verified` edge. Fix: in `test_flow_index.py`, index an action with `from: ['@start', 'a:x']`,
  record a replay on `…@a:x`, rewrite the file to `from: '@start'`, re-index, and assert the `@a:x` row and its
  evidence are gone while `…@@start`'s lifecycle and evidence are unchanged. If skipped: the L-103 guarantee for the
  new pair rows is unprotected.
- M2 **Setups' `ends_at` rename has no test** (`genesis/testexec/capture_apply.py:305-308`). What: §2.4 and D54
  require a setup proposal's `ends_at` to follow the renames (a merge, or a D54 map). The new `elif` branch does it.
  Problem: with the branch disabled, `test_capture_apply`, `test_capture_checks` and `test_flow_api` still pass (90
  passed). In a capture that maps `list-open` → `open` and carries a setup ending at `list:list-open`, the setup would
  be written with a ref to a state that is no longer added, and its flow would read broken. Fix: extend
  `test_d54_reusing_a_list_…` (or add one) with a setup proposal whose code says `ends_at: '<screen>:list-open'`, and
  assert the applied setup file says `…:open` and its index row's `to_ref` is the stored state. If skipped: the fix is
  unprotected against regression.

### Minors
- m1 **A carried NULL `body_hash` never resets evidence, even when the file changed** (`flow_store.py:302-303`).
  What: `changed = row["body_hash"] is not None and …`. Case: a pair is `verified` at v31, and the workspace's action
  code moves (another machine's push pulled, or a hand edit) before the first v32 re-index. The re-index keeps
  `verified` for code nobody replayed (L-110). Fix: when `row["body_hash"] is None`, fall back to the old rule
  `(row["source_hash"], row["to_ref"]) != (t.source_hash, t.to_ref)`. The fallback is one expression and is still free
  of resets when nothing changed.
- m2 **A split whose `move.transitions` key is no longer in the index silently moves nothing**
  (`capture_apply.py:560-562`). What: `moved` keeps only keys found in today's index. Case: a split graph capture made
  at v31 (`move.transitions: ['action:ACT-000002']`) and applied after m0032. Or a start removed between proposal and
  apply. The cases move, the action's refs stay on the old state, and the commit succeeds with no problem. Fix: return
  the existing "re-index and propose again" problem when `len(moved) != len(set(p["move"]["transitions"]))`.
- m3 **A stored `matches_existing_screen` flag without `state_map` cannot be resolved by *reuse instead***
  (`CaptureDetails.tsx:146`, `capture-flags.ts:49-53`, `proposals.py:589-591`). Case: a capture that went Ready before
  this change. `mine = Object.keys(d.state_map ?? {})` is empty, so no rows render and Accept turns on. The server
  answers 400 "map every state — missing: …". `_resolve` raises before `_store_rechecked`, so the stored flag never
  gains a `state_map`, and the person cannot fix the capture in the UI. Fix (web, smallest): build the rows from the
  screen proposal's `p.states` keys and use `state_map` only to pre-fill them. An absent map then leaves rows
  unchosen, and Accept stays off until the person maps them.
- m4 **"A new state" for a capture state whose key the stored screen already has is silently a merge**
  (`capture_apply.reuse_map_problems:147-166`, `screen_files:374-376`). Case: the capture has `open`, and the stored
  screen has `open` with different checks. The person picks "A new state". `_rekey` keeps `open`, `screen_files`
  skips it as present, and the marks become evidence for the stored `open`. The person's choice is overridden without
  a word (cf. L-106). Fix: `reuse_map_problems` refuses `null` for a key in `have`: "<k>: <screen> already has a state
  '<k>' — map it to that state, or record the new state under another key".

### Nits
- n1 `web/src/features/testing/flow/overlay.ts:18` still documents transition ids as `action:ACT-…`. `4bdd35de`
  updated the other comments. Fix: `action:ACT-…@<from>`.

## Not checked
- Live behaviour (57-12 part 4): A4, A9 (R3 "adds the start state", R1's pair stays verified), P3-F2 on QA, the
  overlay and run picker over pair keys. No server was started, by the brief.
- m0032 on real pack flows (RP-000002): `~/.genesis-57-12b` does not exist; main and userb hold 0 transitions and 0
  flows, so the key rewrite is proven only by the unit test. The first step of part 4 should be the
  `GENESIS_M0032_REAL_COPY=<copy>` run.
- The genesis-workflows CI image itself (no node). The bracket check runs there by construction, and As built
  simulated it with `PATH=/usr/bin:/bin`. I did not re-run that simulation.
- The light and dark look of the new state-map rows in a real browser (jsdom only).

## Verdict: NEEDS_CHANGES

The code is sound and every gate is green. Two required behaviours have no test (M1, M2), and the verdict rule makes
a missing test a major. The fixes are two tests. m1–m4 are small code fixes, recommended in the same pass.

---

# Round 2 — genesis `4bdd35de..5fda88b1` (genesis-review, 2026-12-08)

Reviewed: genesis `20e54b13` (source + tests) and `5fda88b1` (web/static only). genesis-workflows unchanged (HEAD
`f51c294`, clean). Code review only: no server started; QA, main (:8760), userb (:8761) and :8790 not touched.
`genesis-ctx check --since 4bdd35de`: 10 source/test files plus the bundle; areas browser-testing, release-ci,
security. No new ADR or lesson enters beyond round 1's list; the round-1 checklist answers stand.

## Gates (run by me)

| Gate | Result |
|---|---|
| `pytest` over `test_flow_index`, `test_capture_apply`, `test_capture_checks`, `test_flow_api`, `test_testexec_planner`, `test_flow_migration_m0032`, `test_testexec_roles` (the last re-scans `scan-recorded.json`, which the commit extended for the M2 setup) | **260 passed, 1 skipped** |
| `ruff check genesis` | All checks passed |
| web `npm run typecheck` | clean |
| web `npm run lint` | 0 errors, 20 warnings (same as round 1) |
| web `vitest run` (full, includes `capture.test.tsx` and `contract.test.ts`) | **104 files / 1393 passed** (matches As built) |
| bundle | `git show --name-only 5fda88b1`: 84 files, 0 outside `web/static/`; `20e54b13` touches 0 `web/static/` files. A fresh `vite build --outDir /tmp/57-16-r2-static`, then in a separate call `diff -rq` against `web/static`: **identical** (L-089) |
| full genesis `pytest` | not re-run (see Not checked); the dev reports 2812 passed / 5 skipped |

## Mutations (working copy, restored from `/tmp/57-16-r2/`, `PYTHONDONTWRITEBYTECODE=1`, `-p no:cacheprovider`, never git checkout; `git status --short` empty after the last restore)

| Finding | Mutation | Result |
|---|---|---|
| M1 | `flow_store._replace_transitions`: `if any(k[:2]==ident[:2] for k in keep): continue` before the DELETE | `test_d53_review_m1_a_removed_start_takes_its_pair_and_evidence_and_leaves_the_other_pair` **fails** (`test_flow_index.py:970`, the gone row id still in `kb_test_transitions`) ✔ |
| M2 | `rename_actions`' setup branch → `elif False:` | `test_d54_reusing_a_list_recorded_under_other_state_keys_maps_its_states_and_keeps_the_graph_valid` **fails** (`test_capture_apply.py:681`, setup still says `ends_at: 'details-again:open'`) ✔ |
| m1 | NULL-`body_hash` branch → `changed = False` | `test_d53_review_m1_a_pair_carried_by_m0032_resets_…` **fails** (`:989`, stays `verified`) ✔ |
| m1 (other way) | NULL-`body_hash` branch → `changed = True` | same test **fails** (`:984`, the unchanged-file half resets) ✔ |
| m2 | drop `len(moved) != len(set(p["move"]["transitions"])) or` | `test_flow_api.py::test_d53_review_m2_a_split_naming_a_key_the_index_no_longer_holds_is_refused` **fails** (the split commits, 200) ✔; the two other split tests pass |
| m4 | `taken = []` in `reuse_map_problems` | the D54 apply test **fails** (`test_capture_apply.py:669`) ✔ |
| m3 | `reuseRows` → `Object.keys(d.state_map ?? {})` only | `capture.test.tsx` "review m3: a flag stored before D54 …" **fails** (`:196`, no row for Open); 11 others pass ✔ |

## Each finding

- **M1 — closed.** The new test indexes ACT-000003 with two starts (`fm.add_action_from`), records a replay on each,
  restores the one-start file through `_save` (commit + catalog hash, as a library save does), and asserts the dropped
  pair's row and its `kb_test_graph_evidence` rows are gone while the kept pair keeps its id, `verified` lifecycle and
  arrivals. Mutation above fails it.
- **M2 — closed.** The D54 apply test now carries `SETUP_TO_OPEN` (a `match: new` data setup, `ends_at:
  'details-again:open'`) and asserts the applied file says `ends_at: 'update-details:list-open'`, holds no
  `details-again`, and its `setup:` index row's `to_ref` is `update-details:list-open`. Mutation above fails it.
- **m1 — closed.** `flow_store.py:301-304`: a NULL `body_hash` compares `(source_hash, to_ref)`; otherwise
  `(body_hash, to_ref)`. The test covers both halves (unchanged file keeps `verified`; changed code goes to `accepted`
  with no arrivals), and each direction of mutation fails it.
- **m2 — closed.** `capture_apply.py:567-571` refuses with the existing "re-index and propose again" problem when any
  named key is missing from today's index. The API test stores the pre-m0032 key form in `proposals_json`, applies,
  gets 400 and checks the workspace head did not move.
- **m3 — closed.** `capture-flags.reuseRows(flag, p)` is the union of the proposal's state keys and the suggestion's
  keys; `StateMap` renders from it and `resolutionComplete(flag, c, p)` requires every row chosen (and at least one).
  All three callers (`FlagRow`, `openFlags`, `resolutionsToSend`) pass `p`; a grep finds no other caller. The server
  check (`reuse_map_problems`) keys on the same set (`p.states`), so a map the UI lets through is the map the server
  wants. The test checks both rows start "Choose a state", Accept is off, and turns on once both are chosen.
- **m4 — closed for live states** (one residual, n2 below). `reuse_map_problems:166-170` refuses `null` for a key the
  stored screen has, naming it. The assertion sits in the D54 apply test as a direct call to `reuse_map_problems`, not
  through `apply`; that is enough, since `_resolve_one` (`capture_apply.py:181`) is its only caller and returns its
  problems, and the same test's partial-map `proposals.apply` call shows those problems refuse the apply.
- **n1 — closed.** `overlay.ts:18` reads `action:ACT-…@<from>`.

No regression: every affected suite and the full web suite are green; `ruff check genesis` clean; the bundle
matches a fresh build.

## New findings

### Blockers
none.

### Majors
none.

### Minors
none.

### Nits
- n2 **m4's check skips deprecated stored states** (`capture_apply.reuse_map_problems:156,167`). `have` holds only
  live states, while `screen_files` (`:378-381`) skips any key the file holds, deprecated or not. Case: the stored
  screen has a deprecated `open`, the capture has `open`, the person picks "A new state". No refusal; the state is not
  added; the marks become evidence for the deprecated state, and the index then raises a blocking
  `case_on_unusable_state` for a case bound there, so it is not silent but the reason is far from the choice. Fix:
  check `taken` against every stored key (`{st["key"] for st in target["states"]}`), with the message saying the
  existing state is deprecated. It can go with 57-13 or a follow-up; it does not block.

## Not checked (round 2)
- The full genesis `pytest` (18+ min). I ran every test file that touches transitions, captures, the split and the
  scanner fixture (260 passed); the dev reports 2812 passed / 5 skipped for the full run.
- `ruff check tests`: not a CI gate; it reports pre-existing fixture-redefinition warnings (F811) across the test
  tree, which I did not attribute per commit.
- Everything in round 1's Not checked still holds (live part 4, m0032 on real pack flows, the CI image, the browser
  look of the state-map rows).

## Verdict (round 2): **SHIP**

Every round-1 finding is closed, and each new test fails under the mutation it guards. Gates are green and the bundle
matches a fresh build. One nit (n2) remains, which does not block. Live acceptance (57-12 part 4) is still open.
