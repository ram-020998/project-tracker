# Review 58fu-11 (test-suite speed, pytest-xdist) — base b58bf7a4 (genesis-review, 2026-12-31)

Scope: the six genesis commits 991d1781, 9ab06911, d3917044, 3dc65077, 1afea9d3, 411a0096 (`git diff b58bf7a4
411a0096`, 9 files, +152/−22). The 61-02 commits on top (d12fecb3, 9cd3c38d, and b7b126ad, which landed during this
review) are out of scope. Backlog item: `specs/backlog/phase-58-follow-ups.md` §11.

What this change does: the genesis app suite now runs in parallel by default (`addopts = "-n auto --dist worksteal"`,
pytest-xdist 3.9.0 + execnet 2.1.2 pinned in the dev extra). Four test-isolation faults that only showed up in parallel
are fixed: role-scan cache left over from earlier tests, a shared system temp dir, a `/live` start race, and a
wall-clock budget. Two other fixes come with it: a product fix in `genesis/chat/turns.py` (the steer's segment cut moves
from the `delivered` item to the fold of the engine's `steering_injected` status), and cross-process locks in the test
helper `genesis/testing/scan_recording.py`.

## Independent verification (this review)

- Full parallel suite, `.venv/bin/python -m pytest -q -p no:warnings -rsxX` (11 workers, worksteal):
  run 1 **3620 passed, 5 skipped in 568.89 s** (started at 9cd3c38d; b7b126ad was committed mid-run, collection was at
  9cd3c38d's 3625 ids); run 2 at b7b126ad **3624 passed, 5 skipped in 471.23 s**. Both runs skipped the same five
  tests, all opt-in: `test_memory_brief_real.py:78` ×3, `test_flow_migration.py:201`, `test_flow_migration_m0032.py:150`.
  Logs: `/tmp/review-58fu11/full-{1,2}.log`.
- `-n 0`: `tests/test_testexec_compose.py` 40 passed; `-k approver` alone (the test that failed alone at base) 3 passed;
  `test_start_runs_the_settled_sequence_and_deletes_the_login` + `test_d57_planning_stays_fast_on_a_wide_graph` alone
  2 passed.
- Node-id parity: `--collect-only -q -n 0` at HEAD vs `/tmp/testspeed/ids-base.txt` (3538 base ids): **no base id is
  missing**; added = 1 in `test_chat_manager.py` (this change) + 90 from 61-02 (`test_copilot_wire.py` 88,
  `test_chat_wire.py` 2).
- The diff adds no `skip`, `xfail`, `skipif` or `importorskip` and removes no assert (read line by line).
- Steer fix mutation: a review-only plugin (`/tmp/review-58fu11/oldsteer.py`) restored the old `_steer`/`_status`
  behaviour. With it, the new test fails with `[(1, 'engine_turn'), (2, 'steer')] != [(1, 'steer')]` and
  `test_steer_is_queued_then_delivered_and_one_turn_with_summed_credits` still passes.
- Cold `$TMPDIR` (`TMPDIR=/tmp/review-58fu11/cold`, parallel): `test_flow_index.py` + `test_testexec_roles.py` +
  `test_testexec_links.py` 158 passed, nothing skipped.
- `ruff check genesis` (ruff 0.15.20): clean. Changed test files: the only error is the pre-existing F811 at
  `tests/test_testexec_recording.py:1176`, which is not in the diff and outside the CI gate.
- genesis-workflows suite, which imports the changed `scan_recording`
  (`action-capture/tests/test_action_capture_workflow.py:1449`): 762 passed.
- Installed: pytest 9.1.1, xdist 3.9.0, execnet 2.1.2. Both pins are the latest on PyPI (`pip index versions`).
- CI CPU count: `docker run --rm --cpus=1 python:3.13` shows `cpu.max = 100000 100000` (a 1-CPU quota), yet
  `os.process_cpu_count()`, `os.cpu_count()`, `sched_getaffinity` and `nproc` all report 3, the VM's full count.
  xdist 3.9.0 picks `-n auto` from, in order, `PYTEST_XDIST_AUTO_NUM_WORKERS`, `-X cpu_count`/`PYTHON_CPU_COUNT`, then
  `os.process_cpu_count()` (`xdist/plugin.py:120-133`). Nothing in that list reads the cgroup quota.
- Per-worker memory, sampled at 25 % of a local run: 204–249 MB RSS per worker (`ps`).

## Steer fix (3dc65077): orderings checked

Code: `turns.py:730-741` (`_status`), `manager.py:618-627` (`_steer_injected`), `manager.py:651-672`
(`LiveChat.steer`), SDK `session.py:225-236` (`_steering` marks `delivered` **and** forwards the status) and
`session.py:555-565`.

- **Normal order** (the steer answer is handled before the status): `_steer_injected` returns the delivered event, so
  `_steer` publishes `user.steer delivered` and then `_cut("steer")` publishes `agent.segment`. That is the same frame
  sequence as before, because the old code did the cut as the last step of `_steer`. The stored segments and the
  joined reply are unchanged.
- **Early injection** (the status is folded before `steer()` resumes): `_steer_injected` records the id in
  `_injected_early` and returns None. The cut now happens at the status, before the next engine turn's text, so
  `_message` sees an empty segment and does not add an `engine_turn` cut. The later `delivered` item publishes only the
  frame. The frame order changes to `agent.segment` before `user.steer queued/delivered`. The web is not affected:
  `live/reduce.ts:318-319` upserts steers by `message_seq`, and `live/rows.tsx:122-130` lists them separately, not by
  position.
- **The SDK has already marked the steer delivered, but Genesis has not folded the status yet**: `steer()` queues
  `delivered` and adds the id to `_delivered`. The status then cuts. It is one cut, now placed where the engine
  injected the steer.
- **Cut twice?** Only if one id has two `steering_injected` statuses with text between them. The real v3 recording
  shows one per id (`kiro-agent-sdk/tests/fixtures/v3/steer-at-turn-end.jsonl:19`, followed by `steering_cleared` at :41,
  which does not cut). `_cut` is a no-op on an empty segment (`turns.py:309-313`).
- **Missed cut?** `steer_state == "delivered"` is set only in the SDK's `_steering`, and that same function forwards the
  status (`session.py:229-234`). So every delivered steer also reaches `_status` and cuts. A new behaviour: a status
  for an unknown or empty id now cuts where it did not before. That still marks a real engine injection, and no source
  of such ids exists today. Noted, not a finding.
- Stored reply: segments are stored at each cut (`add_segment`), and the regression test asserts
  `"one\n\none KIWI"`. L-118 does not apply: no `finally` or cancellation path changed. L-135: the new test waits by
  events with 5 s `wait_for` deadlines, not by counting loop turns.

## Checklist

`genesis-ctx check --repo genesis --files <the 9 files>` (areas chat, browser-testing, release-ci, security). The
`--since b58bf7a4` form also mapped the 61-02 files (137 files), so this review used the file-scoped list.

### ADRs
- [N/A] ADR-001, 002, 004, 005, 010, 020, 029, 051, 069, 094 — the change touches no graph, node, MCP injection,
  registry or skill: `turns.py` changes only where a segment is cut.
- [N/A] ADR-011, 089 — no agent node; the reliability lint is unaffected (the suite is green).
- [N/A] ADR-019, 046, 080 — no internal dependency or version change; the dev extra adds two third-party test pins only
  (`pyproject.toml:79-81`).
- [N/A] ADR-021, 068, 082, 083, 084, 085, 095, 096, 099 — `scan_recording.py` is test support ("nothing in the app
  imports it", module docstring); no test execution path changed.
- [N/A] ADR-026, 028, 063, 065 — no route or bind change; `test_run_liveness.py` only wraps `mgr.get` in a test.
- [N/A] ADR-027, 049, 055, 093, 097, 098 — no web change.
- [N/A] ADR-030, 037, 041, 042, 047, 050, 053, 059, 060, 061, 062, 073, 074, 075, 076, 078, 081, 087, 088, 091 — not
  touched.
- [OK] ADR-031, 033, 034, 045, 086, 101 — the steer change adds no tool, write, trust or sub-agent path
  (`turns.py:733-741`).
- [OK] ADR-032 — credits are untouched; the new test's `ResultMessage` uses `UNAVAILABLE` usage and asserts nothing
  about credits. `test_steer_is_queued_then_delivered…` (summed metered credits) passes.
- [N/A] ADR-035 — no run inputs.
- [OK] ADR-077 — the review used genesis-ctx; no bulk docs were read.
- [OK] ADR-100 — the turn stays a server task; only the cut position changed, and snapshot and partial-reply
  semantics are unchanged (segments are still stored at each cut, `turns.py:309-320`). See the orderings above.

### Lessons
- [N/A] L-001, 007, 016, 017, 024, 041, 042, 044, 045, 046, 047, 058, 061, 069, 073, 081, 086, 090, 091, 093, 096,
  101, 103, 104, 105, 107, 109, 113, 114, 115, 116, 117, 119, 122, 125, 128, 129, 130, 131, 134, 139, 141, 142, 143,
  144 — the areas these lessons cover are not touched by the diff.
- [OK] L-018 — `_live_with` still reads the real SSE body through TestClient; no parser change.
- [OK] L-025 / L-027 — ruff stays `==0.15.20`; the new tools are pinned exactly for the same reason
  (`pyproject.toml:73-77`).
- [N/A] L-030, 051, 056, 057, 099, 136 — no release, tag or web change in this review.
- [OK] L-083 — the new test uses the real status shape: `SessionStatus(kind="steering_injected", data={"messageId"})`,
  as the SDK emits it (`session.py:224`).
- [N/A] L-087, 088 — no docs migration or shell guard.
- [OK] L-089 — this review ran one mutating step per message, and each verifying read ran after its run had ended.
- [OK] L-092 — no `tests/__init__.py` was added; the new conftest fixture is named `_empty_role_scan_cache`, not
  `test*`.
- [OK] L-094 — callers of the changed `real_node_modules` were checked: `tests/test_flow_index.py:877`,
  `test_testexec_links.py:526`, `test_testexec_roles.py:152`, genesis-workflows
  `test_action_capture_workflow.py:1452`. The return contract (a Path or None) is unchanged, and both suites are green.
- [OK] L-098 — the installed origin is unchanged; `test_platform_packages` passes in both runs.
- [OK] L-100 — no CI-variables API was called (a `glab` job read was attempted and returned 403).
- [OK] L-110 — the mutation evidence was re-run (steer); the base-id parity was re-collected.
- [N/A] L-111 — no live surface was changed by the test fixes. The steer fix is chat behaviour that has not been tried
  live; see Not checked.
- [VIOLATION] L-112 — the parallel default reaches the CI job (`pytest -q`, `.gitlab-ci.yml:24`), but the suite has not
  run in parallel in the `python:3.13` image or in one CI pipeline. The backlog item says so itself (§11: "L-112
  applies: whatever runs locally must also run in the CI image"). → **M1**.
- [OK] L-118 — no stream cleanup changed.
- [OK] L-135 — the waits are by event (`started` event, `asyncio.Event` with 5 s deadlines), and the CPU budget replaces
  a wall-clock budget under load.
- [OK] L-140 — the cross-process `fcntl.flock` on a sidecar lock guards the shared workspace install
  (`scan_recording.py:56-57`) and the recording write (`:111-113`). One gap remains in the reader → **m1**.

### Gates
- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` — 3620 + 5 skipped and 3624 + 5 skipped (above).
- [OK] `cd genesis && .venv/bin/ruff check genesis` — run as `ruff check genesis <the six changed test files>`. The
  only error reported is the pre-existing F811 in `tests/test_testexec_recording.py:1176`, so `genesis/` is clean.
- [OK] `cd genesis-workflows && ../genesis/.venv/bin/python -m pytest -q workflows --ignore=workflows/_fixtures` —
  762 passed.
- [N/A] `cd genesis-workflows && … ci/validate_library.py` — the library is unchanged.
- [N/A] kiro-agent-sdk pytest — the package is unchanged.
- [N/A] genesis web lint/typecheck/test/build, playwright-appian gates — no web or apwt change.

## Findings

### Blockers
none

### Majors
- M1 **`-n auto` in CI is not bounded by the container's CPU quota, and the parallel suite has never run in the CI
  image** (`pyproject.toml:103`; `.gitlab-ci.yml:19-24` unchanged). What: the genesis job's `pytest -q` now starts one
  worker per CPU that `os.process_cpu_count()` reports. Problem: on a Docker or Kubernetes runner that count is the
  host's, not the job's quota. Measured here: with `--cpus=1`, `cpu.max` is `100000 100000`, yet process_cpu_count,
  cpu_count, sched_getaffinity and nproc all report 3. A job limited to 2 CPUs on a 32-core node therefore starts 32
  workers. That is about 32 × 200–250 MB ≈ 7–8 GB of RSS (measured per worker here) and 16× CPU oversubscription. That
  load is exactly what made `_live_with`, the steer race and the wall-clock budget fail locally. The likely results
  are an OOM-killed job or new timing flakes, first seen at the master pipeline. The CI image also differs from the
  dev host (pipeline 7883710 skipped 155 tests vs 5 here, and the image has no node), so local parity says nothing about
  it (L-112, §11's own note). Fix: (1) in the genesis job, set `PYTEST_XDIST_AUTO_NUM_WORKERS` from the quota. The
  smallest form is a fixed value for the runner's limit as a job `variables:` entry. Alternatively, a `before_script`
  line can derive it from `/sys/fs/cgroup/cpu.max` (quota ÷ period, rounded up, falling back to
  `os.process_cpu_count()` on `max`). (2) Before this reaches master, run one branch pipeline without `ci.skip`, or the
  full suite in `python:3.13` under colima with a `--cpus` limit, and record the job's worker count and time. If
  skipped: the first master pipeline may go red or slower than serial for reasons no local run shows, at release time
  (the L-112/L-136 pattern).

### Minors
- m1 **A worker can read the scan recording while another worker is rewriting it** (`scan_recording.py:36-43` reads
  without the flock; `:123` rewrites with `write_text`). What: the writer truncates and rewrites the fixture under the
  new lock, but `recorded()` (each process's first read) takes only the in-process `_lock`. Problem: with
  `GENESIS_WRITE_SCAN_FIXTURES=1` and the new default `-n auto`, two workers record new texts. Worker B's first
  `recorded()` can read the file while worker A's `write_text` has truncated it. `json.loads` then raises
  `JSONDecodeError`, and B's test errors. The same applies to the merge read at `:115` from a process that has not yet
  taken the lock. Fix: write to a sibling temp file and `os.replace` it onto the fixture, still under the lock. Readers
  then always see a whole file, and the merge stays as written. If skipped: re-recording the scanner fixture in
  parallel can error spuriously; the workaround is `-n 0`.
- m2 **Neither scan-helper lock has an automated regression test** (`scan_recording.py:52-59`, `:108-124`). What: the
  fixed fault (a cold `$TMPDIR` parallel run installs the shared workspace twice, and one worker's npm fails, so
  `test_flow_index`'s real-scanner test skips) is proven only by the scratch logs `coldscan-1/-mut/-fixed.log`.
  Problem: dropping the `flock`, or the on-disk merge, would turn a real-scanner test back into a silent skip, and no
  test would fail. It is test-support code and the skip shows under `-rs`, so this is minor, not major. Fix: one
  test that runs `_install_scan_workspace` from two processes at once (`multiprocessing`) with `TestWorkspace.install`
  stubbed to fail on overlap, plus one that records two disjoint texts from two processes and asserts that both are on
  disk. If skipped: the lock can regress unseen.

### Nits
- n1 **The comment's measurements do not match the logs** (`pyproject.toml:101-102`). It gives "load 410/406 s", but the
  three load runs took 433.09 s, 409.79 s and 405.34 s (`dist-load.log`, `dist2-load.log`, `dist3-load.log`). Fix:
  list all three figures, or give the range (405–433 s).

## Not checked

- No CI pipeline or CI-image run of the parallel suite (M1); `glab ci list` returned 403 to this session, so the runner's
  real CPU and memory limits are unknown.
- The xdist issue numbers cited in the pin comment (#1386, #1323/#1327, #1425) were not looked up.
- The steer fix has not been tried in a live chat on kiro-cli 2.37.1. The early-injection order is proven by the fake
  client, the 2 ms probe (`steer-probe-0.002.log` / `steer-fixed-0.002.log`) and the review-only mutation, not by a
  real engine.
- The author's 0.3 s `/live` probe and the 5× planner slowdown (mut3/mut4) were read from the logs, not re-run.

## Verdict: NEEDS_CHANGES

The six commits are sound as local changes. No test was lost, skipped, xfailed or weakened: base ids are a subset of
HEAD's, and the replaced asserts are equal or stricter. The steer fix gives the normal order the same frames and the
same stored reply, and it does not cut twice or miss a cut on any path the SDK produces. Two parallel runs here were
green. The one blocking item is M1: bound the CI worker count by the job's quota and prove the parallel suite once in
the CI image or a branch pipeline. m1 and m2 are small and can go in the same follow-up.

---

# Round 2 — fix commits 89d5fa9b, a1883230 (`git diff b7b126ad a1883230`; genesis-review, 2026-12-31)

Scope: only the two fix commits (6 files, +219/−3): `genesis/testing/xdist_workers.py` (new), `tests/conftest.py`
(the `pytest_xdist_auto_num_workers` hookimpl), `genesis/testing/scan_recording.py` (`.part` + `os.replace`),
`tests/test_xdist_workers.py`, `tests/test_scan_recording_locks.py` (new) and the `pyproject.toml` comment. b7b126ad and
the other 61-02 commits are out of scope. Review logs and scratch files: `/tmp/review-58fu11-r2/`,
`/tmp/colima/rv-58fu11/` (a fresh clone of a1883230; the author's `/tmp/colima/gr-58fu11/` was only read).

## Independent verification (round 2)

- New tests: `-n 0` 14 passed in 0.58 s; default (`-n auto`) 14 passed in 2.44 s.
- Full parallel suite on the host at a1883230 (11 workers, worksteal): **3638 passed, 5 skipped in 409.59 s**, the
  same five opt-in skips as round 1 (`/tmp/review-58fu11-r2/full.log`).
- `ruff check genesis` plus the three changed test files: clean.
- **The hook and xdist 3.9.0.** The hookspec is `firstresult=True` (`xdist/newhooks.py:102-103`). xdist's own impl is a
  plain `@pytest.hookimpl` (`xdist/plugin.py:119-133`), and its env-var and `-X cpu_count` providers live inside that
  impl. A conftest registers after the plugin, so pluggy calls the conftest impl first, and a `None` from it falls
  through to xdist's impl. The call site is `pytest_cmdline_main` (`plugin.py:432`), which runs after the initial
  conftests (testpaths = `tests`) have loaded. Observed:
  - macOS host: `created: 11/11 workers` (the hook returns None, so xdist's own count applies).
    `PYTEST_XDIST_AUTO_NUM_WORKERS=3`: `created: 3/3 workers`.
  - `python:3.13`, `--cpus=2` (my run): `cpu.max 200000 100000`, `process_cpu_count 3`, `auto_workers 2`,
    `created: 2/2 workers`. With the override set to 3: `created: 3/3 workers`. Mid-run, `ps` in the container showed
    two execnet gateway processes (`python -u -c import sys;exec(eval(...))`).
- **CI-image run (L-112), my own:** a fresh clone at a1883230, run with `docker run --rm --init --cpus=2 -m 6g
  python:3.13` and the author's pip cache. Steps: the job's install, `ruff check genesis` ("All checks passed!"), then
  `pytest -q -rfEs`. Result: **2 failed, 3486 passed, 155 skipped in 549.02 s** (`/tmp/colima/rv-58fu11/run.log`,
  `pytest.log`). The two failures are `test_sail_cli.py::test_extract_sail_binary_for_host` and
  `::test_install_appian_dev_bundle_installs_both`, on an aarch64 colima VM. They also fail with `-n 0` in that image
  (the author's `three-serial.log`), so I accept that the VM's CPU architecture causes them, not parallel runs.
  This time the readiness test passed. Over the two full runs in this image (the author's and mine), it failed 1 of 2.
- **The readiness flake, traced.** I used a review-only plugin (`/tmp/colima/rv-58fu11/diagplug.py`, loaded with `-p`)
  that logs every `KiroProcess.exit_error` (time waited, whether stderr was fully read, line count) and every failed
  `Transport._write`. Run: `test_a_run_fails_at_its_first_agent_node_with_the_classified_error` 40 times with `-n 2`,
  in the same image under `--cpus=2`, with six busy loops in the background (`flake.sh`, `flake.log`, `diag.log`).
  Result: **15 of 40 failed** with `'process_died' == 'engine_missing'`. Every one of the 15 logs
  `_write initialize raised KiroError code=process_died close_error_set=False`. All 25 `exit_error` calls returned
  `engine_missing` with `waited=0.000s drained=True lines=4`. → **M2**, and the author's reading of the cause is not
  right.

## Round-1 findings

- **M1 — resolved.** `auto_workers()` reads cgroup v2 `cpu.max` or the v1 CFS files, rounds the quota up and caps it at
  `os.process_cpu_count()` (`xdist_workers.py:22-61`). It returns None with no quota, on macOS, or when
  `PYTEST_XDIST_AUTO_NUM_WORKERS`, `PYTHON_CPU_COUNT` or `-X cpu_count` is set. The conftest answers xdist's hook with it
  (`tests/conftest.py:38-43`, `optionalhook=True`, so `-p no:xdist` does not error). The unit tests cover v2, v1, `max`,
  `-1`, garbage, rounding up, the cap, and each override (`tests/test_xdist_workers.py`). The CI-image proof is done:
  the author's run and mine show 2 workers under `--cpus=2`. A related problem is M2 below.
- **m1 — resolved.** The recording is written to `.<name>.<pid>.part` and moved into place with `os.replace`, under
  both locks (`scan_recording.py:125-128`). The move stays in one folder, so it is atomic, and a lock-free `recorded()`
  reads either the old file or the new one, never a truncated one.
- **m2 — resolved.** `test_two_processes_install_the_shared_scan_workspace_once` runs two threads past a barrier, each
  with its own `open()` of the lock file, and asserts one install and a peak concurrency of 1. On Linux and macOS,
  `flock(2)` locks on two separate open file descriptions exclude each other even inside one process, so threads test
  the same lock that separates xdist workers. `real_node_modules` has no in-process lock that could hide a missing
  flock (`scan_recording.py:45-61`). `test_a_recording_keeps_what_another_process_wrote_since_this_one_read_it` writes
  a second entry to disk after this process's first read, then asserts that both entries survive and no `.part` file
  is left. I read the author's mutation logs (mut6, mut7) but did not re-run them.
- **n1 — resolved.** `pyproject.toml:102` lists 433/410/405 s for load, and the next line mentions the quota cap.

## Checklist (round 2, the two commits)

- [N/A] Every ADR. The change is test support and a pytest hook. Nothing in the app imports `xdist_workers` or
  `scan_recording`, and no node, route, trust or DB code changed.
- [OK] L-025 / L-027 — no tool pin changed; ruff is clean.
- [OK] L-089 — one mutating step per message. Each result was read after its run had ended (the first host run hit
  the tool's 120 s timeout and was restarted detached, with nohup).
- [OK] L-092 — no `tests/__init__.py`; the new modules are named `test_*` and contain only tests and private helpers.
- [OK] L-094 — the one caller of the new hook is xdist's `pytest_cmdline_main`, checked above. `scan_recording`'s
  signatures are unchanged.
- [OK] L-110 — the hook was proven by what ran: worker counts in both environments, plus a CI-image run from a fresh
  clone.
- [VIOLATION] L-112 — the CI image now runs the parallel suite, but it shows a parallel-only failure that is not yet
  fixed → **M2**.
- [OK] L-135 — the new tests use a barrier, `join(10)` and a 0.3 s sleep only to widen the overlap. They do not wait on
  a clock to decide pass or fail.
- [OK] L-140 — the install and the recording write are both under the cross-process lock, and the write is now atomic
  for lock-free readers.

## Findings (round 2)

### Blockers
none

### Majors
- M2 **The parallel default makes CI hit a race in the SDK's first write. An old kiro-cli is then reported as
  `process_died` instead of `engine_missing`**
  (`packages/kiro-agent-sdk/src/kiro_agent_sdk/transport.py:162-175`, `client.py:148-157`). The race is not in these
  commits, but the parallel default they finish is what reaches it in CI.
  - What happens: `_launch` starts kiro-cli, starts the read loop and immediately writes `initialize`. When kiro-cli
    has already exited (a v2-only kiro-cli rejects `--agent-engine v3` and exits 2), the write or its `drain()` fails.
    `_write` then raises `self.close_error or KiroError(PROCESS_DIED, ...)`. `close_error` is set only in the read
    loop's `finally`, after `await self._eof_error()` has classified stderr (`transport.py:221-231`). A starved worker
    reaches the write first, so the caller gets the generic `process_died` and the classified error is lost.
  - Measured: 15/40 failures under load, all on this path. Over two full CI-image runs, 1 failure in 2. Serial CI
    (pipeline 7883710) never hit it. The 1.0 s stderr wait in `exit_error` (`launch.py:312-318`) plays no part:
    0.000 s and a fully read stderr in all 25 calls.
  - Product effect, beyond the test: a user with a kiro-cli that has no v3 engine can see "kiro-cli stopped
    unexpectedly. Try again" instead of "Update kiro-cli". `process_died` is also `retryable=True`
    (`errors.py:52`), so the error invites retries that cannot succeed.
  - Fix (small, in the SDK): when `_write` fails, or finds `closed` set without `close_error`, wait briefly and
    bounded for the read loop's classification (`await asyncio.wait_for(self.closed.wait(), 2.0)`, ignoring a
    timeout). Then raise `self.close_error`, falling back to `PROCESS_DIED` with the OS error as detail.
  - Regression test (kiro-agent-sdk): a deterministic case where kiro-cli has exited before the first write. For
    example, block the loop with a sync sleep before `initialize`, as `diagplug.py` and
    `/tmp/review-58fu11-r2/race_repro.py` do, or use a transport over a stdin whose reader is already closed. Assert
    `engine_missing` with the stderr detail. Check that the test fails on a1883230 (L-139) and that the 40-run loop
    above passes.
  - Why not report it as an open flake: in the CI image the parallel suite failed on this in 1 of 2 full runs, so
    master's first pipelines would go red intermittently at release time (the L-112/L-136 pattern). The fix is a few
    lines in code the author already traced.

### Minors
none

### Nits
none

## Not checked (round 2)

- No real CI runner. Its executor (Docker or Kubernetes), CPU limit and cgroup namespace are still unknown (`glab` 403
  in round 1). A Kubernetes pod with only CPU requests and no limit has no quota, so `-n auto` falls back to the
  node's CPU count. Two other setups would also defeat the cap: a host cgroup namespace, where the root `cpu.max` is
  absent, and a quota set on a parent cgroup. The first branch or master pipeline should record its worker count
  (`-p xdist -v` prints `created: N/N workers`).
- The CI-image runs were on aarch64 (colima), while CI is presumably amd64. Because of that, the two `test_sail_cli`
  failures do not show what CI would do with those tests.
- I did not re-run the author's mutation logs mut6, mut7 and mut8. I read them, and the tests' assertions match what
  they claim.
- `race_repro.py` blocks the loop before `initialize` on macOS, and there it did not reproduce the failure (the write
  did not fail). The trace above comes from the Linux CI image only.

## Verdict (round 2): NEEDS_CHANGES

M1, m1, m2 and n1 are resolved, and the fixes are correct. xdist 3.9.0 honours the hook: a None falls through to
xdist's count, and in the CI image the quota caps the workers at 2. The one open item is M2. The CI-image proof
surfaced a race, and the parallel default makes CI hit it in about half of full runs. The cause is the SDK's first
write losing the EOF classification, not the 1.0 s stderr wait. Fix it in `Transport._write` with an SDK regression
test, then re-run the readiness loop and one full suite in the CI image.

---

# Round 3 — fix commit 480a9270 (`git show 480a9270`; genesis-review, 2026-12-31)

Scope: only 480a9270 (2 files): `packages/kiro-agent-sdk/src/kiro_agent_sdk/transport.py` (`_write` keeps the OS
error, leaves the write lock, then `_exit_error()` waits up to `_EXIT_CLASSIFY_WAIT_S = 2.0` s on `closed` when a read
loop is running and `close_error` is unset) and `packages/kiro-agent-sdk/tests/test_v3_units.py` (`GonePipe` + two
tests). Review scratch: `/tmp/review-58fu11-r3/`.

What this change does: a write that kiro-cli's exit refused (BrokenPipe, ConnectionReset, RuntimeError) now raises the
read loop's classification of that exit (for example `engine_missing`, "Update kiro-cli") instead of a generic
`process_died`, if the classification arrives within 2 s. The drain-timeout path is unchanged.

## Independent verification (round 3)

- SDK suite, `-n 0`: **456 passed in 112.95 s**; `ruff check src tests`: "All checks passed!". This ran while the
  author's host loop (`/tmp/testspeed/final3-*.log`) was also running, so the time overlaps it. I started no full host
  suite.
- Red on the old code (L-110, L-139): I copied the SDK `src` to `/tmp/review-58fu11-r3/old/src`, put a1883230's
  `transport.py` there and called both tests with that tree first on `sys.path` (`kiro_agent_sdk.transport.__file__` =
  the old copy). `test_a_write_to_an_exited_kiro_cli_raises_the_classified_exit_not_process_died` **FAILS** and
  `test_a_failed_write_with_no_read_loop_still_raises_process_died_with_the_os_error` **PASSES**. So the first test
  catches M2, and the second pins the old no-read-loop behaviour. (A plain `pytest` with `PYTHONPATH` still imported the
  editable tree, so I ran the tests directly.)
- CI-image evidence: I read it and did not re-run it, because the host loop is running. `/tmp/colima/gr-58fu11/src2` is
  at `480a9270`. There are 40 `loop3-*.log` files, each ending "2 passed", with no "failed" in any of them. In
  `pytest3.log`, the only `FAILED` lines are the two aarch64 `test_sail_cli` tests (they also fail serially, as in round
  2): 3486 passed and 155 skipped in 511.57 s.

## The questions in the brief

- **Deadlock or hang: none.** The wait runs after `async with self._write_lock` has exited (`transport.py:170-181`), so
  other writers are not blocked behind it. Nothing in the read loop awaits `_write`. `_dispatch` answers agent
  requests in separate tasks (`:282-286`), and listeners are synchronous. The `eof_error` callback
  (`launch.py:312-318`, `KiroProcess.exit_error`) only reads stderr, waiting at most 1.0 s, and never writes. So the
  read loop can always reach `closed.set()` in its `finally` (`:240-250`), and the wait cannot depend on itself. It is
  bounded by `wait_for(..., 2.0)`. If the read task ends without setting `closed` (it cannot: its `finally` always sets
  it unless `aclose` did first), the timeout still caps the wait.
- **Callers when the wait times out:** the result is `process_died` with the OS error, exactly what was raised before.
  - `request` (`:196-213`): its `timeout` covers only the answer, so a failed write can take up to 2 s more than before.
    The pending future is still removed in its `finally`.
  - `notify` → `Session._send_cancel` (`session.py:535-539`) still catches `KiroError`. A cancel on a dead engine can
    now take up to 2 s longer before the 5 s grace starts. That only happens when stdin is broken while stdout has not
    reached EOF, for example a child process holding stdout after kiro-cli died. In the common case, the EOF arrives
    and the wait ends early. Genesis's outer bound on `client.cancel()` is `CANCEL_ACK_WAIT_S + 2` = 12 s
    (`genesis/chat/turns.py:57`, `:506`), which still covers 2 + 5 s.
  - `Session.close` (`session.py:586-593`) catches `KiroError`, and the kill follows.
  - `_answer` (`:310-313`) catches `KiroError`. The wait runs in its own task, and `aclose` cancels that task, so it
    cannot outlive the transport.
- **aclose racing the wait:** `aclose` sets `close_error` ("The Kiro session was closed.") and `closed` before it
  cancels anything (`:150-162`). A waiter wakes and raises that error, which is the same error a write after close
  gets at `:166-167`. A waiter inside an `_answer` task is cancelled, and `CancelledError` passes through, since
  `except KiroError` does not catch it. If `aclose` cancels the read task during `_eof_error`, the read loop's `finally`
  does not overwrite `close_error`, because `closed` is already set.
- **Callers that relied on the old immediate `process_died`:** none found that branch on timing. The only branch on the
  code in Genesis is `FATAL_TURN_CODES` (`turns.py:65`). The `engine_missing` that now arrives instead is the correct,
  intended code, the same one `test_eof_fails_pending_requests_with_the_classified_exit` already expects for pending
  requests. One side effect is new: m3 below.

## Checklist (round 3)

- [N/A] Every ADR except those below. This is a JSON-RPC transport error path: no trust, tool, MCP, skill or credit
  change.
- [OK] ADR-086 / L-113 — the engine flag and projection are unchanged. Only how an old kiro-cli's refusal is reported
  changes, and it is now the documented `engine_missing`.
- [OK] L-089 — one mutating step per message: the probe file, then the old-tree copy, each read after it finished.
- [OK] L-110 / L-139 — the regression test fails on a1883230 and passes at 480a9270 (above).
- [OK] L-112 — the CI-image loop (0 of 40 failures) and the full suite were read from logs at 480a9270.
- [OK] L-118 — no stream `finally` gained an await. The new await is in the writer's path, outside any cleanup.
- [OK] L-126 — no exception is swallowed: `refused` is kept and becomes the fallback detail.
- [OK] L-135 — the test waits by event (`closed`), within a 2 s bound and a 0.2 s forced delay. Pass or fail does not
  depend on a clock.
- [OK] L-142 — the frozen-engine drain-timeout path (`:175-177`) is unchanged and still raises at once.
- [OK] Gates: SDK pytest 456 passed; ruff clean.

## Findings (round 3)

### Blockers
none

### Majors
none

### Minors
- m3 **The fixed path now logs an asyncio ERROR, "Future exception was never retrieved"** (`transport.py:196-213`
  together with `:189-191`). What: while `_exit_error` waits, the request's future is still in `_pending`, so the read
  loop's `_fail_pending` sets the classified `KiroError` on it. `request` then raises from `_write`, and its `finally`
  pops the future without reading it. Before this change, the future was popped before the classification ran. Case,
  run by `/tmp/review-58fu11-r3/never_retrieved.py` (the new test's setup):
  `LOG asyncio ERROR Future exception was never retrieved … KiroError('This kiro-cli has no v3 agent engine…')`, with a
  traceback. The same traceback shows in the new test's captured output. In the product, every launch that takes this
  path (an old kiro-cli, or an engine dying during a request) writes an ERROR traceback to the server log, next to an
  error that was handled correctly. Fix: in `request`'s `finally`, mark a finished future as read:
  `if not fut.done(): fut.cancel()` / `elif not fut.cancelled(): fut.exception()`. Optionally extend the new test to
  assert that no `asyncio` ERROR record is logged (`caplog`). If skipped: misleading error tracebacks in logs, but no
  wrong result.
- m4 **The new timeout fallback has no test** (`transport.py:189-194`). What: when the read loop is running but no EOF
  classification arrives within 2 s, the code should raise `process_died` with the OS error, within the bound. Neither
  new test reaches that branch: the first one's classification arrives, and the second has no read loop. This branch
  is the "cannot hang" guarantee. Fix: one test with `GonePipe`, a started transport whose reader never gets EOF, and
  `monkeypatch.setattr(transport, "_EXIT_CLASSIFY_WAIT_S", 0.05)`. Assert `process_died` with "Broken pipe" and that
  the call ends in well under 1 s. If skipped: dropping the `wait_for` bound, or the fallback, would go unnoticed.

### Nits
none

## Not checked (round 3)

- I did not re-run the CI-image loop or the full CI-image suite: the author's host loop was running, and both were read
  from the logs at `/tmp/colima/gr-58fu11/` (src2 at 480a9270). The colima VM is aarch64, as in round 2.
- I did not try a real v2-only kiro-cli on the host. The classification is proven by the fake transport and the
  CI-image readiness test.
- The 2 s bound has not been measured on a real loaded CI runner. 0 of 40 under `--cpus=2` with six busy loops is the
  only evidence.

## Verdict (round 3): SHIP

M2 is resolved. `_write` waits outside the lock for the read loop's classification, bounded at 2 s, and every caller
behaves correctly whether the classification arrives or the wait times out. `aclose` cannot leave a waiter hanging. The
regression test fails on a1883230 and passes now, and in the CI image the loaded readiness loop went from 15 of 40
failures to 0 of 40. There are no blockers or majors, and the gates are green. m3 (an ERROR log on the fixed path) and
m4 (a test for the timeout fallback) are small follow-ups that can go in the next SDK commit.

---

# Round 4 (commit 1e118b23, m3 + m4 only)

Scope: `git show 1e118b23`, 2 files in `packages/kiro-agent-sdk` (`transport.py` +2 lines, `tests/test_v3_units.py` +22
lines). Nothing else was re-reviewed.

## Independent verification (round 4)

- SDK suite from `packages/kiro-agent-sdk`: **457 passed** in 51 s; `ruff check src tests`: All checks passed.
- `/tmp/review-58fu11-r3/never_retrieved.py` now prints `raised engine_missing` / `done`, with no
  "Future exception was never retrieved" record (it printed one in round 3).
- Mutation: in a copy at `/tmp/review-58fu11-r4`, the bound changed to `_EXIT_CLASSIFY_WAIT_S * 40` (2 s with the
  patched value). The new test fails (`AssertionError` at `test_v3_units.py:188`, the `took < 1.0` check), so it
  guards the bound.
- Host app suite: 3 consecutive green runs at 480a9270/1e118b23 (3638 passed, 5 skipped) are the author's evidence
  (`/tmp/testspeed/final3.txt`). I did not re-run them, because this commit touches only the SDK.

## Checklist (round 4)

- m3 fixed: **OK**. `transport.py:214-215`: `elif not fut.cancelled(): fut.exception()` runs only on a finished,
  uncancelled future. On a successful result it returns `None`; on a cancelled future it is skipped, so it cannot raise
  `CancelledError` from the `finally`. The return value or the raised exception of `request` is unchanged. The repro
  above shows the log record is gone.
- m4 fixed: **OK**. The new test starts a read loop that never gets EOF (`GonePipe`, no `feed_eof`). `notify` calls
  `_write` (`transport.py:221-222`), so the test reaches the `TimeoutError` branch of `_exit_error` (`:189-194`). It
  asserts `process_died`, "Broken pipe" and `took < 1.0`, and the mutation above shows that loosening the bound fails
  it.
- Regression test for m3: **N/A (accepted)**. No `caplog` assertion was added (that was optional in round 3). Removing
  the line again would go unnoticed by the suite, but it would only bring back a log record, not a wrong result.
- Gates (SDK pytest, ruff): **OK**, as above.

## Findings (round 4)

Blockers: none. Majors: none. Minors: none. Nits: none new. The missing `caplog` check for m3 is accepted; see the
checklist.

## Not checked (round 4)

- I did not re-run the host app suite or the CI-image suite. The commit changes only the SDK.

## Verdict (round 4): SHIP

Both m3 and m4 are resolved. The `finally` now retrieves a finished future's exception without changing what
`request` returns or raises. The timeout fallback has a test, and a mutation that loosens the bound fails it. The SDK
gates are green. No findings are open for §11.
