# Review — test_server_readiness_probe keychain hang (backlog fix)

## Round 2 — fix `02ebb427` (delta `4138c7f7..02ebb427`) — Verdict: **SHIP**

M1 is resolved. Scope: `git show --stat 4138c7f7..02ebb427` → only `tests/conftest.py` (+28/−9) and
`tests/test_config.py` (+10). The uncommitted Phase 60-04 chat files in the working tree are not in this commit.

| Item | Result | Evidence |
|---|---|---|
| M1: fixture suppresses the helper by mechanism | OK | `conftest.py:37-44` writes `config.json` = `json.dumps({"auths": {"genesis-test.invalid": {}}})`, the exact bytes my round-1 probe showed do NOT call the fake `docker-credential-osxkeychain` (Docker 29.6.1). No `credsStore`/`credHelpers`. |
| Docstring matches the mechanism (L-131) | OK | `conftest.py:11-23` explains `ContainsAuth()` / `DetectDefaultStore` and why an empty folder is not enough. |
| Private temp dir, not `tmp_path` | OK | `tempfile.TemporaryDirectory` yielded inside the `with`, so it is removed at teardown. Keeps file-count tests clean: `test_document_records.py` + `test_phase55_api.py` pass. `monkeypatch` is a dependency, so the env is restored after the dir goes; harmless. |
| Fixture regression test | OK | `test_docker_config_isolation_fixture` (`test_config.py:318-325`) checks non-empty `auths` and no `credsStore`/`credHelpers`. Against the round-1 fixture (empty folder) it would fail with `FileNotFoundError`. |
| No other `DOCKER_CONFIG` / env-clearing in tests | OK | grep `DOCKER_CONFIG\|os\.environ\.clear\|clear=True` in `tests/` → only the fixture and the new test. |
| ruff | OK | `ruff check tests/conftest.py tests/test_config.py` → All checks passed. |
| Tests | OK | `pytest tests/test_config.py tests/test_document_records.py tests/test_phase55_api.py` → 113 passed. |

**Nit n2 (optional):** `test_config.py:323` `open(cfg_path).read()` leaves the file handle to GC (possible
`ResourceWarning`); `Path(cfg_path).read_text()` is cleaner. n1 (the `test error:` branch) stays optional.

**Not checked (round 2):** full suite not re-run by me; I accept the author's run and treat the 2
`test_run_liveness.py` SSE-timing failures as unrelated (this change touches no run/SSE code; they pass in isolation
per the author). I did not re-run the docker probe: the config bytes are identical to the round-1 probe's.

---

## Round 1 — fix `4138c7f7`

- Repo: genesis `master`, base `ff90e02d`, fix `4138c7f7` (test-only: `tests/conftest.py` new, `tests/test_config.py`).
- Backlog: `specs/backlog/phase-58-follow-ups.md` line 48; 51-17 review line 33.
- Live acceptance: N/A (no product code changed).

## Verdict: **NEEDS_CHANGES**

The stub in `test_server_readiness_probe` is correct and removes the hang. The new autouse fixture does not do what
its docstring says: an empty `DOCKER_CONFIG` folder still makes the Docker CLI call `docker-credential-osxkeychain`.

## Findings

### Major M1 — the `DOCKER_CONFIG` fixture does not isolate the credential helper (L-131)

`tests/conftest.py:20-25` creates an empty folder and claims it "gives docker a credsStore-free config, so no helper
is ever consulted". Docker CLI's `LoadDefaultConfigFile` (docker/cli `cli/config/config.go`) does
`if !configFile.ContainsAuth() { configFile.CredentialsStore = credentials.DetectDefaultStore(...) }`. With no
`config.json`, `ContainsAuth()` is false, so the CLI auto-detects `osxkeychain` because
`/opt/homebrew/bin/docker-credential-osxkeychain` is on PATH.

Probe (Docker 29.6.1, a fake `docker-credential-osxkeychain` first on PATH that logs its calls and exits 1):

| `DOCKER_CONFIG` | `docker pull 127.0.0.1:1/genesis-probe:x` | helper |
|---|---|---|
| empty folder (the fixture) | daemon connect error | **called: `get`** |
| folder with `config.json` = `{"auths":{"genesis-test.invalid":{}}}` | daemon connect error | not called |

So a test that reaches real `docker` would still reach the keychain helper. The hang cannot recur in
`test_server_readiness_probe`, because the stub fixes it, but the suite-wide guard is a safety claim that its
mechanism does not back. L-131 says to make such a claim true by its mechanism.

Smallest fix: in the fixture, write `config.json` with a dummy auth entry, so `ContainsAuth()` is true and there is
no `credsStore` or `credHelpers`. Then add a short test that the file exists, has no `credsStore`/`credHelpers`, and
has a non-empty `auths`. Also fix the docstring so it explains why the dummy entry is needed:

```python
(docker_config / "config.json").write_text('{"auths": {"genesis-test.invalid": {}}}')
```

### Nit n1 — `test error:` branch not covered (pre-existing)

`service.py:356-358` (a non-`McpIntrospectError` exception gives `"test error: …"`) has no test. A third stub that
raises `RuntimeError` would cover it. This is optional and not part of the bug.

## Checklist

| Item | Result | Evidence |
|---|---|---|
| Stub raise type mirrors real contract | OK | Real code raises `McpIntrospectError` (`service.py:270,278`; `introspect.py:19,46,68`); `test_server` catches it at `service.py:353`; the stub raises the same class from the same module (`test_config.py:18,288`). |
| Stub return shape mirrors real contract | OK | Real return is `[{"name","description","input_schema"}]` (`service.py:292-293`); the stub returns that shape (`test_config.py:298-302`). |
| Stub signature / patch target | OK | Bound method `introspect_mcp_server(self, name)`; the instance-level `monkeypatch.setattr(svc, …)` with `(name)` matches, and monkeypatch undoes it at teardown. |
| Proves stub ran (no real docker) | OK | `assert introspect_calls == ["appian-atlas"]` (`test_config.py:293`). |
| Assertions tightened, not weakened | OK | The old `checked_at` + `"tool_count" in r2` became `ok False`, `"handshake failed"`, `tool_count == 0`, plus a new success path `ok True`, `tool_count == 2`. r1/r3/r4 and the no-leak checks are unchanged. |
| Fixture scope | OK | Function-scoped autouse fixture via `tmp_path` + `monkeypatch.setenv`, undone per test. No root `conftest.py` and no other `DOCKER_CONFIG` use in `tests/` or `packages/` (grep). The env reaches spawned servers: `list_tools` inherits `os.environ` (`introspect.py:48`). |
| Fixture achieves isolation | **VIOLATION** | M1 (probe above). |
| Regression test for the fixed bug | OK (stub) / missing (fixture) | The stub test would hang if the stub were removed (author: `timeout 25` exit 124 before the fix). The fixture has no test (M1 fix). |
| No product code changed | OK | `git show --stat 4138c7f7`: only `tests/conftest.py`, `tests/test_config.py`. |
| ruff | OK | `ruff check tests/conftest.py tests/test_config.py` → All checks passed. |
| Tests | OK | `pytest tests/test_config.py` → 14 passed. Author's full suite: 3170 passed, 5 skipped (not re-run by me). |

## Not checked

- I did not re-run the full suite (25 min). I accepted the author's run.
- I did not run the real `docker-credential-osxkeychain` under the empty config, to avoid a keychain prompt. The probe
  used a fake helper of the same name, which shows the CLI calls it. Whether the real helper prompts on `get` depends on
  keychain state, and that is the hang the author already saw.
- I did not audit other tests that might reach real `docker` or other host tools.
