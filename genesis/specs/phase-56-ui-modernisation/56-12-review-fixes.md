# 56-12 — Fix pass after the 56-09 review (round 1)

> **Status:** SPEC-DRAFTED 2026-11-28. Repo: genesis. Parent: `specs/phase-56-ui-modernisation.md`. Built by
> **genesis-dev** between 56-09's round 1 (NEEDS_CHANGES) and its re-review (D46). Read first: the 56-09 review
> (`reviews/56-09-review.md`, Findings), and the As built of 56-04 (§0) and 56-06 (§0). After this, 56-09 re-reviews
> this diff and re-runs the A8 skill rows, plus the new A14 (56-09 §4).

## 1. M1: a protected skill can be neither deleted nor replaced (D43)

- **Rule** (`genesis/dist/system_items.py` `protection()` / `refusal_detail()`): a skill is protected when some
  installed workflow declares its id, **whatever its source** (library or local), or when it is a library skill and
  an unknown workflow is installed. Drop the `source == "local"` exemption for declared ids (`:119-120`).
- **Replace refused:** `POST /skills` (`api/skills.py:186-189`) with `replace: true` on an existing protected id
  answers 409 `system_item`, decided inside `library_lock` so nothing can race it. A replace of a free library skill or
  of an undeclared local skill works as before.
- **Delete:** `DELETE /skills/{id}` uses the same rule, so a declared local copy (the user's
  `appian-object-generation`) is now refused.
- **UI** (`catalog/skills/SkillAuthorDialog.tsx:50-53,85`): for a protected id, the author dialog shows the System
  reason (the 409 wording, `catalog/skills/protection.ts`) and offers no save, instead of the "will replace it" note.
  A stale 409 shows the toast, as in 56-04 §2.
- **Tests:**
  - Replace of a declared library skill → 409, and the stored copy is unchanged (marker still `library`).
  - Replace of a declared local skill → 409.
  - Delete of a declared local skill → 409.
  - Replace and delete of a free library skill and of an undeclared local skill → 200.
  - A regression test reproducing the 56-09 sequence (409 → replace → delete) fails on the old code.

## 2. Restore library version (D44)

- **API:** `POST /skills/{id}/restore-library` overwrites the installed copy with the library's version of that id,
  through the same install path the Catalog's skill Update uses (Phase 53). Reuse it; don't copy it (L-109).
  - It is allowed while the skill is protected.
  - 404 if the library has no such id; 409 `same_as_library` if the contents are already identical.
  - It returns the updated skill item, whose `source` becomes `library`.
- **Offered when:** the item carries `library_differs: bool`, computed by comparing the installed copy with the
  library's version by content hash. It is shown only when the library has a version and it differs. Add the field to
  `GET /skills` and `GET /skills/{id}` alike (L-039).
- **UI:** a "Restore library version" action on the skill card and detail, opening a `ConfirmDialog` ("Replace your
  local copy with the library version? Your local changes are lost."), then a toast and a refreshed list. Uploading
  local content over a protected skill stays refused (§1).
- **Tests:** restore on a differing protected local copy → 200, `source: library`, `library_differs: false`; on an
  identical copy → 409 `same_as_library`; on an id the library lacks → 404. The contract row and fixtures are recorded
  from real responses (L-011).
- **Report in As built:** whether the user's real `appian-object-generation` differs from the library version. Read it
  through a read-only check, and don't change the real home.

## 3. m3: honest refusal wording (D43)

When every workflow in `required_by` is a system workflow (`system_workflow_ids()`), the 409 detail and the UI tooltip
say "Genesis needs this for <ids> (system workflows)" and don't suggest uninstalling. When some are uninstallable, name
those as the ones to uninstall first. Test both.

## 4. m2, n1, n2

- **m2:** add `expect(await axe(...)).toHaveNoViolations()` to the ForkDialog test
  (`run-detail/run-detail-hitl.test.tsx:239-260`) and to one launch-form test (`catalog/catalog.test.tsx`) (L-014).
- **n1:** swap `border-primary/60`, `border-primary/50` and `ring-primary/40` at `business-map/nodes.tsx:9,68`,
  `run-detail/components/NodeIterationsDialog.tsx:108` and `workbench/BoardColumn.tsx:31` to token classes that
  generate CSS (L-123). Probe each before and after.
- **n2:** make the date/time guard case-insensitive (`eslint.config.js:8`, the `i` flag), with a must-fail fixture line
  for `type="Date"` (L-088).
- **n3** (the ADR draft wording) is done by the spec agent in `adr-drafts.md`. Check it matches what you build.

## 5. Gates

- genesis `pytest` + `ruff`.
- Web `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- genesis-workflows `ci/validate_library.py` against this checkout (unchanged library `b4990ba`).

## As built

**Status:** built 2026-11-28 to 2026-12-01 by genesis-dev; review **SHIP** at round 2 (`reviews/56-12-review.md`).
Repo `genesis` only; genesis-workflows unchanged at `b4990ba`. No migration. No ADR deviation, but two wording
decisions are open (m1, m2 below). The 56-09 re-review (A8 skill rows, A14) is still to run.

### Commits (genesis `master`, local only; not pushed or tagged; base `0ccfac00`)

| sha | what |
|---|---|
| `55246bdd` | fix(56-12): §1–§4 source, tests, re-recorded fixtures, `scripts/probes/phase56-12-n1.mjs` (no `web/static`) |
| `44292291` | build(56-12): `web/static` rebuilt (68 files) |
| `19d9ee5f` | fix(56-12): review M1 (one library fetch at a time), m3 (mixed wording recorded and checked), n1 (recorded differing copy); tests and fixtures only on the web side, so the bundle is unchanged |

L-089: I checked each bundle commit with `git show --stat <sha> -- web/static` in its own call. After `44292291` and
after `19d9ee5f`, a fresh `npm run build` and then a separate `git status --short --untracked-files=all` were empty.
The reviewer's out-of-tree build was identical to `web/static` in both rounds.

### §1 M1: protection keys on the declared id (D43)

- `dist/system_items.py` `SkillRequirements.protection()`: a skill whose id an installed workflow declares is
  `system`, **whatever its source**. While an unknown workflow (one with no `skills` key) is installed, every library
  skill is protected too, but local skills are not (`unknown_workflows` is `[]` for a local skill). This is the
  spec §1 and ADR-091 rule; see m1 for how D43 reads.
- `api/skills.py` `create_skill`: when `replace` is set and the folder exists, the route reads the source marker and
  takes `refusal_detail`. A protected id gets 409 `system_item`. All of this happens inside `library_lock`, before
  `service.create`. `DELETE /skills/{id}` uses the same rule, so a declared local copy is now refused.
- **Regression:** `test_the_56_09_sequence_409_replace_delete_no_longer_removes_a_protected_skill` replays
  409 → replace → delete. It fails on a `0ccfac00` tree (`assert 200 == 409`; the replace stored
  `source: local, system: false`), and the reviewer confirmed that independently.
- **Author dialog** (`SkillAuthorDialog.tsx`): it now takes the installed `SkillInfo[]`. For a system id it shows
  `"<id>" is a system skill and can't be replaced.` plus the reason (`role="status"`), and no save button. A stale
  409 toasts the server's message and refreshes the list (`useCreateSkill`).

### §2 Restore library version (D44)

- **Route:** `POST /skills/{id}/restore-library`. It resolves the latest ref once, compares there, and installs that
  same ref through `SkillInstaller.update(id, ref=ref)`, the Catalog Update path (L-109). All of it runs inside
  `library_lock`. Status codes:
  - 404 when the skill is not installed, or the library lacks the id;
  - 409 `same_as_library` when the contents already match;
  - 400 or 502 as Update gives them.

  It returns the list item (`source: library`, `library_differs: false`) and is allowed while the skill is protected.
- **`library_differs`**, on `GET /skills`, `GET /skills/{id}` (`manifest`), `POST /skills` and the restore response:
  - It compares the installed files with the library's by git blob id. `dist/skill_install.blob_id` is
    `git hash-object`, and `SkillInstaller.library_fingerprints` uses GitLab's tree `id` (it reads the file only when a
    source gives no id, as `LocalSource` does).
  - `SkillStore.files()` lists the files without the source marker; `SkillStore.get` now uses it too.
  - Every file counts, not only `SKILL.md` (`test_a_bundled_file_alone_makes_the_copy_differ`).
- **Library check timing** (review M1, `19d9ee5f`):
  - At most one fetch runs at a time, on its own daemon thread, never the shared executor.
  - A result, or a failure (stored as None), is reused for `LIBRARY_TTL` = 60 s. After that the next request starts a
    background refresh and answers with the last value.
  - Only a request with nothing to answer waits, for at most `LIBRARY_TIMEOUT` = 5 s. That is the first request, or
    the next one after install, update or restore cleared the cache.
  - A `gen` counter drops a fetch that started before a clear.
  - The tests run on one event loop (`httpx.ASGITransport`), because TestClient joins each request loop's threads and
    so hid the hang. The hang test and the stale-refresh test fail on `55246bdd`.
- **UI:** `SkillCard` shows "Restore library version" (`RotateCcw`) when `source === "local" && library_differs`.
  `SkillsTab` opens the shared `ConfirmDialog` ("Replace your local copy with the library version? Your local changes
  are lost.", destructive, label Restore). On success it toasts `Restored the library version of "<id>"`; on an error
  (a stale 409 or 404) it toasts and refreshes. The client call is `skillsApi.restoreLibrary`.
- **The user's real `appian-object-generation`** (`~/.genesis/.kiro/skills/`, read only): it is local (no source
  marker), and its 8 files (`SKILL.md` + 7 `references/*.md`) have the same blob ids as the library's at `v0.28.0` and
  at `b4990ba`. So it **does not differ**: `library_differs` is false and Restore will not be offered. Under D43 it is
  now a protected local copy (story-implementation declares it), which can be neither deleted nor replaced. I read
  it with `SkillStore.files` + `blob_id` and with `git ls-tree`; the reviewer confirmed it with `git hash-object`
  (no `-w`).

### §3 m3: wording

- Items gain `required_by_system`: the declaring workflows that are on `system_workflow_ids()`.
- The 409 now starts `'<id>' can't be deleted or replaced.` and continues by case:

| Declaring workflows | Wording |
|---|---|
| System only | `Genesis needs this for <ids> (a system workflow).` or `(system workflows).`, with no uninstall advice |
| Mixed | `… Also used by <ids>; uninstall it/them first.` |
| None system | `Used by <ids>; uninstall it/them first.` (unchanged) |
| Unknown workflows | the update sentence (unchanged) |

- `protection.ts` `skillSystemReason` mirrors the rule. A vitest checks it against the recorded system-only and mixed
  409s, and the unknown case was already checked.

### §4 m2, n1, n2

- **m2:** jest-axe runs on the open ForkDialog (`run-detail-hitl.test.tsx`) and on the filled enum/environment launch
  form (`catalog.test.tsx`). The restore confirm and the system author dialog are axe-checked too.
- **n1:** `border-primary/60` and `/50` became `border-primary`, and both `ring-primary/40` became `ring-primary`
  (`business-map/nodes.tsx`, `NodeIterationsDialog.tsx`, `BoardColumn.tsx`).
  - Probe `scripts/probes/phase56-12-n1.mjs`, run against the base and the new built CSS
    (`/tmp/genesis-probes/phase56-12-n1/{before,after}.json`).
  - Before: no CSS rule, so the elements drew the gray `--border` (`rgb(231,235,242)` light, `rgb(36,43,57)` dark) and
    Tailwind's default `rgba(59,130,246,0.5)` ring.
  - After: `--primary` in both themes (`rgb(79,70,229)` light, the lightened mix in dark).
- **n2:** `DATE_TYPES` has the `/i` flag. The must-fail line 14 (`type="Date"`) fails without the flag (the test
  expected 8 hits and got 7) and passes with it.
- **n3 check:** ADR-091 in `adr-drafts.md` matches the build except for the two points in m1 and m2.

### Contract (L-011)

I recorded the fixtures from real responses with `GENESIS_WRITE_CONTRACT_FIXTURES=1`:
- re-recorded: `skills.json`, `skills-protected.json`, `skill-detail.json` (the two new keys) and
  `skill-system-item.json` (the new lead);
- new: `skill-restore.json`, `skill-same-as-library.json`, `skill-replace-refused.json`,
  `skill-needed-by-system.json`, `skill-needed-by-system-mixed.json` and `skill-local-differs.json`.

The `Exact<SkillInfo>` / `SKILL_MANIFEST` lists in `phase53-contract.test.ts` and `phase56-contract.test.ts` now carry
the two keys. `phase56-contract.test.ts` has a 56-12 block covering the replace refusal, restore, `same_as_library`
and both system fixtures through `skillsApi`. The 56-05 contract table has three 56-12 rows (in `38f3a0a`).

### Tests and gates (at `19d9ee5f`)

| gate | result |
|---|---|
| genesis `pytest -q` | **2478 passed, 3 skipped** (reviewer, fresh `TMPDIR`). My run under the default `TMPDIR`: 2475 passed, 3 failed in `test_testexec_roles.py`, from a hollowed temp cache (see Lesson candidates); with a fresh `TMPDIR` that file gives 27 passed |
| `ruff check genesis` | clean |
| web `npm run lint` | 0 errors, 20 warnings (baseline) |
| web `npm run typecheck` | clean |
| web `npm test` | **94 files, 1256 passed** |
| `npm run build`, `web/static` committed separately, rebuild + status | empty |
| genesis-workflows `ci/validate_library.py` (this checkout, `b4990ba`) | LIBRARY VALIDATION PASSED (19); skills check passes and fails as expected |

New backend tests are in `tests/test_skill_protection.py`, 18 in all:
- replace and delete over declared library and local copies, the free and undeclared cases, and the flag-less
  "already exists";
- the unknown-workflow rule for library skills only;
- the system and mixed wording, and the plural form;
- `library_differs` on the list and the single get, restore 200/409/404, and a differing bundled file;
- the failing, hanging, TTL/invalidate and stale-refresh library cases;
- `blob_id` and tree ids.

The web tests are in `skills.test.tsx`, `phase56-contract.test.ts`, `catalog.test.tsx`, `run-detail-hitl.test.tsx`
and `lint-guards.test.ts`.

### Review

`reviews/56-12-review.md`:
- **Round 1, NEEDS_CHANGES.** M1 (a hanging GitLab made every skills request wait 5 s and left a stuck thread
  each time); m1 and m2 (wording decisions); m3 (the mixed wording was not checked against the server); n1–n3.
- **Round 2 (`19d9ee5f`), SHIP.** M1, m3 and n1 are fixed and proven on the old tree. New findings:
  - **m4:** a GitLab fetch that never returns keeps `library_differs` false until the next install, update, restore or
    restart. The root fix is a `timeout=(10, 60)` in `GitLabSource._get`, for the 56-10 follow-ups.
  - **n4:** the hang tests assert wall-clock bounds. The margins are wide, and the call counts carry the proof.

### Decisions and deviations (to confirm)

- **m1, for the user and the spec agent:** D43 says "any skill while an unknown workflow is installed … library and
  local alike". Spec §1, ADR-091 and the code protect only **library** skills while an unknown workflow is installed;
  a declared id is protected whatever its source. The reviewer and I recommend amending D43 to the built rule: an
  unknown workflow predates the declaration, and protecting every authored skill would lock all the user's own work.
  Settle it before 56-10.
- **m2, for the spec agent:** ADR-091 says Restore is "the one allowed write". `POST /skills/update` and
  `POST /skills/install {ref}` also overwrite a protected copy, but only with library content, so the skill never
  goes missing. The suggested wording is "Only library content may overwrite a protected skill (Restore, Update,
  Install); local content is refused (409)".
- **Restore is offered only on a local copy.** A library-source copy that differs is what Update already covers, on
  the same install path. The reviewer accepted this.
- **"Card and detail" became card only.** The SPA has no skill detail screen (`skillsApi.detail` has no caller outside
  tests). The API detail carries `library_differs`.
- `GET /skills` and `GET /skills/{id}` became `async`, with the file work in `asyncio.to_thread`.
- No request timeout was added to `GitLabClient` (that would be distribution scope); see m4.

### Lesson candidates

- **TestClient hides request-to-request hangs.** Without a `with` block, every request gets its own event loop, and
  closing that loop joins its executor threads. So "the second request answers at once while a fetch hangs" cannot
  be tested through it; drive the app on one loop with `httpx.ASGITransport`. A per-request cache built on a thread
  future also needs `asyncio.shield` around `wrap_future`. Without it, the timeout cancels the pending
  `concurrent.futures.Future`, and the thread's later `set_result` raises.
- **A "never blocks" cache needs a single in-flight fetch.** A timeout alone repeats the wait on every request during
  a hang and adds a stuck thread each time (56-12 M1; relates to L-131).
- **A test cache keyed on a folder's existence survives macOS's nightly temp clean-up**, which deletes files and keeps
  folders. `scan_recording.real_node_modules()` checks `node_modules/typescript` with `is_dir()`, so a hollowed cache
  failed 3 `test_testexec_roles.py` tests. The fix is to check `typescript/package.json`; this is a backlog item for
  genesis-docs.

### Code-map changes

- `genesis/dist/skill_install.py`:
  - `blob_id(data)`: the git blob id;
  - `installed_fingerprint(store, sid)`;
  - `SkillInstaller.library_fingerprints(ids=None, ref=None)`: `(ref, {id: {path: blob id}})`, from tree ids;
  - `_blobs()`, now shared with `_fetch_skill_files`.
- `genesis/skills/store.py` `SkillStore.files(id)`: `{relative path: Path}` without the source marker.
- `genesis/dist/system_items.py` `SkillRequirements`:
  - `protection()` keys on the declared id whatever the source and adds `required_by_system`;
  - `refusal_detail()` has the system-workflow wording and the "can't be deleted or replaced" lead.
- `genesis/api/skills.py`:
  - `POST /skills/{id}/restore-library`, and `SAME_AS_LIBRARY`;
  - `library_differs` on every item, from `_item()`;
  - the library check (`_library`, `_invalidate_library`, `LIBRARY_TTL`, `LIBRARY_TIMEOUT`);
  - the replace refusal in `create_skill`.
- Web:
  - `skillsApi.restoreLibrary` and `useRestoreLibrarySkill`;
  - `SkillCard` `onRestore` / `restoring`;
  - `SkillAuthorDialog` now takes `installed: SkillInfo[]` (it took `installedIds`);
  - `skillSystemReason` reads `required_by_system`;
  - the types `SkillProtection.required_by_system` and `SkillInfo` / `SkillDetail.manifest` `.library_differs`.
- `scripts/probes/phase56-12-n1.mjs`: the L-123 before/after probe for the n1 sites.

### For genesis-docs (56-10 follow-ups)

- m4: a GitLab request timeout.
- n2: 76 more opacity classes that generate no CSS.
- The `real_node_modules()` hollow-cache check.
- Settle m1 and m2.

## Context manifest

```toml
areas    = ["config-secrets", "distribution", "web-shell"]
adrs     = ["ADR-006", "ADR-027", "ADR-034", "ADR-069"]
lessons  = ["L-011", "L-014", "L-039", "L-088", "L-089", "L-094", "L-109", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/reviews/56-09-review.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md", "tracker:specs/phase-56-ui-modernisation/56-01-findings.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/dist/system_items.py", "genesis/genesis/skills/store.py", "genesis/web/src/features/catalog/skills/**", "genesis/web/eslint.config.js"]
upstream = ["56-04", "56-06"]
```
