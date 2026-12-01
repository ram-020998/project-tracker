# Review 56-12 — base 0ccfac00 (genesis-review, 2026-11-28)

Scope: genesis `0ccfac00..44292291` (55246bdd source, tests, fixtures and probe; 44292291 `web/static`), plus the three
uncommitted 56-05 contract rows in project-tracker. This is the 56-12 code review only. The 56-09 re-review (A8 skill
rows, A14) is a separate session, and no live acceptance was run here.

What this change does: a skill whose id an installed workflow declares is now protected whatever its source, and a
`POST /skills {replace: true}` over a protected id gets the delete's 409 `system_item` (M1, D43). A new
`POST /skills/{id}/restore-library` re-installs the library's version through `SkillInstaller.update`, and every skill
item gets `library_differs` (git blob ids of the installed files vs the library's) and `required_by_system` (D44, m3).
The web side adds the card's Restore action, a no-save author dialog for system ids, the wording mirror, and the m2, n1
and n2 fixes.

## Gates (re-run by this review)

| Gate | Result |
|---|---|
| `.venv/bin/python -m pytest -q` (genesis, at 44292291) | **2475 passed, 3 skipped** in 872 s |
| `ruff check genesis tests/test_skill_protection.py` | All checks passed |
| `npm run lint` | 0 errors, 20 warnings (baseline) |
| `npm run typecheck` | clean |
| `npx vitest run` | **94 files, 1254 passed** |
| Stale bundle: `npx vite build --outDir /tmp/56-12-review-static` then `diff -r … web/static` | IDENTICAL; `git status --short` empty |
| genesis-workflows `ci/validate_library.py` at b4990ba | LIBRARY VALIDATION PASSED (19) |
| Regression proof: `tests/test_skill_protection.py` copied into a `git archive 0ccfac00` tree, run with `PYTHONPATH` on it | `test_the_56_09_sequence_409_replace_delete_no_longer_removes_a_protected_skill` **fails** there: `assert 200 == 409`, the replace stored `"source":"local","system":false` |
| n2 must-fail without the flag (esquery directly on `<input type="Date" />` with the guard selector) | no flag: 0 matches; `/i`: 1 match |
| Read-only check of the real `~/.genesis/.kiro/skills/appian-object-generation` | 8 files; `git hash-object` of each equals `git ls-tree -r b4990ba skills/appian-object-generation` (`diff` empty). The dev's report is correct: `library_differs` would be false |

## Checklist

`genesis-ctx check --since 0ccfac00 --repo genesis` maps the change to api, browser-testing (only the probe script),
chat (via `skills/store.py`), distribution, features-stages, stories-workbench and web-runs (the four n1 class swaps
and two test files).

### ADRs
- [OK] ADR-006 — workflows stay selective. `catalog_routes.py:100` still refuses only system workflows; a declaring library workflow uninstalls and frees its skill (`test_installing_a_declaring_workflow_protects_its_skill_and_uninstalling_it_frees_it`).
- [OK] ADR-012 — the app still never imports `graph.py`. Protection reads `system_skill_requirements()` → `parse_declared_skills` (`system_items.py:153-165`), unchanged.
- [OK] ADR-020 / ADR-086 — every write goes to `settings.skills_dir` (the Genesis-owned `state_dir/.kiro/skills`). Nothing touches `~/.kiro`. The real-home check above was read-only (`hash-object` without `-w`).
- [OK] ADR-024 — the routes became `async`. Blocking file and network work runs in `asyncio.to_thread` (`api/skills.py:117,138,212,233`).
- [OK] ADR-026 / ADR-028 — the new route sits under `/api` (`/skills/{id}/restore-library`). The client goes through `skillsApi.restoreLibrary` (`lib/api/skills.ts:22`); no URL appears in a component.
- [OK] ADR-027 / ADR-055 — the system note uses tokens (`border-border bg-warning-subtle`, `SkillAuthorDialog.tsx:152`). The confirm is the shared `ConfirmDialog` and the icon is from `@/shared/ui`. n1 classes are now token classes that generate CSS (probe below).
- [OK] ADR-031 / ADR-033 / ADR-034 — chat gains no write. Only `api/skills.py` writes the managed folder (grep: `SkillStore`/`SkillService`/`SkillInstaller` writers live only in `api/skills.py` and `dist/skill_install.py`; `chat/manager.py:324,462` only calls `exists`).
- [OK] ADR-069 — the declaration is still the only source of "required by".
- [VIOLATION, minor] ADR-091 (draft, `adr-drafts.md`) — the draft says "The one allowed write is Restore library version". The code also lets `POST /skills/update` and `POST /skills/install {ref}` overwrite a protected copy with library content (`api/skills.py:156-194`, no protection check). That behaviour is fine (the skill never goes missing), but the ADR text is not what is built. See m2.
- [N/A] every other ADR the check lists (001–005, 007–011, 016–019, 021–023, 025, 029, 030, 032, 035–054, 056–068, 070–085, 087–090). The diff touches no graph, run, worker, KB, stage, story, test-execution, report-server, memory, schedule or credit code. The four n1 lines in business-map, run-detail and workbench are class strings only.

### Lessons
- [OK] L-011 — the fixtures are recorded by `record(...)` in `test_skill_protection.py` and `test_skills_api.py:239` from real route responses: `skill-restore`, `skill-same-as-library`, `skill-replace-refused`, `skill-needed-by-system`, `skill-system-item`, `skills-protected`, `skill-detail`, `skills`. `Exact<>` lists were extended in `phase53-contract.test.ts:132` and `phase56-contract.test.ts:63,67`. A gap remains: no recorded item has `library_differs: true` (n1).
- [OK] L-014 — `axe` was added to the ForkDialog test (`run-detail-hitl.test.tsx:253`) and the filled launch form (`catalog.test.tsx:165`), plus the restore confirm and the system author dialog (`skills.test.tsx`). The matcher is the global one from `test-setup.ts`.
- [OK] L-039 — the list, create and restore all build their items through `_item()` (`api/skills.py:126-129`). The single get adds the same two fields (`:209-210`). Tests: `_get_matches_list` compares every `PROTECTION_KEYS` value incl. `library_differs`, and `test_restore_puts_the_library_version_back_on_a_protected_local_copy` asserts `item == _items(c)["gam"]`.
- [OK] L-083 — the fixtures carry real values (real wording, real ids). One web test spreads `{...skillRestore, source: "local", library_differs: true}` (see n1).
- [OK] L-088 — n2 has a must-fail line (`date-input.bad.tsx.fixture:14`, `type="Date"`), the expected hits grew to 8 (`lint-guards.test.ts:37`), and the good corpus is unchanged and still passes. The no-flag negative control was confirmed above.
- [OK] L-089 — the bundle is in its own commit (44292291) and a fresh build matches it.
- [OK] L-091 — restore compares and writes inside `library_lock` (`api/skills.py:232-234`), as does the replace check (`:289-300`). The comparison and the install use the same resolved `ref` (`:222,227`), so a tag created between them cannot slip in.
- [OK] L-094 — I listed every writer of the managed skills folder (`store.create`/`store.remove` callers): `POST /skills` (now checked), `DELETE /skills/{id}` (checked), `POST /skills/install`, `POST /skills/update` and the new restore. The last three only write library content, so a protected skill cannot be removed or turned into local content through them. No CLI or chat path writes there. `protection()` gained a key; its only consumers are `api/skills.py:128,209` and the web types, all updated.
- [OK] L-096 — `POST /skills/{skill_id}/restore-library` is one segment deeper than `/skills/install` and `/skills/update`. `GET /skills/available` is still registered before `GET /skills/{skill_id}`.
- [OK] L-109 — restore calls `installer.update(skill_id, ref=ref)` and does not copy the install code (`api/skills.py:227`). `library_fingerprints` reuses `_blobs` and `_fetch_skill_files` now shares it (`skill_install.py:51-82`). The wording has one Python home (`refusal_detail`, `system_items.py:131-150`) and a TS mirror (`protection.ts:8-24`). The mirror is checked against recorded server text for the system-only and unknown cases, but its mixed branch is not (m3).
- [OK] L-123 — the probe `scripts/probes/phase56-12-n1.mjs` reports for the old classes `rule=false`: a gray `rgb(231,235,242)` border and Tailwind's default `rgba(59,130,246,0.5)` ring. For the new classes it reports `rule=true` with `--primary` in both themes (`/tmp/genesis-probes/phase56-12-n1/{before,after}.json`, which I read).
- [OK] L-128 — restore's id goes through `_skill_dir` (NAME_RE) before any join; `exists()` turns an invalid id into False, so the route answers 404 (`store.py:65-68,131-135`).
- [OK] L-130 — the change detector is content: git blob ids, not size or mtime (`skill_install.py:26-35`).
- [VIOLATION, major] L-131 — the safety claim "the list never blocks on GitLab" holds only when GitLab answers or fails fast. It does not hold when GitLab hangs (M1).
- [N/A] the remaining lessons the check lists (001–010, 013, 015–019, 022–034, 041–049, 051–052, 056–076, 081–082, 084–087, 090, 092–093, 095, 098–105, 107, 110–119, 122, 125, 129). No ACP, SSE, events, graph, run, release, Hub, KB, memory, migration or report code changed. L-110/L-111/L-112: I verified the gates locally, and live acceptance belongs to the 56-09 re-review.

### Gates
- [OK] every area's `pytest` / `ruff` / `lint` / `typecheck` / `vitest` / `build` line. Results are in the table above.

## Findings

### Blockers
None.

### Majors
- M1 **A hanging GitLab makes every skills request wait the full 5 s and leaves a stuck thread each time** (`genesis/api/skills.py:101-118`, with `genesis/dist/gitlab.py:41-44`).
  What: `_library()` awaits `asyncio.wait_for(asyncio.to_thread(_fetch_library), 5)`. On a timeout it returns None and
  writes nothing to the cache. The comment says "the thread still fills the cache for the next request". `GitLabSource._get`
  calls `requests.Session.get` with no timeout.
  Problem: GitLab accepts the connection but never answers (a stalled proxy or load balancer, or a VPN black hole that
  holds the SYN for about 75 s). Then (a) the cache never fills, so every `GET /skills` (the chat Composer on mount, the
  Catalog), `GET /skills/{id}` and `POST /skills` waits the full 5 s for as long as the hang lasts; (b) each of those
  requests starts another `_fetch_library` thread, and each new thread blocks in `requests`. They all share the default
  executor (15 workers on this 11-core machine), which the list's own `_items` and about 120 other `to_thread` calls
  also use. That is the scenario the timeout exists for, and the code comment at `:98` ("the list answers at once")
  says otherwise. The same gap exists every 60 s on a healthy network: when the TTL expires, one request pays the whole
  catalog plus per-skill `list_tree` round trip. No test covers TTL reuse, the cache clear on install/update/restore, or
  a second request during a hang. `test_the_list_never_fails_or_waits_on_the_library` sends one request only.
  Fix (smallest): keep one in-flight fetch. Store the running future in `library_cache` and never start a second while
  it runs. On a timeout, return the stale value or None at once on later calls instead of waiting again. Optionally
  stamp `(now, None)` on a timeout so the TTL window answers immediately. Add a test: a hanging source, two
  `GET /skills`, where the second answers well under `LIBRARY_TIMEOUT` and the source saw one `latest_tag` call. Add a
  second test: two lists within the TTL make one fetch, and an install in between makes a refetch.
  If skipped: on a bad network day the chat `/` palette and the Catalog take 5 s on every open, and the app's thread
  pool slowly fills with requests that never time out.

### Minors
- m1 **D43 and the build disagree on unknown workflows** (`genesis/dist/system_items.py:125`; `56-01-findings.md` D43).
  What: D43 reads "…or **any** skill while an unknown workflow is installed … Library and local skills are treated
  alike". The code (`unknown = list(self.unknown) if source == SOURCE_LIBRARY else []`), spec §1 and ADR-091 protect
  only library skills while an unknown workflow is installed. `test_an_unknown_workflow_protects_library_skills_only`
  pins that.
  Problem: with `legacy` (no `skills` key) installed and a local `foo` that `legacy` actually uses, D43 says `foo`
  can't be deleted, but the code deletes it. The dev flagged the reading. The decision record, the ADR draft and the
  spec now say two things.
  Fix: the user picks one. Either the spec agent amends D43 to the library-only rule (my recommendation: an unknown
  workflow predates local copies of declared ids, and protecting every authored skill would lock all of the user's own
  work), or the code drops the `source == SOURCE_LIBRARY` condition. Docs only if the former.
- m2 **ADR-091 says Restore is the one allowed write, but Update and Install also overwrite a protected copy** (`adr-drafts.md` ADR-091 Skill bullet; `genesis/api/skills.py:156-194`).
  Problem: `POST /skills/update {id: "appian-object-generation"}` on the protected local copy re-installs the library
  version (200, `source: library`), and `POST /skills/install {id, ref: "v0.20.0"}` writes an older library version.
  Neither goes through the protection check. That is acceptable, since only library content is written and the skill
  never goes missing. But the ADR's "the one allowed write" is not true of the code.
  Fix: the spec agent rewords the ADR to "Only library content may overwrite a protected skill (Restore library
  version, Update, Install); local content is refused (409)".
- m3 **The TS wording mirror's mixed branch is not checked against the server** (`web/src/features/catalog/skills/protection.ts:17-19`).
  What: `skillSystemReason` has three branches. The system-only branch is checked against `skill-needed-by-system.json`
  and the unknown branch against `skill-system-item.json`. The mixed branch ("Genesis needs this for X (a system
  workflow). Also used by Y; uninstall it first.") is asserted only in Python
  (`test_a_skill_declared_by_a_system_workflow_names_it_as_one_and_never_suggests_uninstalling`). `grep "Also used"
  web/src --include=*.test.*` finds nothing.
  Problem: a change to "Also used" in either language passes every test, and the tooltip then disagrees with the 409.
  This is the L-109 parity the spec asked for in §3 ("Test both").
  Fix: in the same Python test, record the mixed `{item, refusal}` (e.g. `skill-needed-by-system-mixed.json`). Add one
  vitest that asserts `` `'gam' can't be deleted or replaced. ${skillSystemReason(item)}` === refusal.detail ``.

### Nits
- n1 **No recorded item with `library_differs: true`** (`web/src/features/catalog/skills/skills.test.tsx`, `LOCAL_COPY = { ...skillRestore, source: "local", library_differs: true }`).
  The restore UI tests build the "differs" item by hand. The real shape already exists in
  `test_library_differs_is_on_the_list_and_the_single_get_alike` after `_diverge`. Record that list item
  (`skill-local-differs.json`) and use it as `LOCAL_COPY`.
- n2 **The L-123 sweep covered the four sites 56-09 named, and 76 token/opacity classes remain** (e.g.
  `business-map/nodes.tsx:10-11` `border-fg-subtle/40`, `border-warning/60`, `bg-warning/10`; `SkillAuthorDialog.tsx:156`
  `border-warning/30`, which this diff moved into a ternary). `grep -o '\.[a-z-]*\\/[0-9]*{'` on the built CSS finds
  only `black/`, `white/` opacity rules. This is out of 56-12's scope; name it in `phase-56-follow-ups.md` (56-10).
- n3 **The 56-12 As built is still the placeholder** (`56-12-review-fixes.md`, "_(genesis-dev fills in.)_"). §2 asks
  for the appian-object-generation result there. It is correct (verified above: 8 files, identical blob ids at
  b4990ba). Write it down with the review verdict.

### Judgement calls the dev asked about
- **Restore only on `source === "local"`** (`SkillCard.tsx:107`): acceptable. Every installed library-source card
  already shows Update (`:101`), which re-installs the latest ref and so restores a hand-edited or stale library copy,
  through the same `install_selection`. One narrowing remains: a library copy that differs shows no hint that it does.
  That is cosmetic.
- **Card only, no detail screen**: confirmed. `skillsApi.detail` has no non-test caller (`grep`), and the API detail
  carries the field.
- **`POST /skills/install` over a protected local copy**: allowed and fine (it writes library content); see m2 for the ADR text.
- **Lock scope**: `library_lock` is an `asyncio.Lock` local to the skills routes. A workflow install
  (`catalog_routes.py`) does not take it. The race goes the harmless way: a replace that wins against a concurrent
  declaring install leaves a protected local copy, never a missing skill. Not a finding.

## Not checked
- Real GitLab latency of `library_fingerprints` (catalog + one `list_tree` per library skill) with the user's token: not run, to keep the token out of this session. M1 holds regardless of the number.
- The live look of the Restore button, the confirm and the no-save author dialog in both themes, and A8/A14: these belong to the 56-09 re-review.
- The 56-05 contract rows were read in the project-tracker diff (they match the routes and codes), but they are uncommitted, so committing them is the docs agent's step.

## Verdict: NEEDS_CHANGES

Fix M1 (one in-flight library fetch, no repeated 5 s waits during a hang, plus the cache tests) and m3 (the recorded
mixed-wording parity test). m1 and m2 are spec-agent wording decisions for the user; resolve m1 before 56-10. The
nits are optional. The rest of the diff is sound: the D43 protection and replace refusal are proven by a regression
test that fails on 0ccfac00, restore reuses the Update path, list/get/create/restore parity is tested, and every gate
is green.

---

# Round 2 — fix commit 19d9ee5f (genesis-review, 2026-12-01)

Scope: genesis `44292291..19d9ee5f` (`git rev-parse --short 19d9ee5f` resolves; HEAD of master). The commit touches
`genesis/api/skills.py`, `tests/test_skill_protection.py`, `skills.test.tsx`, `phase56-contract.test.ts` and two new
fixtures. Code review only; the 56-09 re-review and live acceptance are separate.

What this change does: `_library()` keeps at most one library fetch in flight, on its own daemon thread, with state
`{at, value, future, gen}` under a `threading.Lock`. Within `LIBRARY_TTL` it answers from the cache. Past the TTL it
starts one background refresh and answers with the stale value. A request that finds a fetch running answers at
once. Only a request with no value at all waits, for at most `LIBRARY_TIMEOUT`. `gen` keeps a fetch started before
an install, update or restore from storing its result. The mixed-wording 409 and a differing local copy are now
recorded fixtures, and the TS wording mirror is checked against both recorded 409s.

## Gates (re-run by this review at 19d9ee5f)

| Gate | Result |
|---|---|
| `env TMPDIR=/tmp/g56-12-r2-tmp .venv/bin/python -m pytest -q` | **2478 passed, 3 skipped** in 914 s (round 1: 2475; +4 new tests, −1 replaced) |
| `.venv/bin/python -m pytest tests/test_skill_protection.py tests/test_skills_api.py` | 44 passed |
| `ruff check genesis tests/test_skill_protection.py` | All checks passed |
| `npm run lint` / `npm run typecheck` | 0 errors, 20 warnings (baseline) / clean |
| `npx vitest run` | **94 files, 1256 passed** |
| Stale bundle: `npx vite build --outDir /tmp/56-12-r2-static` then `diff -r … web/static` | IDENTICAL |
| `git status --short --untracked-files=all` after both suites (the `record(...)` calls rewrote every fixture) | empty: the committed fixtures equal what the routes return now (L-011) |
| Regression proof: the 19d9ee5f `tests/test_skill_protection.py` over a `git archive 55246bdd` tree (`PYTHONPATH` on it), `-k "hanging or ttl or failing"` | `test_a_hanging_library_is_fetched_once_and_waited_for_once` **fails** (`later = [0.510, 0.508, 0.506, 0.510]`, and the log shows six "library version check unavailable" lines, one fetch per request); `test_after_the_ttl_…` **fails** (the stale answer is lost); the TTL/invalidate and failing-library tests pass there, as the dev said |

### The 3 `test_testexec_roles.py` failures: confirmed environmental

I reproduced them with the default TMPDIR (`3 failed, 24 passed`, the same `ERR_MODULE_NOT_FOUND …
node_modules/typescript/index.js`), and all 27 pass in the full run above with a fresh TMPDIR. The cause is the cached
workspace `$TMPDIR/genesis-scan-fixtures-ws`, not 56-12:
- `git diff --stat 0ccfac00 19d9ee5f -- genesis/testexec genesis/testing tests/test_testexec_roles.py` is empty.
- In the cache, every package folder dated `1 Dec 04:33` has lost all its files and kept its directories:
  `typescript/` holds only `bin/` and `lib/<locale>/` folders, all empty, with no `package.json`, which is why node
  falls back to `index.js`; `require-from-string/` and `undici-types/` are empty too. Folders untouched since
  `20 Nov 11:42` (`.bin`, `@playwright`, `@types`) are intact. That pattern (files gone, folders kept, at night) is
  what macOS's periodic clean-up of `/var/folders/…/T` leaves, and nothing in Genesis deletes files that way.
- It survives because `real_node_modules()` (`genesis/testing/scan_recording.py:53-54`) reinstalls only when
  `node_modules/typescript` is not a directory. A hollow folder passes that check. This is a pre-existing
  test-harness weakness from Phase 51, outside 56-12. It belongs in the backlog: check `typescript/package.json` (or
  run `require.resolve('typescript')`) instead of `is_dir()`, so a hollowed cache reinstalls.

## Checklist (`genesis-ctx check --since 44292291 --repo genesis`: areas api, features-stages, release-ci, security)

### ADRs
- [OK] ADR-012 — the app still never imports workflow Python; the fix only changes how `library_fingerprints()` is scheduled (`api/skills.py:107-144`).
- [OK] ADR-024 — the event loop never blocks on GitLab. The fetch runs on its own thread (`:138-139`). The `threading.Lock` is held only around dict reads and writes and a `Thread.start()`, with no `await` inside (`:131-141`). The one wait is `asyncio.wait_for(asyncio.shield(asyncio.wrap_future(fut)), LIBRARY_TIMEOUT)` (`:143`). `shield` matters here: without it, the timeout's cancel would cancel the `concurrent.futures.Future` (still PENDING, since `set_running_or_notify_cancel` is never called), and the thread's later `set_result` would raise `InvalidStateError`.
- [OK] ADR-026 / ADR-028 — no route added or moved.
- [OK] ADR-020 / ADR-086 — no write path changed; the writes still go to `settings.skills_dir` only.
- [OK] ADR-027 / ADR-055 — the web diff is tests and fixtures only. No component changed, so no classes or tokens changed.
- [OK] ADR-031 / ADR-033 / ADR-034 — chat gains nothing; `_library` is read-only.
- [OK] ADR-080 — one repo and one commit; no version or pin was touched.
- [VIOLATION, minor, carried] ADR-091 draft wording: m2 is unchanged, by design (a spec-agent decision).
- [N/A] every other ADR the check lists (001, 011, 019, 021, 023, 029, 030, 032, 035, 037, 041–047, 049, 050, 056–065, 067–069, 071–079, 081–085, 087, 089, 090). The diff touches no graph, run, stage, story, KB, Hub, schedule, report or credit code.

### Lessons
- [OK] L-011 / L-083 — `skill-needed-by-system-mixed.json` and `skill-local-differs.json` are written by `record(...)` from real route responses (`test_skill_protection.py:313,336`). They carry real values: the real wording, `required_by: ["story-implementation","uses-gam"]`, and `source: "local"` with `system: true` and `library_differs: true`. A re-run leaves them byte-identical (clean `git status` above). `LOCAL_COPY` is now the recorded item (`skills.test.tsx:240`). n1 is resolved.
- [OK] L-039 — the list, the single get and create all still read `_library()` and build their fields through `_item`/the same `_differs`. `_get_matches_list` still passes (`test_library_differs_is_on_the_list_and_the_single_get_alike`).
- [OK] L-094 — every consumer and writer of the old cache was converted. `grep library_cache genesis/` finds nothing. The install, update and restore routes each call `_invalidate_library()` (`api/skills.py:195,215,272`), and they are the only routes that write library content (round-1 L-094 list). A replace or delete of a local copy changes only the installed side, which `_differs` reads fresh on every request, so it needs no invalidation.
- [OK] L-107 — the background fetch reaches a terminal state on every `Exception` path. `_fetch_library` catches the error, stores `None` and always calls `fut.set_result` (`:110-120`), so a failing fetch never leaves `future` set. (A `BaseException` such as `KeyboardInterrupt` in that thread would; that is not a realistic case.)
- [OK] L-109 — m3 is resolved. `skills.test.tsx:230-236` asserts `` `'${item.id}' can't be deleted or replaced. ${skillSystemReason(item)}` `` `=== refusal.detail` for both the system-only and the mixed recorded 409s, plus the exact mixed sentence. `phase56-contract.test.ts:206-216` shape-checks both new fixtures with `SKILL`/`REFUSAL`. All three wording branches are now checked against server text: unknown (round 1), system-only and mixed.
- [OK] L-131 — "the list never blocks on GitLab" is now true by its mechanism, within the bound the dev named. With a hanging GitLab, only the first request with no value waits (`0.4 < first < 3` with a 0.5 s timeout), and every later one answers in under 0.4 s with a single source call (`calls == [1]`). This is the test I asked for in round 1, and it fails on 55246bdd. See m4 for the one residual case.
- [OK] L-030 / L-089 — `web/static` is unchanged and a fresh build is identical. No bundle commit was needed.
- [OK] L-110 — the regression claims were proven by running the new tests over the old tree, not by reading them.
- [N/A] L-112 — this is local work before a release. The release agent owns the CI run.
- [N/A] the remaining lessons the check lists (003, 004, 010, 017–019, 025, 027, 031, 041–045, 048, 051, 056–058, 061–064, 068, 069, 071–073, 075, 076, 081, 082, 084–088, 090, 092, 093, 095, 096, 098–101, 104, 105, 111, 113, 116–119, 123, 125, 128–130). No SSE, ACP, trust, migration, route-order, Hub, stage, release or report code changed.

### Gates
- [OK] every area's `pytest` / `ruff` / `lint` / `typecheck` / `vitest` / `build` line. The results are in the table above.

## Round-1 findings, status

| id | status |
|---|---|
| M1 | **Fixed** (19d9ee5f), with the hang, TTL/invalidate and stale-refresh tests; the hang and stale tests fail on 55246bdd |
| m1 | Open: a decision for the user and the spec agent (D43 vs the library-only rule); no code change expected |
| m2 | Open: ADR-091 wording, for the spec agent |
| m3 | **Fixed**: mixed 409 recorded, the TS mirror checked against it |
| n1 | **Fixed**: `skill-local-differs.json` recorded and used as `LOCAL_COPY` |
| n2 | Moved to the 56-10 follow-ups list (`phase-56-follow-ups.md`); not in this commit |
| n3 | Open: the As built comes after this verdict |

## Findings (round 2)

### Blockers
None.

### Majors
None.

### Minors
- m4 **A fetch that never returns turns `library_differs` off until the next install, update, restore or restart** (`genesis/api/skills.py:131-141`, with `genesis/dist/gitlab.py:41-44`).
  What: while `lib_state["future"]` is set, every request returns the value it has and never starts another fetch.
  Only `_fetch_library` finishing or `_invalidate_library()` clears `future`. `requests` gets no timeout, as the dev
  stated.
  Problem: GitLab accepts the TCP connection, then the VPN drops mid-response, leaving a half-open socket. With no
  read timeout and no keepalive, `recv` can block for the life of the process. From then on, every `GET /skills`
  answers at once (good) but with `library_differs: false` for every skill. So the Restore action disappears from a
  differing local copy, the one place it is offered, until the user happens to install or update something or
  restarts `genesis serve`. Nothing logs it, because the stuck thread never reaches the `log.info`. This is the
  "one stuck thread per invalidation" bound working as designed. The cost of the bound is a silently missing Restore,
  not a slow list, which is why it is minor and not major.
  Fix (smallest, at the root): give `GitLabSource._get` a `timeout=(10, 60)` (connect, read). Then every GitLab call
  ends, including installs, which today can also hang inside `library_lock`. A fix local to skills: also treat a
  `future` older than a few `LIBRARY_TTL` as abandoned and start a new one, which caps the stuck threads at one per
  that interval. Either fix can go to the 56-10 follow-ups; it does not block 56-12.
  If skipped: after a bad network moment, Restore stays hidden for the rest of that server's life.

### Nits
- n4 **The hang tests assert wall-clock bounds** (`test_skill_protection.py:441-442,499`: `0.4 < first < 3`,
  `max(later) < 0.4`, `took < 0.4`). Coding-standards §4 asks for no real clocks in unit tests. The margins are wide
  (the later requests take milliseconds; the old code takes 0.51 s each), and the full suite passed under load. The
  call counts (`calls == [1]`) carry the real proof. If either test ever flakes on CI, drop the timing asserts and
  keep the counts plus a "returned before `release.set()`" check.

## Not checked
- CI: the work is local only; the release agent runs it (L-112).
- A real GitLab hang against the user's GitLab. I simulated it with a source that blocks in `latest_tag` and with a patched `library_fingerprints`; a live hang was not induced.
- The 56-09 re-review items (A8 skill rows, A14, both themes): separate session.

## Verdict: SHIP

M1, m3 and n1 are fixed and proven. The hang and stale-refresh tests fail on 55246bdd and pass at 19d9ee5f. The mixed
wording is checked against a recorded 409, and the fixtures re-record byte-identically. Every gate is green: pytest
2478 passed with a fresh TMPDIR, and the 3 `test_testexec_roles.py` failures under the default TMPDIR come from a
hollowed macOS temp cache, untouched by 56-12. m1 and m2 remain wording decisions for the user and the spec agent
(resolve m1 before 56-10). m4 (a GitLab request timeout) and the scan-cache check in `real_node_modules()` belong on
the follow-ups list. n3 (As built) can now be written with this verdict.
