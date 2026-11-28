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
