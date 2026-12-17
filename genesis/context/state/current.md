<!-- context/state/current.md — the current-state snapshot (47-05 §4). OVERWRITTEN every phase by genesis-docs:
     current values only, no history, no CI ids. History lives in progress/ and archive/. Keep ≤ 6.4K tokens. -->

# Genesis — current state

## Shipped versions (Phase 57 + 58: genesis v0.86.0 2026-12-16; v0.86.1 follow-up 2026-12-17)

| Repo | Tag | Branch |
|---|---|---|
| `playwright-appian` | v0.4.1 — `apwt` (npm proj 13864), vendored in genesis `testexec/vendor/` (0.4.0 tagged, unpublished) | main |
| `genesis` | v0.86.1 — app + `packages/` genesis-core (`CORE_MAJOR=1`), kiro-agent-sdk, parser (`KB_FORMAT_VERSION=1`), all 0.86.1 | master |
| `genesis-workflows` | v0.30.0 — action-capture 0.10.0, test-design-analysis/story-verification 0.3.0, skill genesis-test-authoring 0.11.0; pins `genesis.git@v0.86.0` | master |
| `genesis-hub-site` | untagged (ADR-092): read-only JS site; 58-13 Phase-58 redesign BUILT (SHIP), local, ZIP not uploaded (D28) | main |

kiro-cli: only **2.37.1** verified; 3.x unverified (`specs/backlog/kiro-cli-3x-reverify.md`).

## Databases, Dev MCP, tests

genesis.db (WAL) m0001–m0033, `current_version` = **33** (Phase 57 m0031–m0033; no v0.86.1 migration); memory.db `mm0001`
(v1); embedder in `<state>/models/bge-small-en-v1.5/`. Appian **Dev MCP + bundled SAIL CLI 26.9.35** (updated 2026-12-16,
appian-dev-toolkit bundle, server 0.1.0+ea1f4b90; `GET /config/devmcp/version` match; main+userb share it through links).
Tests at the release: genesis app pytest **3020** + 5 skipped; web vitest **1974** (136 files); genesis-core 174 ·
kiro-agent-sdk 302 · parser all +1 skipped; genesis-workflows pytest 762, `validate_library` 19, `validate_skills` 5;
playwright-appian 1537 (105 files); agent-system 478.

## What works today

**Phase 57 (test flow model, ADR-095/096):** per-app screens/states/transitions recorded by people, proposed by agents,
validated by program code, declared in workspace files and indexed in genesis.db; a bound case runs after a
program-planned route in an isolated instance (broken prerequisite → Blocked); regression = person-picked flows grouped
into packs with marked cases riding along; Flow map + capture-review page per app; story verification binds cases and
classifies outcomes (ADR-084 amd). One fingerprint reader in apwt (trace v2); old test code keeps running.
**Phase 58 (UI revamp, ADR-097/098):** the 72px rail + 248px context panel with section trees; Light/Dark/System + seven
colour themes in Settings → Appearance (token-only, every page from shared page parts, guard-tested); Home composer →
Chat, a "needs you" strip, run metrics on Runs; Workbench = Boards, Documents+Memory = Knowledge, every old URL kept;
the update banner is gone; Settings is a section tree. v0.86.1 adds the instance banner (58-15), the Run Detail
render-derived tab (58-16) and the temporary QA-on-Dev-host override (ADR-099).
**Baseline:** all Phase 51–56 (see the ADR digest). `genesis serve` → `/api` + SPA on :8760.

## Fleet + the QA-on-Dev-host override

main (:8760) + userb (:8761) only — **demo is gone**; both v0.86.1 / DB v33; 19 workflows at v0.30.0 content (`gsm
provision --force` reset the three Phase-57 workflows' lock refs from `v0.30.0` to `local`, same versions). `gsm` =
`<repos>/genesis-fleet/bin/gsm` (genesis-fleet `cca1cea` on origin/master; remote default branch is `main`, which lacks
it). `genesis env qa-on-dev-host on|off|status` (ADR-099, CLI only, default off): **on no instance — main off, userb off.**

## Known open items

- **Phase 57/58 live acceptance partly open (L-111):** A15 rows 2–7 (57-12 part 7) did not run (57-20's fixes proved by
  tests/mutations/probe only). The full **Sync per application (D39) did not run** (dev env down: GSS + Atlas Data
  Generator on main, GSS on userb) — run once it is back, for the KB URL stubs. Nobody has opened 58-16's Run Detail
  tabs, the instance banner/tab title, or the three redesigned pages in a real browser on the fleet.
- **Hub site (ADR-092):** 58-13 built (SHIP), not uploaded to Appian (D28).
- Phase 51/53/54/55/56 acceptance still open (each progress doc). Agent isolation = Phase 52 (ADR-083). Backlog:
  `specs/backlog/phase-5{0,1,3,4,5,6,7,8}-follow-ups.md`.

Active phase: none in build — Phase 57 + 58 SHIPPED (genesis v0.86.0 → v0.86.1), live acceptance partly open; Phase 59
(test-suite speed) proposed.
