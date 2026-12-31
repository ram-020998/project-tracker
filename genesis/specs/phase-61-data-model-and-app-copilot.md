# Phase 61 — The application data model, and a copilot that can do what you can, on every page

> **Status:** SPEC-DRAFTED 2026-12-31 (genesis-spec). Decisions D1–D16
> (`phase-61-data-model-and-app-copilot/61-01-findings.md` §6). Sub-specs:
> `phase-61-data-model-and-app-copilot/61-01..61-24`. ADR drafts: `phase-61-data-model-and-app-copilot/adr-drafts.md`
> (ADR-102, ADR-103). Repos: **genesis** (parser package, backend, web) plus two mockups in project-tracker
> `dev-mockups/`. genesis-workflows, playwright-appian and the Hub site are untouched (D13). One release at the end
> (D13). Base: genesis `v0.87.0` + its local commits at build start (record the base in 61-02's As built).
> **Mockup gate (D11):** 61-04 (copilot drawer) **approved — revision 4, Floating look, 2026-12-31**; 61-21 and 61-22
> (and 61-17's web cards) may start from it. 61-04's As built proposes three `ActionCard` additions for 61-02.
> 61-03 (data model) **approved — revision 2, 2026-12-31**; 61-08 and 61-09 may start from it. The user's answers
> (61-03 As built, Decisions) change four things the spec set must fold in: the breadcrumb is left out on the Data model
> page only (a one-page ADR-097 exception, recorded at 61-24); `other_types` stays in the API but is not shown (D7);
> no representation badges or filter on the canvas or the list, only "Represented by" in the details (D7, D9);
> **Export PDF of the current view is in scope** (reverses D14 (14) and §9's "Out: diagram export"; 61-09 adds it).
> Lines between groups show on hover or on request and must be routed properly in 61-08 (61-03 D7).

## 1. Why this phase exists

Genesis shows an application's objects, business map and change history, but not its database. The parser already
reads the CDTs, record types and data stores, yet the KB keeps too little to draw tables: it drops a record type's
source table, a data store's data source and a CDT's keys (61-01 §2). A team looking at a 90-table Appian app has no
picture of its data.

The user also wants the copilot to be the main way to work in Genesis. Today it can only start, watch, answer and
cancel runs (ADR-033), and only on the Chat page. It cannot see which page the person is on, and it cannot do the
other 240 things a person can do (61-01 §3.3).

## 2. Goal

1. **A Data model tab** under Summary: one box per physical table however many CDTs and record types point at it,
   grouped, explorable at hundreds of tables, built from facts stored beside the KB, never inside it (D7–D10, D16).
2. **A copilot with a person's reach**, tiered and fail closed: reads free, edits confirmed (or allowed for the chat),
   destructive, irreversible and Appian writes always confirmed, a small set never offered (D1, D2, D14).
3. **The copilot on every page**: a docked right-hand drawer that follows the person, knows the page through a
   structured description each page publishes, and can offer "Open" and "Fill in" cards (D3–D6, D12).
4. **Settled in approved mockups** before any web work on either surface (D11).

## 3. Decisions (locked with the user, 2026-12-31 — detail and reasons in `61-01-findings.md` §6)

| # | Decision |
|---|---|
| D1 | Copilot actions tiered: read free; edit confirmed with "allow for this chat"; delete / irreversible / Appian write always confirmed; never: secret values, Kiro login/logout, self-update, package tools, answering a gate on its own. New ADR amending ADR-031/033. |
| D2 | One program-owned action catalog: every `/api` route has a row (tier, plain words, inputs from the route); generic `find_actions` / `describe_action` / `run_action`; a test fails on a route with no row; an unknown action is refused. |
| D3 | One drawer conversation follows the person across pages; each message carries the current page; New chat; ordinary copilot sessions listed on the Chat page. |
| D4 | Each page describes itself through one hook (kind, ids, filters, tab, selection, visible rows within a budget); no DOM text or screenshots; a test fails when a page publishes none. |
| D5 | A docked, resizable right drawer; rail button + ⌘J; overlay on narrow screens; hidden on the Chat page. |
| D6 | Only the copilot gets the catalog; Chat page keeps read-only + copilot; stage chats and Resolve unchanged; kill-switch off → the drawer opens read-only. |
| D7 | One box per physical table (data source + table name); CDT / Record / Synced badges; merged columns; solid record relationships, dashed inferred CDT links; "Other data types". The KB's parser output, tables and format are unchanged; the facts are extracted and stored additionally. |
| D8 | A pure extractor in the parser with its own version, reading the same package; its own tables (SCD-2); derivation at read time; rides `KbStore.apply` in every mode; a failure never fails the sync; first fill = one full refresh ("Build data model"). |
| D9 | Opens on a grouped overview: level of detail by zoom, search list, hover, detail panel with a mini diagram, focus, find path, display switch, minimap. Saved views deferred. |
| D10 | Group by: Connection (default), Name prefix, Business entity (when a Business map exists; "stale" note). |
| D11 | One clickable mockup gate for both surfaces; no web work on either before approval. |
| D12 | Screen actions are cards the person clicks: "Open [page]" and "Fill in [form]" from a program-owned list; nothing moves until clicked. |
| D13 | One release at the end (genesis v0.88.0 unless Phase 59 releases first). |
| D14 | Fifteen defaults (tiers reviewed, secret writes never, grant scope, limits on every write, audit, card wording, page budget, sub-agents, drawer controls, non-table sources, same name on two data sources, accessibility, the 300/600 performance target, export deferred, ADR-102/103). |
| D15 | Every sub-spec is medium-sized, complete and testable on its own, with a clear contract to the next. |
| D16 | No Hub sharing of the data model (deferred): the KB blob and Hub sync are untouched; a Hub-fed machine builds its own via "Build data model" (a refresh from Appian); a "KB changed since" note. |

## 4. Current state (code-grounded — detail in `61-01-findings.md` §2–§3)

- **Parser → KB.** `genesis_appian_parser.parse()` (`packages/genesis-appian-parser/genesis_appian_parser/api.py:219`)
  returns `KbParseResult` (`result.py:94`); only `_TYPE_SPECIFIC_FIELDS` (`api.py:44`) reach `kb_objects.metadata_json`.
  The `sync-application` workflow (genesis-workflows) calls `parse()` then `KbStore.apply` (`genesis/kb/store.py:299`).
  Live GSS app: 107 CDTs (89 with `@Table`), 66 record types (59 synced with columns, 155 relationships), 9 data stores.
- **Copilot.** Chat modes in `genesis/chat/mode_profile.py:362-412`; `genesis-control` (`genesis/mcp/control_server.py`)
  has 7 reads and 3 confirmed writes; confirms flow through `ChatSession._on_permission` (`genesis/chat/manager.py:497`)
  to `copilot_actions` and the web `PermissionCard`; `CopilotConfig` limits only `POST /api/runs`. `/api` has no auth;
  420 routes (178 GET, 242 writes).
- **Shell.** `web/src/shared/layout/AppShell.tsx` (rail, context panel, ⌘K palette, bell bottom-right); no drawer; no
  page context reaches chat (only `useAskInChat`'s first-message prefix).

## 5. Design overview

| Concern | Sub-spec |
|---|---|
| Findings, research, decisions | 61-01 |
| HTTP + chat-frame contract, types, golden fixtures, typed stubs (the API sub-spec) | 61-02 |
| Mockup: the Data model tab | 61-03 |
| Mockup: the copilot drawer, confirm cards, Open/Fill cards | 61-04 |
| Parser: the data-model extractor (pure, own version), attached to `parse()`'s result | 61-05 |
| Data-model store: m0035, SCD-2 facts, the write from `KbStore.apply`, failure isolation, status | 61-06 |
| Data-model derivation + read API: table identity, columns, relationships, groupings, staleness | 61-07 |
| Web: the Data model canvas (tab, boxes, levels of detail, groups, ELK off-thread, switches, minimap, perf probe) | 61-08 |
| Web: exploring the data model (list, hover, detail panel, focus, find path, states, keyboard) | 61-09 |
| Action catalog: the mechanism + slice 1 (runs, resolve, schedules, catalog, skills, agents, notifications, system, misc) | 61-10 |
| Action catalog slice 2 (applications, documents, config / secrets / registries / native, memory, collaboration) | 61-11 |
| Action catalog slice 3 (features / stages, change requests, workbench, chat) | 61-12 |
| Action catalog slice 4 (test design, test flow, testing) — pending list empty | 61-13 |
| Copilot action executor: run endpoint, tier checks, one-shot confirmations, grants, limits, audit, dispatch, m0036 | 61-14 |
| Copilot tools and trust: `find_actions` / `describe_action` / `run_action`, projection, confirm-card content, steering | 61-15 |
| Page registry + page-description plumbing (hook, budget, send, store, prompt block, coverage) | 61-16 |
| "Open" and "Fill in" cards (tools, cards, pre-filled forms) | 61-17 |
| Page descriptions: shell pages | 61-18 |
| Page descriptions: application sections | 61-19 |
| Page descriptions: feature, story and testing pages — pending list empty | 61-20 |
| Web: the copilot drawer | 61-21 |
| Web: catalog confirm cards and the audit view | 61-22 |
| Review, hardening, live acceptance | 61-23 |
| Release + docs write-back | 61-24 |

**Two shared shapes keep the big jobs honest (D15).** The catalog (420 routes) and the page descriptions (~45 pages)
each start with a mechanism and a coverage test that holds a **pending list**; each later slice moves its rows out of
the list; 61-13 and 61-20 add the assertion that the list is empty. A pending action is refused at run time; a page
on the pending list sends only its route. No slice can be dropped unseen (L-094).

## 6. Session plan

One sub-spec per genesis-dev session, in the genesis checkout, except the mockups (project-tracker).

- S1 = **61-02** contract. S1b = **61-03** and S1c = **61-04** mockups (genesis-dev, in project-tracker), in parallel with
  the backend; **the user approves each** before any web sub-spec of its surface starts (D11).
- **Data-model track:** S2 = **61-05** → S3 = **61-06** → S4 = **61-07** → S5 = **61-08** (needs 61-03 approved) →
  S6 = **61-09**.
- **Copilot track:** S7 = **61-10** → S8 = **61-11** → S9 = **61-12** → S10 = **61-13** → S11 = **61-14** → S12 =
  **61-15** → S13 = **61-16** → S14 = **61-17** → S15 = **61-18** → S16 = **61-19** (needs 61-09 for the Data model
  tab's description) → S17 = **61-20** → S18 = **61-21** (needs 61-04 approved) → S19 = **61-22**.
- The two tracks are independent until S16 and may interleave; each session starts from the latest head.
- S20 = **61-23** (genesis-review + live acceptance) → S21 = **61-24** (genesis-release, then genesis-docs).

Before each session, fold the upstream As builts into the sub-spec (genesis-spec-authoring "Keeping the spec set
current"). Every intermediate commit keeps the gates green; until 61-21 lands the Chat page's copilot must keep
working on the new tools.

## 7. Sub-phase ledger

| Sub-phase | Repo | Content |
|---|---|---|
| 61-01 | project-tracker | Findings, research, decisions D1–D16 |
| 61-02 | genesis (`genesis/api/`, `genesis/chat/wire.py`, `genesis/copilot/wire.py`, `web/src/types/`, `web/src/lib/api/`, `web/src/test/fixtures/`) | API + chat-frame contract, types, golden fixtures, typed 501 stubs — **BUILT** 2026-12-31 (`d12fecb3`, `9cd3c38d`, `b7b126ad`, local; review SHIP round 2); errors are `{detail, code}` |
| 61-03 | project-tracker (`dev-mockups/e-data-model.html`) | Data model mockup; user approval — **APPROVED rev 2, 2026-12-31** |
| 61-04 | project-tracker (`dev-mockups/f-copilot-drawer.html`) | Copilot drawer + cards mockup; user approval — **APPROVED rev 4 (Floating), 2026-12-31** |
| 61-05 | genesis (`packages/genesis-appian-parser/`) | Data-model extractor |
| 61-06 | genesis (`genesis/db/migrations/`, `genesis/kb/`) | m0035, data-model store, sync write, status |
| 61-07 | genesis (`genesis/kb/`, `genesis/api/applications.py`) | Derivation + `GET …/data-model` |
| 61-08 | genesis (`web/src/features/applications/data-model/`) | Canvas |
| 61-09 | genesis (`web/src/features/applications/data-model/`) | Exploration |
| 61-10 | genesis (`genesis/copilot/catalog*`) | Catalog mechanism + slice 1 |
| 61-11 | genesis (`genesis/copilot/catalog_rows/`) | Catalog slice 2 |
| 61-12 | genesis (`genesis/copilot/catalog_rows/`) | Catalog slice 3 |
| 61-13 | genesis (`genesis/copilot/catalog_rows/`) | Catalog slice 4; pending empty |
| 61-14 | genesis (`genesis/copilot/executor.py`, `genesis/api/copilot_routes.py`, `genesis/db/migrations/`) | Executor, m0036 |
| 61-15 | genesis (`genesis/mcp/control_server.py`, `genesis/chat/`) | Tools, trust, permission path, steering |
| 61-16 | genesis (`genesis/copilot/pages.py`, `genesis/chat/`, `web/src/shared/page-description/`) | Page registry + plumbing |
| 61-17 | genesis (`genesis/mcp/control_server.py`, `web/src/features/chat/`, the six forms) | Open / Fill in cards |
| 61-18 | genesis (`web/src/features/**` shell pages) | Descriptions: shell pages |
| 61-19 | genesis (`web/src/features/applications/**`) | Descriptions: application sections |
| 61-20 | genesis (`web/src/features/{features,workbench,testing,…}/**`) | Descriptions: feature, story, testing pages; pending empty |
| 61-21 | genesis (`web/src/shared/layout/`, `web/src/features/copilot/`) | Drawer |
| 61-22 | genesis (`web/src/features/chat/`, `web/src/features/copilot/`) | Confirm cards + audit view |
| 61-23 | genesis | Review, gates, live acceptance |
| 61-24 | genesis, project-tracker | Release + docs write-back |

API sub-spec: **61-02**.

## 8. Release plan

One genesis release after 61-23 = SHIP with its live acceptance done (D13): v0.88.0 unless Phase 59 releases first;
app + the three packages at one shared version (ADR-080); `CORE_MAJOR` stays 1; **`KB_FORMAT_VERSION` stays 1** (D7);
migrations **m0035** (data model) and **m0036** (copilot) → DB v36, run first on online-backup store copies (L-125);
`web/static/` committed (L-030, L-089); one CI run of the candidate before the release commit (L-112). No new runtime
dependency is expected (React Flow 12, elkjs and dagre are present); if a sub-spec needs one, it is pinned exactly and
named in the release notes. genesis-workflows, playwright-appian and the Hub site are untouched (D13, D16). 61-24 gives
the steps.

## 9. Scope

**In:** §2 and D1–D16. **Out:** Hub sharing of the data model (D16); saved named views and diagram export (D9, D14
(14)); the catalog in stage chats or Resolve (D6); the copilot moving the screen by itself (D12); any change to the KB's
tables, `metadata_json`, `kb_dependencies` or format (D7); multi-user anything (ADR-026). **Deferred:** build findings
go to `specs/backlog/phase-61-follow-ups.md` (created at write-back).

## 10. Defaults

D14 in `61-01-findings.md` §6, plus these spec defaults (change at review if wrong):

1. **"Never" also covers anything that widens the copilot's own reach or answers its own confirmation**: the copilot
   settings (`/config/copilot`), a chat's mode switch, answering a chat permission, MCP tool allowlists, custom-agent
   trust. Rule in 61-10 §3; applied by every slice.
2. **Implementation lane start keeps ADR-068's content:** its always-confirm card shows the rollback document link and
   the same wording as the lane's own confirm dialog (61-12).
3. **The three run tools stay** (`start_run` with its launch dialog, `respond_to_gate` with its gate card, `cancel_run`);
   their routes are `dedicated` rows in the catalog that name the tool, so `run_action` refuses them and the tool lists
   are read from the catalog (one home, L-109).
4. **The drawer session's mode is `copilot`**; when the kill-switch is off it is created (or switched by Genesis) to
   `read_only` and shows why.
5. **Migrations:** m0035 (data model, 61-06) and m0036 (copilot grants and confirmations, 61-14) are separate.

## 11. Risks

- **A copilot with a person's reach can do real damage** if a tier is wrong (ADR-031's original fear). Mitigation:
  tiers in one code table, reviewed per route (D14 (1)); unknown = refused; one-shot confirmations bound to the exact
  arguments (61-14); "never" for self-widening actions (§10 (1)); every write audited; kill-switch; the user reviews
  the always-confirm and never lists in acceptance.
- **The executor fills path templates with agent-supplied ids.** Mitigation: every path parameter must be one plain
  segment, checked before dispatch (L-128); dispatch goes through the app's own routes, so validation and 409s
  (ADR-091) still apply.
- **Prompt injection through page content** (a story title, a document name). Mitigation: the page block is data in a
  tagged block the steering names as untrusted; writes still need a person's confirm.
- **The data-model extractor reads XML the existing parsers do not** (record type source, JPA annotations).
  Mitigation: real fixtures from the GSS export shapes (L-083), the live probe in 61-23, a failure that never fails a
  sync (D8 (4)).
- **React Flow at 300 tables** with groups and hover. Mitigation: levels of detail, no animated edges (Liam ERD's
  finding, 61-01 §4), ELK in a worker, a real-browser probe at the D14 (13) target (L-090, L-143).
- **Two long coverage jobs** (catalog, page descriptions) could be rushed. Mitigation: the pending-list shape (§5) and
  medium slices (D15).
- **Evidence carries the user's data** (GSS table names are fine; chat text and page descriptions may carry personal
  content). Mitigation: synthetic fixtures (L-129).

## 12. ADR summaries (D14 (15); texts in `adr-drafts.md`, filed at 61-24)

- **ADR-102 (amends ADR-031, ADR-033):** the copilot may perform any Genesis action through one program-owned, tiered
  action catalog — reads free, edits confirmed (or allowed for the chat), destructive / irreversible / Appian writes
  always confirmed, self-widening and secret-value actions never — with each page's structured description sent with
  the message and screen actions only as cards the person clicks.
- **ADR-103:** an application's data model is extracted by a separate parser module from the same package and stored
  in its own tables beside the KB, riding the same sync; the KB's output, tables and format are unchanged and the
  diagram is derived at read time.

## Context manifest

```toml
areas    = []
adrs     = ["ADR-037", "ADR-068"]
lessons  = ["L-094", "L-109", "L-111", "L-112", "L-128", "L-129"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
```
