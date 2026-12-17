# Review 58-14 — base v0.86.0 (`2020b2b0`) → HEAD `8d554b4c` (genesis-review, 2026-12-17)

What this change does: a per-instance `allow_qa_on_dev_host` flag at the top level of `environments.json` (default
off, set only by `genesis env qa-on-dev-host on|off|status`) lets the QA environment share the Dev environment's host,
and no other host. With it on, `_check_qa_rules` (both directions) and `qa_host_conflicts` (Testing readiness) skip
only the QA↔Dev clash. A separate read `GET /config/environments/qa-on-dev-host` and a new `qa_shares_dev_host` key
on `GET …/testing/setup` drive a warning row on Settings → Environments and Quality → Setup. This is a recorded,
temporary ADR-082 deviation (D33, D34, D36; `adr-drafts.md` "ADR-082 amendment (temporary)").

Commits reviewed: `4e56e2d3` (source + tests, no `web/static`), `8d554b4c` (`web/static` only, 86 files). Both resolve.
`genesis-ctx check --since v0.86.0 --repo genesis` listed 109 changed files (23 outside `web/static`).

## Is the deviation as narrow as the spec says?

| Claim | Verdict | Evidence |
|---|---|---|
| Dev host only | OK | `environments.py` `_check_qa_rules`: the QA-side clash list drops only `rec.get("type") == "dev"`; the other side skips only when `env_type == "dev"`. `qa_host_conflicts` drops only the dev-typed label. Tests: `test_a_qa_host_shared_with_any_other_type_is_refused_on_and_off` (uat/production/other × on/off, three save paths each), `test_a_qa_host_shared_with_dev_and_another_environment_is_refused_on`, `test_qa_host_conflicts_drop_only_the_dev_label_when_on`. |
| One record never both Dev and QA | OK | `upsert` lines 179-180 and `set_dev_environment`'s QA refusal untouched; `test_one_record_is_never_both_dev_and_qa[on/off]`. |
| CLI only | OK | The only writer is `set_allow_qa_on_dev_host`; its only caller is `cli/main.py:_qa_on_dev_host_cmd` (grep). The route is GET-only; `EnvBody` ignores extra keys and `_validate` rejects unknown record fields. `test_nothing_over_http_turns_the_flag_on` (POST/PUT/PATCH → 405, flag stays off). No other writer of `environments.json` in `genesis/` (grep `environments_path`). |
| Default off | OK | `_flag_on` is `data.get(KEY) is True`; absent, `false` and `"false"` read off (`test_the_flag_reads_off_when_absent_or_false_and_on_only_when_true`); an older file keeps today's refusal (`test_an_older_file_without_the_key_keeps_todays_refusal`). |
| Visible | OK | Warning row on both pages, from the server flag, no control inside it, axe clean (`qa-on-dev-host.test.tsx`, 6 tests). `on` prints `QA_ON_DEV_HOST_WARNING` naming ADR-082. |
| Label map unchanged (D36) | OK | `config_routes.py` `list_environments` untouched; `test_api_environments_map_holds_only_labels_whatever_the_override[on/off]` pins the exact body; `test_the_api_reads_the_flag_and_the_shared_host` pins the record keys. |
| Fail-closed downstream | OK | Every test-run entry re-checks `readiness()` (`execution_service.py:277,367,454`, `verification_service.py:187,295`, `compose.py:174`, `recording.py:284`), so the leftover clash after a Dev-tag move (D36, user-confirmed) blocks runs instead of passing silently (`test_readiness_shows_the_old_dev_records_clash_after_the_tag_moved_while_on`). The apwt host pin (`integrations/apwt/client.py:196`) still pins to the QA host. |

## Checklist

ADRs
- [OK] ADR-082 — the change is a deviation by design, recorded in D33/D34/D36 and the `adr-drafts.md` amendment; narrow as the table above shows. The amendment is not filed yet (genesis-docs, §6), so it must land with the release.
- [OK] ADR-048 — Dev credentials still resolve only from the dev-tagged env; nothing in the diff touches `resolve_var`/credentials, and `environments.json` stays credential-free (the flag is a bool).
- [OK] ADR-028 — the new route is under `/api` (`config_routes.py:88`); the web client goes through `configApi.qaOnDevHost` (`lib/api/config.ts`), no `/api` in components.
- [OK] ADR-026 / ADR-063 — no new network surface beyond a loopback GET; no auth added.
- [OK] ADR-027 / ADR-055 / ADR-093 — the row uses `HealthIcon` and the `bg-warning-subtle` token (L-123), no raw palette colour, no native control.
- [OK] ADR-033 / ADR-031 — chat and copilot get no tool that writes the flag (no HTTP write path exists).
- [OK] ADR-080 — one repo, no version bump in this diff (the release step does it).
- [OK] ADR-013 — Genesis's own config surface; CLI-only by decision D34.
- [N/A] ADR-002, 003, 004, 005, 006, 007, 011, 012, 016, 017, 019, 020, 021, 022, 023, 024, 029, 030, 032, 034, 035, 036, 037, 038, 040, 041, 043, 045, 046, 047, 049, 050, 061, 062, 065, 068, 069, 071, 073, 074, 076, 077, 078, 081, 083, 084, 085, 086, 087, 089, 090, 091, 094 — none of their subjects (agents/ACP, workflows, KB, documents, stories, schedules, runs graph, skills, packages, reports origin) is touched by the 23 source/test files.

Lessons
- [OK] L-011 — both ways: the backend records/compares `settings/qa-on-dev-host.json` (`test_the_api_reads_the_flag_and_the_shared_host` → `record(...)`) and `testing/setup.json` (`test_testing_api.py:695`, passed in my run); the web side pins exact keys (`phase58-contract.test.ts` `Exact<QaOnDevHost>`, `testing/contract.test.ts` `SETUP`). One client field per server flag.
- [OK] L-019 — the writer is a locked read-modify-write with `atomic_write_json` (`environments.py` `set_allow_qa_on_dev_host`). In-process only; see m1.
- [OK] L-094 — consumers listed: `_check_qa_rules` (only `upsert`), `qa_host_conflicts` (only `settings_service.readiness`), `setup()` (only `api/testing.py:109`), every readiness consumer above, the apwt host pin, the web form's refusal display (`environments-type.test.tsx`). MSW defaults were added to the four existing settings tests that render `EnvironmentsSection`.
- [OK] L-096 — proven by behaviour: `test_the_read_answers_before_the_label_route_and_a_same_named_label_still_deletes` (an environment labelled `qa-on-dev-host` is created; the GET answers with the two flags; the `{label:path}` DELETE still removes it). The generic route is DELETE-only, so the literal GET cannot be shadowed either way.
- [OK] L-109 — one parse (`_flag_on`), one reader (`allow_qa_on_dev_host`), one writer; `qa_host_conflicts`, `qa_shares_dev_host` and `upsert` all go through `_flag_on`. See n1 for the CLI's own host comparison.
- [OK] L-089 — two commits, source then bundle; `git show --stat 4e56e2d3 -- web/static` is empty; `8d554b4c` holds only `web/static`.
- [OK] L-110 — the 28 + 2 backend and 6 + 1 web tests ran and passed in my runs (below).
- [OK] L-081 — a new stored home for a value: older files read off, every existing writer keeps the key (`test_the_writer_keeps_every_other_key_and_the_other_writers_keep_the_flag` covers `upsert`, `set_dev_environment`, `remove`); an older Genesis reading a flag-on file fails closed (its `qa_host_conflicts` reports Dev).
- [OK] L-123 — `bg-warning-subtle`, not an opacity modifier.
- [N/A, open] L-111 — live acceptance is a later step with the user's yes (§6); not run, by instruction.
- [N/A, release] L-056, L-057, L-112 — release-time checks for genesis-release.
- [N/A] L-001, 002, 003, 004, 010, 012, 017, 018, 023, 025, 027, 028, 029, 030, 031, 033, 039, 044, 045, 048, 049, 051, 052, 053, 054, 061, 068, 070, 087, 088, 090, 091, 092, 098, 099, 100, 101, 103, 104, 105, 107, 113, 115, 116, 117, 118, 119, 125, 128, 129, 130, 131, 132, 133 — their subjects (ACP/MCP, SSE, finalizers, SQLite, apwt, reports, memory, skills, route caching) are outside the diff. L-025/027: ruff is pinned already and unchanged.

Gates (each its own step)
- [OK] `ruff check genesis tests/test_qa_on_dev_host.py tests/test_environment_types.py` → "All checks passed!"
- [OK] targeted backend pytest, 19 files → **369 passed** in 197 s: the two new/changed files plus every test file that touches `EnvironmentRegistry`, `/config/environments`, `testing/setup`, the settings service, readiness consumers (execution, regression, orchestrator, picked checks, story verification), the apwt client and the CLI (`test_api`, `test_applications_api`, `test_apwt_client`, `test_bind_guard`, `test_cli_missing_packages`, `test_config`, `test_dev_mcp_and_api_path`, `test_env_credentials`, `test_phase56_api`, `test_sail_cli`, `test_story_verification`, `test_testexec_*` ×5, `test_testing_api`). Justification for not running the full 23-minute suite: the source change is confined to four backend modules, and every test file importing them or their routes is in this set (grep of `tests/`). The developer's full run reported 3014 passed / 5 skipped.
- [OK] `npm run lint` → 0 errors, 20 warnings, none in a changed file.
- [OK] `npm run typecheck` → clean.
- [OK] `npx vitest run` → 136 files, 1974 tests passed.
- [OK] stale bundle: `npx vite build --outDir /tmp/58-14-static` then `diff -rq /tmp/58-14-static web/static` → identical; `git status` empty.
- [N/A] playwright-appian and genesis-workflows gates (listed via the browser-testing area): neither repo changed.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The flag write and the server's environment writes are serialized only within one process** (`genesis/config/environments.py` `set_allow_qa_on_dev_host`; `genesis_core/util/atomic_json.py:31` `path_lock` is a `threading.Lock`). What: the CLI runs in its own process (`gsm exec main -- env qa-on-dev-host …`) while `genesis serve` writes the same file from another. Problem: if the user saves an environment in the UI while the CLI runs, the two read-modify-writes can interleave. Case A: the CLI loads, the server saves a new QA URL, the CLI saves its stale `environments` plus the flag, and the UI's save is lost although it answered 200. Case B: the server loads, the CLI writes `off`, the server saves with the old `true`, and the override stays on although the CLI printed `off`. The window is milliseconds and needs a simultaneous click, so this does not block. It is the same in-process-only lock every `environments.json` writer already has, and this change adds the first cross-process writer. Fix (smallest): in `set_allow_qa_on_dev_host`, re-read after `_save` and retry once if `environments` changed between the load and the save, or take an `fcntl.flock` on a `.lock` sidecar in both `upsert` and the setter. Alternatively, record in the As built that the command is run with no Settings save in flight. If skipped: a rare silent lost update, most likely to happen during the live check itself.

### Nits
- n1 **The CLI's `status` re-derives "Dev and QA share a host" itself** (`genesis/cli/main.py:352-358`) instead of asking the registry. It has to, because `qa_shares_dev_host()` is gated on the flag and `status` reports sharing with the flag off too. The comparison is two lines and reuses `host_of`, so it is fine today. If the host rule ever changes (port, scheme), both places must change. Optional fix: a registry `dev_and_qa_hosts() -> tuple[str, str]` used by both.

## Not checked
- Live acceptance on main (CLI on, a QA env on the Dev URL, the warning on both pages, readiness clean, one recording/regression run, `gsm add` inheriting the flag): not run, by instruction (L-111; spec §6 needs the user's yes).
- The full backend suite: not re-run (targeted 369-test set above, justified); the developer's full run reported 3014 passed.
- The developer's two negative controls: not reproduced (they need source edits; I am read-only). The test bodies read as discriminating: each on-case asserts acceptance and each off-case asserts the exact refusal text.
- The warning row's look in both themes in a real browser: tests check the token class and axe only.
- The ADR-082 amendment filing and the backlog item to remove the flag: genesis-docs, after release.
- The sub-spec's **As built** section is still the placeholder; genesis-dev fills it after this review.

## Verdict: SHIP
No blockers or majors, and every gate I ran is green. The deviation is as narrow as the spec says: Dev host only, CLI
only, default off, visible on both pages, the label map unchanged. m1 is worth a one-line fix or an As-built note
before the live check. Live acceptance stays open until the user runs it.

---

## Round 2 — the m1/n1 fix, `8d554b4c` → `98966ac4` (genesis-review, 2026-12-17)

Diff: `git show 98966ac4` (3 files: `genesis/config/environments.py`, `genesis/cli/main.py`, `tests/test_qa_on_dev_host.py`; no `web/**` file). `genesis-ctx check --since 8d554b4c` → areas config-secrets, distribution, release-ci, security.

### m1: is every writer covered?
- The file's only write is `EnvironmentRegistry._save` (`environments.py:138`), called at lines 225 (`upsert`), 262 (`remove`), 333 (`set_dev_environment`) and 395 (`set_allow_qa_on_dev_host`). All four sit inside `with self._write_lock()` (lines 195, 259, 318, 392). No `path_lock(self.path)` remains in the file.
- Other writers, grepped across `genesis/`, `packages/` and `scripts/` (`atomic_write_json`, `path_lock`, `environments_path`, `environments.json`, `.upsert|.remove|.set_`): none. `ConfigService` and `api/config_routes.py` go through the registry; `worker.py:289` `set_active` only sets an attribute (`environments.py:420`). Outside this repo, `genesis-fleet` `manager.py:200-202` copies the file with `shutil.copy2` only when the instance has no `environments.json` yet. That is a one-time create before the instance runs, not a read-modify-write, so it needs no lock.
- **No deadlock from nested locking.** `path_lock` is a non-reentrant `threading.Lock` (`atomic_json.py:31`), so a nested `_write_lock` would hang. None of the four bodies calls another writer. `upsert` calls `self.resolve()` after the `with` block. `remove` calls `clear_credentials` (the secret store, a different path lock) after the block. `atomic_write_json` takes no lock. The order is always the thread lock, then the flock, so two writers cannot take them in opposite orders. A flock belongs to the open file description, so two threads in one process would also exclude each other. `path_lock` already serializes them, so this never comes up.
- **Release.** `os.close(fd)` in a `finally` runs on every exit, including the refusals that `upsert` and `set_dev_environment` raise inside the lock. The `0o600` sidecar is empty, so ADR-048 still holds: nothing credential-like is written. `gsm add` copies only `environments.json`, not the `.lock` file.
- **Fallback.** Without `fcntl`, the code yields under the thread lock only, which is the same as before the change. See r2-n1 for a cosmetic issue on that path.
- **The regression test discriminates.** I ran the new test file against the pre-fix tree (`git archive 8d554b4c genesis` plus HEAD's `tests/`, `PYTHONPATH` at the copy, so the child process used the old code too). Result: `test_a_write_from_another_process_is_never_lost[cli-on]` and `[server-upsert]` both **FAILED** (`assert (True is False)` for the CLI's `off`), and the 4 parity cases passed. At HEAD the whole file passes: **34 passed**. Each lock case takes about 5 s by design, because the stalled writer waits for its 5 s `child_done` timeout while the child blocks on the flock.

### n1
- `dev_and_qa_hosts()` (`environments.py:397`) picks the first `type == "dev"` and the first `type == "qa"` record from `list()`. This is the same choice `dev_environment_label` and `qa_environment_label` make, so `status` prints the same labels and hosts as before. `qa_shares_dev_host` computes `bool(qa) and qa == dev`, and `status` computes `hosts['Dev'] and hosts['Dev'] == hosts['QA']`. The two are equivalent: either both hosts are empty or both match. `qa_shares_dev_host` still checks the flag first, through the one reader `allow_qa_on_dev_host` (L-109). The parity test runs with the flag on and covers a same host, a same host on a different port, a different host and no QA. The pre-fix run passed it too, as expected: n1 was duplicated logic, not a wrong answer. From now on the test pins that both places give the same answer.

### Checklist (delta)
- [OK] L-019: all four writes are serialized and atomic, now across processes too (evidence above).
- [OK] L-132: the guard covers every write path to the protected state (the four `_save` callers; grep above).
- [OK] L-094: consumers and writers were listed by grep, backend and fleet. No web consumer changed.
- [OK] L-109: one host comparison (`dev_and_qa_hosts`) and one flag reader, now used by `status` too.
- [OK] ADR-048: `environments.json` and the sidecar stay credential-free.
- [OK] ADR-082 and its 58-14 amendment: behaviour is unchanged. Only the locking and the shared helper changed; the parity and refusal tests pass.
- [OK] L-052: the CLI still goes through the registry and has no second writer of its own.
- [OK] L-025/027: the ruff pin is unchanged.
- [N/A] Every other ADR and lesson the check lists (ACP/MCP, workflows, chat, KB, schedules, reports, release pins, web): the diff touches none of their subjects. Release-time items (L-056/057/112/030) belong to genesis-release. L-111: live acceptance is still open.

### Gates (each its own step)
- [OK] `.venv/bin/ruff check genesis` → "All checks passed!" (`ruff check tests` reports 66 errors that were there before this commit; none is in `test_qa_on_dev_host.py`).
- [OK] full backend `pytest -q` → **3020 passed, 5 skipped** in 22 min 18 s. This matches the developer's 3014 + 6 new.
- [N/A] web lint, typecheck, vitest and build: `git show --stat 98966ac4` lists no `web/**` file, so the bundle is unchanged.

### Findings
Blockers: none. Majors: none. Minors: none.

Nits:
- r2-n1 **The non-POSIX fallback yields inside the `except ImportError:` handler** (`environments.py:149-153`). If the body raises there, for example `upsert`'s QA refusal, Python attaches the ImportError as `__context__`, so the traceback reads "During handling of … No module named 'fcntl' …". Behaviour is correct, the lock is still released and the API maps the error to its message. The path is unreachable on macOS and Linux and is marked `pragma: no cover`. Optional fix: `except ImportError: fcntl = None`, then `if fcntl is None: yield; return` outside the handler.
- r2-n2 **`qa_shares_dev_host` now reads the file twice**: once for the flag, once for the hosts in `dev_and_qa_hosts`. Before, it read it once. Reads are unlocked, so a write landing between the two reads can pair the old flag with the new hosts for one request. The result only drives the warning row, and the next request corrects it. No action needed; noted so nobody reuses the method where one consistent read matters.

### Not checked
- A multi-process stress run beyond the two stalled-writer cases.
- The Windows fallback path: there is no non-POSIX machine. It was read only.
- Live acceptance (L-111): still open and needs the user's yes, as in round 1.

### Verdict: SHIP
m1 is fixed correctly and completely. All four writers of `environments.json` take the thread lock and the cross-process flock, in a fixed order, with no nesting, and the fd is released on every path. No other writer exists. The regression test fails on the old code and passes on the new. n1 is fixed by one shared comparison with a parity test. The full suite and ruff are green. The two nits are optional.
