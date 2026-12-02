# Phase 56 — follow-ups and deferred items

> Created at the Phase 56 docs write-back (56-10 §3, 2026-12-01). Build findings and deferrals from Phase 56 that the
> phase deliberately did not do. Nothing here blocks the release (genesis v0.85.0 · genesis-workflows v0.29.0 shipped).
> Items reference the decisions in `specs/phase-56-ui-modernisation/56-01-findings.md` and the sub-spec As builts.

## 1. ESLint control-guard gaps (D31)

The control guard (ADR-093) matches native `<select>`, date/time `<input>` and `window.confirm/alert/prompt` as
written in source, case-insensitive on the input type. It cannot see:
- `type={CONST}` (the type from a variable/constant), or
- `React.createElement("select")` (controls built through `createElement`).
A text search covers those at review. A richer AST rule (resolve constants, catch `createElement`) is the fix if the
gaps ever bite.

## 2. Opacity-modifier classes on token colours (D39, D47 n2)

`--primary-subtle` (D23) fixed the `bg-primary/NN` sites that 56-06 touched, but a token colour behind a Tailwind
opacity modifier (`bg-foo/NN`) still generates no CSS here (L-123). Remaining, to convert to a `*-subtle` token or
`opacity-NN`:
- **56-06:** 91 other opacity-modifier classes on token colours across the app.
- **56-12 n2:** a further 76 such classes found after the n1 pass.
Also from D39: `chat/SessionList.tsx:49` has a contrast miss; and `ci/validate_library.py:103-105` has a redundant
sort check (duplicates were already refused) that can be removed.

## 3. Memory page polish (D42)

- The memory graph's edge contrast is ~1.4:1 (below AA for non-text would still read better darker).
- Hub chips can overlap on a dense graph.
- The settle-once layout runs on the main thread (cap 300 nodes); move it to a worker if larger graphs are needed.

## 4. The `library_differs` fetch + the test cache check (D47)

- **m4 (GitLab timeout):** the `library_differs` library check (ADR-091 / D44) bounds a per-request wait with
  `LIBRARY_TIMEOUT` but does not set a request timeout on the GitLab fetch itself; add one so a slow remote cannot pin
  the in-flight fetch thread.
- **`real_node_modules()` hollow-cache check:** `scan_recording.real_node_modules()` checks
  `node_modules/typescript` with `is_dir()`, so macOS's nightly temp clean-up (which removes files but keeps folders)
  leaves a hollowed cache that fails 3 `test_testexec_roles.py` tests under the default `TMPDIR` (56-12). Check
  `typescript/package.json` instead.

## 5. Live acceptance not run at the release (56-10 As run "Not run", L-111)

The user runs these on the deployed fleet; findings ship as v0.85.x patches:
- The 56-12 controls — the skill author dialog's **System reason** and **Restore library version** — were checked by
  component tests and the API, not in a real browser.
- Nobody opened **Home**, an **Application page** or **Memory** in a browser on the deployed fleet (main :8760, userb
  :8761); the deploy was API + bundle checks only.
- The 56-09 §3 rows A1–A14 all passed, but on a store copy with the release candidate, not on the released fleet.
- The genesis-workflows CI-image run installed the library `--no-deps`; the real `git+ssh` pins first resolved in the
  real pipeline #7635662 (green).

## 6. CI-image baseline (56-09 lesson candidate, recorded here not in the digest)

The colima CI image (`python:3.13`) fails three tests that pass in GitLab CI and that Phase 56 does not touch:
`test_sail_cli.py::test_extract_sail_binary_for_host`, `::test_install_appian_dev_bundle_installs_both`, and the
parser's `test_parse_returns_populated_result` (bundle count). Treat them as a known image-only baseline when reading an
image run; if any goes red in the real pipeline at a tag, stop and ask the user (do not re-tag or skip the test).

## 7. For the user (housekeeping)

- Delete `/tmp/genesis-release-56-10/` (the v0.85.0 database backups) once happy with v0.85.0, then
  `/tmp/colima/gr-56-10/` (the CI-image staging). The older `/tmp/genesis-release-55-12/` and
  `/tmp/genesis-release-54-11/` backups are still there.
