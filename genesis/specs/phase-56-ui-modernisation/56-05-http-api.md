# 56-05 — HTTP API: system items, built-in apwt, HTML preview, application signals, memory paging

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis (`genesis/api/`, `genesis/dist/`, `genesis/agents/`,
> `web/src/types`, `web/src/lib/api`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** first in
> the build, before 56-03 and 56-04. It owns the contract table, the web types and the golden fixtures for the phase.
> Every change is **additive** apart from the new 409s. No migration (F6).

## 1. System items (D5, ADR-091 draft)

- **One definition in code:** `genesis/dist/system_items.py` (new), with `system_workflow_ids() -> frozenset[str]`
  built from the sources that already exist, not a hand-copied list (L-109):
  - the `workflow_id` of every system schedule (`DEFAULT_JOBS` / `DEFAULT_MEMORY_JOBS`, wired in `api/app.py:~316`)
  - `agent-prompt`
  - every workflow in the stage binding registry (L-062)
  - every workflow a Workbench lane launches
  
  The dev lists each source with file:line in As built. A test fails if a system schedule's workflow is missing.
- **Fields:**
  - `GET /catalog` items and the installed list gain `system: bool` (`api/catalog_routes.py:38-45`).
  - Custom agents gain `source: "custom" | "library"` (`api/custom_agents.py`, `agents/store.py`). Every stored row is
    `custom` (F6).
  - Skills keep `source`.
  - MCP/CLI keep `tier` / `source`, and CLIs add tier `built-in` (§2).
- **409 refusals** use the house error shape plus `code: "system_item"` and a message naming the item:

| Route | Refused when |
|---|---|
| `DELETE /library/{id}` (`catalog_routes.py:94` → `dist/install.py:92`) | `id` ∈ `system_workflow_ids()` |
| `DELETE /skills/{id}` (`api/skills.py:187`) | the skill's `source == "library"` |
| `DELETE /config/mcp-servers/{name}` (`config_routes.py:133`) | no custom entry by that name and a curated one exists (today a 200 no-op). Deleting a custom override of a curated name stays allowed and reverts to curated, as today |
| `DELETE /config/clis/{name}` (`:182`) | the same rule, plus `apwt` always |
| `DELETE /custom-agents/{id}` | `source == "library"` |

- Any other route that removes these items is refused the same way (L-094; the dev lists them all). Examples:
  bulk uninstall, a ⌘K action, a chat copilot tool. ADR-033 already gives chat no config tools; confirm it.
- An install or update of a system workflow still works. Only removal is refused.

## 2. apwt as a built-in CLI (D6)

- The response that feeds `useCliResources()` (the `cli-cards` list, `web/src/features/settings/hooks.ts:364-390`)
  gains one synthesized card, built in genesis and never written to `cli-registry.json` or the custom store:
  - `name: "apwt"`, `title: "Playwright Appian"`, `tier: "built-in"`
  - `version` from `VENDORED_APWT_VERSION` (`testexec/vendor.py`)
  - `available` from `testexec/runtime.py`
- Creating a custom CLI named `apwt` is refused with 409 (`code: "name_reserved"`).
- `GET /config/testing/runtime` (`api/testing.py:115`) is unchanged. The detail panel reads it.

## 3. HTML preview typing (D7)

`api/_shared.py:12-37`: `_PREVIEW_KIND` gains `.html` and `.htm` → `"html"`, and `_media_type` → `text/html;
charset=utf-8`. The artifact route (`api/run_routes.py:340-355`) still returns JSON, with the content in `content` and
`truncated` as today. Any route that serves the raw file for "open in new tab" keeps the 54-10 protection
(`Content-Security-Policy: script-src 'none'`, `X-Content-Type-Options: nosniff`) or gains it now; list each route in
As built.

## 4. Application signals (D12)

- `GET /applications` (`api/applications.py`) items gain `open_features: int`, `stories_in_progress: int`,
  `regression: {status, at} | null` (the same source `RegressionBadge` uses) and `last_activity_at: str | null`.
- These are computed in **one query or a fixed small number**, not one per application. Test this with 10 apps by
  counting queries.
- The dev defines each count from existing columns and records the definition. A starting point:
  - open features = features not archived whose stages are not all completed
  - stories in progress = stories on a board lane other than Backlog and Done
  - last activity = the latest of feature activity, a run for the app and a sync
- `GET /applications/{uuid}` returns the same fields (L-039).

## 5. Memory list paging and sort (D14)

`GET /memory` (`api/memory.py`, `memory/`):
- Add `offset` (or an opaque `cursor`), `sort` (`created`, `updated`, `importance`, `text`) and `order` (`asc`,
  `desc`).
- Items carry `created_at` and `updated_at`. Add whichever is missing.
- The response carries `total`, or `has_more` with `next`.
- Defaults keep today's behaviour for old callers.
- The store opens read-only where it only reads (L-131).

## 6. Navigation footer and health (D13)

Use what exists first: the update status that `UpdateBanner` reads, Kiro sign-in from preflight or `kiro_auth`, and
environment health from the environments routes. Only if no route gives the dev environment's reachability cheaply,
add `GET /system/shell-status` → `{dev_env: {label, reachable, checked_at} | null, update: {available, latest} | null,
kiro: {signed_in}}`, cached for up to 60 s so the sidebar never triggers repeated Appian calls. Record which one was
chosen.

## 7. Contract table, types, fixtures

As built gets one table: route, change, request, response, status codes. Add `web/src/types` changes and golden fixtures
from real responses for every changed route (L-011). Prove route order for any new route (L-096).

## 8. Tests and gates

- pytest per route, covering each 409 and each allowed delete (custom MCP override, custom CLI, user skill, user
  agent, a non-system library workflow).
- The `system_workflow_ids()` coverage test.
- The query-count test for §4.
- Memory paging edges: last page, empty, sort ties.
- `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` and `.venv/bin/ruff check genesis`.
- Web: `npm run lint && npm run typecheck && npm test` for the types and fixtures.

## As built

_(genesis-dev fills in, including the contract table.)_

## Context manifest

```toml
areas    = ["api", "config-secrets", "distribution", "memory"]
adrs     = ["ADR-005", "ADR-006", "ADR-028", "ADR-029"]
lessons  = ["L-010", "L-011", "L-012", "L-039", "L-062", "L-094", "L-096", "L-109", "L-131"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/genesis/api/catalog_routes.py", "genesis/genesis/api/skills.py", "genesis/genesis/api/config_routes.py", "genesis/genesis/api/custom_agents.py", "genesis/genesis/api/_shared.py", "genesis/genesis/api/applications.py", "genesis/genesis/api/memory.py", "genesis/genesis/dist/**"]
```
