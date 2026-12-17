# 58-14 — A temporary override: QA on the Dev host (genesis v0.86.1)

> **Status:** SPEC-DRAFTED 2026-12-16 (after the Phase 57 + 58 release). Repo: genesis. Parent:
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

_(filled by genesis-dev)_

## Context manifest

```toml
areas    = ["config-secrets", "browser-testing"]
adrs     = ["ADR-048", "ADR-082"]
lessons  = ["L-011", "L-019", "L-089", "L-094", "L-109", "L-111", "L-112"]
code     = ["genesis/genesis/config/environments.py", "genesis/genesis/testexec/settings_service.py", "genesis/genesis/cli/main.py", "genesis/genesis/api/config_routes.py", "genesis/web/src/features/settings/components/EnvironmentsSection.tsx", "genesis/web/src/features/testing/setup/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md"]
upstream = ["58-08", "58-10"]
```
