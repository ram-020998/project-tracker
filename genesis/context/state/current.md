<!-- context/state/current.md — the current-state snapshot (47-05 §4). OVERWRITTEN every phase by genesis-docs:
     current values only, no history, no CI ids. History lives in progress/ and archive/. Keep ≤ 6.4K tokens. -->

# Genesis — current state

## Shipped versions (Phase 56 release, 2026-12-01)

| Repo | Tag | Branch |
|---|---|---|
| `playwright-appian` | v0.3.1 — `apwt` (npm proj 13864), vendored in genesis `testexec/vendor/` | main |
| `genesis` | v0.85.0 — app + `packages/` genesis-core (`CORE_MAJOR=1`), kiro-agent-sdk, parser (`KB_FORMAT_VERSION=1`), all 0.85.0 | master |
| `genesis-workflows` | v0.29.0 — every workflow declares `skills` (ADR-094); pins on `genesis.git@v0.85.0` | master |
| `genesis-hub-site` | untagged (ADR-092): the Hub's read-only JS site, built on genesis v0.85.0 | main |

kiro-cli: only **2.37.1** verified (newer warns and runs); 3.x unverified (`specs/backlog/kiro-cli-3x-reverify.md`).

## Databases

`~/.genesis/genesis.db` (WAL) m0001–m0030, `current_version` = **30** (no migration); `~/.genesis/memory.db`
`mm0001` (v1); the embedding model in `<state>/models/bge-small-en-v1.5/`.

## Test counts at the last release

genesis app CI **2409** + 72 skipped; web vitest **1256** (94 files); genesis-core **174** · kiro-agent-sdk **302** ·
parser all + 1 skipped; genesis-workflows pytest **678**, `validate_library` **19**, `validate_skills` **5**;
playwright-appian **1402**; agent-system **437**.

## What works today

**Phase 56:** Genesis `shared/ui` controls + ESLint guards banning native controls + `--primary-subtle` (ADR-093);
Home apps-first 3/row + an "At a glance" rail (`GET /home?days=`); a grouped Application page (old `?tab=` links
resolve); a settle-once Memory graph + a sortable list; delete protection (ADR-091: system items refuse delete/replace
with 409 `system_item`, one list in `dist/system_items.py`; Restore library version); workflows declare `skills`,
CI-checked (ADR-094); HTML docs in Run Detail + chat.
**Baseline:** all Phase 51–55 (ADR-081..090; see the ADR digest). `genesis serve` →
`/api` + SPA on :8760. **Fleet:** main (:8760) + userb (:8761), v0.85.0 / DB v30; 19 workflows (v0.29.0); `gsm` =
`<repos>/genesis-fleet/bin/gsm`.

## Known open items

- **Phase 56 live acceptance partly open** (56-10 "Not run"): the 56-12 controls were checked by tests + the API, not
  a browser; the three redesigned pages were not opened in a browser on the fleet; A1–A14 passed on a store copy — the
  user runs it on main and userb.
- Phase 51/53/54/55 acceptance still open (each progress doc). **D35 (m7):** a pre-v0.28.0 workflow run uses its old
  gate — answer from the Flow tab. Agent isolation = Phase 52 (ADR-083). **Hub site (ADR-092):** not yet in Appian
  (baseline v0.85.0). Backlog: `specs/backlog/phase-5{0,1,3,4,5,6}-follow-ups.md`.

Active phase: none in build — Phase 56 (UI modernisation) SHIPPED 2026-12-01, live acceptance partly open; Phase
51/53/54/55 acceptance still open
