# 61-01 — Findings: the application data model, a copilot with full app access, and the copilot on every page

> **Status:** DONE (spec) — Q&A with the user 2026-12-31; decisions D1–D25 in §6 (D17–D25 folded in from 61-02's, 61-03's
> and 61-04's As builts the same day; D25 accepted by the user the same day), research in §4–§5, the sync and Hub
> path in §2.5. Parent: `specs/phase-61-data-model-and-app-copilot.md`. Sub-specs 61-02..61-26; ADR drafts in
> `adr-drafts.md` (ADR-102, ADR-103).

---

## 1. The ask (user, 2026-12-31)

Three features in one phase:

1. **Data model.** A new sub-tab **Data model** under the application's Summary group (beside Overview, Business map
   and Object wiki). It shows the ER diagram of every database table in the application, derived from the parsed
   application package. Appian can represent one table three ways: a **CDT** (oldest), a classic **record type** and a
   **synced record type**. One table must appear once, however many of the three point at it. An application can have
   hundreds of tables; the diagram must be interactive, good looking and easy to use. The user puts a very high weight
   on the UI and UX and asked for research into which patterns work for very large data models.
2. **Copilot with full app access.** Today the copilot (a chat mode) can monitor and operate runs. It should be able to
   do every action a person can do in Genesis, with the same privileges, since the user will make most changes and
   activities through it.
3. **Copilot on every page.** The copilot lives only on the Chat page today. It should be reachable from every page
   (hidden until opened). Opened on a page, it knows which page this is and what it shows, without the user
   explaining, and can change things there on the user's behalf. It is an assistant for the data on the page, for how
   to use Genesis, or for anything else.

## 2. Genesis today: the data model inputs (read-only survey of genesis v0.87.0 + the live KB, 2026-12-31)

Paths: `P/` = `genesis/packages/genesis-appian-parser/genesis_appian_parser/`, `G/` = `genesis/genesis/`,
`W/` = `genesis/web/src/`.

### 2.1 What the parser extracts

- **CDT** (`P/parsers/cdt_parser.py`): per field `field_name`, `field_type` (`xsd:int`, `tns:Other`), `is_list`,
  `is_required`, `column_name` (from `@Column(name=…)`), `display_order` (`_extract_fields` :123-181); per CDT
  `namespace`, `base_type`, `table` (class-level `@Table(name=…)`, `_extract_table` :105-121). **Dropped:** `@Id`,
  `@GeneratedValue`, `@ManyToOne`/`@OneToMany`/`@JoinColumn`, column type/length, `@Table` schema/catalog/unique
  constraints. A field typed as another CDT is the only relation hint; its join column is not captured.
- **Data store** (`P/parsers/data_store_parser.py:11-43`): `data_source_key`, `auto_update_schema`, `entities[]`
  (`entity_uuid`, `entity_name`, `cdt_type`). No table name; entity → CDT → `@Table` is the only route to a table.
- **Record type** (`P/parsers/record_type_parser.py`): `source`, `source_type`, `source_uuid` (e.g. `RDBMS_TABLE`,
  `AIA_VERIFICATION_INSTANCE@jdbc/Appian` = `TABLE@datasource`), filters (:111-125); fields from
  `a:sourceConfiguration/field` with `field_uuid`, `field_name`, `display_name`, `field_type`, `source_field_name`
  (column), `source_field_type` (DB type, e.g. `VARCHAR(50)`), `is_record_id` (PK), `is_unique`, `is_custom_field`,
  `is_hidden` (:159-229); relationships with `relationship_uuid`, `relationship_name`, `target_record_type_uuid`,
  `relationship_type` (`MANY_TO_ONE`/`ONE_TO_MANY`) and `relationship_data` (raw JSON with the source and target
  field UUIDs and join-table fields) (:231-262).

### 2.2 What reaches the KB

- Schema: `G/db/migrations/m0007_kb.py:26-96` — `kb_objects(… type, metadata_json, valid_from_sync, valid_to_sync)`
  (SCD-2, current = `valid_to_sync IS NULL`) and `kb_dependencies(source_uuid, target_uuid, dep_type, …)`.
- Only an allow-list survives into `metadata_json` (`P/api.py:44-67` `_TYPE_SPECIFIC_FIELDS`, then `_strip_sail` /
  `_code_free_metadata` :104): Record Type `fields, relationships, views, actions, data_source, url_stub`; CDT
  `namespace, fields, table`; Data Store `entities`. **Dropped at the KB boundary:** the record type's `source`,
  `source_type`, `source_uuid` (so its table name), the data store's `data_source_key`. `data_source` is never
  produced by the parser (NULL on all 66 record types).
- Delta sync re-parses only objects modified since the last sync (ADR-074), so a parser change reaches existing
  objects only through a full refresh (ADR-047: the app sync is re-runnable as a full-package refresh).

### 2.3 The live KB (`~/.genesis/genesis.db`, read-only, 2026-12-31)

`AS GSS Full Application` (2,782 objects): **107 CDTs, 66 record types, 9 data stores**.

- CDTs: 89 of 107 carry `table` (e.g. `AS_GSS_Rating` → `AS_GSS_RATING`); fields carry `column_name`, except
  CDT-typed fields (`evaluation: tns:AS_GSS_Evaluation`, `column_name: null`). No PK flag, no FK.
- Synced record types: 59 (all named `*_SYNCEDRECORD`) have full columns (`countryId` → `COUNTRY_ID`, `INTEGER`,
  `is_record_id: true`). 45 have relationships: **104 MANY_TO_ONE + 51 ONE_TO_MANY**, with join field UUIDs. In the
  sample `target_record_type_uuid` holds a record-type **name**, not a UUID — check before joining on it.
- Classic record types: 7 (`*_RECORD`) have **no fields and no relationships**; nothing in the KB gives their table.
- Data stores: entity → CDT only; `kb_dependencies` has 66 `Data Store -USES_CDT-> CDT`, 5 `Record Type
  -USES_DATA_STORE-> Data Store`, 4 `Record Type -USES_CDT-> CDT` edges.
- **No stored "synced" flag.** Only the name suffix or the presence of `source_field_name` hints at it; keeping
  `source_type`/`source_uuid` is the clean fix.

### 2.4 The web app

- Summary tabs: `W/features/applications/app-tree.ts` (`APP_SECTION_IDS` :22-25, `APP_SECTION_META` ~:50, Summary
  children `["overview","business-map","object-wiki"]` :95, `sectionOfPath` ~:152); bodies in `appSections.ts:31-43`
  (`SECTION_BODIES`); URL via `appSectionPath` (`app-signals.ts:13`); route `applications/:appUuid` →
  `ApplicationDetail` (`W/app/router.tsx` ~:115).
- Graph stack in use: `@xyflow/react` 12.3.5, `elkjs` 0.9.3, `@dagrejs/dagre` 1.1.4, `d3-*` 3.0.0. React Flow + ELK
  with compound nodes in the test Flow map (`W/features/testing/flow/layout.ts`), React Flow + ELK in the run graph
  (`W/features/run-detail/graph/`), React Flow + dagre in the Business map.
- KB reads: `GET /applications/{app}/objects` (search rows) and `GET /applications/{app}/objects/{uuid}` (full
  metadata, `G/kb/_object_reads_mixin.py:129-155`). **No bulk structure endpoint** — a diagram would be N+1.
- The old `erd-generation` workflow (genesis-workflows) reads the retired Atlas MCP (ADR-036) and publishes to
  Lucidchart; only its output shape (tables → columns with `is_pk`, typed relationships, domain palette) is reusable.

### 2.5 Where a sync parses and writes, and how the KB travels between machines (found while sizing D8)

- **The sync is a library workflow.** `genesis-workflows/workflows/sync-application/graph.py` calls the parser
  (`_parse` :716-723: `parse(zip)` for full/baseline, `parse(zip, known_objects=…, known_edges=…)` for incremental)
  and then `store.begin_sync(…)` + `store.apply(sync_id, result, mode=…)` (:774-791). `KbStore.apply`
  (`G/kb/store.py:299-360`) is called nowhere in the genesis app itself.
- **So D8 can ride the sync with genesis-workflows untouched (D13)** only if the parser's `parse()` attaches the
  data-model facts to the result it already returns (a new attribute the KB code ignores), and `KbStore.apply`
  writes them to the new tables after its own transaction. `incremental` touches only the package objects and
  never removes (as the KB does); removals arrive with the next full sync.
- **Hub sharing (Phase 37, collaboration on for every fleet instance).** `CollabService.publish_kb`
  (`G/collab/service.py:1202-1216`) publishes `KbStore.export_snapshot(app_uuid)` — rebuilt **from the DB**, not
  the parse result — as a gzipped JSON blob (`G/kb/blob.py` `serialize_result`). `pull_kb_if_newer` (:1218-1238)
  hydrates a newer Hub blob with `KbStore.hydrate_from_blob` (`G/kb/store.py:362-410`) **without exporting or
  parsing**. A machine that takes its KB from the Hub therefore never runs the extractor: without the facts in the
  blob, its Data model tab stays empty. `_ResultShim` (`G/kb/blob.py`) reads only named keys, so an older client
  would ignore an extra key; the blob is opaque bytes to the Hub's Web API (ADR-064).

## 3. Genesis today: chat, copilot and the shell

### 3.1 Modes and trust

- `CHAT_MODES` (`G/chat/store.py:26-39`): conversational `read_only`, `copilot`; hidden stage modes `feature_spec`,
  `ux_design`, `technical_design`, `feature_breakdown`, `story_design`, `test_design`; `run_resolve`.
- Profiles (`G/chat/mode_profile.py:362-412`): `read_only` = no built-ins, kb + memory + appian-dev (best effort) +
  introspection, `auto_deny`; `copilot` = the same + `genesis-control`, permission mode `ask`; stage modes add
  `fs_read`/`fs_write` sandboxed (`cwd_sandbox`); `run_resolve` = introspection + `genesis-resolve`. No mode has a
  shell. `trust_policy()` (:284-309) projects the v3 agent; the one sub-agent target withholds every confirm tool
  (:312-348, ADR-101).
- Mode is chosen at `POST /chat/sessions` and switched by `POST /chat/sessions/{id}/mode` (`G/api/chat.py:166-243`);
  copilot is refused when the kill-switch is off.

### 3.2 The copilot's tools today

- `genesis-control` (`G/mcp/control_server.py`): a thin HTTP proxy to `/api` with a per-session
  `X-Genesis-Control-Token`. Reads (trusted): `list_launchable_workflows`, `get_workflow_inputs_schema`,
  `check_launch_readiness`, `get_run_status`, `get_run_steps`, `get_pending_gate`, `list_session_runs`. Writes
  (untrusted → a confirm card): `start_run`, `respond_to_gate`, `cancel_run` — hard-coded twice
  (`MUTATING_TOOLS` :97, `CONTROL_MUTATING_TOOLS` `G/chat/mcp.py:65`).
- Confirm flow: `ChatSession._on_permission` (`G/chat/manager.py:497-546`) → `chat_permissions` row +
  `copilot_actions` proposal → `permission.request` frame → `PermissionCard` (`W/features/chat/cards.tsx:32`);
  no answer within 600 s (`G/chat/wire.py:46`) = denied, fail closed.
- `CopilotConfig` (`G/config/copilot.py`): `enabled`, `max_active_runs` 3, `rate_limit_per_min` 10, workflow
  allow/deny — enforced only on `POST /api/runs` when the control token is present (`G/api/run_routes.py:83-117`).
- **`/api` has no authentication** (ADR-026). The copilot's limit is the tool list alone (ADR-029 authority by tool
  set); the control token only attributes and throttles.

### 3.3 The size of "everything a person can do"

420 routes under `/api` (178 GET, 242 writes) plus `/api/chat/ws`. Writes include secrets and the GitLab token, the
environments, the MCP/CLI registries and allowlists, managed-native installs, retention apply, `POST /system/update`,
Kiro login/logout; about 20 deletes (applications, features, stories, boards, documents, the library workflow, skills,
schedules, memory, test cases, chat sessions); irreversible actions (Finalize stories ADR-060, test design finalize,
change request apply, top-up apply, capture apply, application publish); Appian writes (Implementation lane start
ADR-068, verification apply); Hub publish; run restart/fork/relaunch/state edit/respond.

### 3.4 Page context and the shell

- Nothing passes the current page to a chat. The only seam is `useAskInChat` (`W/features/chat/first-message.ts:25`),
  a text prefix on the first message (`aboutApp`, `aboutCapability`). Stage chats and Resolve seed context with a
  Genesis-authored first turn plus files in the session folder (`G/api/features.py:533-584`, `G/chat/resolve.py`).
- `ChatThread` (`W/features/chat/ChatThread.tsx`) is reusable (`sessionId`, `chrome="full"|"spec"`); state comes
  from the one `chatLive()` socket store (`W/features/chat/live/store.ts`).
- Shell (`W/shared/layout/AppShell.tsx:35-76`): rail, context panel, `CommandPalette` (⌘K), `NotificationBell`
  (fixed bottom-right, `z-30`), toasts, a bottom bar (`W/shared/layout/bottom-bar.ts`); `panel-registry.ts` has a
  `chat` panel body. No right-side drawer, nothing floating for chat.

## 4. Research: very large ER diagrams

- **One canvas with everything stops working at about 40 tables**; tools built for hundreds start from an empty or
  central-entity view and grow by exploration ([Azimutt — schema exploration](https://azimutt.app/docs/schema-exploration),
  [Azimutt — exploring your database](https://azimutt.app/use-cases/explore),
  [dataedo](https://dataedo.com/blog/do-you-really-need-a-huge-er-diagram-for-the-entire-database)).
- Patterns that recur: fuzzy search over tables, columns and types; show "central" tables (most incoming relations);
  follow a relation from a key icon; **find path** between two tables
  ([Azimutt find path](https://azimutt.app/docs/find-path)); saved, named layouts / subject areas
  ([Azimutt layouts](https://azimutt.app/docs/layouts), [DbSchema](https://dbschema.com/blog/tool-comparisons/er-diagram-tools-for-large-schemas/));
  expand neighbours on demand from one table
  ([Schemap](https://marketplace.visualstudio.com/items?itemName=mikeeeyy04.schemap-erd)); display modes
  All columns / PK-FK only / headers only and collapsible groups
  ([KES Schema Visualizer](https://marketplace.visualstudio.com/items?itemName=KeshavTM.kes-schema-visualizer)).
- **Liam ERD** (React Flow, open source): related tables placed close together, hover highlights related tables and
  columns, a right-side detail pane with a focused mini-diagram of neighbours, filtering; React Flow handles 100+
  tables, but animated `stroke-dasharray` edges were too slow and were replaced by custom SVG
  ([intro](https://liambx.com/blog/liam-erd-introduction),
  [ADR: React Flow](https://liambx.com/docs/contributing/adr/20241112-use-react-flow-for-erd-visualization),
  [edge animations](https://liambx.com/blog/tuning-edge-animations-reactflow-optimal-performance)).
- Genesis's own lesson agrees: a real graph needs level of detail, not fit-to-view (L-034).

## 5. Research: copilot prior art

- **KiroCrew** (`/Users/ramaswamy.u/repo/KiroCrew`, read-only): no page-aware drawer. Its guide observes the tab
  through curated location ids only, never page text (`src/kiro_crew/dashboard/guide_observe.py`). Agent changes go
  through *change cards*: the agent proposes a registered kind, the gateway derives the risk and the requests, and
  the owner's browser applies it (`src/kiro_crew/dashboard/handlers/change_cards.py`). Tool approval is an ordered
  tier chain (`src/kiro_crew/hook_runtime/gate_tiers.py`); "always allow" is per `@server/tool`, bound to the server's
  launch identity, outranked by `hooks.confirm_tools` (`src/kiro_crew/dashboard/always_allow_tool.py`). Irreversible
  cloud verbs always ask (`security/soft_confirm_catalog.json`). Tools are hand-written; an OpenAPI file is a
  contract check, not a tool source.
- **CopilotKit** pattern: each page registers readable context (`useCopilotReadable`) and actions
  (`useCopilotAction`); a sidebar/popup chat reads them
  ([CopilotKit skill summary](https://github.com/diegosouzapw/awesome-omni-skill/blob/main/skills/development/copilotkit/SKILL.md)).

## 6. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | **The copilot's actions are tiered.** (1) Reads run freely. (2) Ordinary edits ask with a confirm card that offers "allow for this chat". (3) Deletes, irreversible actions (e.g. Finalize stories, test design finalize, change request apply) and Appian writes (Implementation lane, verification apply) **always** ask, with no allow-for-this-chat. (4) Never offered, even with a confirm: reading secret values (the person types a secret into a Genesis form instead), Kiro login/logout, the self-update, package tools (ADR-073), and answering a workflow gate on its own — it may still relay the person's answer (ADR-033, ADR-089). This needs a new ADR amending ADR-031 and ADR-033 (no config/secret/registry/deploy tools today). | User, 2026-12-31: chose (b) over (a) confirm every write and (c) no confirmations. |
| D2 | **One program-owned action catalog.** Every `/api` route has one row in a code table: its D1 tier (read, edit, always-confirm, never), a plain-words description and its input schema. The copilot gets a few generic tools — `find_actions` (search the catalog), `describe_action` (inputs and tier), `run_action` (call it; edit and always-confirm go through the existing confirm card, which states the exact change in plain words). A test fails when a route has no row, so a new page cannot be exposed unclassified (L-094); a route with no row is refused at call time (fail closed). The control server and the confirm card read the same catalog (one home, one reader, L-109), replacing today's two hand-kept `MUTATING_TOOLS` lists. | User, 2026-12-31: chose (b) over (a) one hand-written tool per action (~240 tools, drifts, silent gaps) and (c) a raw HTTP passthrough (no tiers, not fail closed). Follows KiroCrew's change cards (`src/kiro_crew/dashboard/handlers/change_cards.py`), extended to every route. |
| D3 | **One conversation follows the person across pages.** The page copilot keeps the same chat while the person navigates; each message they send carries the current page's description (so the agent knows the page even mid-conversation); a "New chat" button starts a fresh one. These chats are ordinary copilot sessions and appear in the Chat page's list. A turn keeps running while the person changes page (server-task turns, ADR-100). | User, 2026-12-31: chose (a) over (b) a new chat per page (loses the thread, many small sessions) and (c) one chat per object (more sessions, no home for "how do I use Genesis"). |
| D4 | **Each page describes itself.** Every page publishes a small structured page description through one shared web hook: page kind, the ids of the record(s) on screen, active filters and tab, the selection, and the ids + names of visible rows up to a budget. It travels with each message (D3). The agent fetches anything more through D2 read actions. No DOM text, no screenshot, no secret values. A test fails when a routed page publishes no description (same guard idea as D2, L-094). | User, 2026-12-31: chose (a) over (b) a visible-text snapshot (large, noisy, brittle, ids vs labels, may carry values) and (c) the route only (misses filters, tab and selection). CopilotKit's `useCopilotReadable` pattern (§5). |
| D5 | **A docked drawer on the right.** Opened from a copilot button in the rail's pinned group (beside Settings, theme, account) and a keyboard shortcut (⌘J; ⌘K is search). On wide screens it docks and the page narrows beside it; it is resizable and remembers width and open state; on narrow screens it overlays. Hidden on the Chat page. | User, 2026-12-31: chose (a) over (b) a floating bubble + popup by the bell (covers the page, little room for cards/diffs) and (c) a full-screen overlay (hides the page, against D4). |
| D6 | **Only the copilot gets the action catalog.** The drawer always opens as the copilot. The Chat page keeps both modes (`read_only`, `copilot`). The six stage chats and Resolve keep their current tools. The copilot kill-switch (`CopilotConfig.enabled`) still works: when off, the drawer opens read-only (sees the page description, answers, cannot act). | User, 2026-12-31: chose (a) over (b) dropping read-only (loses the no-change chat and the kill-switch fallback) and (c) catalog in every chat (full-app reach from document chats; blurs Resolve's propose-then-confirm, ADR-089). |
| D7 | **One box per physical table (option A), built from data the KB does not change.** Identity = data source + table name (case-insensitive); a synced record type, a classic record type (via its data store entity → CDT) and a CDT with `@Table` fold into one table, shown with badges for each representation and links to each object. Columns merged with precedence synced record → classic record → CDT. Solid lines = record-type relationships (with join fields); dashed "inferred" lines = a CDT field typed as another table's CDT (via `@JoinColumn`). CDTs without `@Table` stay off the canvas, listed under "Other data types". **The existing parser output that builds the KB stays exactly as it is**: no change to `kb_objects.metadata_json`, `_TYPE_SPECIFIC_FIELDS`, `kb_dependencies` or `KB_FORMAT_VERSION`; the extra facts (record type source, data store data source, CDT `@Id` / `@JoinColumn`, …) are extracted and stored **additionally**, so a later data-model change cannot alter the KB's structure. | User, 2026-12-31: "Lets not touch the existing data that is parsed by the parser which is used to build the kb. lets parse and store this data additionally as per option A … I dont want this change to impact the structure of the KB if we change it." Chose A over (b) one box per object (~170 boxes, duplicates visible) and (c) synced record types only (misses CDT/classic-only tables). |
| D8 | **Storage and sync of the data-model facts.** (1) A new, pure extractor module in the parser with its own output and its own version constant, reading the same exported package the sync already downloads (no second Appian export); it takes only data-model facts (record type source/table, data store data source, CDT `@Table` / `@Id` / `@JoinColumn`, columns, types, keys, relationships) and never stores an expression (custom record field expressions included, ADR-037). The existing parser code and output are unchanged (D7). (2) New tables of their own in `genesis.db` (one new migration): one row of facts per object with the same current/removed (SCD-2) history as the KB. The diagram's tables and lines are derived from those rows at read time, so a change to the merge rules needs no data change. (3) It rides the KB sync's existing apply point (`KbStore.apply`, `genesis/kb/store.py:299`): same `sync_id`, same changed and removed objects, every mode including delta (ADR-074), so the data model and the KB always describe the same version. (4) A failed extraction never fails the KB sync; the tab shows "couldn't build the data model at sync N" with the reason. (5) First fill: existing applications get the data model from one full refresh (ADR-047); the tab offers a "Build data model" button that starts it. | User, 2026-12-31: "yes" to the design as proposed (rather than re-reading a stored export package). |
| D9 | **The tab opens on a grouped overview that the person explores.** All tables in coloured domain groups (D10), laid out by ELK so related tables sit close. Level of detail by zoom: name + column count → keys → all columns (L-034). Left: a searchable list of tables, columns and types, with group and representation filters (CDT / Record / Synced); picking one flies the canvas to it. Hover highlights neighbours and joining columns and fades the rest. Click opens a right panel: columns, keys, types, which objects represent the table (Object wiki links), related tables, and a small diagram of its neighbours. Focus mode (one table + 1–2 hops), find path between two tables, display switch (All columns / Keys only / Names only), minimap, fit-to-group. **Saved named views are deferred** to a later phase. | User, 2026-12-31: chose (a) over (b) an empty canvas built up Azimutt-style (no whole-app view, starts from scratch) and (c) one ungrouped canvas (unreadable at this size, §4). Saved views: not requested; recorded as deferred and told to the user. |
| D10 | **A "Group by" switch: Connection (default), Name prefix, Business entity.** Connection = deterministic clusters over the relationships, each named after its most connected table. Name prefix = groups from the naming convention (e.g. `AS_GSS_TMG_*`, `AS_GAM_R_*`). Business entity = the Business map's entities (ADR-039), offered only when a map exists, with a "stale" note when it is stale; tables it does not cite go to "Other". Groups are derived at read time (D8), so switching costs nothing; a group keeps its colour between visits. Live evidence: the GSS map has 11 entities citing 42 of 66 record types (`kb_business_maps.model_json` `entities[].evidence.object_uuids`). | User, 2026-12-31: chose (a) over (b) connection groups only (never business words) and (c) business entity first (missing or stale maps). |
| D11 | **One clickable mockup gate for both surfaces.** An HTML mockup in `project-tracker/genesis/dev-mockups/` (shared kit refreshed from the shipped tokens, as 60-03): (1) the Data model tab with realistic dummy data at GSS scale (~90 tables in groups) — zoom levels, hover, the detail panel, focus, find path, the display and group-by switches, the empty / "Build data model" / failed states; (2) the copilot drawer on two or three pages (e.g. Schedules, an application) — docked and overlay, a confirm card for an edit and for an always-confirm action, the read-only state when the kill-switch is off. Light/Dark and several colour themes. The user's approved revision is recorded; no web work on either surface starts before it. Backend work (extractor, storage, action catalog) runs in parallel. Dummy data only (L-129). | User, 2026-12-31: chose (a) over (b) data model only and (c) no mockup. |
| D12 | **Screen actions are cards the person clicks.** The copilot may place (1) an "Open [page]" card: a link to an exact page, tab or record (e.g. an application's Data model with a table selected), and (2) a "Fill in [form]" card: opens a Genesis form with values pre-filled that the person checks and submits (a secret: key name filled, value empty — D1). Nothing changes on screen until the person clicks. Both come from a program-owned list of pages and forms kept beside the D2 action catalog, so a card cannot name a page or form that does not exist (tested). | User, 2026-12-31: chose (a) over (b) the copilot navigating and opening forms itself (the page jumps mid-read; a background turn could move the person) and (c) text only. |
| D13 | **One release at the end.** Phase 61 ships as one genesis release, **v0.88.0** (unless Phase 59 releases first), after one combined review and live acceptance; nothing ships before its acceptance passes unless the user decides otherwise (L-111). genesis-workflows, playwright-appian and the Hub site are untouched. | User, 2026-12-31: chose (b) over (a) two releases (data model v0.88.0, copilot v0.89.0). |
| D14 | **Defaults, accepted as one set.** Copilot: (1) the catalog sub-spec assigns a tier per route family; the build classifies every route; the reviewer checks each; the user reviews the always-confirm and never lists in acceptance. (2) Secret writes (`POST /config/secrets`, `POST /config/gitlab-token`, environment credential writes) are **never**-tier — a value sent through the agent would sit in the chat history; the copilot offers a "Fill in" card (D12). No route returns a secret value (`genesis/api/config_routes.py:50-77` returns key names / `set` only). (3) "Allow for this chat" is per action (any arguments) until New chat; never offered for always-confirm. (4) The existing `CopilotConfig` limits cover every copilot write: 10 writes/min, 3 active runs, workflow allow/deny; the kill-switch still turns everything read-only. (5) Every copilot write is audited in `copilot_actions` (proposal → decision → outcome), automatic "allow for this chat" approvals included; a chat's ⋯ menu shows its log. (6) The confirm card says in plain words what will change with the exact fields, before → after for edits where the current value is cheap to read. (7) Page description budget: ≤ 50 visible rows, ≈ 4 KB; a "What the copilot sees" toggle shows exactly what was sent. (8) Sub-agents get `find_actions` and `describe_action`, never `run_action` (ADR-101 withholds confirm tools). (9) Drawer: New chat, "Open in Chat page", auto titles, ⌘J toggle, Esc closes the overlay; the confirm wait stays 600 s, denied on timeout. Data model: (10) a classic record type backed by a process, web service or expression is not a table → "Other data types". (11) Same table name on different data sources = two boxes. (12) The left list + detail panel make the whole model usable by keyboard without the canvas; jest-axe tests. (13) Performance target: a synthetic 300 tables / 600 relationships model pans and zooms smoothly, measured in a real browser at several widths in both themes (L-090). (14) Export (PNG/SVG, DBML, Mermaid) is deferred. ADRs: (15) two drafts in `adr-drafts.md`, accepted at release — **ADR-102** (the copilot's full app access through the tiered action catalog, page descriptions and click-to-act cards; amends ADR-031, ADR-033) and **ADR-103** (data-model facts in their own store beside the KB, extracted from the same package, riding the same sync; the KB unchanged). | User, 2026-12-31: "accept all". |
| D15 | **Sub-specs are medium-sized.** Each sub-spec is one cohesive, medium piece of work that a genesis-dev session finishes without running for hours or through several context compactions (recent phases ran 3–4 h per sub-spec). Split as finely as needed, but each split must leave a sub-spec whose result is complete and testable on its own, with a clear contract to the next (upstream As-built), so splitting never lowers quality or breaks the whole deliverable. | User, 2026-12-31: "make sure every sub spec is a medium sized work and it should not affect the complete deliverable. Have as many sub specs as required … The quality of work should not be affected." |
| D16 | **No Hub sharing of the data model in this phase (deferred).** The shared KB blob, `publish_kb`, `pull_kb_if_newer` and `hydrate_from_blob` are untouched. A machine whose KB came from the Hub has data-model facts only from its own export + parse: its tab shows the "Build data model" state (D8 (5)), whose button starts a refresh **from Appian** (never a Hub pull). When a Hub pull moves the KB past the sync the data model was built from, the tab shows a "built at sync N; the KB has changed since" note with the same button. Hub sharing (the §2.5 options: a key in the KB blob, or a blob of its own) is a backlog item. | User, 2026-12-31: "We can leave the collaboration part as of now. If we need this we can implement in future." |
| D17 | **The Data model page follows the approved mockup E, revision 2** (`dev-mockups/e-data-model.html`; 61-03 As built is the home of every measure). It is a canvas page: the context panel starts hidden (the Flow map's rule); the canvas fills the page; one right drawer, **Tables and view** (380 px, over the canvas), holds Group by, Display, Lines between groups, search, the group filter, the list, a table's details and a found path; a floating toolbar (Tables and view, Find path, Export PDF). The header is one 52 px line: panel button, "Data model", an (i) with the build facts, the "KB changed since" pill, Build data model. **No breadcrumb and no description on this page only** — a one-page exception to ADR-097 (3), built with the shared page header (an option to omit them), so the ADR-097 guard still passes; 61-24 records the exception. | User, 2026-12-31, reviewing 61-03 rev 1 (notes 1, 3, 4) and approving rev 2 ("I am okay with the mockup, i approve it"); the breadcrumb answer: "remove it only from this page for now" (61-03 As built, Decisions D1, D6). |
| D18 | **Amends D7 and D9: no representation badges or filter.** Boxes, the list and the legend show no CDT / Record / Synced mark and there is no representation filter; a table's details keep "Represented by" with each object, its kind and an Object Wiki link; search still matches object names. | User, 2026-12-31, 61-03 note 2 (61-03 As built D3). |
| D19 | **Amends D7 and D9: "Other data types" is not shown.** `other_types` stays in the API unchanged (61-02, 61-07); no tab, list or count on the page. | User, 2026-12-31, 61-03 note 5 (61-03 As built D2). |
| D20 | **Amends D14 (14): Export PDF of the current view is in this phase.** "What's on screen" or "The whole view", A4 landscape or portrait, a title line (application, what the view shows, display, date, a one-line key), through the browser's print to PDF with a print stylesheet (no new dependency); it prints whatever view is current (the grouped model, a focus, picked tables, a found path). Ticking tables in the list and "Show only these" makes them a view (client state only; no saved views, D9). PNG / SVG, DBML and Mermaid export stay deferred. | User, 2026-12-31, 61-03 note 6: "yes, we need it" (61-03 As built D4, D5). |
| D21 | **Lines between groups are routed, never curved.** Shown on hover, on a selected table, or with "Lines between groups: Always"; when shown they are routed orthogonally through the gaps between groups and boxes, never across a box, and never sharing a segment with an unrelated line, in every layout of both data sizes (the same standard as in-group lines, which the mockup proved with 0 crossings over 18 layouts). The build picks the means; a new dependency needs the user's yes and a release-notes line. Built in its own sub-spec, 61-25 (D15). | User, 2026-12-31, on 61-03's curved between-group lines: "on hover, or always on request, is fine, but these routes must be properly laid as well" (61-03 As built D7). |
| D22 | **Smaller data-model choices:** "Data model" is the last row under Summary; a box shows at most 12 rows, then "+N more columns"; the default Display is All columns; the default Group by is Connection; the group palette is the shipped `--tile-0..7-fg` list (8 colours, `Group.color` mod 8). | User, 2026-12-31, 61-03 item 5 (agreed); the palette from 61-03's approved revision. |
| D23 | **The drawer follows the approved mockup F, revision 4, Floating look** (`dev-mockups/f-copilot-drawer.html`; 61-04 As built is the home of every measure and string): 420 px default, 360–640, the page never under 480 px; an 8 px inset card; docked from a 1200 px frame width, an overlay below; the bell moves left of the open drawer; launcher marks waiting (amber) › running › done; Esc closes the overlay only, never a docked drawer and never answers a card; Allow left of Deny; answered cards collapse behind Details; a reply that ends unseen gets only the done dot (no toast or bell entry); **no rerun actions in the drawer** (regenerate, rewind, fork — Open in Chat page has them). | User, 2026-12-31: chose Floating ("everything looks good and i select the floating option") and accepted rev 1's open design choices as they stand (61-04 As built, Decisions). |
| D24 | **A pending confirm card survives a reload (spec decision).** The session snapshot gains the session's pending permission requests (with their `action` card), so a reload, a second tab or the Chat page shows a waiting card and can answer it; 61-02 found the snapshot has none (a reload today hides the card until it times out as denied). Built in 61-15 with a contract addition. | Spec agent, 2026-12-31, from 61-02's As built decision 2 and ADR-100 ("every loss re-reads the session"); the drawer makes cards common, and an invisible card that silently denies breaks D1's promise that the person decides. Flagged to the user with the fold-in. |
| D25 | **`ActionCard` gains three fields:** `action_label` (a short plain name from the catalog row's `label`, used by the "Allow for this chat" note, the decision line and the audit list), `body` (one plain paragraph; the Implementation lane dialog's text verbatim, ADR-068) and `links[].meta` (a short note after a link). A contract addition to the built 61-02 shapes, made in 61-14 (model, TS type, fixtures, both-sides tests); the catalog rows carry `label`, `body` and link `meta` (61-10, 61-12); 61-22 renders them. | User, 2026-12-31: "yes i accept them" (61-04 As built, "Proposed contract additions"). |

## Context manifest

```toml
areas    = []
adrs     = ["ADR-037"]
lessons  = ["L-034", "L-094", "L-109"]
code     = []
docs     = []
upstream = []
```
