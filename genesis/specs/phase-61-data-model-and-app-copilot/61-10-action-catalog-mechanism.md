# 61-10 — Action catalog: the mechanism, the tier rules, and slice 1

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/` new: `catalog.py`, `catalog_rows/*.py`,
> `pending.py`; `genesis/api/copilot_routes.py` new; `scripts/copilot_catalog_report.py` new). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-02 (S7). Implements D2, the D1 tiers
> and D14 (1)–(2). Draft rule: ADR-102. Slices 2–4 (61-11..61-13) add rows with the same rules; nothing here runs an
> action (61-14 does). Before coding, load the ADRs this phase amends, in one call:
> `genesis-ctx adr ADR-031 ADR-033 ADR-089` (kept out of the pack's full text to hold it under budget).
> **From 61-02's As built:** `ActionSummary.path` is the OpenAPI template **without** `/api` and without converters
> (`/schedules/{schedule_id}`, not `{schedule_id:int}`); an action id matches `<domain>.<verb>[.<object>]` in lower-case
> words (`copilot.wire.ACTION_ID_PATTERN`); `tool` is set iff the tier is `dedicated`; `Param.json_schema` serializes as
> `schema`; the two read routes replace stubs whose path, query model and `response_model` stay (`copilot.wire.ROUTES`);
> refusals are `{detail, code}` (`copilot.wire.error_body`). **From 61-04's approved card (D25, pending the user's
> answer):** each row also carries `label` (a short plain name, "Change a schedule", used by the card's "Allow for this
> chat" note and the audit list), an optional `body` (one plain paragraph) and, per link, an optional `meta` note.

## 1. The row

`genesis/copilot/catalog.py`:

```text
Tier = read | edit | confirm | never | dedicated | pending
ActionRow (frozen dataclass) {
  id: str                    # "<domain>.<verb>[.<object>]", unique, stable (never reused for another route)
  method: str, path: str     # the route as registered, without the "/api" prefix
  tier: Tier
  summary: str               # one plain sentence a person understands ("Change a schedule's time or target")
  label: str                 # a short plain name ("Change a schedule") — D25, pending
  body: str | None           # one plain paragraph for the card, e.g. the Implementation lane dialog's text — D25, pending
  confirm: str | None        # card wording template for edit / confirm, "{name}"-style placeholders
  reader: str | None         # a read action whose result gives "before" values for the card
  warnings: tuple[str, ...]  # e.g. ("This can't be undone.",) — required for irreversible rows
  links: tuple[LinkSpec, ...]   # e.g. the rollback document for Implementation (61-12); LinkSpec has an optional meta note (D25, pending)
  starts_run: bool           # counts against max_active_runs (61-14)
  tool: str | None           # dedicated only
  page_id: str | None        # the page that shows the target; filled in 61-16
  why: str                   # one line: the reason for the tier (reviewed, D14 (1)); shown in the report, not to the agent
}
```

- Rows live in `catalog_rows/<domain>.py` modules (one per API module or family), each a tuple of `ActionRow`;
  `catalog.py` assembles them, indexes by id and by `(method, path)`.
- **Inputs are never re-typed:** `inputs_for(row)` reads the operation from the real app's OpenAPI document (path and
  query parameters, the request body schema with `$ref`s inlined), cached once per process. One home: the route (L-109).
- `pending.py`: `PENDING` — the `(method, path)` of every route not yet in a row. Generated once here from the real app
  (all routes minus slice 1), then only shrunk by later slices.

## 2. Coverage (D2; L-094, L-096)

A test builds the real app and enumerates **every** HTTP route under `/api` — walking included routers (FastAPI 0.139+
wraps them, L-096) and including routes hidden from the schema — except the chat WebSocket. It asserts:

1. routes == rows ∪ `PENDING`, rows ∩ `PENDING` = ∅ (a new route without a row fails here);
2. ids unique; `(method, path)` unique;
3. every non-pending row has a summary and a `why`; `edit` and `confirm` rows have `confirm`; a row whose summary or
   `why` says irreversible has a warning;
4. `dedicated` rows name a tool the control server defines; `reader` ids exist, are `read`, and are `GET`;
5. a GET row is `read` unless its `why` says otherwise; a DELETE row is `confirm` or `never`.

61-13 adds `assert PENDING == ()`. At run time a pending action is refused (`409 action_pending`, 61-14) and shown as
such by `find_actions`.

## 3. The tier rules (every slice applies them; D1, D14 (2), umbrella §10 (1))

- **read** — returns data, changes nothing a person would notice (GETs; a POST probe that only checks, with a `why`).
- **edit** — creates or changes something a person can change back (create, rename, update, pause, resume, move,
  start a run that writes only Genesis data).
- **confirm** — a delete; anything irreversible (finalize, apply a change request or plan, publish to the Hub,
  reclaim data); any write to Appian or the QA environment (Implementation, verification apply, test executions,
  captures); installing or rolling back software.
- **never** —
  1. writing a secret value (`POST /config/secrets`, `POST /config/gitlab-token`, any environment or collaboration
     route whose body carries a credential): the copilot offers a Fill-in card instead (D12);
  2. Kiro login / logout, Google (`gws`) login / logout, the self-update (`POST /system/update`);
  3. anything that **widens the copilot's own reach or answers a confirmation**: `/config/copilot` (kill-switch,
     limits), a chat's mode, answering a chat permission, MCP tool allowlists, custom-agent create / update, accepting
     a Resolve proposal, any route that records a person's decision on a gate (the copilot relays gates only through the
     dedicated `respond_to_gate`, ADR-033, ADR-089);
  4. making one agent drive another: sending, rerunning, rewinding or forking a turn in any chat session (ADR-001);
  5. the copilot's own endpoints (`/copilot/actions/*/run`, `/preview`).
- **dedicated** — `POST /runs` (`start_run`), `POST /runs/{run_id}/respond` (`respond_to_gate`),
  `POST /runs/{run_id}/cancel` (`cancel_run`), which keep their own cards (umbrella §10 (3)).

When a route fits two rules, the stricter wins. A row's `why` names the rule.

## 4. Read routes

`GET /api/copilot/actions` and `GET /api/copilot/actions/{action_id}` replace the 61-02 stubs (search over id,
summary and path words; tier filter; `ActionDetail` with `inputs_for`). Both are themselves `read` rows.

## 5. The report

`scripts/copilot_catalog_report.py` prints the catalog as Markdown grouped by tier and domain (id, method + path,
summary, `why`), so a reviewer and the user can read every `confirm` and `never` row (D14 (1); 61-23).

## 6. Slice 1 (~90 routes)

Classify every route of: `run_routes.py`, `resolve_routes.py`, `schedule_routes.py`, `catalog_routes.py` (including
`/home`), `skills.py`, `custom_agents.py`, `notifications.py`, `system.py`, and the read-only metrics, needs-you,
search and object-wiki routes. Notes:

- Runs: the three `dedicated` rows; `restart-from`, `fork`, `relaunch`, `rerun`, `fix-and-accept`, `PATCH
  /runs/{id}/state` are `confirm` (they change a run's course; ADR-025, ADR-089) with `starts_run` where they start a
  worker; pause / resume `edit`.
- Resolve: reads `read`; confirming or applying a proposal `never` (§3 never 3).
- Schedules: create / update / pause / resume / run-now `edit` (run-now `starts_run`); delete `confirm` (system jobs
  refuse delete themselves, ADR-087, ADR-091).
- Catalog / skills: install / update `edit`; delete `confirm` (system items return 409, ADR-091).
- Custom agents: reads `read`; create / update `never` (§3 never 3); delete `confirm`.
- System: update, Kiro login / logout `never`; the rest by the rules.

## 7. Tests and gates

The §2 coverage test; per-domain tests that a sample of rows has the expected tier; `inputs_for` on a path-param
route, a query route and a body route matches the OpenAPI document; the two read routes over the real app; the report
script runs. Gates: genesis `pytest` + `ruff`.

## 8. Done when

The mechanism, the two read routes and the report exist; slice 1's routes are rows; `PENDING` holds exactly the rest;
the As built lists any rule clarified while classifying (fold into 61-11..61-13).

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["api"]
adrs     = ["ADR-091"]
lessons  = ["L-017", "L-094", "L-096", "L-109", "L-116", "L-131", "L-132"]
code     = ["genesis/genesis/copilot/**", "genesis/genesis/api/copilot_routes.py", "genesis/scripts/copilot_catalog_report.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-02"]
```
