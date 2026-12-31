# Phase 61 — ADR drafts (filed by genesis-docs at 61-24 with `genesis-ctx add adr`)

> Confirmed with the user 2026-12-31 (61-01 D14 (15)). ADR-102 and ADR-103 are the next free ids after ADR-101; check
> again at filing. Reconcile each text with what was built (the As builts of 61-05..61-07 and 61-10..61-22) before
> filing; the decision log becomes the home and this file the draft history.

---

## ADR-102 — The copilot acts through one tiered action catalog, knows the page, and moves the screen only by cards

**Rule (one-liner):** The copilot may run any Genesis action only through the program-owned action catalog: reads
free, edits confirmed, destructive/irreversible/Appian writes always confirmed, self-widening and secret actions never.

**Amends:** ADR-031 (chat is no longer read-only in copilot mode beyond runs), ADR-033 (the copilot is no longer
limited to the run-management layer; its config/secret/registry exclusions become the "never" tier).

**Status:** proposed (Phase 61).

**Context:** the user wants the copilot to be the main way to work in Genesis, with a person's reach, on every page
(61-01 §1). Today it can start, watch, answer and cancel runs only (ADR-033), and only on the Chat page; `/api` has no
authentication (ADR-026), so the copilot's limits are its tool list (ADR-029). There are 420 routes, 242 of them
writes (61-01 §3.3).

**Decision:**
1. **One catalog.** Every `/api` route has exactly one row in a program-owned code table: action id, method and path,
   tier, plain-words summary, confirm wording, an optional reader for "before → after", and its inputs read from the
   route itself (FastAPI's schema). A test fails when a route has no row. An action with no row, or still pending, is
   refused at call time (fail closed).
2. **Tiers.** `read` — runs freely. `edit` — a confirm card that offers "allow for this chat" (per action, until New
   chat). `confirm` — deletes, irreversible actions and Appian writes; a confirm card every time, no grant. `never` —
   not offered even with a confirm: writing or reading a secret value through the agent, Kiro and Google login/logout,
   the self-update, package tools (ADR-073), and every action that widens the copilot's own reach or answers its own
   confirmation (copilot settings, chat mode, permission answers, MCP tool allowlists, custom-agent trust).
   `dedicated` — the run tools of ADR-033 (`start_run`, `respond_to_gate`, `cancel_run`), which keep their own cards;
   the copilot still never answers a workflow gate on its own (ADR-033, ADR-089).
3. **Three generic tools.** `find_actions` and `describe_action` are trusted reads; `run_action` is never trusted, so
   every call reaches Genesis's permission handler, which shows the card, applies a chat grant, or refuses. A
   confirmation is a one-shot record bound to the session, the action and a hash of the exact arguments; the executor
   consumes it before dispatch and refuses without one. Dispatch goes through the app's own route (its validation,
   409s and lifecycle rules apply); path parameters are checked as single plain segments.
4. **Limits and audit.** The kill-switch and the per-session limits (writes per minute, active runs, workflow
   allow/deny) cover every copilot write; every write — confirmed, granted or refused — is recorded in
   `copilot_actions` with its decision and outcome.
5. **The page.** Each routed page publishes a small structured description (kind, ids, filters, tab, selection,
   visible rows within a budget) through one hook; it travels with each message, is stored on the message ("What the
   copilot sees"), and reaches the agent as a tagged, untrusted data block. No DOM text and no screenshots. A test
   fails when a routed page publishes none.
6. **The screen.** The copilot moves the screen only through cards the person clicks: "Open [page]" and "Fill in
   [form]" (pre-filled values; a secret's value is never pre-filled), both validated against a program-owned list of
   pages and forms.
7. **Where.** Only the copilot mode gets the catalog; read-only chats, the six stage chats and Resolve keep their tools.
   Sub-agents get `find_actions` and `describe_action`, never `run_action` (ADR-101).

**Alternatives rejected.** Confirm every write (too many cards); no confirmations (one misread deletes or finalizes);
one hand-written MCP tool per route (~240 tools, drift, silent gaps); a raw HTTP passthrough (no tiers, not fail
closed); a DOM-text or screenshot page context (noisy, brittle, may carry values); the copilot navigating by itself.

**Consequences.** ADR-031's "never mutates" holds only for read-only chats; ADR-033's run-layer limit is replaced by
the tiers, and its human-confirm, never-auto-approve-a-gate and audit rules carry over. Every new route needs a
catalog row and every new page a description, or a test fails. The tier table is security-critical code: a review
answers each row.

---

## ADR-103 — The data model lives in its own store beside the KB

**Rule (one-liner):** Extract an app's data model with a separate parser module from the same package into its own
tables beside the KB, riding the same sync; never change the KB's output, tables or format for it; derive at read time.

**Amends:** none (relates to ADR-036, ADR-037, ADR-074).

**Status:** proposed (Phase 61).

**Context:** the Data model tab needs facts the KB drops (a record type's source table, a data store's data source, a
CDT's `@Id` / `@JoinColumn`; 61-01 §2.2). The KB feeds the business map, impact analysis, the Object wiki and the
agents' KB tools, so the user ruled that the data model must not change the KB's structure (61-01 D7).

**Decision:**
1. A separate, pure extractor module in `genesis-appian-parser` with its own version constant reads the record type,
   CDT and data store XML of the same exported package and returns data-model facts on `parse()`'s result as an
   additional attribute. The existing parsers, `_TYPE_SPECIFIC_FIELDS`, `kb_objects`, `kb_dependencies` and
   `KB_FORMAT_VERSION` are unchanged. No expression is stored (ADR-037), custom record field expressions included.
2. The facts live in their own `genesis.db` tables, one row per object with the KB's current/removed (SCD-2) history,
   cascading with the application.
3. `KbStore.apply` writes them after its own transaction, in every mode (baseline, full, incremental; ADR-074), with
   the same sync id. A failed extraction or write never fails the KB sync; it is recorded and shown.
4. Tables, columns, relationships and groups are derived at read time, so a change to the merge rules needs no data
   change. A table's identity is its data source plus its table name (case-insensitive).
5. Not shared through the Hub in this phase (61-01 D16): a machine whose KB came from the Hub builds its own data
   model by a refresh from Appian.

**Alternatives rejected.** Widening the KB's `metadata_json` (changes the KB for every consumer); a second export from
Appian (doubles the slowest step); deriving from today's KB alone (the facts are missing).

**Consequences.** One more store to keep in step with the KB (same sync id; a "KB changed since" note when a Hub pull
moves the KB on). Existing apps need one full refresh for their first data model.
