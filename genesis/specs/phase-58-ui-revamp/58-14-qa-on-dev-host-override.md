# 58-14 — A temporary override: QA on the Dev host (genesis v0.86.1)

> **Status:** BUILT 2026-12-17 (§As built), review SHIP at round 2 (`reviews/58-14-review.md`). Base genesis
> `2020b2b0` (v0.86.0); commits `4e56e2d3`, `8d554b4c`, `98966ac4` (local, not pushed). Live check and release open.
> Was: SPEC-DRAFTED 2026-12-16 (after the Phase 57 + 58 release). Repo: genesis. Parent:
> `specs/phase-58-ui-revamp.md`. Decisions D33, D34. Built by **genesis-dev**, reviewed by **genesis-review**,
> released by **genesis-release** as **genesis v0.86.1** (a patch; no migration; genesis-workflows, playwright-appian
> and genesis-fleet unchanged). It is a recorded, temporary ADR-082 deviation: `adr-drafts.md` "ADR-082 amendment
> (temporary)".

## 1. Why

The user tests on one Appian environment that is also the dev-tagged one. Today Genesis refuses it in three places
(survey 2026-12-16):
- `EnvironmentRegistry.upsert` (`genesis/config/environments.py:170-171`): one record cannot be both Dev and QA —
  **kept** (the record has one `type`).
- `EnvironmentRegistry._check_qa_rules` (`environments.py:197-214`): a QA host shared with another environment's host
  is refused, on both sides (saving the QA record, or saving another record onto the QA host).
- `EnvironmentRegistry.qa_host_conflicts` (`environments.py:325-336`), read by
  `testexec/settings_service.py:260` for Testing readiness, re-checks it at run time (a hand-edited file).

## 2. The flag (D34)

- Home: the instance's `environments.json`, top level, `"allow_qa_on_dev_host": true` (absent or `false` = off). One
  reader `EnvironmentRegistry.allow_qa_on_dev_host() -> bool` (L-109) and one writer
  `set_allow_qa_on_dev_host(on: bool)` under the existing `path_lock` + `atomic_write_json` (L-019). An older file
  without the key reads off; the writer keeps `version` and `environments` untouched.
- CLI only, never the UI: `genesis env qa-on-dev-host on|off|status` in `genesis/cli/main.py` (a new `env` group). It
  acts on `GENESIS_STATE_DIR` like every other command, so per instance: `gsm exec main -- env qa-on-dev-host on`.
  `status` prints on/off, the Dev and QA labels and hosts, and whether they share a host. `on` prints the ADR-082
  warning sentence.

## 3. The checks, with the flag on

- `_check_qa_rules`: allow a clash **only** between the QA record and the record whose `type` is `dev`; a clash with
  any other environment (UAT, Production, Other) is refused as today. Both directions: saving the QA record onto the
  Dev host, and saving the Dev record onto the QA host.
- `qa_host_conflicts`: leave the Dev label out of the conflicts when the flag is on; any other sharing label stays a
  conflict. Testing readiness then has no host problem for Dev + QA.
- `upsert`'s "both Dev and QA on one record": unchanged, on or off.
- With the flag off, behaviour is exactly today's (tests prove it).
- Re-tagging moves the Dev tag (single-select): when the flag is on and the Dev tag moves to another record, the rule
  follows the new Dev record (the check reads types at check time, not a stored label).

## 4. Showing it (ADR-082 deviation, L-111)

- **D36 (the read shape):** a separate read `GET /config/environments/qa-on-dev-host` (`genesis/api/config_routes.py`,
  registered before any `/config/environments/{label}` route, L-096) returns `{allow_qa_on_dev_host: bool,
  qa_shares_dev_host: bool}` (`qa_shares_dev_host` = the flag is on and the QA host equals the Dev host) from the one
  reader; `GET /config/environments` is **unchanged**. Web: one hook on the query key
  `["config","environments","qa-on-dev-host"]` (under the environments key, so saving an environment refreshes it);
  mirror the type in `web/src/types` with a fixture (L-011).
- Testing → Setup (`GET …/testing/setup`) gains the same `qa_shares_dev_host`.
- While `qa_shares_dev_host` is true: a warning row at the top of Settings → Environments and of every application's
  Quality → Setup: "QA shares the Dev environment's host. Test runs write application data to Dev (a temporary
  exception to ADR-082, turned on with `genesis env qa-on-dev-host`)." Use the 58-03 page parts and the warning
  tone (no new colours; tokens only, ADR-097 draft).
- Nothing in the UI turns it on or off.

## 5. Tests and gates

- pytest (`tests/test_environment_types.py` and a new `tests/test_qa_on_dev_host.py`): flag absent / off / on; QA
  onto the Dev host refused off, accepted on; Dev onto the QA host the same; QA onto a UAT/Production/Other host
  refused on and off; one record both Dev and QA refused on and off; `qa_host_conflicts` with the flag on drops only
  the Dev label; readiness has no host problem with Dev + QA on and has it off; moving the Dev tag while on; the
  writer keeps other keys; an older file without the key; the CLI `on|off|status` against a temp state dir; the API
  fields; a negative control showing each new test fails without the change.
- vitest + jest-axe: the warning row on both pages when `qa_shares_dev_host`, absent otherwise; contract fixture both
  ways.
- Gates, one step per message (L-089): `cd genesis && .venv/bin/python -m pytest -q -p no:warnings`, `.venv/bin/ruff
  check genesis`; `cd genesis/web && npm run lint && npm run typecheck && npm test`; `npm run build`, then commit
  `web/static/` separately and check it with `git show --stat`.

## 6. Review, acceptance and release (short)

- **genesis-review** on the diff from the v0.86.0 tag: `genesis-ctx check`, the gates, and that the deviation is
  narrow (Dev host only, CLI only, default off, visible).
- **Live check** (on main, with the user's yes; no run active): `gsm exec main -- env qa-on-dev-host on`; add a QA
  environment with the Dev environment's URL in Settings → Environments; the warning shows there and in Quality →
  Setup; readiness has no host problem; one recording or regression run starts. Then `gsm add` a scratch instance and
  check it inherits the flag with main's environments (and remove it after, on the user's yes).
- **genesis-release:** genesis **v0.86.1** (all four versions together, ADR-080; no migration); one CI run before the
  release commit (L-112); tag and push on the user's yes; CI green; `gsm restart` the fleet on the user's yes.
  genesis-workflows keeps its pins on v0.86.0 (no change needed; L-057 checked).
- **genesis-docs:** file the ADR-082 amendment (temporary) from `adr-drafts.md`; state file and README row name the
  deviation and which instances have the flag on; open a backlog item to remove the flag once a separate QA
  environment exists.

## As built

**Base.** genesis `master` at `2020b2b0` = tag `v0.86.0`, clean (`genesis-ctx status --brief`, 2026-12-16).

**Commits** (genesis `master`, local only; not pushed, not tagged):
- `4e56e2d3` feat: the override (source + tests + fixtures; no `web/static`).
- `8d554b4c` chore(web): `web/static` rebuild only (86 files; `git show --stat 8d554b4c -- web/static`; a rebuild
  after the commit left `git status --short --untracked-files=all` empty, L-089).
- `98966ac4` fix: review m1 (cross-process lock) and n1 (one host comparison); backend only, bundle unchanged.

**Changed.**
- `genesis/config/environments.py`: `QA_ON_DEV_HOST_KEY`; `_flag_on(data)` (the one parse: only JSON `true` is on);
  reader `allow_qa_on_dev_host()`, writer `set_allow_qa_on_dev_host(on)` (keeps every other key);
  `dev_and_qa_hosts()`; `qa_shares_dev_host()`; `_check_qa_rules(…, allow_dev_host=)` allows a clash only between
  the QA record and the `dev`-typed record, both directions; `qa_host_conflicts()` leaves out only the Dev label when
  on. `upsert`'s "both Dev and QA" and `set_dev_environment`'s QA refusal unchanged; moving the Dev tag is never
  refused (user-confirmed), the old Dev record's leftover clash shows in readiness. `_write_lock()` = `path_lock` +
  an exclusive `fcntl.flock` on a sidecar `.environments.json.lock` (0o600), now taken by all four writers (upsert,
  remove, set_dev_environment, the flag writer) — review m1: the CLI is the file's first writer in its own process.
- `genesis/cli/main.py`: `genesis env qa-on-dev-host on|off|status`, `QA_ON_DEV_HOST_WARNING`.
- `genesis/api/config_routes.py`: `GET /config/environments/qa-on-dev-host` → `{allow_qa_on_dev_host,
  qa_shares_dev_host}` (read-only; POST/PUT/PATCH 405). `GET /config/environments` byte-for-byte unchanged (D36).
- `genesis/testexec/settings_service.py`: `setup()` gains `qa_shares_dev_host` (so `GET …/testing/setup` does).
- web: `types/config.ts` `QaOnDevHost`; `types/testing.ts` `TestingSetup.qa_shares_dev_host`;
  `configApi.qaOnDevHost`; `qk.config.qaOnDevHost = ["config","environments","qa-on-dev-host"]`; `useQaOnDevHost`
  (settings/hooks.ts); new `settings/components/QaSharesDevHostWarning.tsx` (`HealthIcon` warning +
  `bg-warning-subtle`, tokens only, no control), rendered at the top of `EnvironmentsSection` and `SetupView`.
- Fixtures: new `web/src/test/fixtures/settings/qa-on-dev-host.json` (recorded from a real response);
  `testing/setup.json` gains the one key (only that line changed, L-011 Phase 54 note).

**Tests and counts.**
- Backend: new `tests/test_qa_on_dev_host.py` (34): flag absent/false/`"false"`/true; writer keeps other keys and
  the other writers keep the flag; older file keeps today's refusal; QA onto Dev host and Dev onto QA host refused
  off / accepted on; QA host shared with UAT/Production/Other refused on and off (three save paths each); a QA host
  shared with Dev and another env refused on; one record never both Dev and QA; `qa_host_conflicts` drops only the
  Dev label; moving the Dev tag while on (by `set_dev_environment` and by upsert); readiness with Dev + QA on/off
  and the leftover clash after a tag move; the CLI `on|off|status` and an unknown action against a temp state dir;
  the API fields + fixture; no HTTP write; L-096 by behaviour (an env labelled `qa-on-dev-host` still deletes);
  m1 cross-process (2); n1 CLI ↔ registry parity (4). `tests/test_environment_types.py` +2 (the label map pinned
  exactly, flag on and off). `test_testing_api.py` compares the setup fixture (unchanged test).
- Web: new `settings/qa-on-dev-host.test.tsx` (6: the row on Environments when sharing, none for off / on-not-sharing,
  saving an environment refetches the override read, the row first on Setup, none on the recorded setup; jest-axe on
  both pages); `phase58-contract.test.ts` +1 (`Exact<QaOnDevHost>`, path, key prefix); `testing/contract.test.ts`
  `SETUP` keys; default MSW handlers for the new read in four settings tests.
- Gates (each its own message): backend `pytest -q -p no:warnings` **3020 passed, 5 skipped** (after `98966ac4`;
  3014 + 5 before the fixes); `ruff check genesis` clean; web `npm run lint` 0 errors (20 warnings, all pre-existing,
  none in a changed file), `npm run typecheck` clean, `npm test` **136 files, 1974 tests passed**; `npm run build`.

**Negative controls.**
1. All source changes stashed (`git stash push -- <the 11 source files>`), tests kept: of the 28 new backend tests
   then present, 27 failed (the one that passed pins today's refusal for an older file, by design); both label-map
   pins and `test_every_phase_51_route_answers_without_a_secret` (`testing/setup: contract drift`) failed. Web: 5 of the 6 new tests in `qa-on-dev-host.test.tsx` failed (the one that passed is "no warning on the recorded
   setup", which holds without the change by design), the new
   `phase58-contract` test failed, and `tsc` reported 6 errors in the new tests and contract key lists. The CLI
   unknown-action test was first vacuous (passed without the change); it was strengthened to assert argparse's
   `invalid choice: 'maybe'` from the `qa-on-dev-host` parser and then failed without the change.
2. Reader/writer kept, only the Dev-host exception disabled (`allow_dev_host=False`, `allow_dev = False`): the 9
   on-case / CLI / API tests failed and the 19 off-case and still-refused tests passed.
3. m1: the 2 cross-process tests failed before `98966ac4` (`assert (True is False)`), re-confirmed by the reviewer
   against `git archive 8d554b4c`. n1's parity test passes on both (n1 was duplicated logic, not a wrong answer).

**CLI output** (scratch `GENESIS_STATE_DIR=/tmp/genesis-5814-cli/state`, Dev `https://gamdev.appiancloud.com/suite`;
the QA env `https://gamdev.appiancloud.com/suite/sites/gam` added after `on`):

```
$ genesis env qa-on-dev-host status
QA on the Dev host: off (/tmp/genesis-5814-cli/state/environments.json)
Dev: GAM Dev (gamdev.appiancloud.com)
QA: (none)
Dev and QA share a host: no

$ genesis env qa-on-dev-host on
QA on the Dev host: on (/tmp/genesis-5814-cli/state/environments.json)
Warning: the QA environment may now share the Dev environment's host. Test runs then write application data to Dev (a temporary exception to ADR-082). A QA host shared with any other environment is still refused. Turn it off with `genesis env qa-on-dev-host off`.

$ genesis env qa-on-dev-host status        # after adding the QA env on the Dev host
QA on the Dev host: on (/tmp/genesis-5814-cli/state/environments.json)
Dev: GAM Dev (gamdev.appiancloud.com)
QA: GAM QA (gamdev.appiancloud.com)
Dev and QA share a host: yes

$ genesis env qa-on-dev-host off
QA on the Dev host: off (/tmp/genesis-5814-cli/state/environments.json)
```

`status` reports the shared host whether or not the flag is on; with it off, readiness then reports the Dev label as
a host conflict (as before 58-14). A running server reads the file per request, so no restart is needed.

**Review.** `reviews/58-14-review.md`: round 1 SHIP (m1 cross-process lost update, n1 duplicated host comparison),
both fixed in `98966ac4` with regression tests; round 2 **SHIP**, full suite 3020 / 5 re-run by the reviewer.
Optional nits left as they are: r2-n1 (the non-POSIX fallback yields inside `except ImportError`, cosmetic traceback
context; unreachable on macOS/Linux), r2-n2 (`qa_shares_dev_host` reads the file twice; it drives only the warning).

**Decisions / deviations.**
- The ADR-082 deviation is exactly the amendment draft's: Dev host only, CLI only, default off, visible on both
  pages, one record never both Dev and QA. No other ADR deviation.
- D36 (user, 2026-12-16, in reply to my contract question): the flags are a separate read; the label map unchanged.
- Moving the Dev tag while on stays allowed (user-confirmed); the leftover clash surfaces in readiness, which every
  test-run entry re-checks, so it blocks runs rather than passing silently.
- m1 adds a cross-process `flock` to every `environments.json` writer (beyond the spec's "path_lock +
  atomic_write_json"); the sidecar `.environments.json.lock` lives in the state folder and is empty.
- `on`'s warning sentence is mine (the spec names "the ADR-082 warning sentence" without wording); the UI row uses
  §4's exact text.

**Lesson candidates.**
- A CLI that writes a store the server also writes makes in-process locks insufficient: the first cross-process
  writer of a file needs a file lock on every writer of it (extends L-019).
- A new top-level key in a map-shaped response mixes settings with labels; put flags in their own read (D36).

**Code-map changes.** `genesis/config/environments.py`: the `allow_qa_on_dev_host` flag (reader/writer,
`qa_shares_dev_host`, `dev_and_qa_hosts`, `_write_lock` with the sidecar flock). `genesis/cli/main.py`: the `env`
group (`qa-on-dev-host on|off|status`). `genesis/api/config_routes.py`: `GET /config/environments/qa-on-dev-host`.
`web/src/features/settings/components/QaSharesDevHostWarning.tsx` (used by Environments and Quality → Setup).

**For the live check and genesis-release (§6).**
- Live check on main needs the user's yes and no run active: `gsm exec main -- env qa-on-dev-host on`, then add a QA
  environment with the Dev URL in Settings → Environments (accepted); the warning shows there and on an
  application's Quality → Setup; readiness has no host problem; one recording or regression run starts. Then
  `gsm add` a scratch instance: it inherits the flag with main's environments (`_seed_env` copies the file once;
  the `.environments.json.lock` sidecar is not copied and need not be); remove it on the user's yes. Not run here
  (L-111): the browser look in both themes is checked only by token class and jest-axe.
- Release: genesis **v0.86.1** with 58-15 (all four versions together, ADR-080; no migration, DB stays v30). One CI
  run (or a run in the `python:3.13` image) before the release commit (L-112): the new tests use `fcntl.flock` and
  a `subprocess` child (Linux has both; each m1 case waits ~5 s by design). genesis-workflows keeps its pins on
  v0.86.0 (L-057 checked: no pin moves). The release notes, state file and README row must say the override exists,
  is off by default, and which instances have it on.
- genesis-docs: file the ADR-082 amendment (temporary) from `adr-drafts.md`; open the backlog item to remove the
  flag, its code paths (`_flag_on` and its callers, the CLI `env` group, the route, the warning row) once a separate
  QA environment exists.

## Context manifest

```toml
areas    = ["config-secrets", "browser-testing"]
adrs     = ["ADR-048", "ADR-082"]
lessons  = ["L-011", "L-019", "L-089", "L-094", "L-109", "L-111", "L-112"]
code     = ["genesis/genesis/config/environments.py", "genesis/genesis/testexec/settings_service.py", "genesis/genesis/cli/main.py", "genesis/genesis/api/config_routes.py", "genesis/web/src/features/settings/components/EnvironmentsSection.tsx", "genesis/web/src/features/testing/setup/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md"]
upstream = ["58-08", "58-10"]
```
