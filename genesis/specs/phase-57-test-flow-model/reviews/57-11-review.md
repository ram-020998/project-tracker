# Review 57-11 — base 71d020df, head 703d305e (genesis-review, 2026-12-05)

What this change does: adds the product Flow map (`/applications/:appUuid/testing/flow-map`, lazy): B's application
overview, A's layered group canvas with dimmed neighbours, level of detail, the inspector with proposal actions
(Record from here, Add to regression, Merge, Split, Deprecate), the execution overlay (Scenario route, per-pack
coverage, Last run with a picker), a keyboard model and a List fallback. It also changes the §2 pages (scenario Plan
panel, case flow section, regression packs, schedule pack picker, capture-review flags and resolutions, Verification
bind rows and `refused`, outcomes and causes on result views), and adds two small backend reads:
`GET /applications/{app}/test-scenarios` and `bindings` on the story Verification view.

Resolved `703d305e` = `703d305e8f70…` = HEAD of `master`; the tree is clean. There are 10 local commits over `71d020df`.

## Checklist

`genesis-ctx check --since 71d020df --repo genesis` listed 79 ADR lines, 98 lesson lines and the area gates. The
lines this diff reaches are answered with evidence. The rest are grouped as N/A, with the reason.

### ADRs
- [OK] ADR-013/027/055: tokens, Tailwind and shared primitives only. There is no new raw palette class or hex. The canvas
  strokes and the minimap use `var(--…)` tokens that exist in both themes (`styles/tokens.css:24-50,85-109`).
- [OK] ADR-028 / L-010: the new reads go through `testingApi` (`lib/api/testing.ts:178-185`) under `/api`. No
  component calls `fetch`. The new query keys are in `lib/query/keys.ts:144-154`.
- [OK] ADR-049 / ADR-071: the Flow map is reached from the Testing tab (`TestingTab.tsx`, `flowMapPath`). Old
  `?tab=testing&view=…` links are unchanged. No story surface was added; Verification stays on the canonical story page.
- [OK] ADR-068 / ADR-082 / D13: no Flow-map edit writes a file or design object. Merge, Split and Deprecate POST
  `…/graph-proposals` (`ProposalActions.tsx:99-117`). Each body matches `capture_apply.graph_proposal`
  (`capture_apply.py:405-466`: merge `{from, into}` with full refs, since the siblings come from the screen read's
  `"<screen>:<state>"` keys at `flow_views.py:230`; split `{state, new_state, move:{transitions: element_key, cases:
  case_key}}`, where `id` = `element_key` at `flow_views.py:41-44`; deprecate `{element}`). Record from here (inspector,
  Plan panel, bind rows) sends `from_state` (`RecordDialog.tsx:45`; the API checks it at `api/testing.py:816-819`).
  Add to regression ends in `addFlow` on a pack (57-14's API), which is a catalog row, not a file.
- [OK] ADR-087: the schedule wizard's pack picker (`ScheduleWizardPage.tsx:395-410`) offers one schedule per pack. A
  taken pack is disabled. The `?pack=` deep link is read at line 100.
- [OK] ADR-093: there is no native `<select>`, date or time `<input>`, or `window.confirm/alert/prompt` in the added
  lines (grep of the diff). The Select, SegmentedControl, Switch, Dialog and SearchInput come from `@/shared/ui`. The
  plain checkboxes match the existing pattern (shared/ui has no Checkbox; 9 other feature files use the same
  checkbox). `npm run lint` shows 0 errors, so the ESLint guard passed.
- [OK] ADR-090: Run Detail is unchanged apart from becoming lazy (`router.tsx:54-55`).
- [OK] ADR-026 / ADR-033 / security: the new route is a read-only GET (`api/testdesign.py:482-487`) with an `_app`
  404 guard. The test covers the 404 (`test_app_scenarios_lists_every_live_scenario_of_the_app`). No secrets appear;
  the stub data in tests uses synthetic keys.
- [N/A] ADR-001…012, 019–025, 029–048, 050–054, 056–067, 069, 070, 072–081, 083–086, 088, 089, 091, 092, 094: they reach
  this diff only through area mapping (chat, features-stages, runs). The diff touches no graph, agent node, ACP, KB
  sync, Hub, memory, skills, trust or packaging code. The finalizer change only adds a file name to `COPIED`
  (`story_verification_finalizer.py:61`).

### Lessons
- [OK] L-011: the new `app-scenarios.json` comes from a real response. It is written and compared by `_contract` in
  `test_app_scenarios_lists_every_live_scenario_of_the_app`, and the web contract test checks it
  (`test-design/contract.test.ts:175-180`). `verification.json` and `verification-cancelled.json` gained only
  `"bindings": null` (one-line diffs). `VER_VIEW` pins the new key (`testing/contract.test.ts:171`). **Gap: m3** (the
  binding row shape has no real fixture).
- [OK] L-014: jest-axe runs on the overview, the List view, the inspector, the action dialogs, the Plan panel, the case
  section, the packs, the capture review and the verification bind rows (test names under `flow/*.test.tsx`,
  `verification.test.tsx`). The FlowCanvas tests check behaviour without axe; the canvas is covered by the page-level
  axe test.
- [OK] L-015: in the committed build, the entry `index-BUA9Kda1.js` is **2,722,726 B**. elkjs (`ElkLayered`) is only
  in the lazy `layout-GqNezWmT.js` (1,440,922 B). `@xyflow/react` (`react-flow__renderer`) is only in the lazy
  `index-B-dYAT5S.js` (123,288 B). `FlowMapPage` (41,215 B), `FlowCanvas` (19,124 B) and `RunDetailPage` (94,435 B) are
  separate chunks. The As built's 2,722,706 B is off by 20 B (n1).
- [OK] L-034 / L-067: there is no fit-everything. The opening zooms are 0.7 / 0.8, the floor is 0.55 (`FlowCanvas.tsx:210,
  286-320, 370`), and the LOD thresholds are 0.45 / 0.7 (`:28`). Back-edges are pre-reversed in `layout.ts`. The probe
  measured `overlaps 0, edges_through_cards 0, label_hit_count 0` on all 46 matrix entries (`evidence/57-11/result.json`).
- [OK] L-039: `scenarios_for_app` reuses the one builder `_scenario_dtos` (`kb/testdesign.py:323-332`). The test asserts
  `out["scenarios"][0] == tree["scenarios"][0]`.
- [OK] L-069: there is no `asChild` in the added lines. Every dialog trigger is a plain `Button`, and the Flow map link
  in the Testing tab uses `buttonVariants` on a `Link` (`TestingTab.tsx:30`).
- [OK] L-089: `e31442d0`, `9d6f276e` and `703d305e` touch only `web/static` (`git show --name-only`: 0 non-static
  files). A fresh `npx vite build --outDir /tmp/57-11-static` diffed **identical** with `web/static`.
- [OK] L-090: `scripts/probes/phase57-product.mjs` runs at 1280/1440/1920 in light and dark. `probe.log` shows 46 + 2 +
  2 = 50 entries, all clean, 0 page or console errors and 0 unstubbed paths. It routes on `u.pathname.startsWith("/api/")`
  (`:282`) and never targets :8760/:8761. See n3 for the console filter.
- [OK] L-122: the outcome, cause, lifecycle and effect lists have a word each, and the parity test is "has a word for
  every contract value" (`logic.test.ts:18`). Every outcome has a distinct icon (`:26`).
- [OK] L-123: there is no opacity modifier on a var() token in the added lines. The tints are `*-subtle`. `opacity-35`
  is generated (found in `index-SyaxZMCP.css`; Tailwind 3.4.13).
- [OK] L-023 / L-094: `_bindings` drops non-object rows. The finalizer, the service and the view all read the one
  `BINDINGS` constant (`testexec/verification.py:45`). The callers of `view()` are the API route and `report_path`; the
  extra key does not change either.
- [VIOLATION] L-061 / L-124 (the spirit: read the currently bound run's state, not an older stored copy): `_bindings`
  prefers the stage folder over the bound run. See **M1**.
- [N/A] L-001…L-010 (except L-010 above), L-012, L-013, L-016–L-033, L-041–L-060, L-062–L-066, L-068, L-071–L-088,
  L-091–L-121, L-125–L-133: they reach this diff only through area mapping. The diff has no SSE, ACP, DB migration, Hub,
  memory, process, secret or packaging change.

### Gates (run by me at 703d305e)
- [OK] `npm run lint`: 0 errors, 20 warnings (the baseline).
- [OK] `npm run typecheck`: clean.
- [OK] `npx vitest run`: **103 files, 1376 passed**.
- [OK] `npx vite build --outDir /tmp/57-11-static`, then `diff -r … web/static`: identical.
- [OK] `ruff check genesis`: all checks passed.
- [OK] pytest `-k "not test_server_readiness_probe"`: **2767 passed, 4 skipped, 1 deselected** (full re-run, 17 min).
  The two new tests pass. My first run (`-x`) failed once on `test_run_liveness.py::test_live_reconnect_that_missed_
  nothing_gets_no_resync` (`assert [] == ['run.final']`). That file and `genesis/runs` are untouched by this diff, and
  the test passed 3 of 3 times alone and in the full re-run. It is timing-flaky under load and not caused by 57-11.
- [N/A] genesis-workflows, kiro-agent-sdk and playwright-appian gates: those repos and packages are not touched.

## The verdict as applied (57-03 P1–P12, D31–D36, D40–D45)

- P1/D31: OK. The landing is `group=app&depth=1` (`hooks.ts:36`; test "loads the landing one level at a time"). An
  opened group is that group with no depth limit and dimmed neighbours. A dimmed card opens on click, Enter or Space.
- P2/P3/P11/P12: OK as built (LOD constants above; the inspector docks at 360 px and stays open on the route overlay,
  `FlowMapPage.tsx:275-281`).
- P5/D33: OK. The Plan panel warns when a mutating case runs on a fixture (`PlanPanel.tsx:84-111`; test in
  `plan.test.tsx:55`).
- **P6/D34: OK, checked against the server.** Accept on a card is disabled while `openFlags(p) > 0`
  (`ProposalsReview.tsx:131`). Accept all is disabled while any blocking flag is open on any card (`:69`). Apply
  decisions is disabled while an *accepted* proposal has an open flag (`:72`). This matches the server's `flag_open`
  rule ("while an accepted proposal has a blocking program flag", `api/testing.py:878`). There is no accept-anyway
  path. An unknown kind blocks (`flagBlocks` → `true`), and one with no options cannot be resolved (`CaptureDetails.tsx`
  "comes from a newer Genesis"). The Apply body is `{decisions | accept_all, row_version, resolutions?}` with
  `resolutions: {proposal_id: {flag_kind: "choice" | {choice, …params}}}`. That is exactly
  `ApplyBody.resolutions: dict[str, dict[str, str | dict]]` (`api/testing.py:536`), checked by `resolution_problems`
  and applied by `capture_apply.choice_of`/`_resolve_one`. The params match: `reuse_instead {screen}`,
  `new_screen_landmark {landmark:{headings|sections}}`, `record_type_landmark {record_type, landmark?}` (no landmark
  needed when `cross_app`), and `new_screen {name?}`. Only complete resolutions are sent (`resolutionsToSend`; test
  "sends only complete resolutions"). After a 409/400 the card refetches, and the open flags are recomputed from the
  refetched `flags`. The As built wording "Accept all and Apply off while any is open" is stricter than the code; the
  code is right (n2).
- P7/D35: OK with **m1**. The run picker lists all kinds newest first (`runs?limit=50`, which is the API's no-kind
  default, `testflow.py:396-412`). Edges read per transition and states the worst outcome; the strips (packs and the
  execution page) are per route step.
- P8: OK (`RouteStrip`, full start → end, wrapping).
- P10/D36: OK. Every badge has an icon and a word. The cost reads "up to N requests" (`FlowMapPage.tsx:212`,
  `PlanPanel.tsx:79`).
- D40: OK. The assertion labels show one per line in the inspector and the capture review (`Check: <label>`).
- D42/D43: OK. "Regression pack …" / "Regression suite …" (`app-signals.ts:30-33`; home test). There is one coverage
  overlay per pack with a pack picker.
- D44: the design choices are listed in As built for the user (57-12).
- D45: OK. The via states are ordered. With no via, the dialog says it is "just the cheapest route". A 400 names the
  failing leg, which marks the via state (`failingLeg`; tests). The role path is in words.

## Keyboard model and List fallback

OK. State cards and collapsed group cards are focusable React Flow nodes with `role="button"` and names in words.
Screens, the start pill and edges are not focusable (`FlowCanvas.tsx:251-267`, `edgesFocusable={false}`). Enter or
Space inspects or opens a node, Escape clears the selection, and the arrow keys pan 80 px when the region has focus
(`:378-397`). The test "keyboard model: …" asserts the role, the names, the non-focusable screen and each key. The List
view lists the visible level with the same words, and jest-axe runs on it. Limit: Escape is handled on the canvas
region only, so it does not close the inspector while focus is inside the inspector (n4).

## Findings

### Blockers
None.

### Majors
- M1 **A re-run's Verification view shows the previous run's binding rows**
  (`genesis/testexec/verification_service.py:388-405`). What: `_bindings` reads `stage_dir/bindings.json` first and
  falls back to the bound run's folder only when the stage has none. Problem: `start()` on a re-run calls
  `reset_for_rerun` and keeps the stage dir (`verification_service.py:200-201`, "keeps the stage dir"). The finalizer
  copies `bindings.json` there only for **done** runs (`story_verification_finalizer.py:207-209`). Concrete case: run 1
  finishes done, so its rows are copied to the stage dir. The story goes back to Implementation and into Verification
  again. Run 2 reaches `v_author` and waits at its bind gate with new rows in its own folder, but the view returns run
  1's rows. `BindingsCard` shows them under "the run asks about them at its bind gate", and its *Record from
  <nearest_state>* points at run 1's nearest state. If run 2 fails or is cancelled, run 1's rows stay forever, because
  nothing copies over them. The new test covers only a first run (`test_the_view_shows_the_binding_rows_while_running_
  and_after_the_finalizer_copies_them`). Fix (smallest): in `start()`, when `row.get("run_id")` (the re-run branch),
  unlink `stage_dir/BINDINGS` next to `reset_for_rerun`. Alternatively, read the bound run's folder first and the stage
  copy only as the fallback. Add a re-run case to the test: write `bindings.json` in the stage dir, start again, write
  different rows in the new run folder, and assert that the view shows the new ones. If skipped: the person at a
  re-run's bind gate sees and acts on stale rows.

### Minors
- m1 **The run overlay pairs a state's worst outcome with the last cause, not the worst step's cause**
  (`web/src/features/testing/flow/derive.ts:78-84`). What: `states` keeps the worst outcome, but `causes.set(land,
  step.cause)` overwrites on every step that has a cause. Case: a state is reached by a Failed step (cause
  `assertion`) and later by an Unverified step (cause `no_evidence`). The state reads Failed, but the inspector says
  "Last run: Failed. <no-evidence words>" (`Inspector.tsx:104-108`). Fix: after updating `states`, set the cause only
  when `states.get(land) === step.outcome`, so the cause belongs to the step that set the state's worst outcome. Add a
  Failed-then-Unverified case to "runOverlay keeps the worst outcome…".
- m2 **Add to regression can create an orphan or duplicate pack on a failed add**
  (`AddToRegressionDialog.tsx:72-77`). What: with "New pack…", `save` calls `createPack` and then `addFlow`. Case: the
  pack is created, and `addFlow` answers 400 `FlowInvalidBody` (for example, the index changed). The pack exists empty,
  and the error path's `invalidate()` refetches the packs. With `packId` still `""`, `chosenPack` silently becomes
  `livePacks[0]` (`:58`), so the next click adds to whichever pack sorts first. With `packId` explicitly
  `"__new__"`, the next click creates a second pack. Fix: after `createPack`, call `setPackId(String(id))` before
  `addFlow`, so a retry reuses it.
- m3 **The binding row type has no real-shape fixture** (L-011; `types/testing.ts:744-758`). What:
  `VerificationBinding` mirrors `verification_flow.check_bindings`, but the only fixtures carry `bindings: null`. The
  web test (`verification.test.tsx:401`) and the backend test both use hand-written rows. Case: if `check_bindings`
  renames `nearest_state`, every test stays green and *Record from …* silently disappears. Fix: write one fixture from
  a real `check_bindings` result in `tests/test_verification_flow.py` (through the existing `_contract` helper pattern)
  and pin the row keys in `testing/contract.test.ts`.

### Nits
- n1 As built §Chunk sizes: the entry is 2,722,726 B in the committed build, not 2,722,706 B.
- n2 As built P6 says "Accept all and Apply off while any is open". The code (correctly, matching the server) disables
  Apply only while an *accepted* proposal has an open flag. Reword As built.
- n3 The probe's console filter drops any error text containing `404` or `Failed to load resource`
  (`phase57-product.mjs:289`). A missing JS or CSS asset would also be dropped. Filter on the stubbed `/api/` URL
  instead.
- n4 Escape closes the inspector only while focus is in the canvas region (`FlowCanvas.tsx:389`). Either handle Escape
  on the inspector too, or say "Escape on the map" in the hidden key help.
- n5 `CaseFlowSection.tsx:46` shows `e.message` for a target-screen save error. The rest of the page uses `detailOf(e)`,
  which reads the API `detail`.

## The decisions flagged for the user (no finding; recorded for 57-12)
- The case page's effect is shown, not edited (D19/D13; no API writes it). This departs from §2's "a shared `Select`"
  and needs the user's yes or a backlog item.
- The probe stubs `/api` in the browser. It is a geometry probe of real product code, not live acceptance.
- The §2 pages were not probed in a real browser (jsdom + axe only).
- Route-step screenshots and traces are not linked (the step rows carry no attachments). 57-09's "link each failed
  route step's screenshots and traces" stays open.

## Not checked
- The look in a real browser at the fleet. I did not open the app on :8760/:8761 (D38), and I did not rerun the probe;
  I relied on the dev's `evidence/57-11`.
- The §2 pages' layout in a real browser (decision 6).
- The keyboard model with a real screen reader.
- The D34 resolutions against real `detail` and trace landmarks (57-12 live).
- Layout time on a real application's graph (no store has m0031 yet; stub padding only).

## Verdict: NEEDS_CHANGES

Fix M1 (unlink the stage's `bindings.json` on a re-run, or read the bound run first, plus a re-run test). m1–m3 should
be fixed in the same pass; the nits are optional.

---

# Round 2 — base 703d305e, head ab39cf6b (genesis-review, 2026-12-05)

Resolved `ab39cf6b` = `ab39cf6b3885…` = HEAD of `master`; the tree is clean. There are two commits over `703d305e`:
`0b32dd9d` (15 source files, +168/−26) and `ab39cf6b` (`git show --name-only`: `web/static` only, L-089). Over
`71d020df` the non-static diff is now 67 files; the only change since round 1 is these two commits, so the
regression check is the full gates below plus a read of every hunk in `703d305e..ab39cf6b`.

## The fixes, checked

- **M1: fixed.** `start()` unlinks `stage_dir/BINDINGS` in the re-run branch, right after `reset_for_rerun`
  (`verification_service.py:202-204`). `_bindings` now reads the bound run's `artifacts_dir` first and the stage copy
  second (`:398-399`). I checked the window between start and the new run: `reset_for_rerun` sets `run_id=NULL`
  (`kb/story_stages.py:225`), so a queued re-run has `rec=None` (`verification_service.py:369-371`), the stage copy is
  gone, and the view returns `None`, not run 1's rows. The workflow writes the rows list itself
  (`genesis-workflows/workflows/story-verification/graph.py:895`, `extra["bindings"] = bindings["rows"]`), which is
  what `_bindings` parses. The new test `test_a_rerun_never_shows_the_previous_runs_binding_rows` checks both halves:
  the `not (dest / "bindings.json").exists()` assertion fails without the unlink, and the "a stray stage copy loses"
  assertion fails without the reordering. So it would fail on the round-1 service either way.
- **m1: fixed.** `runOverlay` sets the cause only when `worse(before, outcome)` changed the state's outcome
  (`derive.ts:84-89`). The new test (Failed/`assertion` then Unverified/`unbound`) asserts Failed + `assertion`.
  `unbound` is a real cause (`types/testing.ts:467-468`). See n7 for a tie case.
- **m2: fixed.** `setPackId(String(id))` after `createPack` (`AddToRegressionDialog.tsx:73-76`). `chosenPack` is
  `packId || …` (`:54`), so the retry posts to the created id even before the packs refetch lists it. The test
  "a failed add after creating a new pack reuses that pack on retry" asserts `creates === 1`, `adds === 2` and
  `params.id === "42"` on the second add.
- **m3: fixed.** `record("verification-bindings", out["rows"], every=True)` in
  `test_bindings_agree_disagree_and_unbound_on_the_real_index` compares the real `check_bindings` rows with the fixture
  row by row (`contract_fixtures.shape(every=True)`). `VER_BINDING` is an `Exact<VerificationBinding>` with all ten
  keys, and the check also asserts each `kind` is a `BindingKind`. The three array fields are now required.
  `verification.test.tsx` builds its rows from the fixture. A rename of `nearest_state` now fails both the backend
  test and the web contract test.
- **n3: fixed.** The console filter drops only "Failed to load resource" whose location URL path starts with `/api/`
  (`phase57-product.mjs:289-295`). The rerun is in `/tmp/genesis-probes/57-11-final2/result.json` (20:42): 46
  results, `errors: []`, `leaked: []`. See n6: the committed evidence is still the pre-fix run.
- **n4: fixed.** The inspector dock handles Escape unless the target is inside a dialog, menu, listbox or Radix popper
  (`FlowMapPage.tsx:249-256`). The test "Escape inside the inspector closes it (review n4)" focuses the Close button
  and presses Escape.
- **n5: fixed.** `CaseFlowSection.tsx:47` uses `detailOf(e)`.
- **n1/n2: fixed.** The committed entry `web/static/assets/index-CgZIOz4i.js` is **2,722,693 B**, as As built says.
  P6 now matches the code.

## Gates (run by me at ab39cf6b)
- [OK] `npm run lint`: 0 errors, 20 warnings (the baseline).
- [OK] `npm run typecheck`: clean.
- [OK] `npx vitest run`: **103 files, 1380 passed** (round 1: 1376; +4 new tests).
- [OK] `npx vite build --outDir /tmp/57-11-r2-static`, then `diff -rq … web/static`: identical; `git status` clean.
- [OK] `ruff check genesis`: all checks passed.
- [OK] pytest of the four touched suites: **103 passed**.
- [OK] full pytest `-k "not test_server_readiness_probe"`: **2768 passed, 4 skipped, 1 deselected** (17 min 41 s;
  round 1: 2767 + the new M1 test). The round-1 timing flake did not recur.

## New findings

### Blockers / Majors / Minors
None.

### Nits
- n6 `evidence/57-11/probe.log` and `result.json` are still the 19:57 run with the old console filter. The n3 rerun
  that backs "46 entries, all clean" exists only in `/tmp/genesis-probes/57-11-final2/`, which does not survive a
  reboot. Copy its `result.json` (and a log) into `evidence/57-11/`, or cite the path in As built.
- n7 `runOverlay` keeps the first step's cause on a tie. Case: two Failed steps land on one state, the first with no
  cause and the second with `assertion`. The state reads Failed with no cause. Optional fix: also set the cause when
  `step.outcome === now` and the stored cause is null.

## Not checked (unchanged from round 1)
- The look in a real browser on the fleet (D38: not opened, not restarted); the §2 pages in a real browser; the
  keyboard model with a screen reader; D34 resolutions against real landmarks; layout time on a real graph. These are
  57-12 live acceptance.

## Verdict: SHIP

Every round-1 finding is fixed with a test that fails on the old code, and the full gates are green. n6 and n7 are
optional.
