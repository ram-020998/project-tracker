# Genesis — Decision Log (ADRs)

Formal record of the locked decisions (Q1–Q14 from the design walkthrough) plus
foundational technical decisions. Each entry: **Decision · Context · Alternatives
considered · Rationale · Consequences.** Status: all **Accepted** unless noted.

---

## ADR-001 — LangGraph as the orchestration engine (not an LLM orchestrator)
- **Decision:** Control flow is owned by LangGraph; agents only perform narrow steps.
- **Context:** solutions-copilot used an LLM agent to orchestrate multi-step skills; it skipped steps and didn't follow the workflow. Its own doc-19 concluded durable external orchestration was needed and named LangGraph.
- **Alternatives:** (a) keep agent-as-orchestrator with better prompts — rejected (structural failure, not prompt-fixable); (b) Temporal / OpenAI Agents SDK / Anthropic Managed — viable but LangGraph is Python-native, has first-class HITL + checkpointing + streaming, and matches our stack; (c) custom Python orchestrator (what the ERD POC was) — works but reinvents durability/HITL/branching.
- **Rationale:** Determinism of sequencing must not depend on a model. LangGraph gives durable execution, HITL, streaming, branching, subgraphs out of the box.
- **Consequences:** Workflows are Python graphs; authoring is a dev task (mitigated by scaffolder + steering + agent-assisted authoring).

## ADR-002 — Kiro via `kiro-agent-sdk` over ACP as the agent runtime
- **Decision:** Agent nodes drive Kiro through the ACP-based `kiro-agent-sdk`.
- **Context:** We need the real Kiro agent + its MCP tools callable from Python; Kiro CLI is proprietary-licensed (no fork).
- **Alternatives:** (a) headless `--no-interactive` — loses structured events + reliable completion/error signals; (b) Strands Agents SDK — a *different* agent, not Kiro's; (c) raw Bedrock — reimplement the agent loop.
- **Rationale:** ACP gives a structured event stream (tool calls, clean `end_turn`/errors), per-session MCP injection, and it's a supported public surface. Already built + validated.
- **Consequences:** One short-lived ACP session per agent node; cost/latency to watch (session-pool later if needed).

## ADR-003 (Q1) — Local web app; shared GitLab library; internal Solutions users
- **Decision:** Engine + Kiro/MCP run locally with the user's creds; workflows pulled from a shared GitLab repo; users are internal Dev/Tester/PO/UX.
- **Alternatives:** hosted shared service (server-side Kiro + API-key auth) — more infra, creds centralization; hybrid — deferred.
- **Rationale:** Uses each engineer's existing creds/MCP access; no central execution infra; matches the solutions-copilot per-user model.
- **Consequences:** Per-machine setup (config UI, secrets). No multi-user server in scope.

## ADR-004 (Q2) — Per-node MCP injection (not globally-installed agents)
- **Decision:** Each agent node opens an ACP session injecting only the MCP server(s) it needs; session closes after the step.
- **Alternatives:** globally pre-installed MCP-specific agents (context-clean but hidden global state + drift); one generic agent with all MCP (context bloat + tool-selection degradation).
- **Rationale:** Same context hygiene as per-MCP agents, but versioned with the workflow and drift-free; already proven (ERD → Atlas).
- **Consequences:** Genesis never writes a global Kiro `mcp.json` (sidesteps solutions-copilot BL-4 overwrite problem).

## ADR-005 (Q3) — Shared MCP registry, no "profiles"
- **Decision:** A shared registry defines how each MCP server launches + its secrets; nodes reference servers by name + carry their own prompt/tools. No standalone profile abstraction.
- **Context:** "Profile" conflated *server launch config* (needs one shared place) with *node usage* (prompt is workflow-specific anyway).
- **Alternatives:** blessed profile catalog; free-form per-workflow profiles.
- **Rationale:** The registry is the only necessary shared thing; a node reference *is* its configuration. YAGNI on profiles (revisit only if node configs duplicate, e.g. shared write-capable safety preamble).
- **Consequences:** Simpler; MCP secrets standardized in one registry.

## ADR-006 (Q4) — Self-contained workflow packages; selective install + lockfile
- **Decision:** Each workflow is a folder package (`workflow.yaml` + `graph.py`); a `registry.json` is the catalog; users selectively install workflows, pinned by ref in a lockfile.
- **Alternatives:** whole-repo clone (simpler, but everyone gets everything); monolithic app with built-in workflows (not pluggable).
- **Rationale:** Multiple personas need different subsets; pinning gives reproducibility + explicit updates.
- **Consequences:** Installer-style machinery (GitLab client, lockfile, update detection) — reused from solutions-copilot.

## ADR-007 (Q5) — Role = filter tag + curated bundles; cross-role picking allowed
- **Decision:** Workflows tag `roles`; catalog filters by role; bundles ("Tester set") for onboarding; no hard gating — users pick across roles.
- **Rationale:** Internal trusted team; multi-hat users; discoverability without restriction.

## ADR-008 (Q6) — Single app; LangGraph Studio interim, custom workbench later
- **Decision:** One local app bundles engine + UI; validate on Studio first, build the bespoke workbench after (Phase 7).
- **Rationale:** De-risk orchestration reliability before investing in bespoke UI; Studio gives run visualization + HITL + time-travel for free.

## ADR-009 (Q7) — All three HITL modes are required
- **Decision:** (1) designed approval gates, (2) ad-hoc pause/resume anywhere, (3) mid-run state injection — all v1.
- **Consequences:** Durable per-superstep checkpointing and an editable state model are load-bearing from day one (drives ADR-011).

## ADR-010 (Q8) — Small editable state + per-run blackboard + SQLite checkpointer
- **Decision:** LangGraph state holds only small serializable data (metadata, artifact pointers, decisions, status); bulk artifacts live in a per-run blackboard folder; checkpointer is local SQLite.
- **Context:** Learned from the ERD POC — pushing bulk data through chat/state caused failures.
- **Rationale:** Small checkpoints (fast, resumable); makes state-editing HITL usable; mirrors solutions-copilot `.kiro/analysis` handoff.

## ADR-011 (Q9) — Reliability trio is a HARD requirement (CI-enforced)
- **Decision:** Every agent node must have a program **validator** + **retry** (configurable count) + **escalation to a HITL gate**; enforced by library CI at publish time.
- **Alternatives:** convention-only (not enforced) — rejected; this is the structural fix for "agents miss steps."
- **Rationale:** The program, not the agent, decides "good enough"; retries self-correct; escalation prevents silent garbage.
- **Consequences:** More work per workflow, made default by the scaffolder.

## ADR-012 (Q10, revised) — `build()` + `META` contract; validated in CI; run in a subprocess worker
- **Decision:** Every workflow exposes a static `META` and a `build(ctx)`; the Q9
  requirement is validated in library CI. **Graph execution runs in a subprocess
  worker** (one per run, or a small pool), not in the app process.
- **Context / why revised:** The original "run in-process" plan had two flaws
  (raised in review): (1) `except ImportError` contains **only Python exceptions**
  — not `sys.exit()`/`os._exit()`, C-extension segfaults, hangs, memory/thread
  leaks, or global-state monkeypatching; "never crash the app" was overstated;
  (2) the genesis-core version-skew problem (see ADR-019).
- **Why subprocess is not "heavy" here:** the dangerous work is **already
  out-of-process** (every agent node spawns `kiro-cli acp`; MCP = docker; CLIs =
  subprocess) — only orchestration glue ran in-process. And because state is
  checkpointed after every superstep, **workers are disposable and resume is
  checkpoint-driven, not memory-driven**: pause = kill the worker; resume = spawn
  a fresh worker that `resume(thread_id)` from the shared `genesis.db`. IPC surface
  is small (events out; respond/resume in). This aligns with the durability model.
- **Trust/containment:** the worker gives a **kill switch + resource limits** and
  isolates crashes/hangs/leaks/global-state mutation from the app + UI. Workflows
  are still internal + CI-validated + pinned; the worker is defense-in-depth, not a
  security sandbox against malice.
- **Alternatives:** in-process (rejected — no crash/hang isolation, containment
  overstated); per-workflow venv subprocess (deferred — only needed if divergent
  genesis-core majors are ever allowed; see ADR-019 escape hatch).
- **Consequences:** run lifecycle (Phase 5) orchestrates workers over IPC; the
  loader (Phase 3) enforces the genesis-core major-compat gate before spawning.
  Honest containment: in-process code (the app) is protected *because* execution
  is out-of-process; a worker crash fails the run, never the app.

## ADR-013 (Q11) — solutions-copilot retired; Genesis owns its config UI
- **Decision:** Genesis fully replaces solutions-copilot and ships its own config UI (GitLab token, MCP secrets, environments), reusing the *concepts* (SecretProvider, credential-free env registry, GitLab client) as fresh implementations.

## ADR-014 (Q12) — Authoring: scaffolder + test harness + agent-assisted + steering; open contribution
- **Decision:** A `create-workflow` scaffolder (reliability trio pre-wired), a local test harness, an agent-assisted authoring workflow, and authoring **steering** in the library; any Solutions engineer can contribute.
- **Rationale:** Lower the cost of authoring Python workflows; make doing-it-right the default path.

## ADR-015 (Q13) — Build the complete app + ERD first, then migrate skills one by one
- **Decision:** Phases 1–6 = complete application + ERD reference (Studio interim). Phase 7 = custom workbench. Phase 8 = ongoing skill→workflow migration.

## ADR-016 (Q14) — Name = Genesis
- **Decision:** Platform `genesis`; library `genesis-workflows`; SDK `kiro-agent-sdk`.
- **Rationale:** Origination of Appian solutions / start of the SDLC; layers cleanly above Kiro/Atlas/Jarvis.

---

## Technical ADRs (foundational)

## ADR-017 — Python 3.11+ across platform + workflows
LangGraph + `kiro-agent-sdk` are Python; one language for engine, nodes, workflows.

## ADR-018 — Blackboard handoff over inline data
Cross-agent/step data moves via files in the run's blackboard folder, referenced
by path in state. (Directly fixes the ERD POC's truncation/parse failures.)

## ADR-019 (revised) — `genesis-core` shared package + semver major-compat gate
- **Decision:** The node factories + validator toolkit + `RunWorkspace` + base
  state + `PlatformContext` are published as **`genesis-core`**, depended on by
  both the platform and every workflow (clean dependency direction; avoids drift;
  enables laptop authoring/testing without the full app).
- **Version policy:** `genesis-core` follows **semver**; **additive-only within a
  major** (API-stability contract). The platform pins an exact `genesis-core`; the
  library CI tests against that major.
- **Hard major-compat gate:** at runtime there is exactly one `genesis_core` (all
  workflows + the platform share it), so this is a **version-skew**, not an
  unsolvable coexistence, problem. The installed library ref declares the
  `genesis_core` **major** it targets; the loader (Phase 3) **refuses to load** any
  workflow/library ref whose major ≠ the platform's, with a clear message.
  Detection alone is insufficient — refuse-to-load turns skew into a safe failure.
- **Escape hatch (deferred):** if divergent `genesis-core` majors across workflows
  are ever required *simultaneously* (the true diamond), the only answer is
  per-workflow venv subprocess isolation. Not built now; documented as future.
- **Consequences:** lockfile records the `genesis-core` version/major; the loader
  gates on it before spawning a worker (ADR-012).

## ADR-020 — No global Kiro mutation
Genesis never installs global Kiro agents or writes a global `mcp.json`; all Kiro
interaction is per-node ACP sessions with injected MCP. (Consequence of ADR-004.)

## ADR-021 — `auto_approve` default posture for HITL- **Decision:** `META.auto_approve = true` by default — validated steps auto-advance; a run pauses **only** at three sanctioned classes: (a) author approval gates (`hitl_points`), (b) escalations (retry exhaustion), (c) pre-mutation (before write/deploy — **required**).
- **Context:** "keep gates rare" as advice is not enough; authors accidentally create approver fatigue (solutions-copilot doc-19 warning).
- **Alternatives:** confirm-every-step (fatigue); no default (inconsistent).
- **Rationale:** Make the safe posture the *system default*, enforced by the HITL lint (Phase 2), not author discipline.
- **Consequences:** Gates outside (a)/(b)/(c) fail CI; `pre_mutation` gates are mandatory before mutating MCP usage; `auto_approve=false` needs a documented reason.

## ADR-022 — Dedicated, configurable artifacts root + retention
- **Decision:** Bulk run artifacts live in a **dedicated, user-configurable artifacts root** (default `~/Genesis/runs/`, override via `GENESIS_ARTIFACTS_DIR`/config), **separate from `~/.genesis/`** (which keeps only small stable state: config, secrets, checkpoint DB, lockfile, library). Layout `<root>/<workflow_id>/<run_id>/`. Each run record stores its **absolute** `artifacts_dir`.
- **Context:** Per-run artifacts grow unbounded; bundling them in the app dir bloats it, risks filling the home partition, and complicates backup/relocation.
- **Alternatives:** keep under `~/.genesis/runs/` (rejected — mixes small state with unbounded data); no retention (unbounded growth).
- **Rationale:** Separate concerns; let users place bulk data on a big/external disk; enable safe pruning.
- **Consequences / rules:**
  - **Retention only prunes terminal runs** (done/failed/cancelled) — never running/paused/awaiting (state references those paths; resume would break).
  - Configurable policy: keep-last-N per workflow and/or delete-after-X-days; `intermediate` artifacts prunable sooner than `final` (roles in `META.artifacts`).
  - Disk usage tracked per run + root (soft cap + warning); manual purge from the workbench.
  - Relocation-safe via absolute `artifacts_dir` per run.

## ADR-023 — FastAPI backend embedding LangGraph; Studio is a dev harness only
- **Decision:** The Genesis local backend is a **FastAPI app** that embeds
  LangGraph as a **library** (compile/run graphs against the SQLite checkpointer)
  and exposes all run/stream/HITL/catalog/config APIs. Genesis is **not** built on
  a LangGraph Server. **LangGraph Studio** is used only as an interim
  developer/debug harness via `langgraph dev` pointed at the shared `genesis.db`.
- **Context:** Genesis is far more than a graph server — it has catalog, install/
  lockfile, config/secrets, environments, artifacts/retention, health. LangGraph
  Server is built to *serve graphs* and is opinionated; it can't host those concerns.
- **Alternatives:** LangGraph Server as the backend (rejected — can't own the
  non-graph concerns; too opinionated); no Studio at all (lose free visualization during M6).
- **Rationale:** FastAPI owns the app; LangGraph is a library dependency; Studio
  is a cheap debugging convenience we get because we're on LangGraph — not an
  architectural dependency. Phase 7's custom UI supersedes Studio.
- **Consequences:** We implement run/stream/HITL endpoints ourselves (already
  planned in Phase 5). Studio attaches via `langgraph dev` sharing the checkpointer.

> Naming note: the shared primitives package (ADR-019) is **`genesis-core`**
> (Python `genesis_core`), renamed from the earlier working name `genesis-common`.

---

## ADR-024 — Async-first engine (`AsyncSqliteSaver` + `aiosqlite`); Python 3.13 pin
- **Decision:** Genesis executes graphs via the LangGraph **async API**
  (`ainvoke`/`astream`) with the **`AsyncSqliteSaver`** checkpointer (dependency:
  **`aiosqlite`**). The subprocess worker (ADR-012) is an async entrypoint.
- **Context (spike, 2026-07-08):** `kiro_node` is async (`kiro-agent-sdk.collect()`
  is a coroutine). The Phase-1 spike proved (i) sync `invoke()` **cannot** run an
  async node (`TypeError: No synchronous function provided`), and (ii) the sync
  `SqliteSaver` raises `NotImplementedError` under async execution. So a
  consistent async execution path + async checkpointer is required, not optional.
- **Version pin:** **Python 3.13** (langgraph 1.2.8 verified on 3.13 and 3.14;
  3.13 chosen for full wheel-ecosystem support — FastAPI/uvicorn/native deps).
  Refines the "3.11+" placeholder in ADR-017.
- **Alternatives:** wrap `collect()` in `asyncio.run()` inside a sync node +
  sync saver (rejected — blocks the loop, fights LangGraph's async streaming,
  loses concurrency for `Send` fan-out).
- **Consequences:** `runtime/checkpoint.py` builds `AsyncSqliteSaver`;
  `runtime/engine.py` exposes `async run()/resume()`; add `aiosqlite` to deps.

## ADR-025 — Fork = seed a NEW thread (not in-thread time-travel)
- **Decision:** Genesis "fork from a past checkpoint" creates an **independent
  run (new `thread_id`)** by copying the chosen checkpoint's `values` into a new
  thread via `update_state(new_cfg, values, as_node="<producing_node>")`, then
  resuming it. The original run is left untouched.
- **Context (spike):** `update_state()` on a *past* checkpoint of a thread
  **branches within that same thread** (LangGraph time-travel rewinds the head) —
  which does not satisfy the spec's "original intact." The new-thread seeding
  pattern was validated in the spike.
- **Consequences:** `hitl-design.md` Mode 3 fork + Phase 5 `runs/hitl.py` `/fork`
  implement new-thread seeding; the run record links `forked_from={run_id, checkpoint}`.

---

## Open decisions (to resolve early — see tracker §5)
- **OD-1:** Does LCP MCP reliably author Appian objects? (Unblocks write-path/flagship workflows — Phase 8 spike.)
- **OD-2:** Does ACP honor `KIRO_API_KEY` for headless/CI contexts?
- **OD-3:** Session-pooling for many one-shot ACP sessions (perf) — measure first.

---

## ADR-026 — Web workbench stack: React + TypeScript (supersedes the Preact default)

**Status:** Accepted (2026-07-09) · **Context:** Phase 7.

**Decision.** Build the Phase-7 web workbench with **React + TypeScript** (Vite,
Vitest), not Preact as originally written in `specs/phase-07` §4.1.

**Why.** The product destination was clarified as **enterprise-grade** (while
remaining **local, single-user** — Q1/ADR-012/ADR-023 unchanged). React+TS gives a
larger enterprise ecosystem (component/data-grid/auth libraries), a bigger hiring
pool, first-class typing, and a cleaner path if a hosted/multi-user track is ever
opened. Preact remains technically capable but its `compat` shim adds friction with
heavy enterprise React libraries.

**Scope.** Frontend only. The backend stays a local FastAPI app driving
disposable subprocess workers against `~/.genesis/genesis.db`. No change to the
execution model, secrets, or auth posture. Bundle is built with Vite and the
compiled assets are committed so runtime needs no Node; `genesis serve` launches
the app.

**Consequences.** If enterprise **multi-user/hosted** is later pursued, that is a
separate architecture track (auth/RBAC, vault-based secrets, hosted execution) and
must re-open ADR-012/ADR-023 — the framework choice here does not, by itself,
deliver it.


## ADR-027 — Web revamp frontend stack (Tailwind + shadcn/ui + React Router + TanStack Query + React Flow)

**Status:** Accepted (2026-07-10). Extends ADR-026 (React+TS). Governs the Phase-7
web-revamp sub-series (`specs/phase-07-0N-*`).

**Decision.** Rebuild the web workbench on a standard, expandable React stack:
**Vite + React 18 + TypeScript (strict)**; **React Router v6** (data router) for
routing; **TanStack Query v5** for server-state (caching/polling/invalidation) with a
typed **`EventSource`→Query** bridge for live SSE; **Zustand** for client/UI state;
**Tailwind CSS + shadcn/ui** (Radix primitives, source owned in-repo) for the design
system; **React Flow (`@xyflow/react`)** for the workflow graph; **react-hook-form +
zod** for schema-driven forms; **react-markdown + mermaid + shiki** for document
preview; **Recharts** for telemetry; **lucide-react** for icons; **Vitest + RTL +
MSW** and **Playwright** for tests. The interim hand-rolled `web/` (hash router, raw
fetch, `theme.css`) is fully replaced.

**Why.** The interim workbench proved the API contract but is not an enterprise
foundation (no design system, no server-state cache, no route model, no component
library, shallow tests) and cannot absorb the planned features. The chosen libraries
are the boring, widely-adopted, TypeScript-first standards; shadcn/ui gives a bespoke
"Overcut-class" look while keeping component source in-repo (no kit lock-in); React
Flow is the standard for interactive DAG visualization (the run-detail centerpiece);
TanStack Query removes the manual effect/poll code that caused the SSE reconnect bug.

**Scope.** Frontend only. Backend stays a local FastAPI app driving disposable
subprocess workers (ADR-012/023/024). **Local single-user only** — no auth/RBAC/
multi-tenancy (ADR-026 unchanged); the UI may reserve a user-menu slot but must not
implement auth. The production bundle is built with Vite and **committed** to
`web/static/` so runtime needs no Node.

**Consequences.** Larger frontend dependency surface (managed via the frontend CI
job: lint + typecheck + test + build + stale-bundle guard). The revamp is **full-
stack**: the run-detail vision (live Kiro conversation, live graph, document preview,
durable HITL gates) requires backend/core/SDK data-plane work (`specs/phase-07-02`) —
persistent event log, gate-from-checkpoint, ACP conversation streaming, topology and
artifact-content endpoints. If hosted/multi-user is ever pursued, that remains a
separate track re-opening ADR-012/023.
### ADR-027 addendum (2026-07-10) — Overcut visual study

After a first-hand study of the Overcut app (19 screenshots of dashboard/executions/
mcp/skills/agent-roles/workflow-builder/audit screens), the visual direction was made
concrete in `specs/phase-07-03a-visual-language-reference.md`. Genesis **adopts
Overcut's vocabulary** (near-black calm surface, metric cards with oversized display
numerals + date-range/group-by/auto-refresh, master-detail config, category-chip card
catalogs, node-card canvases, status pills/dots, tool chips, grouped sidebar) and
**innovates on top** where Genesis is stronger: the **live run is the hero** (live
node-status graph + timeline), a **per-node Kiro conversation** inspector (vs.
Overcut's single global chat), first-class **HITL controls**, and a **document preview
drawer**. Genesis remains local single-user (no projects/billing/agent-role authoring).
Stack (ADR-027 body) is unchanged; this addendum only fixes the visual language.


### ADR-028 (2026-07-11) — Backend API namespaced under `/api` + SPA history fallback

**Status:** Accepted · **Context:** phase-07-04 bring-up (M7.1).

**Context.** The revamped web app uses a **browser (history) router** (ADR-027), so its
client-side routes are real URL paths: `/runs`, `/catalog`, `/settings`, `/runs/:id`, …
The Phase-5 backend served its REST API at those same root paths (`GET /runs`,
`GET /catalog`, `GET /config/*`, …). This is a direct **path collision**: a browser
request to `/runs` is ambiguous between "the SPA route" and "the API endpoint". It broke
two ways during 07-04 dev: (a) the Vite dev server (`:5173`) has no reason to forward
`/config/*` to the backend (`:8760`), so a relative `fetch` hit the SPA fallback and got
HTML instead of JSON; (b) even with a proxy, proxying `/runs`/`/catalog` would shadow the
client routes and break full-page refreshes on them.

**Decision.**
1. **Namespace the entire backend API under `/api`.** All endpoints move onto a FastAPI
   `APIRouter` included with `prefix="/api"` (`/api/config/*`, `/api/runs/*`,
   `/api/workflows/*`, `/api/catalog`, `/api/home`, `/api/artifacts/*`, incl. the SSE
   streams). `/docs` + `/openapi.json` are unaffected.
2. **SPA history fallback.** A catch-all `GET /{full_path:path}` serves `index.html` for
   any non-`/api`, non-`/assets` path (returning 404 for unknown `api/`/`assets/` paths),
   so browser-router deep links and refreshes resolve to the SPA shell — in production,
   same-origin, no server config needed.
3. **Frontend** talks to `/api` centrally: the typed client prepends the base once; the
   Vite dev proxy forwards a single `/api` → `:8760`. Same-origin preserved (ADR-026).

**Consequences.**
- The **interim served bundle** (`genesis serve` → the committed `web/static/`) calls the
  old root paths and therefore **no longer reaches the API** after this change. This is
  accepted: the interim UI is already superseded and is **retired at the 07-10 cutover**;
  the new app is developed via `npm run dev` + a running `genesis serve` backend. The API
  itself (and `/docs`) is fully functional at `/api`.
- Released in **genesis v0.9.0**. Purely a path move for our own single-user client — no
  external consumers. Regression tests: `test_spa_history_fallback` +
  `/api`-prefixed call-sites across the API test suites.
- This also de-risks the 07-10 cutover: production static-serving already resolves client
  routes via the fallback.

---

### ADR-029 — Two-Tier MCP/CLI Registry (revises ADR-005/020)

**Status:** Accepted (2026-07-11) · **Revises:** ADR-005 (shared registry), ADR-020 (no global mcp.json) · **Amended by ADR-087 (Phase 54, genesis v0.83.0):** a workflow run adds only custom-only servers; a custom entry never replaces a curated one in a run (D32).

**Context:** Genesis resolves MCP servers and CLIs from a single read-only manifest installed from
the `genesis-workflows` library. Users cannot add custom integrations from the app — they must MR
into the shared library. This blocks experimentation and per-user MCP servers (e.g. local dev tools,
team-specific APIs).

**Decision:** Genesis resolves integrations from **two layers**:
- **Curated (Tier-1):** the library's `mcp-registry.json` / `cli-registry.json` — reproducible,
  MR-governed, **read-only in the app**. Preserves ADR-005 for shared workflows.
- **Custom (Tier-2):** a **user-writable** local store (`~/.genesis/mcp-custom.json`,
  `~/.genesis/cli-custom.json`). Editable from the Settings UI via CRUD API.

Resolution merges by name; a custom entry with the same name **overrides** the curated one (with a
visible "overrides curated" flag in the UI). ADR-020 is preserved: Genesis still never writes a
global Kiro `mcp.json` — custom servers are injected per-node via `acp_servers`, exactly like
curated ones.

**Tool allowlist (new):** Each server may declare a `tool_allowlist` (list of tool names). At
runtime, effective trust = `node.tools ∩ server.allowlist` — the server allowlist is a hard cap
a workflow node cannot exceed. This is a safety improvement over the pre-029 model (node-only trust).

**Tool introspection (new):** `genesis-core/mcp/introspect.py` speaks MCP JSON-RPC 2.0 directly
(stdio) to discover tools from a server without Kiro. The upgraded `test_server` uses this for a
real handshake.

**Security:** A custom MCP server is an arbitrary local command run with the user's privileges.
This is acceptable for a local single-user tool but is surfaced in the UI with a warning. Secret
values flow through the existing `SecretProvider` (0600, scope/VAR) — never exposed by any API.

**Consequences:**
- `McpRegistry.from_layers(curated, custom)` replaces `McpRegistry.load()` in the config layer.
- Custom servers appear in cards, health, and per-node injection automatically.
- `missing_secrets()` and `health()` remain scoped to *installed* (workflow-required) servers.
- The `CustomMcpStore`/`CustomCliStore` interface is the seam for a future DB migration (spec 05).
- stdio transport only in v1; HTTP/remote MCP is a documented follow-on.

---

## ADR-030 — Persistence engine: SQLite now, Postgres/pgvector only on an explicit trigger

**Status:** Accepted (2026-07-13) · **Formalizes:** spec `05-p2-persistence-scale-decision.md` ·
**Relates:** ADR-010 (small state + blackboard), ADR-024 (async SQLite saver), ADR-026 (local
single-user posture), ADR-012/023 (embedded engine + subprocess worker).

**Context:** Run lifecycle, the full agent conversation (`run_events`), and LangGraph checkpoints
live in a single local `~/.genesis/genesis.db` (SQLite, WAL). Bulk artifacts are files; config is
JSON files. Spec 01 refactored the repositories onto a `genesis/db/` layer with **DB-agnostic
signatures** + a migration runner. The recurring question — "should we move to Postgres/pgvector?"
— needs an answer anchored in triggers, not vibes.

**Decision:** **Remain on SQLite.** For a local, single-user app this is the correct zero-ops
choice: the access pattern (single writer; append-only `run_events`; reads by `run_id`) is SQLite's
sweet spot and scales to millions of rows. Do **not** adopt Postgres "to be safe" — premature
adoption imposes ops cost with no single-user return. Re-open this decision only when one of the
triggers below fires, and write the adoption ADR **at that point**.

**Triggers (any one re-opens the decision):**
1. **Multi-user / hosted / concurrent writers** — SQLite's single-writer model is the wall. This is
   a whole track (auth/RBAC, secrets vault, hosted execution) that re-opens ADR-012/023/026, not a
   mere DB swap.
2. **Semantic search / RAG over transcripts & runs** — the most probable, lowest-drama trigger.
   `pgvector` is the durable home for embeddings; this is the likeliest reason to adopt Postgres.
3. **Heavy cross-run analytics** beyond the bounded `/home` aggregates (spec 02) — large JSONB
   querying, concurrent dashboards, reporting.

**Migration path (when a trigger fires):** (a) re-home repositories onto SQLAlchemy Core + Alembic
(portability + autogenerate); (b) swap `runtime/checkpoint.py`'s `AsyncSqliteSaver` →
`langgraph-checkpoint-postgres` (isolated behind one factory); (c) one-shot export/import
(runs + run_events) via a `genesis db migrate-to-postgres` command — the append-only shape makes
this straightforward; (d) for trigger 2, add a pgvector `embeddings` table keyed by
`(run_id, node, seq)` + a retrieval API (specced separately as a feature); (e) revisit the secret
store (Keychain/vault) as part of the hosted track.

**Consequences:**
- Repository return values stay **DB-agnostic** (no SQLite-only types leak to callers) so the seam
  spec 01 created remains cheap to cross.
- Estimated effort if trigger 1-sans-search fires: ~2–4 days (Core/Alembic re-home + checkpointer
  swap + data migration + CI Postgres service), low risk if the abstraction held. pgvector search
  and hosted/multi-user are each separate, larger initiatives.
- No code changes result from this ADR today — it records the standing decision and the guardrail.

---

## ADR-031 — Chat is a read-only conversational assistant (never orchestrates)

**Status:** Accepted (Phase 10). **Amended by ADR-089 (Phase 55, genesis v0.84.0):** a run-bound chat mode,
`run_resolve`, reads one escalated run and records proposals that the user confirms; writes only in its sandbox.
**Context:** Genesis gains a **Chat** page — a persistent, multi-turn
Kiro conversation that (1) answers using the `appian-atlas` read MCP and (2) answers about the
platform's own state (runs, failures, progress, workflows, health) via a new read-only
Genesis-introspection MCP server. A free-form chat agent is the same shape that sank the retired
solutions-copilot (LLM-as-orchestrator, ADR-001), so the boundary must be explicit and **enforced**.

**Decision.** Chat is an **assistant / observability co-pilot, not a controller**: it **observes and
answers**, it never drives or mutates anything. LangGraph still owns all *workflow* control flow
(ADR-001 intact); Chat is a parallel **read-only** surface that cannot influence it.

**Hard boundary (enforced, not merely prompted):** no run control (start/pause/resume/cancel/fork/
respond-to-gate), no config/secret/workflow mutation, no fs writes, no terminal, no CLI, no deploy;
tools limited to the Atlas **read** allowlist + the read-only introspection tools.

**Enforcement (defense in depth), priority order:**
1. **Capability restriction** — the ACP session runs with `trust_all_tools=False` and a `trust_tools`
   allowlist of read tools only. *Spike finding (10-01): kiro-cli matches MCP tools by the namespaced
   name `@<server>/<tool>`* — so the allowlist is built as `@appian-atlas/<tool>` + `@genesis/<tool>`.
2. **Permission auto-deny** — the SDK runs with the new `permission_mode="auto_deny"` (10-01), so any
   non-trusted tool the agent attempts (which triggers `session/request_permission`) is denied, not
   auto-approved (the default). Validated live against kiro-cli 2.12.1.
3. **No fs-write capability** — `allow_fs_write=False` refuses `fs/write_text_file` and advertises
   `clientCapabilities.fs.writeTextFile=false`.
4. **Read-only data source** — the introspection server opens `genesis.db` with a read-only
   connection (`file:…?mode=ro`) and exposes only SELECT-backed tools; secret-looking values redacted.
5. **Steering** — a chat persona reiterating the read-only contract (secondary reinforcement only).

**Execution model.** Chat runs **in-process** (an async `ChatManager` holding one persistent
`KiroACPClient` per live session). ADR-012's subprocess isolation exists to keep *workflow Python*
out of the app process; Chat executes no workflow code, and the agent is already isolated as the
kiro-cli subprocess the SDK spawns. A bespoke chat "worker" would add complexity with no isolation
benefit.

**Persistence.** Sessions + transcripts persist in `genesis.db` (migration m0002: `chat_sessions` +
`chat_messages`, FK cascade on delete). Kiro conversation state lives in the (ephemeral) kiro-cli
subprocess; on a cold client (app restart / idle-reap) a bounded transcript **preamble** is replayed
to recover context (best-effort). Single-user/local (ADR-026); Atlas-only MCP for v1.

**Consequences.** If Chat is ever given a mutating action, this ADR must be revisited — that would
re-open the copilot-orchestrator failure mode ADR-001 exists to prevent. Live-verified end to end
(real kiro-cli): Genesis questions answered via introspection tools; a "cancel the run" request was
refused.

---

## ADR-032 — Credit usage is REAL metered data from Kiro ACP (not estimated)

**Status:** Accepted (Phase 11). **Context:** Genesis needs to show users how many credits an agent
invocation and a whole run consume (and each chat message). The initial assumption — from ACP/Kiro
docs and GitHub issues (ACP "end-turn token usage" RFD has no stable shape; Kiro#8524 "export
per-session credits" is an open request; dashboard shows only a monthly cumulative) — was that
per-turn credits were **not** programmatically available, implying Genesis would have to *estimate*.

**Spike (decisive).** A raw JSON-RPC ACP spike against **kiro-cli 2.12.1** disproved that: Kiro emits
a custom notification **`_kiro.dev/metadata`**, and the final one of each turn carries
`meteringUsage: [{value, unit: "credit", unitPlural: "credits"}]` plus `contextUsagePercentage` and
`turnDurationMs`. Verified **per-turn, not cumulative** (two turns in one persistent session reported
0.184 then 0.113 credits independently).

**Decision.** Surface **real, metered per-turn credits**; there is **no estimation/pricing engine**
(the draft's `CreditModel`/`credit-pricing.json` were dropped). The SDK captures the metered value
into `ResultMessage.usage`/`TurnResult.usage`; genesis-core writes it to node telemetry + the
`_run` aggregate + the `agent.result` event; genesis aggregates it from `run_events`
(`aggregate_credits` via `json_extract`) + folds per-node (`fold_steps`); chat persists it on the
assistant message (`m0003`). Every figure carries a **`provenance`** — `metered` (real), or
`unavailable`/`partial` when an older kiro-cli omits metering — so the UI shows honest "n/a" gaps and
never a fabricated number.

**Alternatives considered.** (a) Estimate from tokens/tool-calls via a configurable pricing model —
rejected as unnecessary and less honest once real data was found; kept only as a mental fallback if a
future kiro-cli drops metering. (b) A new credits table — rejected (ADR-030: derive from
`run_events`; chat needs only one additive column).

**Consequences.** Credits are exact to what Kiro bills, at zero estimation risk. The capture is
tolerant (matches `_kiro.dev/metadata`, sums `unit=="credit"`) and degrades to `unavailable` rather
than crashing if the shape changes across kiro-cli versions — pinned by an SDK fixture test. Reducer
hardened so a `None` (unavailable) turn never clobbers an accumulated credit total. Shipped:
kiro-agent-sdk v0.4.0, genesis-core v0.8.0, genesis v0.20.0.


## ADR-033 — The Chat copilot may operate runs (human-confirmed, run-management layer only), never owns control flow

**Status:** **Accepted** (Phase 13 — SHIPPED, 13-01..13-06; genesis v0.24.0 + kiro-agent-sdk v0.5.0).
**Amended by ADR-089 (Phase 55, genesis v0.84.0):** new human-confirmed run actions (fix then accept, rerun with
instructions, restart from a step), confirmed from a Resolve card or the manual menu; no agent answers a gate.
**Context:** Phase 10 made Chat strictly read-only
(ADR-031). Users want a **copilot** that starts workflows from chat and supervises them (sensing HITL
gates, relaying decisions). This appears to collide with **ADR-001** (LangGraph owns control flow;
agents never orchestrate) and **ADR-031** (chat is read-only).

**Decision.** Distinguish two layers. **Workflow control flow** (which node runs next, gates, retries,
loops) stays owned by **LangGraph** (ADR-001, unchanged). **Run management** (start a run, read its
status, answer its gates, cancel) is the **operator layer** — what a human already does in the Runs UI.
The chat copilot becomes a **second operator client** at that layer, via a write-capable **Genesis
Control MCP server** that *proxies the existing `RunManager` API* (it adds no run logic; `RunManager`
stays the single source of truth). Constraints:
1. **Run-management layer only** — start / read status / read + answer gates / cancel. The copilot never
   alters graph edges, node order, retries, or gate placement; it cannot bypass or auto-approve a
   workflow's own HITL gate — it only **relays** the human's decision to it.
2. **Every mutation is human-confirmed** — `start_run` via the schema-driven launch dialog; `respond_to_gate`
   / `cancel_run` via a per-call confirm card. This uses ACP's native `session/request_permission`: mutating
   control tools are left **untrusted**, so each call prompts; a new SDK `permission_mode="ask"` bridge
   routes the prompt to the chat UI (fail-closed on timeout). No dependence on MCP elicitation.
3. **No config / secrets / registry / workflow-definition / deploy access** — the control tool set excludes
   all of these (ADR-029 authority-by-tool-set).
4. **Auditable** — every agent-initiated action is logged with its confirming user decision.
5. **Read-only default** — a session is read-only until the user launches/toggles copilot; a global
   kill-switch reverts everything to read-only.

**Alternatives considered.** (a) Let the chat agent be the orchestrator (drive workflow steps itself) —
rejected: violates ADR-001, discards LangGraph's durability/checkpointing, and is the exact
solutions-copilot anti-pattern Genesis exists to replace. (b) UI-mediated pending-action confirmation
(mutating tool returns "pending", the UI confirms, a release endpoint executes) — kept as the **fallback**
if the 13-01 spike shows kiro-cli does not fire `request_permission` for untrusted MCP tools. (c) MCP
elicitation for confirmation — rejected (kiro-cli client support unconfirmed; the ACP permission
mechanism already exists).

**Consequences.** ADR-031 is **refined** (chat is read-write at the run-management layer, human-gated),
ADR-001 is **preserved** (agent ≠ workflow engine — it calls the same durable API a human clicks). The
copilot is a *supervised operator*, not an autonomous agent. Matches the industry-standard "agents
orchestrate; a durable engine executes" pattern. Planned: kiro-agent-sdk (permission bridge) → genesis
(control server + copilot mode + supervision bridge + web).

**As-built (SHIPPED).** All six sub-phases delivered: 13-01 SDK `permission_mode="ask"` + `on_permission`
bridge (kiro-agent-sdk v0.5.0, spike-confirmed); 13-02 Genesis Control MCP server (thin proxy over
`/api`, run-management tools only); 13-03 copilot chat mode + run↔session link (`m0004`) + the
permission→chat bridge; 13-04 `ChatRunSupervisor` (gate/terminal → durable notifications `m0005` +
per-session SSE + system nudge, level-triggered reconcile + SLA); 13-05 the slash-launch/HITL web UI;
13-06 the safety/audit hardening — global kill-switch + per-session concurrency/rate limits + workflow
allow/deny (enforced app-side, gated on the control token; browser Runs-UI unaffected), the
`copilot_actions` audit trail (`m0006`, proposal→confirmation→outcome), and the structural guarantee
that `pre_mutation`/any gate is never auto-approved (the copilot only relays via the always-confirmed,
never-trusted `respond_to_gate`). The R1 fallback (UI-mediated pending-action confirmation) was NOT
needed — the spike confirmed kiro-cli fires `request_permission` for untrusted MCP tools. Live
acceptance against real kiro-cli remains a manual step (can't be driven headlessly).


---

## ADR-034 — Skills are first-class "standalone activities", chat-invoked and filesystem-provisioned (Phase 14)

**Status:** Accepted — SHIPPED (Phase 14, 14-01..14-05: kiro-agent-sdk v0.6.0 + genesis-workflows v0.6.0 +
genesis v0.26.1). **Context:** Genesis has one unit of packaged capability today — the
**workflow** (a LangGraph graph with stages, gates, reliability). But many valuable tasks are **single, standalone
activities** with no backend orchestration: "produce this document in our house format", "build a checklist for X",
"answer using the GAM (Government Acquisition Management) body of knowledge + templates". Forcing those into a
LangGraph workflow is overkill. Kiro natively supports **Agent Skills** (https://kiro.dev/docs/skills/, the open
[Agent Skills standard](https://agentskills.io)): portable `SKILL.md` instruction packages (+ optional
`scripts/`/`references/`/`assets/`) that the agent activates on demand. A spike (2026-07-16,
`spike/2026-07-16-kiro-skills-in-acp-and-chat.md`) confirmed skills load + activate over **ACP** — the exact channel
Genesis Chat uses.

**Decision.** Introduce **Skills** as a **second first-class capability concept** alongside Workflows, and surface
them **in Chat**:
1. **Two concepts, clear boundary.** A **Workflow** = an activity that needs *stages / a backend process* (e.g.
   code-review: pull the JIRA ticket → fetch environment data → review) — owned by LangGraph (ADR-001). A **Skill** =
   a *standalone activity* with no stages and no orchestration (e.g. draft a document from a template, apply a body of
   knowledge) — owned by the **Kiro agent**, driven by its `SKILL.md`. Skills never start runs; workflows never live
   in `.kiro/skills/`.
2. **Filesystem-provisioned, not wire-injected.** Unlike MCP servers (pushed over ACP `session/new.mcpServers`),
   skills are **discovered from disk**. Genesis provisions them into a **managed Kiro workspace at
   `~/.genesis/.kiro/skills/`** — which is exactly the Chat session's `cwd` (`state_dir`), so kiro-cli auto-discovers
   them (workspace scope). Genesis does **not** set `KIRO_HOME` (that would hide the user's personal `~/.kiro`
   agents/sessions/settings). The user's own global `~/.kiro/skills/` remain active too; workspace wins on name
   conflict (Kiro's rule).
3. **Two acquisition paths.** (a) **Install from the library** — `genesis-workflows` gains a `skills/` folder + a
   skills registry, and Genesis pulls + installs a selected skill into the managed workspace (mirrors the workflow
   install/lockfile path). (b) **Author in-flight** — the user creates a skill in the app (name + description +
   `SKILL.md` body, plus optional `scripts/`/`references/`/`assets/` uploads); it is written into the managed
   workspace and is immediately usable.
4. **Chat is the invocation surface (priority 1).** In Chat, a skill activates **automatically** when the request
   matches its `description`, and can be invoked **explicitly** via the `/` command palette (which today lists
   workflows — it becomes a unified command menu that also lists installed skills). Both paths are spike-proven over
   ACP.
5. **Catalog gets Workflows | Skills sub-tabs.** The Catalog page splits into two standard sub-tabs; Skills lists
   installed + library skills with install/remove and a **"New skill"** authoring entry.
6. **Safety + a scoped output sandbox.** Skills are *instruction/context* packages — they carry no inherent
   authority; any tool a skill asks the agent to use is still gated by the session's trust/permission model
   (ADR-031/033). A skill **may produce documents**, but writes are confined to a **per-session skill-output
   sandbox** at `~/.genesis/skill-output/<session_id>/` (never the runs folder, never arbitrary paths), enabled by a
   small additive **kiro-agent-sdk `fs_write_root`** option: chat runs with `allow_fs_write=True` **only** against
   that sandbox root — any `fs/write_text_file` outside it is rejected by the SDK. So chat still cannot write config,
   secrets, the registry, workflow definitions, or anywhere else on disk. **Executing bundled `scripts/` remains
   deferred** (a separate future fs/exec-policy decision); authored/imported skills are validated (`SKILL.md` schema,
   name rules, size caps) and imported `scripts/` are treated as untrusted. Session skill-outputs are surfaced
   (list/preview/download) reusing the Documents renderers.

**Alternatives considered.** (a) Model every standalone activity as a trivial one-node workflow — rejected: heavy,
and it wouldn't leverage Kiro's native progressive-disclosure skill activation. (b) Inject skill text as steering —
rejected: steering is always-on (context bloat) and not portable/sharable; skills load on-demand and follow an open
standard. (c) Wire skills over ACP like MCP — impossible: ACP defines no skills channel; skills are filesystem-based
(confirmed by spike + kiro-cli).

**Consequences.** Genesis becomes a two-concept platform — **Workflows (orchestrated) + Skills (standalone)** — both
discoverable in the Catalog and usable from Chat. Preserves ADR-001 (skills don't orchestrate; LangGraph still owns
workflow control flow), refines ADR-031/033 (Chat/copilot gains a new *instruction* capability, still no unsanctioned
mutation). New surface area: a managed skills workspace, a `genesis-workflows` skills library, a skills
install/author backend + API, Catalog sub-tabs, and the chat command palette. Delivered per the Phase 14 sub-phase
specs; this ADR flips to Accepted when Phase 14 ships.


---

## ADR-035 — Run input file attachments (bounded, sanitized, provisioned into the blackboard) (Phase 15)

**Status:** Accepted (Phase 15, sub-phase 15-01).

**Context.** The design-doc workflow (Phase 15) accepts an optional **mockup** the agent reads to
extract i18n strings. Workflow inputs are JSON (validated against `META.inputs_schema`), but a mockup
is a *file*. We need a way to attach a file at launch without Google Workspace, without letting a
workflow read arbitrary host paths, and without changing the subprocess-worker isolation model
(ADR-012).

**Decision.** A workflow input property may declare **`format: "file"`**. Such inputs are provisioned
at launch, not passed inline:
1. **New multipart endpoint `POST /api/runs/upload`** (browser launch only — no copilot control token;
   the JSON `POST /api/runs` is unchanged for tokened/copilot starts). Body = a JSON `payload` part
   (`{workflow_id, inputs, environment}`) + file parts keyed by the input property name.
2. **`RunManager.start(..., files=…)`** writes each uploaded file into the new run's **blackboard**
   under `uploads/<sanitized-filename>` **before** the graph starts, then rewrites the matching input
   to the **blackboard-relative path** (`uploads/<name>`). Schema validation runs *after* the rewrite,
   so the input validates as the string path it becomes.
3. **Guards:** size cap (10 MB), extension allowlist (`.txt .md .html .htm .csv .png .jpg .jpeg`),
   filename sanitization (basename only, no path traversal), and target check (the field must be a
   declared `format:"file"` property) — violations raise `FileUploadError` → HTTP 400 at launch.
4. **The worker just reads a file already in its own workspace** — no new host-path access, ADR-012
   isolation intact. Uploaded files are **read-only inputs, never executed** (mirrors the Phase-14
   skill `scripts/` "stored, not run" posture).
5. **Web:** the schema-driven launch form (07-05) renders a `FileDropList` control for `format:"file"`
   inputs and submits via multipart when a file is attached (reusing the Phase-14 upload plumbing).

**Alternatives considered.** (a) Base64-inline the file in the JSON inputs — rejected: bloats state,
violates the "no bulk in state" rule (ADR-010/018), and breaks the editable-state model. (b) A generic
"upload to a temp dir, pass the host path" — rejected: leaks host paths into workflow inputs and
widens the worker's file access. (c) Keep Google Workspace ingestion — rejected per the Phase-15
decision (no Google dependency).

**Consequences.** Runs gain a bounded, auditable file-attachment channel that lands in the blackboard
like any other artifact. Preserves ADR-012 (worker isolation) and ADR-010/018 (bulk → blackboard,
never inline). Enables the Phase-15 mockup → i18n branch (15-05) and any future workflow that needs a
document at launch. Delivered in 15-01 (genesis backend + launch-form control + tests).

---

## ADR-036 — Internalized Appian Knowledge Base (Genesis owns the parser + KB, fed by the single dev-tagged environment) (Phase 16)

**Status:** Accepted (Phase 16) — implemented: the code-free KB (`KbStore` / m0007, 16-02) + the deterministic
`sync-application` baseline (16-03) + the Applications surface (16-04); the external-Atlas cutover completes in 16-05.

**Context.** Today Genesis reaches an **external** knowledge base for Appian application intelligence:
the **Atlas** MCP (a GitLab-served, pre-parsed KB produced by a standalone daily pipeline — Appian API
→ `sync_packages.py` → the Atlas parser → a GitLab KB repo → an MCP that reads GitLab over the API) and
**Jarvis** (an in-Appian KB queried live). The external chain has four moving parts, a **daily**
freshness ceiling (Atlas parses once/day), and a network round-trip for every query; it is also not
shaped for Genesis's needs (it stores object source code, has no cross-app query surface tuned to
Genesis, and lives outside Genesis's own SQLite data plane). Genesis is evolving into an agentic Appian
development environment, and the KB is its foundation.

**Decision.** Genesis **owns** the Appian KB. Phase 16 internalizes the whole loop:
1. A **Genesis-native parser** (`genesis-appian-parser`, a new pinned repo) — the Atlas parser's
   front-half (unzip → type-detect → 15 object parsers → UUID/URN reference resolution → dependency
   graph → entry-point bundles → content diff-hash) ported into a Genesis-owned, stdlib-only package
   that emits an **in-memory structured result**, not files.
2. A **local KB in `genesis.db`** (migration m0007, `kb_*` tables) — cross-app queryable.
3. An **`Applications` container model + page** — the user selects apps from the **dev-tagged
   environment** and adds the ones a team works on, on demand. The Environments registry may hold
   **many** environments; a single **`is_dev` toggle** (single-select — at most one env tagged dev)
   designates the Appian environment Phase 16 authenticates against, and that env supplies the URL +
   credentials for **all** Phase-16 connectivity (REST export, Dev MCP, DevOps MCP, changed-objects API).
   See 16-08 §2.0.
4. A **`sync-application` LangGraph workflow** that **exports the package via the Appian Deployment
   REST API deterministically** (a program node, no agent, no credits — ADR-001), parses it, and
   applies it to the KB. Run-tracked, retryable, error-surfacing.
5. A read-only **`genesis-kb` MCP server** (the internal counterpart of the Atlas MCP) that serves the
   KB to agents, with **chat / erd-generation / design-doc cut over** from the external `appian-atlas`.
The native Appian **Dev MCP** (read-only here) and **DevOps/Deployment MCP** (export) become curated,
first-class environment connectors.

**Alternatives considered.** (a) Keep calling the external Atlas MCP — rejected: external moving parts,
daily-freshness ceiling, network round-trip, not Genesis-shaped. (b) Adopt Jarvis's in-Appian KB —
rejected: no release history and couples the KB store to Appian. (c) A separate `kb.db` file — rejected
in favor of `genesis.db` (one `Database` + migration runner; ADR-030 alignment; `kb_*` namespaced +
table-scoped rebuild). (d) An agent-driven export (DevOps MCP tool calls inside the sync) — rejected
for the pipeline: exporting is a mechanical deterministic sequence; an LLM turn burns credits and is
non-deterministic (ADR-001). The DevOps MCP is still **registered** for interactive/agent use.

**Consequences.** Genesis gains direct local KB access (no GitLab round-trip), on-demand + delta
freshness under its control, and a KB tuned to its needs (code-free, temporal, cross-app) — matching
the local single-user, one-environment, own-data-plane posture (ADR-023/026/030). External Atlas/Jarvis
are **retired as the KB source** (Atlas remains the design inspiration + the interim source until the
16-05 cutover). Requires a properly configured environment (External Deployments enabled, a
service-account API key, the Dev MCP plug-in, and the new changed-objects API for delta) — accepted as
a Genesis operating prerequisite. Preserves ADR-001 (sync is a deterministic workflow, not an
orchestrating agent). Pairs with **ADR-037** (code-free temporal KB). Read/deploy authoring stays out
of scope this phase (Dev MCP used read-only).

---

## ADR-037 — Code-free temporal KB + live code via the Dev MCP (Phase 16)

**Status:** Accepted (Phase 16) — implemented: the code-free temporal `kb_*` SCD-2 store (16-02) + the baseline sync
(16-03); live code via the Dev MCP wires in 16-05; the version-comparison tools stay 16-06 backlog (gated on Dev-MCP
AP-62096, 26.8 GA).

**Context.** An Appian application has 4,000–6,000+ objects across many releases. Storing every
object's SAIL source across every version (as Atlas does) is heavy and redundant when the environment
already retains object versions — and the connected environment is the source of truth for code. We
want a **lightweight but intelligent** KB and always-accurate code.

**Decision.** The KB stores **only** metadata / structure / dependency graph / bundles — **never**
object source code. The parser still reads SAIL to extract dependency references and descriptions, but
the SAIL string is **never persisted**. All code — **current and historical** — is fetched **live**
from the connected environment through the **Appian Dev MCP** (version-parameterized:
`get_object_code(object_uuid, version?)`). Object history is a **temporal (SCD-2) model** in `genesis.db`
(`kb_objects`/`kb_dependencies` rows carry `valid_from_sync`/`valid_to_sync`; a change closes the old
row and opens a new one), so any point in time is reconstructable. **Releases are user-tagged in
Genesis** ("Mark released → v1.0") and recorded in `kb_releases` as a named pointer to a sync
(`sync_id`) plus an `env_version_ref` — the handle the Dev MCP uses to fetch code at that release.
Bundles are recomputed in full per sync (global BFS is seconds at 6k objects) and snapshotted per
release. Deletions (from the delta API) close SCD-2 rows. `kb_*` is namespaced and pruned/rebuilt
**table-scoped** (never touching runs/chat tables).

**Alternatives considered.** (a) Store code + history in the KB (Atlas's model) — rejected: redundant
with the environment, heavy, and the env is the source of truth. (b) Store code deltas only for history
— rejected: unnecessary once the Dev MCP exposes versioned reads (planned + imminent). (c) Per-version
full snapshots of the metadata graph — rejected in favor of continuous SCD-2 validity ranges (any point
reconstructable, far less storage). (d) A separate `kb.db` — see ADR-036 (folded into `genesis.db`).

**Consequences.** The KB stays lightweight (~5–8 MB/app, ~50–150 MB for ~10 apps × ~10 releases; well
within SQLite) and always-fresh for code. Code reads couple to environment availability / latency /
auth — accepted as a known mechanism; `genesis-kb` degrades honestly ("code unavailable", never
fabricated). **Point-in-time code** depends on the Dev MCP's version support (planned + imminent);
metadata history + current code do not depend on it, so phases 16-01…16-05 are unblocked and only
16-06's historical-code view waits on it. Refines ADR-030 (SQLite `kb_*` tables; semantic/RAG search
over parsed content would be a future pgvector trigger + its own ADR) and ADR-010/018 (the export zip +
parser intermediate live in the run blackboard; only compact metadata reaches `kb_*`, only pointers
reach LangGraph state). Pairs with ADR-036.

---

## ADR-038 — Managed native Appian MCP servers (vendored, versioned, replaceable via manual drop-in, not forked) (Phase 16)

**Status:** Accepted (Phase 16, sub-phase 16-08) — SHIPPED: the managed-native installer + `McpRegistry`
managed-reference resolution + the `appian-dev`/`appian-devops` registry entries (genesis-core v0.9.1 + genesis
v0.31.1 + genesis-workflows v0.8.4).

**Context.** Genesis internalizes the Appian *knowledge base* (ADR-036/037) but must still make *environment* calls —
read live object SAIL, evaluate SAIL, query SQL, read env info, list applications, and export packages. Per the Phase-16
scope decision (2026-08-04), these go through the **out-of-the-box Appian Dev MCP (`lcp-mcp-server`)** and **DevOps MCP
(`appian-deployment-mcp`)**, retiring Atlas/Jarvis as services. Both are local `uv`-managed Python MCP servers (the Dev
MCP bundles vendored `lib/`+`sdk/` packages and pulls playwright; the DevOps MCP is a PyPI-only, `uv.lock`-ed package).
They are third-party artifacts Appian releases on its own cadence, so Genesis must run them **and** be able to **take a
newer Appian release and apply it** — without diverging from upstream.

**Decision.** Treat the native MCP servers as **managed, versioned, opaque, replaceable artifacts** — a third MCP tier
beside curated (ADR-005/029) and user-custom:
1. **Install** each into `~/.genesis/mcp-servers/<id>/versions/<version>/` (unpacked bundle + a per-server `.venv` from
   `uv sync`); a lockfile records `{active_version, versions:[{version,source,sha256,installed_at,entry}]}`; the
   previous version is retained for **rollback**.
2. **Launch** from the per-server venv (`.venv/bin/appian-deployment`; `.venv/bin/python -m lcp_mcp_server`) — so `uv` is
   only needed at install time — with env `${VAR}` resolved via the existing SecretProvider → EnvironmentRegistry →
   os.environ chain (Dev MCP Basic auth as the headless default; browser/SSO is an opt-in manual step).
3. **Register** as a **managed reference**: a curated `mcp-registry.json` entry supplies identity + a **read-only
   `tool_allowlist`** (governance preserved; write/deploy excluded, Section E), but the launch spec is resolved at
   runtime from the active install (`McpRegistry.acp_servers` → `NativeMcpInstaller.active_launch_spec`). Updating the
   binary needs **no registry edit**.
4. **Updates = manual drop-in (2026-08-05 decision), no auto-fetch source.** New Dev/DevOps MCP releases are integrated
   by the operator placing a new bundle and re-installing it (`install(id, bundle_path)`); Genesis versions it, records
   the sha256, atomic-switches `current`, and keeps the prior version for `rollback`. (The earlier auto-fetch idea — Dev
   from the connected-site `lcp-mcp-bundle` servlet, DevOps from a configured mirror — was dropped by the user.)
5. **Never modify the bundle source** — modification would break updatability. All Genesis glue (launch spec, env,
   allowlist, lockfile) lives outside the bundle.

**Alternatives considered.** (a) Fork the servers into Genesis — rejected: forking forfeits upstream updates (the exact
thing the user requires). (b) Static curated `mcp-registry.json` image lines — rejected: these are local, per-machine,
version-varying installs, not fixed images (the old `lcp` `<lcp-image>` placeholder was never a real image). (c) Docker
images — rejected: the official bundles are `uv`-run local Python, not containers; adding Docker adds a heavy prereq.
(d) `pip install` from an index — rejected: the Dev MCP ships vendored editable path deps (`lib/`/`sdk/`) and is
distributed as a site-served bundle, not a PyPI package.

**Consequences.** Genesis runs the official Dev/DevOps MCP unmodified and can apply Appian's updates by **manual drop-in**
(the operator installs a new bundle → Genesis versions it + swaps `current`; prior kept for rollback), versioned and
reversible; there is **no auto-fetch update source**. New prerequisite: **`uv`** on PATH at
install time (run time uses the created venv); the Dev MCP install is sizeable and needs Python 3.13 (matches ADR-024);
playwright/browser auth stays an opt-in manual step for SSO-only sites. Read-only posture preserved via the allowlist
cap (ADR-029); write/deploy remain out of scope (Section E) until a later phase gates them behind `pre_mutation`
(ADR-021/033). Pairs with ADR-036/037 (KB internalized; environment access via these managed native MCPs).

---

## ADR-039 — Business understanding is an agent-synthesized, evidence-grounded artifact (the Business Application Map) (Phase 17)

**Status:** **Accepted** — SHIPPED (Phase 17 COMPLETE 2026-08-07: genesis v0.35.0 [m0008 + evidence pack + API] → v0.36.0–v0.38.0 [web view] → v0.39.0 [17-06 hardening] + genesis-workflows v0.9.0 [`generate-business-map`] → v0.9.1 [coverage floor 0.6 → 0.3]; live-accepted against the 2,763-object AS GSS app; as-built `progress/phase-17-business-application-map.md`). Originally Proposed (Phase 17) — spec only (`specs/phase-17-business-application-map.md` + `business-model-contract.md` +
sub-phases 17-01..17-06). Mirrored in `bible/04`.

**Context.** Phase 16 internalized a **technical, code-free** Appian knowledge base (objects, dependencies, entry-point
bundles with process flows). That is what agents and MCP tools need, but it does not answer a human's question: *"what does
this application do for the business, end to end?"* A business-level picture is required — a clean, high-level, business-
language map (an end-to-end **value stream** + a **capability constellation**) with **no** objects/bundles/pages/properties
vocabulary. Critically, "business meaning" is **not a field in the KB**: turning record types into business entities,
entry-point processes/actions into business activities, and the dependency graph into an end-to-end journey is an act of
**interpretation**, not a mechanical projection. The risk of any agent-authored diagram is a confident but wrong story.

**Decision.** Model business understanding as a **derived, agent-synthesized, evidence-grounded artifact** produced by a
**deterministic workflow**, persisted, and rendered — never a hand-render of the parse, never stored in Appian:
1. **Agent synthesizes, program grounds.** A new deterministic LangGraph workflow `generate-business-map` reads the **local
   KB only** (via the read-only `genesis-kb` MCP + `KbStore`); **narrow agent nodes interpret** the technical evidence into
   business concepts (ADR-001 preserved — LangGraph owns control flow, agents never orchestrate), and **every agent node is
   wrapped by the reliability trio** (validator + retry + escalation, ADR-011).
2. **Evidence-grounding is mandatory (anti-hallucination).** Every business element (entity, capability, actor, value-stream
   stage) cites the **real KB object UUIDs** it was inferred from; a program validator rejects any element referencing an
   object not in the KB, enforces a minimum **coverage** of the app's significant objects, and enforces a **business-language
   guard** (banned technical tokens). Exhausted retries escalate to a **human review gate** (ADR-021).
3. **A versioned contract.** The artifact is `BusinessModel v1` (`business-model-contract.md`) — summary, domain, entities,
   capabilities (+ relations), actors, and value streams (ordered stages with branches) — the single source of truth for
   producer (workflow), storage, and consumer (web).
4. **Persisted + point-in-time.** The model is generated from a specific sync (`source_sync_id`) and stored in `genesis.db`
   (migration **m0008** `kb_business_maps`), so it is instant to view and honestly labeled ("based on sync #N · {credits}
   credits · {coverage}% covered"); a newer sync marks it **stale**; regeneration is on demand and costs **real metered
   credits** (ADR-032). Release snapshots are schema-ready for later.
5. **Business-only, code-free, read-only.** Output is business language exclusively; it stores **no** SAIL (ADR-037); it reads
   only the local KB (no environment round-trip, no writes to Appian). A *technical* visualization is a separate, later
   effort — explicitly out of scope.

**Alternatives considered.** (a) **Direct/heuristic render of the KB** (cluster objects by name/dependency, show
sites→pages→objects) — rejected: it reproduces the technical environment in a UI (exactly what the user does not want) and
cannot produce a coherent *business* narrative. (b) **A one-shot chat/skill that draws a diagram** — rejected: not
deterministic, not persisted, no reliability trio, no evidence guarantees, hard to trust or regenerate reproducibly.
(c) **Store business meaning in the parser/KB** — rejected: the parser is deterministic and business-agnostic; baking
interpretation into it couples a stable technical layer to a subjective one. (d) **Store the map in Appian** — rejected for
the same reasons as ADR-036 (query shape, read-only posture, keep it Genesis-owned). (e) **No persistence (generate on every
view)** — rejected: agent generation costs credits and time; the map is naturally point-in-time (tied to a sync), so persist +
stale-mark + regenerate-on-demand.

**Consequences.** Genesis gains a trustworthy, business-facing explanation of an application, produced by the same
deterministic-workflow machinery as everything else and grounded so it can't fabricate. Cost: a new workflow, a migration
(m0008), a business-model contract to maintain, and agent credits per generation. The map is only as current as its source
sync (mitigated by the stale hook). Quality is bounded by KB richness + naming (mitigated by the coverage gate, the human
review gate, and 17-06 acceptance against the real app). Preserves ADR-001 (control flow), ADR-011 (reliability trio),
ADR-037 (code-free), ADR-030/032 (SQLite persistence + real credits), ADR-026 (local single-user). Pairs with ADR-036/037
(the KB it interprets).

---

## ADR-040 — Managed-native CLI connector (`gws` installed/versioned/authenticated inside Genesis, standard OAuth) (Phase 19)

**Status:** **ACCEPTED (Phase 19 — SHIPPED)** — genesis-core **v0.9.2** (managed-native `CliRegistry` launch resolution) +
genesis **v0.44.0** (native-CLI installer/lockfile + `gws` seam + login URL-capture + `api/native_cli.py` + `genesis cli`
subcommands + Settings→CLI connector card) + genesis-workflows **v0.9.3** (`gws` managed-native `cli-registry.json` entry);
spec `specs/phase-19-document-library.md` + `phase-19-document-library/19-01..19-02`; 19-01 spike + a live isolated-mode
`gws auth login` + read-only Drive read verified end-to-end.

**Context.** Phase 19 (the Document Library) must read business documents out of **Google Drive**. The organization's standard
tool for talking to Google is the **Google Workspace CLI (`gws`)** — a single self-contained binary that builds its surface
from Google's Discovery API and emits structured JSON. The user's requirement: `gws` should be **integrated natively inside
Genesis** (like the managed native Appian Dev/DevOps MCP servers, ADR-038) — installed and configured from Genesis, **not** a
per-user terminal install — and authenticated with `gws`'s **standard OAuth** (the same auth approach the org's `dotfiles`
setup uses: a shared OAuth client + browser login), not a bespoke scheme. Today `CliRegistry` is **PATH-only**
(`ensure()` = `shutil.which`), so there is no managed-CLI concept to hang this on.

**Decision.** Introduce a **managed-native CLI tier** parallel to ADR-038, plus point `gws` at a Genesis-owned config for its
standard OAuth:
1. **`NativeCliInstaller`** — a lighter cousin of `NativeMcpInstaller`. Because `gws` is a **single static binary** there is no
   `uv`/venv: install a drop-in binary under `~/.genesis/cli-tools/<id>/versions/<version>/`, `chmod +x`, sha256 + an atomic
   `NativeCliLockfile`, atomic-switch `current`, keep the prior for **rollback**; **no auto-fetch** (manual drop-in, per
   ADR-038's rule). `active_launch_spec(id)` returns the binary path.
2. **`CliRegistry` managed resolution** (genesis-core, additive, `CORE_MAJOR` stays 1) — a `cli-registry.json` entry may carry
   `{"managed":"<id>"}`; `ensure()`/`run()` resolve the binary via an injected `launch_provider`, falling back to `shutil.which`
   for unmanaged CLIs. Env `${VAR}` still resolves via SecretProvider → EnvironmentRegistry → os.environ (the installer never
   touches secrets — same launch-vs-env boundary as ADR-038).
3. **Standard OAuth, Genesis-hosted config, client read from dotfiles output.** Genesis drives `gws`'s own `gws auth login`
   (browser OAuth) with `GOOGLE_WORKSPACE_CLI_CONFIG_DIR=~/.genesis/cli-tools/gws/config` + `KEYRING_BACKEND=file`. **Genesis
   ships no OAuth client/token.** The org **`dotfiles` setup is a documented prerequisite** — it provisions the shared OAuth
   client (from Secret Manager in `peng-os`, via gcloud/ADC — dotfiles owns that) to **`~/.config/gws/client_secret.json`**
   (a Desktop-app client with an `http://localhost` loopback redirect). Genesis **reads** `client_id`/`client_secret` from
   that file (path overridable) and injects them as `GOOGLE_WORKSPACE_CLI_CLIENT_ID`/`CLIENT_SECRET` for its `gws` calls; it
   never runs gcloud itself, never ships a token, and fails clearly if the file is absent ("complete the dotfiles setup
   first"). The user then approves a captured sign-in URL surfaced in Settings → CLI; the localhost callback completes on the
   same machine. **The user's Google tokens live in `gws`'s encrypted config dir; Genesis stores only nothing persistent of
   its own and never logs tokens.** Verified end-to-end on a real machine (2026-08-11): client file present, standard OAuth
   login, read-only `gws drive files list` returning the sync fingerprint. Spike (19-01) confirmed the browser-OAuth completes
   under a spawned subprocess (fallback: `gws auth export` → `GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE`).
4. **Read-only by construction.** Request only read-only Drive/Docs/Sheets/Slides OAuth scopes, and enforce a
   read-only, drive/docs/sheets/slides-only **allowlist at a single `gws` access seam** (`gws_client`) — no Gmail/Calendar/
   Admin/write (defense in depth, mirrors ADR-031/037 + the ADR-038 read-only allowlist).

**Alternatives considered.** (a) **Register `gws` in the existing PATH-based CLI registry with an install hint** — rejected:
requires a per-user terminal install (exactly what the user doesn't want) and gives Genesis no version/rollback control.
(b) **Wrap Google Drive via a custom MCP server** — rejected: `gws` is the org standard and already agent/JSON-friendly;
re-implementing Drive access is wasteful and diverges from the org. (c) **Bespoke OAuth in Genesis** — rejected: the user
wants the *standard* `gws`/dotfiles auth, and re-implementing OAuth + token storage duplicates what `gws` already does
securely. (d) **Service account** — rejected: can't read a user's personal Drive without domain-wide delegation; per-user
OAuth is required.

**Consequences.** Genesis gains a managed, versioned, rollback-able **CLI** tier (generalizes the native-connector idea beyond
MCP servers) and a first non-Appian native integration. New prerequisite: the shared org OAuth client (Desktop-app type,
localhost redirect) provisioned into Genesis secrets; a small install bundle for the `gws` binary (manual drop-in, no
auto-update). The browser-OAuth-under-subprocess mechanism is the one load-bearing risk, de-risked by the 19-01 spike with a
documented `auth export` fallback. Preserves ADR-005/029 (registry governance; read-only allowlist cap), ADR-026 (local
single-user — one gws identity per instance). Pairs with ADR-041 (the document library this connector feeds).

---

## ADR-041 — Documents are a global first-class store linked into applications (dedup; untrack unlinks, never deletes) (Phase 19)

**Status:** **ACCEPTED (Phase 19 — SHIPPED)** — genesis **v0.44.0**: m0009 (`kb_documents`/`kb_document_links`/
`kb_document_sections`) + `DocumentStore` (global dedup store; untrack unlinks, never deletes) + the parsing pipeline +
`DocumentSyncEngine` + `api/documents.py` + `genesis-kb` document tools + `build_evidence_pack` extension + the web surface;
the `sync-documents` workflow ships in genesis-workflows **v0.9.3**.

**Context.** Users want to attach business documents (PDF/Word/Excel/Google Docs) to an application and keep them in Genesis
for spec generation / design discussion. But the **same document is often relevant to multiple applications**, and the user
explicitly does **not** want to maintain the same document separately per app. Meanwhile the existing `kb_*` store is strictly
**per-application**: every `kb_*` table is app-scoped and **untrack is table-scoped by `app_uuid`** (untracking an app deletes
its rows). A shared document store breaks that invariant.

**Decision.** Model documents as a **global, first-class store** with an **app-link table**, stored **once** and **linked**:
1. **`kb_documents` is app-independent** — one row per **unique** document (dedup identity = Drive **file-id** for `gdrive`
   docs, **content-hash** for uploads), with its parsed content kept as a **single latest-version** Markdown artifact on disk
   (+ JSON tables for spreadsheets), pointers/hash/sync-fingerprint in `genesis.db` (m0009).
2. **`kb_document_links(document_id, app_uuid)`** associates a document with one or more apps. **Adding = upsert into the
   library (dedup) + create a link;** picking an existing library document = just a link. Sync runs **once per document**, not
   per app.
3. **Untrack an app unlinks, never deletes.** Untracking an application removes its `kb_document_links` rows (FK cascade) but
   **never deletes a shared document**; a document with zero links remains a first-class library citizen. This is a
   **deliberate departure** from the per-app table-scoped untrack model (ADR-036/16-02) and is scoped to the document tables.
4. **Latest-version-only.** Sync **overwrites** the single on-disk artifact; no historical content is retained (only the
   change-detection fingerprint). Upstream-deleted Drive files are flagged `source_missing` (last content kept), never dropped
   silently.
5. **Read-only user content, consumed alongside the KB.** Documents are grounding context surfaced via the `genesis-kb` MCP
   (`list/get/search_documents`) and `KbStore.build_evidence_pack`; workflows read but never mutate them. Semantic/pgvector
   search over `kb_document_sections` is a future ADR-030 trigger, not this phase.

**Alternatives considered.** (a) **Per-app document tables (app-scoped, duplicated)** — rejected: the user explicitly rejected
maintaining the same doc per app; wastes storage and forces N syncs of one Drive file. (b) **Documents as `kb_*` rows under
each app with a shared-content pointer** — rejected: still couples lifecycle to a single app's untrack; the link table is
cleaner. (c) **Store documents inside the business map / evidence pack only** — rejected: documents must be independently
listed, synced, and reused across apps and consumers. (d) **Keep full version history on disk** — rejected: the user wants
latest-only; history adds storage + complexity for no stated need.

**Consequences.** Genesis gets a reusable, deduplicated document library that multiple apps (and multiple consumers) share,
with single-source sync. Cost: a new cross-app concern that intentionally sits outside the per-app untrack sweep — untrack
logic and any "rebuild app" flow must be **link-aware** (drop links, keep documents), and an optional cleanup path handles
truly orphaned (zero-link) documents by user action, not automatically. Preserves ADR-010/018 (bulk → files, pointers → db),
ADR-030 (SQLite; pgvector deferred), ADR-037 spirit (we store parsed/derived content; the *original* is retained because it is
**user content**, unlike Appian SAIL). Pairs with ADR-040 (the `gws` connector that pulls/syncs the Drive-sourced documents).

## ADR-042 — Features & Specs are first-class sub-entities of an application (Chat-authored, HTML-authoritative) (Phase 20)

**Status:** **ACCEPTED (Phase 20 — SHIPPED)** — genesis **v0.45.0**: m0010 `kb_features`/`kb_feature_specs`/
`kb_feature_spec_revisions` + `FeatureStore` + `api/features.py` (feature CRUD + spec create/context/milestone/status) +
the Chat `feature_spec` mode + the web Features surface.

- **Decision:** An Appian application gains a first-class **Feature** (the unit of work an engineer develops), and a Feature
  owns authored **artifacts** — the first being a **Spec**. Specifically:
  1. **Features** (`kb_features`, FK → `kb_applications ON DELETE CASCADE`) are **intrinsic to their app** — untracking the app
     cascade-deletes its features and their specs (unlike Phase-19 shared documents, which unlink-not-delete). Surfaced as a
     **Features** tab on the app + a full-page **feature page** (`/applications/:uuid/features/:featureId`).
  2. **A spec is authored conversationally, not orchestrated.** The spec's authoring surface is a **Chat session** (reuse of
     Phase 10, ADR-031/034 lineage) bound to the feature — **LangGraph is not involved (ADR-001 preserved)**; there is no new
     workflow, gate, or engine capability. The `genesis-kb` MCP (already in chat, 16-05) gives the agent the app's KB, and the
     app's **linked business artifacts** (Phase-19 `kb_document_links`) can be injected as context via the existing
     `build_evidence_pack` document mechanism.
  3. **The HTML artifact is authoritative;** Markdown is a **derived export** produced on demand. The agent authors the spec
     HTML into its per-session **`fs_write_root` sandbox** (Phase 14 — no new write authority). Bulk HTML + milestone snapshots
     live on disk (ADR-010/018); pointers/status/hash in `genesis.db` (ADR-030).
  4. **Lifecycle:** a spec carries a status **draft → in-progress → in-review → completed** (user-set; the agent may suggest a
     transition but does not set it), and is snapshotted at explicit **milestones** (`kb_feature_spec_revisions`) — the user
     asks to save; the agent is instructed to remind + never snapshots silently. **One spec per feature** in v1 (the FK model
     already allows many for later phases).
- **Context.** Phases 16/17/19 gave Genesis knowledge *about* an application (technical KB, business map, human documents).
  There was no place to *produce new work* on top of that knowledge. Engineers work feature-by-feature and begin with a spec;
  the spec is a discussion, and the user wants to review it visually (annotate an HTML rendering) rather than describe edits in
  prose.
- **Alternatives considered.** (a) **Spec authoring as a LangGraph workflow** (auto-research → draft → review gate) — rejected
  for v1: the user described an open-ended *conversation* where the spec forms in parallel, which is Chat, not a staged graph;
  a staged pipeline can be added later as its own workflow + ADR without disturbing this. (b) **Markdown as the authoritative
  artifact** — rejected: the user wants a rich, visually-reviewable HTML surface while editing (annotate-in-place), with MD as
  an export. (c) **Features as a generic tag/label on runs or documents** — rejected: a feature is a durable first-class
  workspace that will own multiple artifacts (design docs, user stories) over later phases. (d) **A brand-new chat stack for
  specs** — rejected: reuse the Phase-10 Chat (sessions/messages/usage/genesis-kb/fs-sandbox) and just type the session.
- **Consequences.** A small additive data model (m0010) + one new page + wiring; no engine/core change; ADR-001/023/026 intact.
  The feature page is built to grow (design docs / user stories are later phases). The spec's conversation *is* a
  `chat_sessions` row (a new `mode`/type), so chat capabilities (credits, persistence, KB) come for free. Pairs with ADR-043
  (the embedded annotation surface) and reuses ADR-041 (documents as injectable context).

## ADR-043 — Embed the Lavish annotation SDK (vendored, MIT) for in-app HTML review (Phase 20)

**Status:** **ACCEPTED (Phase 20 — SHIPPED)** — genesis **v0.45.0**: the vendored Lavish SDK (`artifact-sdk.js` +
`mermaid-node.js`, MIT @ `899747a`, Genesis-themed) lives in `genesis/api/assets/lavish/` (esbuild-built `sdk.js`), served
same-origin with the artifact via `api/features.py`; `SpecWorkspace` hosts the sandboxed iframe + the postMessage
annotation→chat bridge.

- **Decision:** Provide the annotate-the-HTML-and-feed-the-agent experience by **vendoring the browser SDK** of
  **`kunchenguid/lavish-axi` (MIT)** — `artifact-sdk.js` (+ its `mermaid-node.js` helper) and the `injectLavishSdk` transform —
  and hosting the spec artifact in a **same-origin, sandboxed `<iframe>`** whose **host is our own React chrome** listening on
  `window` `message` events. Genesis does **not** run Lavish's Express **server**, its **CLI**, its **long-poll** transport,
  its **export**, or its **ht-ml.app sharing**. The SDK emits `lavish:queuePrompt` / `lavish:sendQueuedPrompts` / `reviewState`
  / … over `parent.postMessage`; our host formats each queued annotation (anchored text/element + comment) into a single chat
  message sent into the spec's session. Upstream is **tracked manually** (pinned commit); attribution lives in genesis
  `THIRD-PARTY-NOTICES.md`.
- **Context.** The user explicitly does not want to reinvent an annotation editor and pointed at Lavish. Investigation
  (spec 20-01 + source reading) established the load-bearing facts: the injected SDK makes **no** server calls
  (no fetch/XHR/WebSocket) and communicates **only** via `parent.postMessage`; it does precise **text-range anchoring**
  (`getRangeAt` + durable `rangeBoundary`); it is **plain browser ESM (MIT)** bundlable by our existing Vite on Node 20. So the
  SDK is **host-agnostic** — Lavish's own `chrome-client.js` is just one host.
- **Alternatives considered.** (a) **Adopt Lavish whole as a managed-native CLI tool** (the ADR-040 `gws` pattern): the agent
  runs `lavish-axi <file>` + `lavish-axi poll`, the user reviews in **Lavish's own browser window** on `:4387` — rejected for
  v1 because it fights the user's "inside the feature page" UX (a second window), needs a CLI-poll bridge that mismatches
  Genesis's **in-process** ChatManager (not a terminal agent), adds a **Node ≥22** runtime + an unauthenticated local server,
  and pulls in export/ht-ml.app surface we don't want. (b) **Greenfield annotation layer** — rejected: range-anchoring is
  precisely the hard, already-solved part; the user asked not to rebuild. (c) **Depend on the `lavish-axi` npm package at
  runtime** — rejected: we only need the browser SDK; vendoring the two source files avoids a runtime Node/npm dependency and
  the whole server/CLI surface, at the cost of manual upstream tracking (acceptable, and recorded).
- **Consequences.** The annotation experience lives **inside the Genesis SPA** (single pane, reuses the in-process chat), with
  no second window, no `:4387` server, no Node-22 runtime, no external sharing — resolving the security + Node concerns raised
  during evaluation. The spec HTML is **agent-generated and executes scripts**, so it is served **same-origin from a scoped
  route** and rendered in a **sandboxed iframe** (`allow-scripts` **without** `allow-same-origin`/top-navigation); local
  single-user (ADR-026) bounds the blast radius. We own upstream drift (a golden `postMessage`-schema fixture fails a test if
  the vendored SDK changes shape — the "stub hid the contract" lesson). The Mermaid-as-Excalidraw whiteboard (Lavish's heavier,
  `@excalidraw/*` feature) is **deferred** — text/element annotation ships first. Pairs with ADR-042.

## ADR-044 — A Feature is a workspace of sequential artifact stages (Phase 21)

**Status:** **ACCEPTED (Phase 21 — SHIPPED)** — genesis **v0.46.0**: the feature page (`FeaturePage`) is an **artifact
pipeline** (`ArtifactPipeline`) — Spec functional, Design/Breakdown disabled placeholders; the Spec card opens the builder
(Edit) or a read-only preview (View, `artifact?annotate=0`); the Features tab's feature card no longer shows spec status.

- **Decision.** A **Feature** is a workspace whose content is a **sequence of artifact stages** (Spec → Design → Breakdown →
  …), each artifact carrying **its own** status. The **feature itself has no status derived from any single artifact**
  (feature-level status is a separate, later concept). Artifacts open in two modes: **Edit** (author — e.g. the spec builder at
  `…/features/:id/spec`) and **View** (read-only preview). Landing on a feature shows the pipeline, not the builder.
- **Context.** Phase-20 dropped the user straight into the spec builder and showed the *spec's* status on the *feature* card —
  the user's feedback: a spec's status is not the feature's, and a feature should be a workspace of stages (spec, design,
  breakdown) with the later ones gated. **Sequential unlock-on-completion is part of the model but deferred** until ≥2
  artifacts exist (Design/Breakdown ship as disabled "coming soon" placeholders now).
- **Consequences.** The feature page is built to grow (each future artifact is a card + a route). The read-only preview reuses
  the spec artifact route with the annotation SDK omitted (`annotate=0`). No schema change (placeholders carry no data).

## ADR-045 — The reused chat mirrors the Kiro CLI/ACP surface; refines ADR-031 (Phase 21)

**Status:** **ACCEPTED (Phase 21 — SHIPPED)** — genesis **v0.46.0** + **kiro-agent-sdk v0.7.0** + genesis-core **v0.9.3**
(SDK pin): model selection at creation, a slash-command palette + client-side autocomplete, a context-usage + compaction
indicator, clear/compact, and image attachments — in **both** the main chat and the spec builder.

- **Decision.** Genesis adopts the ACP extension surface (`session/set_model` + the models advertised on `session/new`,
  `_kiro.dev/commands/{available,options,execute}`, `_kiro.dev/{compaction,clear}/status`, image prompt content) so the in-app
  chat offers the Kiro CLI's model/commands/context capabilities. This **refines ADR-031's "Chat is read-only"**: the chat
  surface is **no longer categorically read-only**, but **write-capable actions remain human-confirmed** via the existing
  `permission_mode="ask"` + `on_permission` bridge (ADR-033) — **not** blanket-denied; **safe introspection** commands
  (`/context`, `/usage`, `/tools`, `/help`) run freely. Model choice is **at creation** (persisted in `m0011
  chat_sessions.model`); mid-conversation switch is deferred.
- **Context.** After Phase-20 the user noted the hand-built chat had lost the native CLI features (model switching, slash
  commands, context views). The 21-01 spike verified the surface against kiro-cli 2.16.2: models + agents come free on
  `session/new`; the command catalog arrives as a notification (autocomplete is client-side — the per-command `optionsMethod`
  isn't wired in 2.16.2); `execute` streams (panel commands may not return a terminal result headlessly → the prompt-path is
  the fallback); `contextUsagePercentage` + `promptCapabilities.image` are present.
- **Alternatives considered.** (a) Keep chat strictly read-only and expose nothing — rejected: the user explicitly wants the
  full CLI surface in both places. (b) Blanket-trust all tools when exposing commands — rejected: it would erase the Phase-13
  human-confirm guarantee; instead the permission bridge stays the backstop. (c) Multipart image upload — rejected for v1:
  base64 in the existing JSON SSE body is simpler and the SDK gates images on capability.
- **Consequences.** Bounded by **local single-user** (ADR-026). The SDK extensions are additive/backward-compatible
  (kiro-agent-sdk v0.7.0). A `chat_sessions.model` column (`m0011`) persists the choice. Applies uniformly to the main chat and
  the spec builder (the shared `ChatThread`/`Composer`). Refines ADR-031 (and ADR-033/034 lineage).

## ADR-046 — Genesis ships as a local, browser-based app via clone + git-tag self-update (Phase 22)

- **Status.** ACCEPTED — SHIPPED (Phase 22, genesis v0.47.0).
- **Context.** Genesis had only a *developer* setup (editable sibling installs) + a release protocol (tag + push) + CI that
  only tests — no way to ship to internal users. The requirement: a standard, working, **browser-based** install (no Mac app),
  local single-user.
- **Decision.** Ship as a **clone of the `genesis` repo + venv + `pip install .`** (the three internal deps resolve from their
  `git+ssh` tag pins → the user clones only `genesis`; `genesis-workflows` is pulled at runtime), launched by **`genesis up`**
  (backgrounds `genesis serve`, waits for health, opens the default browser at `http://127.0.0.1:8760`), and **updated in place
  from release tags** (`git fetch --tags` → on-tracked-branch guard → checkout `vX.Y.Z` → `pip install .` → `genesis db upgrade`
  → detached restart), surfaced as a one-click in-app banner. Modeled on `appian/prod/friday`'s clone+tag installer, **minus the
  native `.app`** (browser-only) since Genesis serves the SPA+API on one port. Add **in-app Kiro sign-in** (`kiro-cli` is the
  engine) and a **first-run preflight** checklist. Reuse existing pieces (`genesisctl.sh` → thin wrapper, `genesis db upgrade`,
  committed `web/static`, `/api/config/health`) and the SSH access users already have — **no package index / per-user token**.
- **Alternatives.** **Wheel + package-index** (GitLab/Artifactory) — "more standard packaging" but ~2.5–4 days one-time (4
  wheels incl. bundling `web/static`, convert git+ssh pins → version specifiers, publish CI, per-user index auth); **deferred**
  as a phase-2 transport (the launcher/updater/preflight/Kiro-login are transport-agnostic). **Docker** — poor fit (drives the
  host's kiro-cli + native-MCP `uv` + `gws` creds); out. **Native desktop app** — out (browser-only, per the requirement).
- **Consequences.** genesis-only, no schema. New surface: `scripts/install.sh`, `runtime/{launcher,updater,kiro_auth,preflight}
  .py`, `api/system.py`, web `features/system` + Settings Kiro sign-in, a `clean-install` CI job, `docs/INSTALL.md`. Tracked
  branch = **`master`**. Preserves ADR-026 (local single-user, localhost-only, no auth — must not be network-exposed) and
  ADR-031/045 (the `api/system` surface is local introspection + **local** process/install control only). Live acceptance
  (device-flow login + detached restart) is manual — headless-undrivable.

## ADR-047 — Genesis runs fixed, backend-defined scheduled maintenance syncs (Phase 23)

- **Status.** ACCEPTED — SHIPPED (Phase 23, genesis v0.48.0, CI green #6588951; migration m0012). **Amended by ADR-074 (Phase 45, genesis v0.76.0):** the schedule is user-configurable (Settings → General, m0023) and enabled by default every 4 h 08:00–20:00 IST weekdays; `refresh`/auto is an incremental sync with full fallbacks (legacy `delta` = full); collaboration → designated machine only. The fixed 07:00 / `delta` details below are historical. **Amended by ADR-087 (Phase 54, genesis v0.83.0):** every scheduled job is a row on the Schedules page; the system jobs stay backend-seeded but are editable (frequency, on/off, policy, options) and resettable, not deletable, and users create their own schedules (m0030).
- **Context.** The Appian application sync was **not re-runnable** (the API rejected any non-baseline mode; re-running
  baseline errored), and a **true incremental delta** needs an Appian changed-objects API Genesis doesn't have — yet the KB +
  Document Library must stay fresh **daily**. Two needs: (1) a re-runnable **full-package refresh** of an application; (2)
  **scheduled** application syncs (all apps, each morning) + document-library syncs (every 4h during daytime), maintained in
  the backend now, user-configurable later.
- **Decision.** (1) **Expose the already-built full-package refresh** — the shipped `sync-application` `mode=delta` (16-07
  Option A) *is* a **full re-export → parse → diff the DB by `diff_hash` → write only the changes** (open new / close+reopen
  modified / close removed / diff edges / recompute bundles); unblock it at the API (`_resolve_mode`: auto-pick baseline↔delta;
  `refresh` alias), add a **per-app already-running 409** guard (the Appian Deployment export is serialized → HTTP 409), and a
  web **Refresh** action. It is **not** an environment delta-patch (that remains deferred, and is unnecessary for daily
  freshness). (2) A **lightweight in-process asyncio scheduler** (`runtime/scheduler.py`, started with `genesis serve`) ticks
  each minute and fires due jobs as their own tasks. Two jobs seeded in a DB table (**m0012 `scheduled_jobs`**, the seam for
  later user config): **`application-sync`** (all tracked apps, weekday **07:00 IST**, **serialized** — one export at a time,
  per-app mode-pick, skip an app already syncing, skip the job if no dev env / workflow uninstalled) and
  **`document-library-sync`** (weekday **08:00/12:00/16:00/20:00 IST**, one `sync-documents` `scope=library` run, skip if `gws`
  not connected / workflow uninstalled). Scheduling is **TZ-aware (IST), weekdays only, daytime slots**, and **restart-safe**
  (a persisted `last_fired_slot` embedding the local date → within-day catch-up, no cross-day re-fire; the slot is marked
  before the work so a long job can't double-fire). A read-only `GET /api/system/schedules` exposes state; **no write/config
  surface this phase**.
- **Alternatives.** *True incremental delta* (export only changed objects) — deferred (no Appian changed-objects API; backlog
  §1.3). *APScheduler / cron* — unnecessary now; a minute-tick + `daily_times` needs no new dependency (APScheduler is the
  documented fallback if cron strings are wanted). *A JSON marker for last-run* — rejected in favor of a **DB table** so the
  schedule is inspectable + user-configurable later. *Firing app syncs in parallel* — rejected: the Appian export is
  one-at-a-time (409), so the morning job runs apps **serially**.
- **Consequences.** genesis-only + **m0012** (`current_version` 11→12). New: `api/applications.py` mode-resolution + 409
  guard, `runtime/{scheduler,schedule_store,sync_jobs}.py`, `api/schedules.py`, `db/migrations/m0012_scheduled_jobs.py`, and a
  web Refresh action. Scheduled jobs are **read-only against Appian** (Deployment REST export) + local KB/document writes,
  **`auto_approve`, no HITL gates**, calling the same `RunManager.start` a human clicks — preserving **ADR-001** (LangGraph
  owns each sync's control flow) and extending the **ADR-033** "operator at the run-management layer" posture to a
  **non-interactive** actor; bounded by local single-user (ADR-026), no network exposure. Sync writes are SCD-2 (reversible
  history), not destructive. Live acceptance of the real morning/4-hourly firing is observed over time (fake-clock unit tests +
  a forced-slot manual run are the pre-release evidence).


## ADR-048 — Core Appian-MCP credentials are environment-scoped (entered on the environment, resolved from the dev env only)

**Status:** Accepted (2026-08-18; 24-01 shipped — genesis v0.48.5 + genesis-workflows v0.9.5, CI green). **Context:** the `appian-dev`/`appian-devops` creds (`LCP_USERNAME`/`LCP_PASSWORD`/
`LCP_API_PATH`, `APPIAN_API_KEY`) were entered on each MCP card and stored server-scoped in the SecretProvider
(`appian-dev/…`), split from the Environments tab that holds the same target's URL/dev-tag. **Decision:** for the two
**core** Appian MCPs ONLY, credentials are entered on the **environment** form and stored per-environment in the
SecretProvider under a new **`env:<label>`** scope; the Dev/DevOps MCPs resolve their creds **only** from the **dev-tagged**
env's scope (no server-scope/global lookup for these two). `LCP_API_PATH` becomes a **public** env field (in
`environments.json`, like `url`/`api_endpoint`); `LCP_URL`/`APPIAN_DOMAIN` stay **auto-derived** from the env's `url` and are
no longer surfaced as fields. All cred fields are optional. **Invariant preserved:** true secrets stay in the SecretProvider
(0600 + atomic, ADR/​v0.20.1 lesson) — never in `environments.json`. **Back-compat:** a one-time, non-destructive migration
copies legacy server-scoped creds into the dev env's scope (originals untouched, no longer consulted) — existing users
re-enter nothing. **Scope:** ONLY `appian-dev`/`appian-devops`; every other MCP keeps its own card. API exposes only
`is_set` booleans for creds, never values. **Localization:** genesis-core `McpRegistry` is untouched — a thin genesis-side
SecretProvider adapter (in `ConfigService`) maps these two servers' lookups to `env:<label>`. Spec:
`specs/phase-24-ux-revamp-and-environment-credentials/24-01-environment-credentials.md`.

## ADR-049 — Applications-first IA: primary nav is Applications · Chat · Runs · Documents; Overview + Catalog live under Settings

**Status:** Accepted (2026-08-18; shipped — genesis v0.48.6, CI green). **Amended by ADR-087 (Phase 54, genesis v0.83.0):** the primary navigation as built is Home · Workbench · Chat · Runs · Schedules · Catalog · Documents · Memory, with Settings pinned. **Context:** user feedback that the 6-destination primary nav (Overview, Chat, Runs,
Applications, Documents, Catalog) is too broad and the landing should be work-focused. **Decision:** **Applications** is the
landing page (index route) and first primary tab; the primary sidebar is reduced to **Applications · Chat · Runs ·
Documents**. **Overview** (metrics) and **Catalog** (Workflows | Skills browse/launch) move into the **Settings** workspace as
tabs (two zones — Workspace: Overview, Catalog; Configuration: MCP, CLI, GitLab, Environments, General), with **Overview as
the default Settings tab**. The `/catalog/:workflowId[/launch]` deep-link routes are retained (the Copilot launch flow uses
them); only the sidebar entry is dropped. `/` renders Applications (no redirect). Kept the container name "Settings" (Option
A); a later rename to "Manage"/"System" (Option B) is noted as optional follow-up since Overview/Catalog are not strictly
config. Frontend-only; still ships a genesis release (committed `web/static`). Spec:
`specs/phase-24-ux-revamp-and-environment-credentials/24-02-nav-and-ia-revamp.md`.

**Amendment (2026-08-24, Phase 27-11, shipped in genesis v0.53.0):** the landing is refined into a **Home
dashboard**. The primary nav item **"Applications" is relabeled "Home"** (home icon; the route stays `/applications`,
`/` still redirects there). The **at-a-glance metrics + run trend** (the reused `OverviewSection`) **move from the
Settings → Overview tab onto the Home page**, rendered above the tracked-applications grid. Consequently the Settings
**"Overview" tab is removed**; the remaining system-observability panel (`MetricsSection`, 25-13) becomes a lean
**"Metrics"** tab, and the **default Settings tab is now Catalog**. This partially reverses the original "Overview lives
in Settings" decision (user feedback: metrics belong on the landing, and this matches the approved 27-03 mockup's
Dashboard concept). The standalone `OverviewPage`/`/overview` route is retained for deep links. Frontend-only. **Refined same day (user):** Settings is now **configuration-only** — the **Catalog and Metrics tabs are removed** too. Catalog is reached via its top-level nav; the system-metrics breakdown (`MetricsSection`) is **relocated onto the Home dashboard** (below the at-a-glance band) so no observability is lost. Settings = MCP · CLI · GitLab · Environments · General (**default MCP**); the Workspace/Configuration zone split is dropped.


## ADR-050 — Typed SDLC domain + single-authority LifecycleService (Phase 25-01)

**Status:** Accepted (2026-08-18; shipped — genesis v0.49.0, CI green). **Context:** the code-review flagged SDLC lifecycle
status as loose strings mutated last-write-wins from route handlers (any→any possible; no audit; validation scattered).
**Decision:** model the SDLC domain as typed objects (`genesis/domain/`: `enums`/`entities`/`transitions`/`lifecycle`/
`events`/`errors`) and route **every** status change through one authority — `LifecycleService.transition(kind, id, action)`.
It resolves `(state, action)` against a declarative transition table (a missing pair → `IllegalTransitionError`; a legal pair
with an unmet precondition → `PreconditionFailedError`), persists via injected store accessors, and emits a `LifecycleEvent`
recorded append-only to **m0013 `lifecycle_transitions`** (`LifecycleAuditStore`). API becomes action-based:
`POST /features/{id}/spec/actions/{action}` + `GET .../spec/allowed` (illegal/precondition → **409** with the allowed set);
the any-status `PATCH .../spec/status` is deprecated. The web replaces its status `<select>` with allowed-action buttons. The
service is store-agnostic + unit-testable without a DB. Extended in 25-08 with a state-CAS so concurrent transitions can't both
win. Spec: `specs/phase-25-architectural-foundation-hardening/25-01-typed-domain-and-lifecycle.md`.

## ADR-051 — AgentProvider interface over the agent runtime (Phase 25-05)

**Status:** Accepted (2026-08-18; shipped — genesis-core v0.9.4, CI green). **Context:** `nodes/agent` bound the workflow-agent
turn directly to the Kiro/ACP loader, making the runtime hard to swap or mock and coupling the engine to one agent backend.
**Decision:** introduce an `AgentProvider` Protocol (`genesis_core/agents/`) with `KiroAcpProvider` as the default (wrapping the
existing `_load_real` resolver), injected via `get/set_agent_provider`; `nodes/agent._run` drives turns through the provider.
Behavior-preserving (the `set_collect_impl` test seam still works); additive, `CORE_MAJOR` unchanged. This is the seam a future
non-Kiro provider or a chat session-provider plugs into (the chat session-provider is deferred). Its sibling **ADR-052
DocumentProvider** (25-09) remains **Proposed** — not yet built. Spec:
`specs/phase-25-architectural-foundation-hardening/25-05-agent-provider-interface.md`.

- **ADR-053 (ACCEPTED — Phase 26, SHIPPED genesis v0.52.0 + genesis-workflows v0.10.0; amended by ADR-088,
  Phase 55, genesis v0.84.0: a program prefetch writes a memory brief into every run with an agent node and every
  workflow agent node gets the read-only memory MCP)** — the **Genesis Agentic
  Memory Layer**: personal (named-user) vs shared (entity-anchored, traversable) memory × semantic/episodic/procedural,
  bi-temporal; a nightly `memory-consolidation` + a periodic `memory-maintenance` ("dreaming") workflow; a read-only
  `genesis-memory` MCP (hybrid retrieval) as the ONLY injection path (steered, no auto-prefetch); a browser-only curation
  API + `/memory` UI where human edits are authoritative + exempt from maintenance. Deferred (seams built): multi-user ACL,
  auto-prefetch, hard-delete, agentic-node MCP injection. Specs: `specs/phase-26-agentic-memory-layer.md` + `26-01..26-08`.
- **ADR-054 (ACCEPTED — Phase 26, SHIPPED genesis v0.52.0; amended by ADR-088, Phase 55, genesis v0.84.0: the
  default embedder is the pinned fastembed bge-small, installed by default)** — memory **store/infra + local embedder**: a separate
  `~/.genesis/memory.db` (`mm0001`; bi-temporal graph + FTS5 + `sqlite-vec`) behind DB-agnostic seams (`MemoryStore`/
  `GraphStore`/`VectorIndex`/`Embedder`) for a future Postgres+pgvector re-home; a small LOCAL embedder (model2vec default)
  loaded only in the worker/MCP subprocess, degrading to NullEmbedder when absent. `genesis db upgrade` covers both DBs.


## ADR-052 — DocumentProvider interface for document sourcing (Phase 25-09)

**Status:** Accepted (2026-08-19; shipped — genesis v0.50.0, CI green). **Context:** the `gws` Google-Drive
connector was reasonably isolated (`integrations/gws/`, `DocumentSyncEngine` via `ctx.extras`) but there was
**no `DocumentProvider` interface** — a second source (SharePoint) would mean a sibling adapter wired through
`DocumentSyncEngine` with branches (review §F/§19/§20). **Decision:** document *sourcing* (resolve metadata +
change-fingerprint, fetch bytes) sits behind a thin Protocol (`genesis/integrations/documents/`:
`DocumentProvider` + provider-neutral `DocRef`/`DocMeta` + `DocumentProviderError`), with `GoogleDriveProvider`
as the first implementation (wrapping the read-only `gws` connector; `resolve`=get_file+fingerprint,
`fetch`=export[native]/download[binary]). `DocumentSyncEngine` depends on the interface, not `GwsClient`; the
`gws_provider` ctor arg stays back-compat (auto-builds the default registry), and `runtime/context.py` injects
`build_document_providers()` at the composition root. A second source is now an **additive adapter + one
registry entry**. The fingerprint (Drive revision/md5) drives stale-detection (§21). **Constrained scope
(§36):** define capability interfaces only where a 2nd implementation is plausibly on the roadmap — documents
qualify; the **Appian Deployment REST export stays concrete** until a second deploy target exists. Uploads
remain a built-in local path. Spec: `specs/phase-25-architectural-foundation-hardening/25-09-document-provider-interface.md`.

## ADR-026 amendment (Phase 25-04) — localhost-bind guardrail

**Status:** Accepted (2026-08-19; shipped — genesis v0.49.0). Amends ADR-026's local-single-user posture: since
Genesis ships **no authentication**, `genesis serve`/`up` **refuse a non-loopback bind** (e.g. `0.0.0.0`/`::`)
unless the operator explicitly opts in via `--i-understand-no-auth` / `GENESIS_ALLOW_NON_LOOPBACK=1`. This
prevents accidentally exposing an unauthenticated app on the network while keeping the intended localhost use
frictionless. Implemented in `runtime/launcher.py` + the `serve`/`up` CLI handlers. Spec:
`specs/phase-25-architectural-foundation-hardening/25-04-network-exposure-guardrail.md`.


## ADR-055 — UI/UX design language + light-first theming (Phase 27) — **Accepted**
- **Status:** **Accepted** (2026-08-21, with the user, in Phase 27 sub-phase **27-01**; findings: `specs/phase-27-ui-ux-revamp/27-01-findings.md`).
- **Decision:** Modernize the entire web UI to a **light-first** (light is the hard default; dark stays a first-class, persisted, toggleable theme — the toggle already exists in Settings→General→AppearanceSection) **modern, future-looking** design language using **MUI / Material Design 3 as the visual/UX north star**. **Evolve the existing token + Tailwind + shadcn-style primitive system to a MUI-inspired language** — **do NOT** adopt `@mui/material` as a dependency. Hi-fi mockups are **coded in the `/dev` KitchenSink** (double as the 27-04 foundation).
- **Context:** The app grew dark-default across Phases 7–26 and reads as "outdated" (user, 2026-08-21). Theming is **already token-driven** (`web/src/styles/tokens.css` `:root/.theme-dark` + a full `.theme-light`; `tailwind.config.ts` maps colors → `var(--*)`), so a light-first default is a palette refinement + default flip + persisted toggle + reconciling the one hardcoded-hex surface (`memory/MemoryGraph.tsx`, v0.52.1), not a rewrite. Reference: https://github.com/mui.
- **Alternatives:** (a) **Adopt `@mui/material`** — best OOTB Material-3 + a11y, but a large migration off the proven Tailwind/token system, heavier bundle, and divergence from the existing gate discipline; (b) **Evolve the existing primitives** to a MUI-*inspired* language — lower risk, keeps tokens/gates/`/dev` gallery, more bespoke work (**recommended**); (c) keep dark-default / cosmetic-only re-skin — rejected (doesn't meet the ask).
- **Rationale (for evolve):** the token/Tailwind foundation already makes theme-switching a pure variable swap and already carries jest-axe + build gates; evolving it delivers the modern light-first language with the least regression risk and no framework churn (ADR-027 stack respected).
- **Consequences:** Phase 27 is **frontend-only (genesis)**, behaviour-preserving; per-phase `web/static` rebuilds + releases. If the user instead chooses to adopt MUI, a follow-on ADR-056 (component-library adoption + migration/bundle plan) is required before 27-04. Light becomes the default theme (dark parity maintained). Final medium for mockups (coded-in-`/dev` vs static) is set in 27-01 (umbrella §6).


## ADR-056 — The Genesis Feature Workspace (parallel, plug-in stages) (Phase 28) — **Accepted** · **amended by ADR-058 (Phase 30 — stage prerequisites)** · **amended by ADR-078 (Phase 49 — the Test Design stage, gated on finalized stories)**
- **Status:** **Accepted** (2026-08-25, Phase 28; final design: `specs/phase-28-feature-revamp/28-03-final-design.md`; **built 28-04**, **independent review 28-05 = SHIP**). Ships in the **28-06** genesis release.
- **Decision:** A **Feature is a workspace** of **parallel, independently-advanceable, plug-in stage containers** (Spec, UX Design, Technical Design, Feature Breakdown) over a shared **artifact + version/provenance + activity + lifecycle** substrate. Each stage is governed by its **own `LifecycleService` machine** (ADR-050; m0013 audit), addressed per **(feature, stage)**. Primary UX = a **command-center Overview + peer stage cards** with a **non-gating** progress indicator (no stepper/wizard); opening a stage routes to a **dedicated full-bleed stage workspace** (its own URL, deep-linkable) with an **Expand → immersive** toggle. Overall feature status is **derived** (roll-up) from stage states with an explicit **Blocked/Cancelled** override. **Single-user** — no assignment/roles/permissions/lenses/My-Work (ADR-026). **Read-only-now** — story execution (implementation/code-review/deploy/verify), the git/branch model, and environment promotion are **reserved plug-points** (future program, own ADRs; ADR-021/033). **Stories** are a **reserved first-class slot** for a later phase. Reuses the Phase-27 design language (ADR-055) + Phase-20/21 spec authoring + versioning.
- **Context:** ADR-044 modeled a feature as a **sequential** artifact pipeline (unlock-on-completion; Design/Breakdown as disabled placeholders). Real usage wants **parallel, any-order** work, and Genesis needs a durable frame future capabilities plug into. The `domain/` layer (ADR-050) is already generic — `ArtifactKind` (SPEC/UX_DESIGN/TECHNICAL_DESIGN/BREAKDOWN…) + a forward story-stage machine already exist — so this is mostly **composition + UX** + a generalized per-stage artifact model (28-01 findings).
- **Alternatives:** (a) keep the sequential pipeline — rejected (doesn't match usage); (b) **stages-as-tabs** — rejected (hides peers; no at-a-glance parallel view; crowds as Stories/Artifacts/Activity are added); (c) a **stepper/wizard** — rejected (implies gating, the opposite of the goal).
- **Consequences:** **Supersedes ADR-044's sequential unlock-on-completion clause** (the feature-as-workspace + per-artifact-status core of ADR-044 stands). A **small additive migration** (`m0015` — a `kb_feature_stages` table, or a `stage`-column refinement of `kb_feature_specs`) may be introduced (ADR-030/019 respected; `CORE_MAJOR` unchanged; bump `current_version` tests). Each future stage ships as **"inner surface + one transition row + one `ArtifactKind` + one `StageDescriptor`"** with **no** shell/Overview/rail changes. Frontend-heavy genesis release at 28-06 (other repos expected unchanged).

## ADR-057 — The UX Design stage: grounded mockup→implementation analysis (Phase 29) — **Accepted**
- **Status:** **Accepted** (2026-08-28, Phase 29; specs `specs/phase-29-ux-design-stage.md` + `phase-29-ux-design-stage/29-01..29-06`). Refines ADR-056 (the first `available:true` stage after Spec). **Component reuse (user directive, finalized 29-03):** the UX stage renders through the **same, generalized Spec-page components** — `SpecWorkspace`→`StageArtifactWorkspace`, `PreviewDialog`→`AnnotatablePreviewDialog`, `SpecBuilderPage`→`StageBuilderPage`, the reused `ChatThread`, and stage-scoped hooks — for an identical UX; Spec keeps working (regressions green), enabled by the m0015 model making Spec + UX the same shape. Drafted 29-01, finalized 29-03 (`29-03-final-design.md`), **built + Accepted at 29-04; **released 29-06** (kiro-agent-sdk v0.7.1 · genesis-core v0.9.6 · genesis v0.55.0 · genesis-workflows v0.12.0; CI green). Added a StageFinalizer (RunManager observer) that bridges a completed run into the stage (opens the ux_design completion chat + copies analysis.html + sets in-review); the worker resolves the internal `genesis-kb` as a managed MCP so workflow nodes can inject it.
- **Decision:** A Feature's **UX Design** stage ingests an uploaded **PDF** mockup deck and produces a single **"UX Implementation Analysis"** HTML artifact via a deterministic **`ux-design-analysis`** LangGraph workflow (ADR-001): program nodes render/route/persist; narrow **multimodal** Kiro agent nodes (reliability trio each, ADR-011) do judgment; a **grounded verification (critic)** node re-checks the doc before it is presented. The analysis is **grounded** in three sources reconciled **per screen**: the mockup page images + the feature's **Spec** (authoritative text) + the **live Appian environment** — **structure/dependency/impact from the internal `genesis-kb`**, and the **actual interface code from the `appian-dev` MCP** (heavy reliance). Output stays **intent-level** (screen/interaction + an explicit affected-objects list), NOT object-level SAIL design (that is the later Technical Design stage). It includes a **blind-spot / ripple-effect** section (a KB dependency/impact query on affected objects) + **Open Questions**. A bound **`ux_design` completion chat** (a `ChatModeProfile`, reusing the Phase-20/21 sandbox + annotatable Lavish review) then walks the open questions, editing the HTML live as the user answers (with genesis-kb + appian-dev **read** tools for on-demand re-checks), until the stage is marked **completed**.
- **Context:** Phase 28 (ADR-056) shipped the Feature Workspace framework with UX Design as a first-class `not-available` plug-point. The real SDLC hands developers a mockup PDF/deck with comments; a developer manually reads it screen-by-screen, cross-references the spec, opens the live app, and writes up what must change + asks the open questions. This automates that **analysis** (not mockup *creation*, which is a later roadmap item). The SDK already supports image prompt parts (gated on `promptCapabilities.image`) and chat uses them, but `genesis-core`'s `kiro_node` had no image path; `doc_parsing` is text-only; ADR-056 reserved an additive `m0015` per-stage artifact model.
- **Alternatives:** (a) one-shot multimodal turn over the whole deck — rejected (multimodal models reproduce layout but miss data-binding/interaction/structural consistency and are weak at holistic UI reasoning; per-screen decomposition + grounding is far more reliable); (b) an ungrounded self-critic — rejected (documented "progress mirage"/self-evaluation bias; the critic must be externally grounded in the images + spec + live notes); (c) native PPTX ingestion in v1 — rejected (no pure-Python renderer; adds a LibreOffice system prerequisite — PDF-only, PPTX deferred); (d) object-level UX→SAIL output — rejected (overlaps the future Technical Design stage).
- **Consequences:** Enablers — additive **image support in `kiro_node`** (thread blackboard image files → `client.prompt(images=…)`, gated on the capability, graceful no-op when absent; `CORE_MAJOR` unchanged); **PyMuPDF** (pinned) for PDF→PNG rendering off the event loop; the ADR-056-reserved **`m0015`** generalized per-`(feature, stage)` artifact/lifecycle model + a `ux_design` `LifecycleService` machine (ADR-050; m0013 audit; `current_version` → 15, additive). The UX stage becomes the **first `available:true` stage after Spec**, plugging into the ADR-056 framework via a `STAGE_DEFS` row + a `stage-registry` entry + an inner workspace — **no shell edits**. **Read-only** against Appian (ADR-036/037; appian-dev read allowlist; the completion chat's only write authority is the fs sandbox HTML edit — ADR-031/045). **Re-upload replaces** (deletes prior page images + supersedes the artifact) and re-runs. **Multi-repo** release (core → genesis → genesis-workflows; keep the pin chain consistent — §7). Reuses ADR-035 (file upload), ADR-042/043 (HTML-authoritative artifact + Lavish review). **Spec-model decision A (locked 2026-08-28):** the existing **Spec** stage is fully migrated + repointed onto `kb_feature_stages`/StageStore (m0015 copies the data); `kb_feature_specs` is **NOT dropped** — kept as a dead table for rollback safety, retired later. **Safe for existing (single-user, local) installs**: the copy runs at the offline `genesis db upgrade`, preserving absolute `html_path` pointers + `chat_session_id`; no data loss.

## ADR-058 — The Technical Design stage: grounded, workstream-decomposed technical design (Phase 30) — **Accepted**
- **Status:** **Accepted** — SHIPPED 30-07 (genesis v0.57.0 + genesis-workflows v0.13.0; see below). Drafted as **Proposed** (2026-09-03, Phase 30; specs `specs/phase-30-technical-design-stage.md` + `phase-30-technical-design-stage/30-01..30-07`; findings `30-01-findings.md`). Refines ADR-057's stage pattern; **amends ADR-056** (introduces stage prerequisites). **Built 30-03 (workflow) / 30-04 (platform) / 30-05 (UX refinements); review-hardened 30-06 (a TD-start guard for an already-finalized stage + a finalizer stage-match guard); released 30-07 — genesis v0.57.0 + genesis-workflows v0.13.0, CI green (genesis #6725001 / workflows #6725004).** **Component reuse:** renders through the SAME generalized Phase-29 surface — `StageArtifactWorkspace`, `AnnotatablePreviewDialog`, `StageBuilderPage`, the reused `ChatThread`/annotation bridge, the m0015 `StageStore`, and a **generalized `StageFinalizer`** (a workflow→stage binding registry replacing the UX-hardcoded constants). **No migration, no genesis-core/SDK change** (a smaller phase than 29).
- **Decision:** A Feature's **Technical Design** stage consumes the finalized **Spec** + **UX Implementation Analysis** (+ an optional user **comment**) and produces a single reader-first **Technical Design** HTML artifact via a deterministic **`technical-design-analysis`** LangGraph workflow (ADR-001, run label "Technical Design Preparation"): program nodes plan/loop/persist; narrow Kiro agent nodes (reliability trio each, ADR-011) judge. Flow = `plan_sections` (decompose into **functional workstreams**) → a per-workstream **existing-state grounding** loop (`analyze_section`, MAP) → a per-workstream **design drafting** loop (`draft_section`, MAP) → `assemble` (an **agent** coherence pass, REDUCE) → a **grounded verification (critic)** node (bounded revise loop → escalation gate) → `present`. Grounded in the **live Appian environment** — structure/dependencies/blast-radius from the internal **`genesis-kb`**, actual code from the **`appian-dev` MCP** — reconciled against the Spec + UX per workstream. Output is **object-level and code-grounded** (the *inverse* of ADR-057's intent-level UX doc): each change names a real existing object OR is marked **NEW**; new tables get a data-model table; organized by **functional workstream** for readability (Objective → What exists today → What changes [DB/Records/Processes/UI/Expression-rules/Integrations] → Complex designs → Open Questions) + a global Complex Designs + Open Questions. The agent **must ground every claim and must not assume** — uncertainty becomes an Open Question. A bound **`technical_design` completion chat** (a `ChatModeProfile`, reusing the Phase-20/21 sandbox + annotatable review; the ONLY new agent prompt = `_STEERING_TD`) then walks the open questions, editing the HTML live as the user answers, until the stage is marked **completed**. **Entry** = a comment textarea (optional — empty accepted) + Start (a JSON start, NOT a file upload); **re-run** resets the stage + relaunches with a fresh comment (mirrors UX Re-upload).
- **Context:** Phase 28 (ADR-056) framed a Feature as parallel plug-in stages; Phase 29 (ADR-057) made UX Design the first live one after Spec and built the generalized reuse surface (m0015, the stage components, the StageFinalizer). Technical Design is the natural next stage and the first that **depends on** its predecessors. The real SDLC writes a Feature Technical Design AFTER the Spec + mockups exist, grounded in how the app is already built — captured in the five example docs at `~/Documents/GSS/technical-design-examples` (the format authority; `30-01-findings.md`). Research (hierarchical Planner→Manager→Worker decomposition beating monolithic 95.7% vs 80.9%; map-reduce + externally-grounded critic-refiner; context-isolated per-unit iterations) motivates the two-loop shape.
- **Alternatives:** (a) one monolithic generation of the whole TD — rejected (long single-agent runs erode after the first unit + hallucinate object-level detail); (b) decompose by **object type** not functional workstream — rejected (the user wants a reader who follows the feature area-by-area); (c) an ungrounded self-critic — rejected (the "progress mirage"); (d) reproduce the blank A–L template Q&A format — rejected (the user wants the *constructed* reader-first doc with the agent's own Open Questions); (e) a new per-stage migration — unnecessary (m0015 is already generalized); (f) a second StageFinalizer instance — rejected in favour of one finalizer with a workflow→stage binding registry.
- **Consequences:** **Amends ADR-056** — a stage MAY declare **prerequisite stages** (`StageDescriptor.requires`): Technical Design requires the Spec + UX Design **artifacts present** (status `in-review`/`completed` — full "Mark complete" NOT required), enforced BOTH frontend (a locked card + blocked workspace) AND backend (start **409** + `resolve_inputs` fail-fast). The parallel, non-gating model otherwise stands (Breakdown declares its own). **Read-only** against Appian (ADR-036/037; appian-dev read allowlist + genesis-kb; the design *proposes* object changes but never creates/edits them; the completion chat's only write authority is the fs-sandbox HTML edit — ADR-031/045). `design` becomes an `available:true` stage plugging into the ADR-056 framework via a `STAGE_DEFS` row + a `stage-registry` entry + the inner workspace — **no shell edits**. **Two-repo** release (genesis → genesis-workflows; keep the pin chain consistent — §7); `current_version` stays **15**. Two user-requested UX refinements ship with the phase (30-05): the stage **card itself is clickable** (drop the Open button, all stages, accessible overlay-link) + **artifacts are openable** (generated → read-only rendered preview; reference → the Document Library viewer). Reuses ADR-042/043, ADR-050 (the stage `LifecycleService` machine + m0013 audit), ADR-011/031/045.

## ADR-059 — The Feature Breakdown stage: grounded, workstream-decomposed, Jira-ready backlog (Phase 31) — **Accepted**
- **Status:** **Accepted** (2026-09-04, Phase 31; specs `specs/phase-31-feature-breakdown-stage.md` + `phase-31-feature-breakdown-stage/31-01..31-07`; findings `31-01-findings.md`). **Built 31-03 (workflow) / 31-04 (platform) / 31-05 (Jira CSV export); review-hardened 31-06 (a Lavish paper-bg readability fix + a deterministic Lavish-injection test); SHIPPED 31-07 — genesis v0.59.0 + genesis-workflows v0.15.0, CI green (genesis #6735324 / workflows #6735326).** Extends the ADR-056 prerequisite amendment (introduced by ADR-058) to a **three-way** prerequisite. **Component reuse:** renders through the SAME generalized Phase-29/30 surface — `StageArtifactWorkspace`, `AnnotatablePreviewDialog`, `StageBuilderPage`, the reused `ChatThread`/annotation bridge, the m0015 `StageStore`, and the **generalized `StageFinalizer`** (one more workflow→stage binding). **No migration, no genesis-core/SDK change.** Methodology authority = the `spec-to-backlog` Kiro skill (`gitlab…/allison.olson/spec-to-backlog`) — **analysis core + `Backlog_JSON` + Jira-column contract only**; format authority = the four GSS example breakdowns (`~/Documents/GSS/breakdown-examples`; `31-01-findings.md`).
- **Decision:** A Feature's **Feature Breakdown** stage consumes the finalized **Spec + UX Implementation Analysis + Technical Design** (+ optional **notes** + up to **3 uploaded supporting docs** — transcript/spike/etc.) and produces a reader-first **breakdown** HTML artifact **and a canonical `backlog.json`** via a deterministic **`feature-breakdown-analysis`** LangGraph workflow (ADR-001, run label "Feature Breakdown Preparation"): program nodes plan/loop/persist/assemble; narrow Kiro agent nodes (reliability trio each, ADR-011) judge. Flow = `plan_epics` (epics = the Technical Design's **functional workstreams**, 1:1) → a per-epic **story/task breakdown** loop (`break_epic`, MAP) → **`assemble`** (a **PROGRAM** node, REDUCE — builds `backlog.json` + renders `breakdown.html`; structured→HTML is mechanical, so no giant-emission agent turn) → a **grounded verification (critic)** node (coverage vs Spec scope + every TD "What changes" item; bounded revise → escalation gate) → `present` → `cleanup`. **Appian-native breakdown rules:** a **form** → one story (split by section only when complex); a **process model** → a **separate** story; split by **entry point**; separate happy/error; explicit edge-case/state-status/integration/config/operational stories; group notifications; flag nice-to-haves; **clarity over volume**. Each item is a **Story** (front-end testable — carries **Gherkin** Given/When/Then AC) or a **Task** (a backend/data-model/APPREF/process-only change a tester **cannot** validate from the front end — AC optional); **no** story points; the implementation note is a **one-line pointer into the Technical Design** (`devNoteRef`), not a rewrite (the TD is already object-grounded, so grounding is **light** — a read-only live spot-check for the critic only). Output HTML is **Lavish-safe** (a summary header + `<details>` story cards grouped by epic + a **CSS-only** card↔table toggle — **zero JavaScript** — with the canonical backlog JSON embedded in `<script id="genesis-backlog">` for lossless export). A bound **`feature_breakdown` completion chat** (a `ChatModeProfile`, reusing the Phase-20/21 sandbox + annotatable review; the ONLY new agent prompt = `_STEERING_FB`, which also keeps the embedded JSON in sync) refines the backlog with the user until the stage is marked **completed**. A **Jira-importable CSV export** (`GET …/stages/feature_breakdown/export.csv`) is produced deterministically from the embedded canonical JSON using the skill's column contract (`Issue ID · Issue Type · Summary · Description · Parent ID · Acceptance Criteria · Labels`), linking the hierarchy via **Issue ID → Parent ID**, **always creating new epics**, with **no custom-field columns** (built with the already-pinned `openpyxl`/`csv` — no new dependency). **Entry** = a **multipart** start (optional notes textarea + ≤3 optional file uploads, current ADR-035 allowlist) + Start; **re-run** resets + relaunches.
- **Context:** Phase 28 (ADR-056) framed a Feature as parallel plug-in stages; Phase 29 (ADR-057) made UX Design live + built the generalized reuse surface; Phase 30 (ADR-058) made Technical Design live + introduced stage prerequisites + generalized the StageFinalizer into a workflow→stage binding registry. Feature Breakdown is the **fourth and final** stage — turning the finished designs into the developer-executable backlog a team grooms + imports into Jira. Today this is a manual spreadsheet exercise (the GSS "Feature Breakdown Sheet") and is **Appian-specific** (form vs process-model split; single-owner forms; per-entry-point stories). The `spec-to-backlog` skill supplies a proven analysis methodology + JSON + Jira-column contract; the Technical Design supplies an already-grounded structural spine (its workstreams → epics; its "What changes" items → stories with TD-anchored Dev Notes). Research (the same hierarchical/map-reduce + externally-grounded critic topology as Phase 30) motivates the per-epic map + deterministic reduce.
- **Alternatives:** (a) reuse the skill's Lucid/Google-Sheets/Jira-REST renderers — rejected (external services + `gws`/Lucid; Genesis is local single-user — we produce a file, the human imports it); (b) let an agent emit the whole breakdown HTML — rejected (the Phase-30 giant-emission timeout; a backlog is structured, so `assemble` is a **program**); (c) re-ground every story against the live app — rejected (the TD is already object-grounded; a one-line TD pointer + a light critic spot-check is enough + far cheaper); (d) group epics by user-journey independent of the TD — rejected (the user chose functional workstreams for whole-pipeline coherence); (e) the skill's "* Verify…" AC — rejected in favour of **Gherkin** (the newest GSS sheet's style); (f) AI story-point estimation — rejected (noise without team velocity); (g) rich JavaScript interactivity in the artifact — rejected in favour of **CSS-only** so the Lavish annotation layer can't break; (h) a new per-stage migration — unnecessary (m0015 is generalized); (i) a push-to-Jira button — deferred (out of scope; the importable file is the boundary).
- **Consequences:** **Extends the ADR-056 prerequisite amendment** — `breakdown` declares `requires: ["spec","ux","technical_design"]`, enforced BOTH frontend (a locked card + blocked workspace via the Phase-30 `deriveAvailability`) AND backend (`_fb_prereqs_ready` → start **409** + `resolve_inputs` fail-fast). **Read-only** against Appian (ADR-036/037; genesis-kb + appian-dev read allowlists; the breakdown describes work, never creates/edits/deploys; the completion chat's only write authority is the fs-sandbox HTML edit — ADR-031/045). `breakdown` becomes an `available:true` stage plugging into the ADR-056 framework via a `STAGE_DEFS` row + a `stage-registry` entry + the reused inner workspace — **no shell edits**. **Two-repo** release (genesis → genesis-workflows; keep the pin chain consistent — §7); `current_version` stays **15**. New artifacts: `breakdown.html` + `backlog.json` (per feature stage). The Lavish-annotation compatibility of the interactive HTML is the one spike-worthy risk (31-06). Reuses ADR-042/043, ADR-050 (the stage `LifecycleService` machine + m0013 audit), ADR-011/031/045, ADR-035 (file attachments), and the Phase-19 `openpyxl` dep. **Out of scope (future):** push-to-Jira from Genesis; the skill's Lucid/Sheets renderers + REST importer; story points; docx/xlsx attachments; auto-"stale" flagging; any Appian write/deploy.


## ADR-060 — Finalized Stories: the Feature Breakdown backlog becomes first-class, editable Story records (Phase 32) — **Accepted**
- **Status:** **Accepted** (2026-09-04, Phase 32; specs `specs/phase-32-finalize-stories.md` + `phase-32-finalize-stories/32-01..32-05`). **Built 32-02 (backend m0016 + StoryStore + finalize/CRUD) / 32-03 (web: Finalize control + Stories grid + routed detail/edit); reviewed 32-04; SHIPPED 32-05 — genesis v0.60.0, CI green.** Also shipped in v0.60.0: a themed `shared/ui` Select (Radix DropdownMenu) replacing native selects in the Stories + Runs filters, and run-detail graph UX fixes (live executed path + refresh, readable ×N, standard icons, legend). Realizes the **ADR-056 reserved Stories-tab slot** + the **ADR-050/25-11** reserved `Story`/`Stage` domain ("defined now; persisted by the backlog per-story work"). **Single-repo (genesis) + one migration (m0016);** genesis-core / kiro-agent-sdk / genesis-workflows / genesis-appian-parser unchanged. **Reuse:** parses the SAME canonical backlog the Jira export uses (`_parse_embedded_backlog` over the finalized `breakdown.html`), the `row_version` CAS (m0014, ADR-050/25-08), and the `LifecycleService`/m0013 activity audit.
- **Decision:** When a Feature's **Feature Breakdown** stage is marked **`completed`**, the lead performs a **one-time, irreversible** **Finalize Stories** action (a header button near the feature name, replacing the "Back to application" link; a warning confirm dialog: "…moved into the application… one-time… cannot be reverted"). Finalize parses the canonical `backlog.json` **embedded** in the finalized `breakdown.html` and **persists every epic + story/task** into two new tables — **`kb_epics`** (`feature_id`, key, title, description, workstream, position) and **`kb_stories`** (`feature_id`, `epic_id` [parent, nullable], key, title, `story_type` Story|Task, `category` core|nice-to-have, `appian_part`, description, `acceptance_criteria` [JSON], `dev_note_ref`, `questions` [JSON], `labels` [JSON], `status` [default **`design`**, forward-compat, not surfaced], `position`, `row_version`) — inside one transaction, then stamps **`kb_features.stories_finalized_at`** (the one-time marker; m0016, `current_version` 15 → **16**). Stories become **first-class, editable records** shown in the feature's (previously reserved) **Stories tab** as a formatted grid (Title · Type · Epic · Category · Appian part), each openable at a **routed detail page** (`…/features/:id/stories/:storyId`) with an Edit mode; **story-level CRUD** — add / edit any field incl. **reassigning the parent from a dropdown of the feature's epics** / delete — all `row_version`-CAS protected (→ 409 `StaleWriteError`). **Epics are created at finalize and are otherwise fixed** (no epic CRUD this phase). **Read-only feed forward:** the persisted stories are the data every upcoming phase (per-story execution — 25-11, deploy, git) builds on.
- **Context:** Phases 29–31 made the four feature stages live; after Feature Breakdown the whole backlog exists but **only inside a file** (the embedded `backlog.json`) — reviewable + Jira-exportable, but not first-class Genesis data you can browse/edit/build on. ADR-056 reserved the Stories tab slot and ADR-050/25-11 pre-defined the `Story`/`Stage` domain and named "Breakdown→Stories" as the gate. This phase is that gate: the persistence + CRUD + UI, **without** the per-story *execution* lifecycle (the next phase — this phase only lays the forward-compatible `status='design'` seam).
- **Alternatives:** (a) keep the backlog file-only + Jira as the system of record — rejected (Genesis needs first-class stories to drive the upcoming SDLC phases); (b) re-syncable finalize (re-parse `breakdown.html` on demand) — rejected (dual sources of truth + edit conflicts; after finalize the **stories** are authoritative, per the user); (c) derive "finalized" from story-count > 0 — rejected (deleting all stories would falsely re-open finalize; an explicit `stories_finalized_at` marker is unambiguous); (d) one Jira-style `kb_issues` table with a self-referential `parent_id` — rejected in favour of explicit `kb_epics`/`kb_stories` (matches the backlog's epic→story shape + the domain's Feature→Story→Stage model; the parent dropdown = the feature's epics); (e) full epic CRUD now — deferred (the user chose story-only CRUD; epics are fixed at finalize); (f) surface the per-story `status`/execution lifecycle now — deferred to the next phase (only the seam is laid); (g) a slide-over drawer for story detail — rejected in favour of a deep-linkable **routed page**.
- **Consequences:** **One-time + irreversible** — `stories_finalized_at` gates re-finalize (409) independent of story count; no un-finalize; no `breakdown.html`→stories re-sync after finalize. `kb_epics`/`kb_stories` FK→`kb_features ON DELETE CASCADE` (untracking an app cascade-deletes its stories, ADR-042 intrinsic-to-app); `story.epic_id ON DELETE SET NULL`. Finalize is atomic (one `tx()`); a missing/garbled embedded backlog → **422** (never finalize an empty set). CRUD edits are allowed after finalize (stories are the live source of truth); only finalize is one-time. **Genesis-only + m0016** (`current_version` → 16 — every `== 15` test bumps; the `clean-install` CI job migrates a fresh DB to v16). Promotes the `Story`/`Epic` domain entities to LIVE (ADR-050). Reuses ADR-042/044/056 (the Feature Workspace + reserved slot), ADR-050/25-08 (LifecycleService + `row_version`), ADR-059 (the canonical embedded backlog + `_parse_embedded_backlog`). **Out of scope (future):** per-story **execution** (the `STORY_STAGE_TRANSITIONS` workflow/stages — 25-11+); **epic** CRUD; re-sync; bulk import; push-to-Jira; multi-user/assignment; story points. Mirror in `bible/04` on Accept.


## ADR-061 — The Genesis Workbench: a per-application Kanban execution board (Phase 33) — **Accepted**
- **Status:** **Accepted** (2026-09-04, Phase 33; specs `specs/phase-33-workbench.md` + `phase-33-workbench/33-01..33-05`). **Built 33-02 (backend m0017 + BoardStore + /api/workbench) / 33-03 (web: Workbench nav + left-sidebar board sub-tabs + dnd-kit board + import + drawer); reviewed 33-04; SHIPPED 33-05 — genesis v0.61.0, CI green.** Cards drag ACROSS lanes and reorder WITHIN a lane (dnd-kit multiple-containers) persisted via a bulk `PATCH …/lanes/{lane}` reorder endpoint (sets each card's lane=status + board_position). Realizes the **ADR-056 reserved story-execution plug-point** + the **ADR-050/25-11** `Story`/`Stage` execution seam (the `kb_stories.status` column Phase 32/ADR-060 laid, "forward-compat, not surfaced" — this phase surfaces it as lanes). **Amends ADR-049** (adds a **Workbench** item to the primary nav). **Single-repo (genesis) + one migration (m0017);** genesis-core / kiro-agent-sdk / genesis-workflows / genesis-appian-parser unchanged. **New web dep:** `@dnd-kit` (drag-and-drop; accessible; ADR-027 stack extension — approved with the user).
- **Decision:** Add a top-level **Workbench** surface. The Workbench holds a **curated set of per-application Kanban boards** — an app is explicitly **added** to the Workbench (an empty Workbench prompts "Add applications" → pick from any Genesis application → each added app gets its **own board** + a sub-tab). A board is a **Jira-style Kanban** over the application's **finalized stories** (aggregated across ALL the app's features' finalized backlogs — ADR-060), with **eight fixed vertical lanes in order: To Do → Design → Design Review → Implementation → Code Review → Verification → Deployment → Done**. A card = a story/task; a card's **lane IS its `kb_stories.status`** (single source of truth — no duplicated lane column). Stories are **not** auto-loaded: an **Import** action lists the app's finalized stories **not yet on the board** (grouped by feature/epic), the user **multi-selects in batches** and adds them (landing in **To Do**, i.e. `status='to-do'`). Cards are **dragged** between lanes (`@dnd-kit`); a drop **persists the new lane** (`status`) with `row_version` optimistic CAS. A card can be **removed from the board** (clears board membership only — the story stays in its feature's Stories tab). Clicking a card opens a **drawer** (over the board) reusing the Phase-32 story-detail content. Persistence = **m0017**: `workbench_boards` (the registry of apps added to the Workbench — one board per app) + `kb_board_cards` (which stories are on a board + per-lane `board_position`); `current_version` 16 → **17**. **This phase builds the board UI/UX + import + drag-persists-lane ONLY** — the *per-lane automation* (e.g. dragging into **Design** kicks off the design workflow, **Implementation** the build, etc.) is the subject of **future phases**; this phase lays the surface + the lane model they plug into.
- **Context:** After Phase 32 (ADR-060), a feature's stories are first-class, editable records carrying a forward-compat `status` (default `design`) that is **not surfaced**. The SDLC now needs **a place where the actual work happens** — a board where a lead pulls groomed stories into an execution pipeline and moves them through design → review → build → code-review → verification → deployment → done, with each lane eventually driving an automated Genesis workflow. Jira's board (the user's reference — `~/Documents/GSS/workbench-examples`) is the mental model: lanes with count badges, cards with a type icon + key + title + epic chip + labels, a card-detail panel, an Epic/Type/Label filter toolbar, and import/backlog controls. The board is **per application** (aggregating every feature's finalized stories) because execution is planned at the application level, not per feature. `kb_stories.status` already exists (m0016) and the domain already defines a `STORY_STAGE` machine (ADR-050) — this phase reconciles that machine to the eight user-chosen lanes (adds `to-do` + `design-review`; orders **deployment after verification**) and surfaces it.
- **Alternatives:** (a) auto-populate the board with all of an app's finalized stories — rejected (the user wants **explicit, batched import**, so a board starts empty and fills intentionally); (b) a board **per feature** — rejected (execution is planned per application; the board aggregates all features' stories); (c) store the lane in `kb_board_cards` separately from `kb_stories.status` — rejected (the user fixed **lane = status**; a second lane column would drift — the card table stores only membership + position, lane is read from status); (d) overload `kb_stories` with `on_board`/`board_position` columns instead of a `kb_board_cards` table — rejected (a membership table keeps the finalized-backlog `position` untouched and cleanly models add/remove + per-lane order; and `workbench_boards` is needed anyway for the curated add-apps registry); (e) **enforce** the ADR-050 `STORY_STAGE` transition table on every drag now — deferred (the user chose **free movement** this phase — any lane → any lane — so a drag is a **lane assignment**, not yet a gated lifecycle transition; when the per-lane automation ships, moves become real gated `LifecycleService.transition` calls with m0013 audit); (f) hand-rolled HTML5 drag-and-drop — rejected for accessibility in favour of `@dnd-kit` (keyboard sensor + ARIA); (g) a routed full-page card detail on the board (like Phase 32's) — the board uses a **drawer** (keeps board context) reusing the same detail content, while the routed `StoryDetailPage` remains for the Stories tab; (h) swimlanes (group rows by epic) — deferred (flat lanes; epic shown as a card chip); (i) render the app sub-tabs as literal top tabs — an implementation detail (a scroll/overflow tab-strip or a left list; the curated set is bounded so either works).
- **Consequences:** **New primary-nav item** (Workbench) — the one sanctioned shell edit (amends ADR-049; the ADR-056 no-shell-edit invariant is about *stages* plugging in, not about adding a new top-level surface). **m0017** adds `workbench_boards` (FK→ the applications table's uuid **ON DELETE CASCADE** — untracking an app removes its board) + `kb_board_cards` (FK→`workbench_boards(id)` + `kb_stories(id)`, both **ON DELETE CASCADE**; `UNIQUE(board_id, story_id)`); `current_version` → 17 (every `== 16` test bumps; the clean-install CI job migrates a fresh DB to v17 — the §7 lesson). **`LifecycleState` gains `TO_DO`/`DESIGN_REVIEW`** and `STORY_STAGE_TRANSITIONS` is reconciled to the 8-lane order (deployment after verification) — **forward-compat only, NOT enforced on drag this phase** (the drag writes `status` directly through the store with `row_version` CAS; the ADR-050 relaxation is deliberate + temporary + recorded here). Import sets `status='to-do'`; the finalized-backlog default (`design`, m0016) is unchanged for un-imported stories. **Genesis-only + m0017** (no core/SDK/workflows change). Reuses ADR-042/044/056 (Feature Workspace + intrinsic-to-app cascade), ADR-060 (finalized stories + `StoryStore`), ADR-050/25-08 (`row_version` CAS), ADR-027 (web stack — `@dnd-kit` added), ADR-028 (`/api` routing). **Out of scope (future phases):** the actual per-lane automation (design/impl/code-review/verification/deployment workflows triggered by a move); gated transitions + m0013 audit on moves; WIP limits; swimlanes; multi-board-per-app; card reordering persistence beyond a single position; assignees/points/sprints (single-user — ADR-026). Mirror in `bible/04` on Accept.


## ADR-062 — Workbench lane automation: the Design & Design Review lanes (Phase 34) — **Accepted**

> **Amendment (2026-09-11 — `story-design-analysis` v0.3.0, single-context design).** The design workflow is simplified to author the WHOLE design in ONE agent turn instead of a per-object loop. The original `plan_objects → design_object×N → synthesize → assemble` pipeline (+ the Phase-40 `attach_healing` patch/restart tier) broke cross-object coherence — each `design_object` ran in its OWN Kiro turn seeing only that one object, so it could not keep shared fields/naming/sequencing consistent across the ticket — and it made the output code-heavy for no benefit. New flow: `resolve_inputs → load_inputs → research` (grounded, one turn: mine Spec/UX/TD + ground the current state/code via @genesis-kb/@appian-dev → an implementation plan) `→ design` (ONE turn, full context: author the entire design body) `→ render` (deterministic wrap → one well-formed, script-free, Lavish-safe `design.html`) `→ verify` (grounded critic) `→` bounded **revise** (re-author with the critic's fixes as carry-forward guidance) `→ escalate`. Output is a LEAN implementation plan (per object: what exists / what changes / what to build, with targeted code only where it matters; process models described, not dumped node-by-node) — matching the Appian team's own `jarvis-design` skill. `attach_healing` is dropped HERE (the per-object patch tier is meaningless without granular blocks) but stays in feature-breakdown / technical-design / ux. `inputs_schema` unchanged → the genesis caller + `StoryDesignFinalizer` binding are unchanged (genesis-workflows-only release, **v0.18.0**). See `progress/phase-34-design-lane-automation.md`.
- **Status:** **Accepted** (2026-09-04, Phase 34; specs `specs/phase-34-design-lane-automation.md` + `phase-34-design-lane-automation/34-01..34-07`). **✅ SHIPPED (2026-09-05) — genesis v0.62.0 + genesis-workflows v0.16.0, CI green.** 34-02 remove design-doc → 34-03 story-design-analysis workflow → 34-04 backend (m0018 + StoryStageStore + design-start + StoryDesignFinalizer) → 34-05 web (drag confirm + card run states + Design Review workspace) → 34-06 review → 34-07 release. A post-build fix switched the board to a pointer-first collision so drops land on every lane. **Amends ADR-061** (the per-lane automation ADR-061 deferred now begins, for the first two lanes). **Multi-repo:** genesis (m0018 + backend + web) + genesis-workflows (add `story-design-analysis`; remove `design-doc`); genesis-core / kiro-agent-sdk / genesis-appian-parser unchanged. Mirror in `bible/04` on Accept.
- **Decision:** Make the Workbench **Design** and **Design Review** lanes *active*. Dragging a ticket into **Design** (from ANY lane) opens a **confirm dialog** — **Yes** moves the card to Design **and** launches (or **re-runs**, updating the same design) a grounded **`story-design-analysis`** ("Appian Ticket Design") workflow for that story; **No** just moves it to Design with no run. The workflow (modeled on `technical-design-analysis`, ADR-058) takes one story + its feature's finalized **Spec + UX Implementation Analysis + Technical Design**, **gathers** the ticket-relevant research into a file, then **grounds against the live Appian app** (structure via `@genesis-kb`, the ACTUAL code via `@appian-dev`, read-only) and writes an **object-level design HTML**: one `<section>` per object to create/modify, each tagged **NEW**/**UPDATE**, with granular change detail **and the actual code** to be written/added; **process models are NOT summarized** — each node is explained with the code for any node that needs it. Every agent node wears the ADR-011 reliability trio; a **grounded verification critic** re-checks the design (bounded → escalate); assembly is a **deterministic program** node (the Phase-30 "don't emit a huge doc in one turn" lesson). While the run is active the card is **locked** (non-draggable) and shows **"Design generation running" + a run link**; on **success** the card **auto-advances to Design Review** via an **audited `LifecycleService` transition** (m0013 — the first gated + audited Workbench move, delivering ADR-061's promise); on **failure** the card shows a **light-red background + "Workflow failed" + the run link** (draggable again — re-dragging into Design re-runs, updating the same design). A card in **Design Review** opens on click into a **full-page workspace** that reuses the Spec/TD experience (a bound **`story_design`** completion chat + an **annotatable Lavish preview** of `design.html`); the user's annotations flow to the agent, which **revises the design HTML**. Persistence for the per-story artifact = **m0018** `kb_story_stages` (+ `kb_story_stage_revisions`) — the per-`(story, stage)` analog of the m0015 per-`(feature, stage)` model; `current_version` 17 → **18**. A `StoryDesignFinalizer` (the run→story-artifact bridge, mirroring the `StageFinalizer` `_BINDINGS` registry — bound-run guard + idempotency + on-read recovery) does the done→design-review finalize. The superseded Phase-15 **`design-doc`** workflow is **removed** (from the library and the running app's local library).
- **Context:** Phase 33 (ADR-061) shipped the Workbench board but left every lane inert (a drag just persists `kb_stories.status`) and explicitly deferred the per-lane automation + gated/audited moves. The SDLC now needs the first lane to *do* something: turn a groomed ticket into a concrete, code-level Appian design a developer can build from — grounded in the feature's finished Spec/UX/Technical-Design and the live app. The Technical Design stage (ADR-058) already proved the grounded, decomposed, deterministically-assembled, critic-verified design workflow; the stage artifact model (m0015) + StageFinalizer + the annotatable stage workspace (ADR-057) already proved the artifact + completion-chat + review loop. This phase applies both **at the story grain**. The old `design-doc` workflow (Phase 15, a JIRA-ticket→Markdown design doc via dual-source Atlas/Jarvis research) is a different, superseded thing and is dropped.
- **Alternatives:** (a) store the design run/artifact on `kb_stories` columns — rejected in favour of a **per-story artifact table (m0018)** mirroring m0015, so later lanes (Implementation, Code Review, …) reuse the seam; (b) reuse the per-*feature*-stage m0015 `StageStore` for the story design — rejected (design is per story, not per feature/stage); (c) auto-start the design on drop (no dialog) — rejected (the user wants an explicit confirm, and a plain move must stay possible); (d) prompt only on To Do→Design — rejected (the user wants the prompt on entry from ANY lane, so rework/re-run is always available); (e) one big design agent turn — rejected (the Phase-30 timeout/truncation lesson → decompose by object + deterministic assemble); (f) summarize process models — rejected (the user requires per-node explanation + code); (g) derive the card's running/failed state from a live observer only — rejected (derive from the durable `runs` table so it's correct even if a `run.final` was missed — the §7 orphaned-worker lesson); (h) enforce the whole `STORY_STAGE` transition table on every drag now — deferred (manual drags stay free per the ADR-061 relaxation; only the automated design→design-review completion transition is gated + audited this phase); (i) build "leave Design Review / advance to Implementation" now — deferred to a later phase (manual drag for now). 
- **Consequences:** **m0018** adds `kb_story_stages` + `kb_story_stage_revisions` (FK→`kb_stories` ON DELETE CASCADE — a story removed / its app untracked cascades; ADR-042); `current_version` → 18 (every `== 17` test bumps; the clean-install CI job migrates a fresh DB to v18 — the §7 lesson). A new `POST /api/workbench/boards/{app}/cards/{story_id}/design/start` (move + launch/re-run; **fail-fast 409** on no dev-tagged env / app not synced / workflow not installed — the design must ground against the live app, mirroring `_launch_td`). A `StoryDesignFinalizer` observer + a `story_design` `ChatModeProfile`. The board card DTO gains `design_run_id`/`design_run_status`/`design_chat_session_id`/`design_status`. The **first audited Workbench lifecycle transition** (design→design-review via `LifecycleService`, m0013). A new web route `/workbench/:appUuid/cards/:storyId` (the Design Review workspace, reusing `StageArtifactWorkspace`/`AnnotatablePreviewDialog`/`ChatThread`). **New workflow** `story-design-analysis` (read-only `@genesis-kb`+`@appian-dev`, reliability trio, grounded critic, deterministic assemble); **`design-doc` removed** (`validate_library` count −1; uninstalled from the running app). **Read-only against Appian** — the design is proposal-only (it shows code, never writes/deploys it). Reuses ADR-058 (grounded design), ADR-057 (m0015 pattern + stage workspace + StageFinalizer), ADR-050/25-08 (LifecycleService + audit + `row_version`), ADR-011 (reliability trio), ADR-036/037 (read-only grounding), ADR-043/045 (Lavish review + the reused chat), ADR-028 (`/api`). **Out of scope (future phases):** leaving Design Review + every later lane's automation (Implementation/Code Review/Verification/Deployment); an explicit approve/complete control; enforcing the full transition table on manual drags; writing/deploying into Appian; WIP limits; multi-board-per-app; multi-user. Mirror in `bible/04` on Accept.

## ADR-063 — The Genesis Collaboration Hub: local-first with selective centralization (Phase 35–38) — **Accepted**
- **Status:** **Accepted** (2026-09-05; Phase 35 — Collaboration Foundations & Identity — SHIPPED as genesis **v0.63.0**; the substrate [`SyncProvider` seam + `CollaborationService` + `LocalHubProvider` + identity/teams + m0019] is built + gated opt-in/off-by-default. Phases 36–38 remain specs-drafted — specs `specs/phase-35-collaboration-foundations.md` [+ `35-01..35-07`], `specs/phase-36-genesis-hub-appian-app.md`, `specs/phase-37-hub-wireup.md`, `specs/phase-38-collaborative-sdlc.md`). **Amends ADR-026** (local single-user). The concrete Appian backend + contract is **ADR-064**. Mirrored in `bible/04`.
- **Decision:** Genesis remains a **local-first, single-user** application (works fully offline/solo), but gains an **opt-in** capability to **selectively centralize a defined subset of data** to a shared **Collaboration Hub** so a team (PO, UX, developers) can collaborate. **Shared** entities: the application **KB** (parse once, everyone pulls — as a **gzipped blob**, content-hash-deduped, `hydrate_from_blob` into the local SQLite read cache; the local KB stays the query/grounding substrate), **features + their published stage artifacts** (Spec/UX/Technical-Design/Breakdown — the artifact **bytes + metadata**), **stories/epics**, and **board status** (lane = a story's shared `status`). **Local-only** (never centralized): **chat, runs, the installed workflow catalog, documents, and personal memory**. **Shared memory is deferred** to a later phase. The transport is a **pluggable `SyncProvider` seam** (`genesis/collab/`, mirroring ADR-051's `AgentProvider` / ADR-052's `DocumentProvider`), so the Hub can be Appian now (ADR-064) and git/a service later. The interaction model: **publish-on-complete** (an explicit push of the *finished* artifact — the chat/run stay local) + **pull** (**auto** for read-only shared views + boards; **notify-then-apply** where a local draft exists; a manual **"Sync now"**; **pull-first** for the KB — a sync pulls the latest blob when newer, a full export+parse+publish happens only on a deliberate "refresh from Appian"). Synced entities carry a stable **`sync_uuid`** (client-generated; local int PKs collide across machines); concurrency = **optimistic `row_version` CAS → `HubConflict`** + a **soft advisory "in-progress by X"** marker (heartbeat/TTL) — **no hard lock**. Cross-stage dependency staleness is **notify-only with provenance** (record the upstream artifact versions a stage consumed; badge on republish; never auto-cascade/block). **Identity is self-asserted** at onboarding (name + Appian **username** + email — **Appian is not an identity provider** here); the **Appian username is the single canonical user id** everywhere (`published_by`/`modified_by`, `LifecycleEvent.actor`, the personal-memory `owner`). **Teams are a Genesis-owned, UUID-keyed Hub entity** (the dev environment has user accounts but no group structure). **Visibility is open** for now — an `owner_username` + `team_uuid` are **stamped** on shared entities as a forward-compat scoping seam, **not enforced**. The whole layer is **opt-in / off by default** — with no Hub configured, Genesis behaves exactly as today.
- **Context:** Genesis is deliberately local single-user (ADR-026), which is right for a solo engineer but blocks a team: three developers re-parse the *same* app; a PO's finished spec is invisible to the UX designer; a board's status is private. The team wants collaboration **without** giving up local-first (offline/solo must keep working) and **without** new infrastructure to host/secure. The work is **role-sequential with an explicit hand-off** (PO→UX→Dev), so it is **single-writer-per-artifact with publish/pull**, NOT concurrent co-editing — which means **no CRDT/OT/real-time engine is needed** (the key simplification). Genesis already has the seams: the provider-interface pattern (ADR-051/052), the DB-agnostic repositories (ADR-030), `row_version` CAS (m0014), the lifecycle `actor` seam (m0013, ADR-050), memory `scope=personal|shared` (ADR-053), and publish-on-complete patterns (the finalizers, Finalize Stories). Identity is the prerequisite (attribution is impossible without it) and is currently unwired.
- **Alternatives:** (a) **A dedicated hosted Genesis-Hub service + Postgres** — rejected: it reintroduces the hosting/auth/ops burden ADR-026/046 deliberately avoided, and would need multi-tenancy built. (b) **A git-repo Hub** (artifacts are files; GitLab is the trust boundary) — a strong low-infra alternative kept in reserve (weak for live boards, no semantic search); the `SyncProvider` seam keeps it swappable. (c) **Store the KB as normalized Appian records + a remote query MCP** — rejected: multi-hop graph traversal + the grounding hot path are expensive/fragile over a remote API and duplicate the query engine; the KB stays a **blob → local materialized read cache** (fast, offline, reuses the existing local MCP). (d) **CRDT / real-time co-editing** — rejected: the workflow is role-sequential; single-writer + CAS + a soft advisory suffices. (e) **Verified identity via Appian auth** — not possible (no whoami/IdP); self-asserted, canonical username; anti-spoofing parked. (f) **Sync everything (incl. chat/runs/memory)** — rejected: chat/runs/catalog/documents/personal-memory are private/local by design; shared memory is a hard cross-user graph merge, deferred. (g) **Hard/pessimistic locks** — rejected (fragile offline + with self-asserted identity); soft advisory + CAS instead. (h) **A separate Hub environment** — rejected: teams have one dev env; it doubles as the Hub (ADR-064).
- **Consequences:** A new **opt-in** collaboration layer (`genesis/collab/`: the `SyncProvider` Protocol + `CollaborationService` + a local/mock provider [Phase 35] + the Appian provider [Phase 37] + identity/teams). A migration (**m0019**, `current_version` 18→19) adds + backfills `sync_uuid` on the six synced tables, `row_version` where missing, and owner/team/provenance columns + local `collab_*` tables — additive + harmless for solo installs. Identity is finally threaded (`LifecycleEvent.actor` populated; `memory_owner_username` derives from the canonical username). Publish/pull is per-entity (KB blob → features/artifacts → stories → boards), reusing a shared sync-UX foundation (poll / Sync-now / notify-then-apply / offline). It is the **multi-user trigger** ADR-030 anticipated — but realized as a **pluggable publish/pull Hub**, NOT a Postgres swap of `genesis.db`. **The Hub is the first shared, networked, credential-bearing surface** — publishing is an explicit, authenticated, user-initiated act (a shared service account, ADR-064), consistent with "no silent outbound". **Amends ADR-026** (multi-user becomes possible — opt-in, selective, for the shared subset only; local-first + offline/solo operation stand). Relates to ADR-048 (per-env creds → the Hub key), ADR-047 (scheduler pulls), ADR-053 (shared memory becomes literally shared in a later phase). Delivered across Phases 35 (foundations), 36 (the Appian Hub app; ADR-064), 37 (wire-up: provider + KB + identity/teams), 38 (features/stories/boards + the collaboration UX + adoption). Mirror in `bible/04` on Accept.

## ADR-064 — The Genesis Hub Appian application + its frozen API contract (Phase 36) — **Accepted**
- **Status:** **Accepted** (2026-09-05, Phase 36 — **COMPLETE + live-validated** in the team dev env; spec `specs/phase-36-genesis-hub-appian-app.md` [+ `36-01..36-08`]; as-built `progress/phase-36-genesis-hub-appian-app.md`; contract `specs/phase-36-genesis-hub-appian-app/contract/`). The isolated `Genesis Hub` app is fully built: 11 UUID-keyed record types + 13 relationships + record-level security + groups/folders/9 constants, **11 Web APIs + 12 helper expression rules + the base64 blob store**, and a **frozen contract + fixtures** checked into genesis. **Validated end-to-end against the live env** with the service-account API key (all 7 write kinds w/ base-version CAS→409, unicode-lossless, story-item explode/reassemble, /changes, activity set/list/clear, blob put/dedup/versions/GET-lossless). The app **is** the Hub (ADR-063: the dev env, no separate Hub env); an installable package export is an optional portability step. **Realizes ADR-063.** Built by a separate write-capable Dev-MCP agent — NOT by Genesis (read-only against Appian per ADR-036/037). Mirror in `bible/04`.
- **Decision:** Realize the Collaboration Hub (ADR-063) as a **dedicated "Genesis Hub" Appian application** hosted in the team's **existing Appian dev environment** (the same environment Genesis already syncs — **no separate Hub environment**), exposing **Web APIs** that Genesis calls to publish/pull. The Hub holds **UUID-keyed record types** (`sync_uuid` + a per-record `version` + payload-carried attribution `created_by`/`modified_by` + `owner_username`/`team_uuid`): **Team, Membership, Feature, Epic, Story, BoardState, StageArtifact-metadata**; and **document-management record types** for the versioned **blobs** — **KbBlob** (one gzipped code-free KB parse-result per app) and **ArtifactBlob** (published stage-artifact HTML) — with **version history**, **content-hash dedup**, and **keep-last-N** retention. The **Web-API surface**: `PUT /records/{kind}/{sync_uuid}` (upsert with **base-version CAS → 409 `{current_version}`**, mapping to ADR-063's `HubConflict`), `GET /records/{kind}?since=` (paginated) / `GET /records/{kind}/{sync_uuid}`, `POST/GET /blobs/{kind}/{key}` (+ `/versions`; dedup 200-unchanged/201-new), `GET /changes?cursor=` (the change manifest + a `contract_version`), advisory-marker set/clear/list (TTL), and teams/memberships. A **shared service account** performs all writes (its API key rides the ADR-048 per-env credential store); **attribution is taken from the request payload**, not Appian auth. **Visibility is open** (owner/`team_uuid` tags, unenforced). The app is **isolated** from the customer applications Genesis analyzes — a distinct Appian application that Genesis never adds as a tracked subject app and never parses. A **frozen JSON contract + shared fixtures** are checked into the **genesis** repo as the authoritative interface Phase 37's `AppianHubProvider` implements + tests against (one source of truth for both sides).
- **Context:** ADR-063 needs a real shared backend. The team already has an Appian dev environment (no new infra), the team are Appian engineers who can build + maintain it, and Appian provides **document versioning** + **Smart Search** (AI semantic search across the data fabric incl. attached documents) natively + custom **Web APIs** (JSON, API-key auth). Because Genesis is **read-only against Appian** (ADR-036/037), Genesis must **not** build or write this app — a **separate agent with a write-capable Dev MCP** builds it from the Phase-36 spec, delivering an installable package. The load-bearing artifact is therefore the **frozen contract** so the Appian build and the Genesis client can proceed against one stable interface.
- **Alternatives:** (a) **Normalized KB records + a remote query MCP** — rejected (ADR-063 alt (c)): the KB is stored/served as a **blob**, queried locally. (b) **Genesis builds the Appian app** — rejected (violates the read-only-against-Appian posture; and the team already has a write-capable Dev-MCP agent for it). (c) **A generic external DB/service instead of Appian** — deferred behind the `SyncProvider` seam (git/service remain swappable). (d) **Per-user Appian credentials for authenticated attribution** — recommended but rejected for v1 (Appian isn't an IdP here; a shared service account writes, attribution is payload-carried; hardening parked). (e) **Enforced per-team record security now** — deferred (open visibility; tags stamped for later).
- **Consequences:** A new Appian application (record types + document/blob store + Web APIs + service account + an installable, versioned package + an install/upgrade runbook) built + maintained **outside** the genesis repo (Appian-side; **no genesis version tag** from Phase 36). The genesis-repo footprint is the **checked-in frozen contract + fixtures** (reused by Phase 37's provider tests) + optionally a typed client stub. The contract is **versioned** (`contract_version`) so Genesis can detect a mismatch. The Hub app must stay **isolated** (Phase 37 enforces the subject-app exclusion by `app_uuid`). Blob sizes are modest (a large app's KB ≈ 1–2 MB gzipped — well within document limits). **Synced-record-type text tiers honored** (Text 255 / Long Text 4000 / **Extra Long Text 64000**, max 3 per record type): `description`/AC fit without truncation; a story's variable-length lists (`acceptance_criteria`/`questions`/`labels`) are **normalized into a `GH Story Item` child record type** (exploded/reassembled by the Web API) — the **Genesis-side local model stays JSON, unchanged**; the sync is **lossless** (a round-trip fidelity gate). Reuses ADR-048 (the service-account credential store). Realizes ADR-063. Mirror in `bible/04` on Accept.

## ADR-065 — Two-toggle collaboration enablement (Settings switch gated on Hub availability) (post-Phase-38) — **Accepted**
- **Decision:** Collaboration is active only when BOTH gates are on: the **env master** `GENESIS_COLLAB_ENABLED` (builds the provider at boot) AND a persisted **Settings-level toggle** (`ui_enabled`, in Settings → Collaboration). The Settings toggle defaults OFF and can only be turned ON when the Genesis Hub app is reachable in the dev env (a `GET /collab/availability` guard; `PUT /collab/config` → 409 otherwise). The Hub URL is derived from the dev-tagged env (`{dev.url}/suite/webapi`); the Hub app UUID is a one-time static field. Persisted at `~/.genesis/collab.json` (no migration).
- **Context:** ADR-063 shipped a single env-only opt-in. Users needed to enable/disable from the UI and, critically, be prevented from enabling when the Hub app isn't deployed/reachable (so a mis-timed enable can't break publish/pull). The env master alone couldn't express "reachable → safe to turn on".
- **Alternatives:** (a) env-only (ADR-063) — no in-app control, no availability guard; (b) a per-Appian-application toggle — rejected (the user wanted a single Genesis-level switch); (c) auto-enable when the Hub is reachable — rejected (enablement must be explicit).
- **Consequences:** `is_enabled()` = provider-built AND `ui_enabled`; `_require()` gates all publish/pull (Settings toggle is live, no restart). Genesis-only, shipped v0.66.0; **v0.66.1** fixed the derived Hub base to include the `/suite/webapi` Web-API mount. See bible §5 ADR-065.


## Amendment (2026-09-09, genesis v0.69.0) — explicit Workbench board membership (amends ADR-061/063/064)
Board membership moved from **derived** (`reconcile_board_membership` carded every finalized story of the app;
the v0.68.0 backend auto-pull loop re-ran it continuously) to **explicit + shared**: a new
`kb_stories.on_board` flag (migration m0020, `current_version`→20) set on Import / cleared on remove, carried
in the story sync payload; reconcile cards only `on_board=1`. Finalized/new stories default to status `to-do`
(board entry lane), not `design`. The Genesis Hub `GH Story` record type + Web APIs gain an additive
`on_board` (0/1) field so membership syncs to teammates (round-trip verified). Deferred: puller-side
remove-propagation (delete a card when a teammate clears `on_board`). See bible/04 amendment + tracker §6.


## ADR-066 — Run inspection & node observability: capture what the agent was given & produced, per iteration (Phase 39) — **Accepted** (SHIPPED genesis v0.70.0)
- **Decision:** Rebuild the run-detail node experience into **single-click summary (a new node `description` + basic per-execution metrics) + a large adaptive turn-explorer modal**. genesis-core **additively captures the rendered prompt (as a blackboard-file pointer), attached artifacts, a generic `_iteration` grouping label, and `attempt`** on the turn events (no schema change — event log + blackboard, honoring ADR-010/018 "no bulk inline"). genesis adds a **per-iteration fold** (`fold_iterations`) + endpoint and a **`GraphNode.description`** passthrough. The modal's left rail is an **adaptive Pass › Item › Attempt › Turn tree** (depth = reality); the right pane shows a turn's full prompt / artifacts / conversation / output / metrics.
- **Context:** Today clicking a node dumps everything yet hides what matters — the prompt sent, the artifacts provided, and per-iteration output/credits/timing are not captured (`kiro_node` never emits the prompt) and everything is folded per-node. This is the platform's core surface.
- **Alternatives:** (a) inline the prompt in `run_events` — rejected (bulk in the event log, ADR-010/018); (b) a rigid fixed Pass/Item/Attempt nesting — rejected (mostly-empty levels; the adaptive tree matches reality, the LangSmith/Braintrust convention); (c) backfill old runs — rejected (never captured; new-runs-only).
- **Consequences:** new-runs-only; a `/dev` mockup gates the build; multi-repo additive release (genesis-core → genesis → genesis-workflows for node descriptions + `_iteration` stamps); `CORE_MAJOR` unchanged; no genesis.db migration. See `specs/phase-39-run-inspection-observability.md`.

## ADR-067 — Grounded artifact verification & cost-aware self-healing: the second reliability tier (Phase 40) — **Accepted** (SHIPPED genesis-core v0.9.7 + genesis-workflows v0.17.0)
- **Decision:** Add a **second reliability tier beside the ADR-011 trio** as a first-class genesis-core construct **`attach_healing`**: `verify (grounded critic) → heal (agent judges blast radius) → {patch flagged items in place → re-verify | one guided full restart} → escalate (HITL gate)`, bounded by `META.healing {max_heal:1, max_restart:1}`. `verify` + `heal` are agent nodes that each still wear the trio. New core contracts: **`VerificationReport`** (item-keyed, sourced fixes) + **`HealDecision`** (patch|restart + carry-forward guidance). All four analysis workflows adopt it, replacing the wasteful "revise re-runs everything."
- **Context:** On a `verify` failure, feature-breakdown re-breaks ALL epics from scratch; technical-design/story-design re-run `synthesize` which cannot fix the frozen per-block content; ux re-synthesizes wholesale. Credits (ADR-032) are a first-class cost and this is the largest avoidable waste.
- **Alternatives:** (a) per-workflow bespoke fixes — rejected (this is a core concept; must be solid + uniform); (b) overload the ADR-011 trio — rejected (different scope: whole-artifact vs single-turn); (c) unbounded reflection — rejected (credit blow-up; bounded 1-heal + 1-restart → human).
- **Consequences:** complements ADR-011; genesis-core additive (`CORE_MAJOR` unchanged) + a reliability-lint extension; genesis-workflows adopts in all four workflows (structured verify + a heal agent each). Land feature-breakdown first. See `specs/phase-40-self-healing-reliability.md`.


## ADR-038/040 amendment — Phase 41 (Dev MCP 26.6.90 + SAIL CLI, genesis v0.72.1 + genesis-workflows v0.19.0)
- **Dev MCP 26.6.90 (ADR-038):** the bundle's default auth flipped to **browser**, so `appian-dev` pins a static `LCP_AUTH_METHOD=basic` (browser/SSO auth deferred → `specs/backlog/devmcp-browser-sso-auth.md`); **`LCP_API_PATH` is dropped** (the bundle defaults it) and removed end-to-end from the env registry/API/web (back-compat load kept). Allowlist +5 read tools (72 total); read-only posture unchanged (`LCP_TOOL_MODE=readonly` not implemented in 26.6.90). `truststore` auto-trusts corporate CAs.
- **SAIL CLI (ADR-040):** a second managed-native CLI, **installed from the Dev MCP bundle** in the same `appian-dev` install action (host-platform binary; macOS quarantine cleared; version from `BUILD-INFO.txt`). Fully wired to be callable (`cli-registry` `sail` + `SailClient` + `ctx.extras['sail']`; basic auth from the dev-tagged env via the ADR-048 seam; isolated `SAIL_HOME`) with **no consumer yet**. See `progress/phase-41-devmcp-upgrade-and-sail-cli.md`.


## ADR-068 — Write-capable Appian implementation lane: Genesis implements object-level code (Phase 42) — **Accepted**
- **Status:** **Accepted** — SHIPPED 2026-09-24 (Phase 42; genesis-core v0.9.8 + genesis v0.73.0 + genesis-workflows v0.20.0, CI green; the Appian Hub Object-Wiki record types built + live-validated). Specs `specs/phase-42-code-implementation.md` + `phase-42-code-implementation/42-01..42-09`. Genesis's **first environment-mutating capability.** **Amends ADR-021** (pre_mutation), **ADR-036/037** (read-only against Appian), **ADR-038** (read-only Dev-MCP allowlist), and **supersedes ADR-062's proposal-only clause** for the Implementation lane. Multi-repo: genesis + genesis-workflows (+ genesis-core only if the ADR-069 skill primitive lands in core). Mirror in `bible/04` on Accept.
- **Decision:** Make the Workbench **Implementation** lane *active* and write-capable. Dragging a story **Design Review → Implementation** (from any lane) opens a **confirm dialog** whose **Yes is the single, blanket approval** for every object change in that story's completed design; it moves the card + launches an unattended **`story-implementation` ("Ticket Implementation")** workflow. The workflow: **(1) reverify** the story's design against the feature's Technical Design (a mismatch **escalates** to a HITL gate: proceed-anyway / send-back-to-Design-Review); **(2) prepare a local, temporary rollback document** — the current code + object **version** (`listObjectVersions` + the `get*` tools) of every object the design will *update*, new objects noted "delete to roll back", **no indirect dependents**; **(3) implement** — a **single agent** (armed with the Appian skills, ADR-069, and Dev-MCP **write** tools) iterates object-by-object over the design and applies the changes to the **dev-tagged environment only** (ADR-048 creds); **(4) verify** only the objects this run touched (`validateDesignObject`/`validateExpression`/`test*`); **(5) heal** on failure (`attach_healing`, ADR-067 — write fixes in place → re-verify | one guided restart → escalate); **(6) update the Object Wiki** (ADR-070) and move the card to **Code Review** (an audited `LifecycleService` `submit-review` transition, m0013). **No object is ever deleted** — a design that removes/retires an object instead **marks the object's description "deprecated by Genesis" via update**; the write allowlist **excludes every `delete*` tool**. Write capability is enabled by a **dedicated, write-scoped managed-native MCP entry `appian-dev-write`** (all `create*`/`update*` for all object types) injected **only** by the implement/heal nodes — the shared `appian-dev` stays literally read-only for chat / KB grounding / design (`node.tools ∩ server.allowlist`, ADR-029). A **read-only review surface** (implementation report + rollback doc + basic info) is reachable from the card in both Implementation and Code Review.
- **Context:** Everything through Phase 41 reads the environment and writes documents; the read-only posture (ADR-021/036/037/038, ADR-062) was an explicit placeholder "until a stable Dev MCP makes object-level writes safe." Phase 41 adopted **Dev MCP 26.6.90**, which exposes **full object CRUD** (157 tools tagged `meta.action_type=GET|CREATE|UPDATE|DELETE`) with **no server-side readonly gate** (`LCP_TOOL_MODE=readonly` documented but unimplemented) — so writes are enabled purely by widening Genesis's allowlist. The Phase-34 Design automation already proved the drag-confirm → bound run → finalizer → audited lane transition pattern; the verify/rollback Dev-MCP tools are already allowlisted; `attach_healing` (ADR-067) already models verify→heal. This is the SDLC's centre and the natural next lane.
- **Alternatives:** (a) **A per-object `pre_mutation` gate** (strict ADR-021) — rejected by the user: the human already approved by dragging into Implementation + reviewing the design; a per-object gate would make an unattended workflow interactive. The safety net is the reverify step + the rollback doc + verify/heal + dev-env-only. (b) **Widen the shared `appian-dev` allowlist** and rely on per-node `tools=` — rejected in favour of a **dedicated `appian-dev-write` entry** (defense in depth + clean audit; the read entry stays provably read-only). (c) **Allow deletes** (the design may retire an object) — rejected: autopilot deletes are too dangerous; **deprecate-in-description** instead (the `appian` skill's own delete workflow demands human confirmation anyway). (d) **A per-object implement loop** (program-driven) — rejected: the user wants a **single agent** that iterates internally with the skill's validate-then-iterate loop (accepting that a very large ticket leans on that loop + healing rather than a program map). (e) **Write to a separate build/impl environment** — n/a: Genesis has one dev-tagged env; writes target it. (f) **Auto KB re-sync after implementing** — deferred (backlog `kb-resync-after-implementation.md`; delta sync already exists, only the auto-trigger is deferred).
- **Consequences:** genesis + genesis-workflows (+ Appian Hub for the wiki, ADR-070). New: the `appian-dev-write` registry entry; the `story-implementation` workflow (reliability trio per agent; `attach_healing`; the escalation gate; write MCP only on implement/heal; **no `delete*` anywhere**); a Workbench implementation-start endpoint + a `StoryImplementationFinalizer` (done → code-review, audited; on-read recovery; **no completion chat** — unattended); a read-only review surface; the drag-confirm. **The KB stays read-only + code-free (ADR-037)** — the environment changes; the local KB reflects them only after a (manual/scheduled) `sync-application mode=delta` "Refresh" (auto-trigger deferred). Writes are bounded to the **dev-tagged env** (ADR-048) and to **create/update** (never delete); concurrency leans on the Dev MCP's own version stale-write protection. Preserves ADR-001 (LangGraph owns the implementation control flow; the agent doesn't orchestrate), ADR-011/067 (reliability + healing), ADR-050 (`LifecycleService` + m0013 audit), ADR-061/062 (the Workbench lane-automation pattern). **This is the largest posture change in the program — recorded, deliberate, and gated behind an explicit human drag on the dev environment only.** Mirror in `bible/04` on Accept.

## ADR-069 — Workflow-node skill provisioning: inject a Kiro skill into a workflow agent session (Phase 42) — **Accepted**
- **Status:** **Accepted** — SHIPPED 2026-09-24 (Phase 42, sub-phase 42-03; genesis-core v0.9.8, CORE_MAJOR unchanged). Spec `specs/phase-42-code-implementation/42-03-workflow-node-skill-provisioning.md`. **Extends ADR-034** (skills were chat-only). genesis (± genesis-core if the primitive lands in core). Mirror in `bible/04` on Accept.
- **Decision:** Provide a shippable mechanism to **inject a Kiro skill into a workflow agent node's session**. Because `kiro_node` runs with `cwd = the run blackboard` and kiro-cli auto-discovers skills from `<cwd>/.kiro/skills/`, Genesis **provisions the named skill(s) into the run blackboard's `.kiro/skills/<id>/`** at launch (the worker copies them from the managed skills workspace / the genesis-workflows skills library before the agent turn) — so a workflow can declare "this node runs with skill X" and get it deterministically, rather than relying on the host's global `~/.kiro/skills`. For Phase 42, the **`appian`** skill (mandatory Appian-MCP domain knowledge) is provisioned for the implement/verify/heal nodes and **`appian-object-generation`** additionally for the implement node.
- **Context:** ADR-034 established Skills as filesystem-provisioned into a managed **chat** workspace (`~/.genesis/.kiro/skills/`), explicitly deferring "workflow-node skills." The Implementation workflow's implement agent needs the `appian` domain rules (naming, relationship rules, dependency order, UUID handling, deletion policy) + the `appian-object-generation` create/update-via-lcp-mcp-server skill to write correct objects. Relying on the host's global `~/.kiro/skills/appian` is not shippable (a fresh Genesis install has no guarantee it's there); the skill must be provisioned by Genesis into the run.
- **Alternatives:** (a) **Rely on the global `~/.kiro/skills`** — rejected (not shippable/deterministic; a clean install wouldn't have it). (b) **Inline the skill content into the node prompt** — rejected (bloats the prompt every turn; the skill's reference files are large and loaded on demand — the whole point of the SKILL.md mechanism). (c) **Set `KIRO_HOME` to relocate skills** — rejected (the §7 lesson: it also relocates the user's agents/sessions/auth). (d) **A wire param on `session/new`** — rejected (skills are filesystem-discovered, not an ACP wire param — the Phase-14 spike finding).
- **Consequences:** A small additive mechanism (the worker provisions declared skills into the run's `.kiro/skills/` before an agent turn; a workflow node declares its skills). If a genesis-core primitive is cleanest (`kiro_node(skills=[...])`), it is additive, `CORE_MAJOR` unchanged. Preserves ADR-001/011 (the skill is instruction context for a narrow agent node, not orchestration) and the ADR-034 safety posture. Reusable by any future write/author workflow. Mirror in `bible/04` on Accept.

## ADR-070 — The Object Wiki: a local-first, Hub-shared, append-only per-object change ledger (Phase 42) — **Accepted**
- **Status:** **Accepted** — SHIPPED 2026-09-24 (Phase 42, sub-phase 42-06; genesis v0.73.0 m0021 + the Appian Hub `GH Object Wiki Page`/`Entry` record types, live-validated). Spec `specs/phase-42-code-implementation/42-06-object-wiki.md`. Reuses **ADR-063/065** (the collaboration substrate) + **additive to ADR-064** (a new Genesis Hub record type, built by the separate write-capable Appian agent). genesis (m0021) + the Appian Hub. Mirror in `bible/04` on Accept.
- **Decision:** Genesis maintains an **Object Wiki** — a durable, per-object record of *what changed and why*, accumulated as objects are implemented across tickets. Model = **two tables** (the MediaWiki page+revision × data-dictionary business/technical split × append-only audit-ledger synthesis): **`wiki_object_pages`** (one row per Appian object, keyed `(app_uuid, object_uuid)`, with a mutable `current_summary`/`latest_entry_id`) + **`wiki_object_entries`** (**append-only**, one immutable row per change: `change_kind` ∈ {created, updated, deprecated}, a **business_description** [what changed for the business], a **technical_description** [what changed in the object — e.g. "added a rule input; new branch for X"], the originating **story** [`story_key`/`story_sync_uuid`] + an `is_bugfix`/`change_reason` flag, the **author**, the **timestamp**, and the resulting **object_version**). **No object code is ever stored.** The Implementation workflow's `author_wiki` step (a single wiki-authoring agent, ADR-068 step 6) writes one entry per object it touched. The wiki is **local-first** (the local tables are the primary write target and always succeed), **published to the Genesis Hub when available**, and **kept in sync** (teammates' entries pulled) — the same publish/pull pattern as features/stories/boards (ADR-063), so the Hub aggregates object-level change history from all users when collaboration is on, without being a hard dependency.
- **Context:** Once Genesis implements objects across many tickets, the single most valuable missing artifact is a per-object history: "what is this object, why does it exist, what changed for it and in which ticket, business- and technically." Appian itself doesn't carry that narrative (it has versions, not intent). The wiki is that narrative — a data-dictionary/changelog hybrid — and it must be **shared** (an object is touched by many users across tickets), which the collaboration Hub already provides. Research converged on the canonical shape: a page per subject + append-only revisions (MediaWiki), a technical-vs-business description split (data dictionary vs business glossary), and an append-only ledger (one row per event).
- **Alternatives:** (a) **Hub-authoritative, always-read-from-Hub** (an earlier user framing) — reconsidered and rejected in favour of the **local-first** collab pattern already used everywhere (write local, publish + pull when available; no hard Hub dependency — implementation must run whether or not collaboration is enabled). (b) **Store the object code in the wiki** — rejected (ADR-037 code-free; the code lives in Appian + the rollback doc; the wiki stores intent, not code). (c) **A single denormalized table** (page fields repeated on every entry) — rejected in favour of page + entries (clean append-only history + one mutable page pointer; collab-friendly since entries publish once and never conflict). (d) **Reuse the KB `kb_objects` rows** — rejected (the KB is code-free structure rebuilt per sync; the wiki is human/agent-authored intent that must persist across syncs and be shared — a distinct concern). (e) **Agents read the wiki as grounding/memory now** — deferred (backlog `wiki-as-agent-memory.md`; powerful, but a separate capability).
- **Consequences:** **m0021** (`current_version` 20→21) adds `wiki_object_pages` + `wiki_object_entries` (+ `sync_uuid`/`row_version`/provenance for collab). New: `genesis/kb/object_wiki.py::ObjectWikiStore`; two `collab/service.py` `_BINDINGS` entries (`wiki_page` [parent = global `app_uuid`] + `wiki_entry` [parent = `wiki_page`]) + publish/pull + autopull integration; a **new Genesis Hub record type** (`GH Object Wiki Page` + `GH Object Wiki Entry`, or a normalized pair) **built by the separate write-capable Appian agent** — additive to the frozen ADR-064 contract (round-trip fidelity gate, like the v0.69.0 `on_board` addition). Append-only entries make sync conflict-free (each entry publishes once). Preserves ADR-063 (opt-in/local-first), ADR-037 (code-free), ADR-030 (SQLite). Pairs with ADR-068 (the workflow that authors it). Mirror in `bible/04` on Accept.

## ADR-071 — The unified Story Workspace: one consistent, consolidated story view (Phase 43) — **Accepted**
- **Status:** **Accepted** — SHIPPED 2026-09-24 (genesis v0.74.0; CI green; genesis-only, web + a thin read endpoint; **no migration**). Specs `specs/phase-43-unified-story-workspace.md` + `phase-43-unified-story-workspace/43-01..43-05`. **Amends the story-view *presentation*** of ADR-060 (StoryDetailPage), ADR-061 (the board card drawer), ADR-062 (the Design-Review workspace routing), ADR-068 (the implementation review surface) — their data/artifacts are unchanged; only how a story is presented is unified. Mirror in `bible/04` on Accept.
- **Decision:** Replace the three disjoint story surfaces (the feature `StoryDetailPage`; the board `BoardCardDrawer`; the lane-routed `StoryCardPage` → `StoryDesignWorkspace` | `ImplementationReviewWorkspace`) with **one canonical Story Workspace page** at **`/applications/:appUuid/stories/:storyId`**, reached from **every** entry point (the feature Stories tab, every board lane, legacy-route redirects). The page = a persistent header + **tabs**: **Overview** (always — details/AC/questions + inline Edit/Delete), **Design** (when a design stage exists — the design doc read-only + an **"Edit / chat"** button that opens the existing design chat **in a new browser tab**, enabled only in Design/Design-Review, read-only afterward), **Implementation** (when an implementation stage exists — the implementation report + objects-modified table + rollback document, read-only). Tabs render **only** when their artifacts exist; the page **lands on the stage-relevant tab**. A **single documents-viewer chrome** gives every document tab the same chrome + a **type label** ("Design document" / "Implementation report" / "Objects modified" / "Rollback document") and dispatches to the appropriate existing renderer (themed HTML / sandboxed iframe / `MarkdownView` / table). A **consolidated, board-independent read endpoint** feeds the page (`StoryStageStore.get_for_story` directly), so a story reachable from the feature side but **not on a board** still resolves (Overview only) and documents "light up" once it has been through the board.
- **Context:** Today the screen a user gets when opening a story depends on where they clicked and the card's lane — three surfaces, each showing only a slice (core details XOR the design chat XOR the implementation docs), decided by `BoardPage.openCardView` lane branching. There is no single place to see "everything about this story", and the look-and-feel changes as the card advances. The artifacts already exist (design.html; implementation report/rollback/objects) and reusable renderers already exist (`AnnotatablePreviewDialog`, `MarkdownView`, the sandboxed report iframe, `ChatThread`); the gap is purely presentation + a board-independent read.
- **Alternatives:** (a) **Keep two routes** (feature-side + board-side) — rejected: the user wants one canonical route from anywhere. (b) **Keep the To-Do drawer for quick peek** — rejected: fully-consistent means always the same page. (c) **Inline the design chat inside the Design tab** — rejected: the user chose a new-browser-tab hand-off to the existing chat workspace (keeps the chat surface unchanged). (d) **A single scroll of all documents** — rejected in favour of tabs (avoid dumping; the user asked for meaningful separation). (e) **Board-scoped reads only** — rejected: the feature side must resolve a story with no board card, so the read is board-independent.
- **Consequences:** genesis-only. New: a consolidated read endpoint (`…/stories/{id}/workspace`) + relaxing the design-artifact/implementation-report reads to story-scoped (dropping the Phase-42 Q16 lane gate — redundant since a tab renders only when its artifact exists); a `StoryWorkspacePage` (header + tabs) + a thin `StoryDocument` chrome (the one net-new component) + `defaultStoryTab` (a pure, tested helper); the board `openCardView` collapses to a single navigate, the `BoardCardDrawer` is deleted (Remove-from-board relocates to the page header), and `StoryDetailPage`/`StoryCardPage` become redirects (the design chat workspace stays as the new-tab target). **No new write surface, no new auth, no migration.** Preserves ADR-055 (design language), ADR-043 (Lavish read view), ADR-028 (`/api` + typed client), and the underlying stage data model (ADR-060/062/068 unchanged). Mirror in `bible/04` on Accept.

## ADR-072 — Global human-readable story identifier (GNS_000001) (Phase 44) — **Accepted**

- **Status:** **Accepted** — SHIPPED 2026-09-25 (genesis v0.75.0; CI green; genesis-only; adds migration `m0022`, DB → v22). Spec: `specs/phase-44-fixes-bundle.md` (fix 3). Mirror in `bible/04` on Accept.
- **Context.** Finalized stories currently take `kb_stories.key` from the breakdown's backlog id (usually blank), so a story has no meaningful, shareable identifier. Users need a stable, human-readable id that is unique across the whole install and visible to anyone who pulls the story from the Hub.
- **Decision.** Assign each finalized (and manually-added) story a **globally unique, monotonic, human-readable** identifier **`GNS_<6-digit>`** (e.g. `GNS_000001`), allocated at write time from a durable counter table **`kb_sequences`** (m0022; `current_version` 21 → 22) inside the finalize/create transaction (serialized writes), and stored in the existing `kb_stories.key` column. The id is **assigned locally** and **rides the existing story sync payload** to the Genesis Hub — `key` is a shared, non-`_LOCAL_ONLY` column already carried by the `story` binding, and the `GH Story` record already has a key field, so there is **no Hub/contract change**. **Epics keep** their workstream-derived key (the scheme applies to stories only). **Existing** stories are **not** backfilled (they keep their current key / blank).
- **Scope.** A **single global** sequence across all stories install-wide (chosen over per-feature/per-app for guaranteed uniqueness + cross-story meaning).
- **Alternatives rejected.** Deriving from `MAX(key)` (gaps + race-prone); per-feature/per-app scoping (not globally unique); a Hub-side sequence (would require a Hub change — explicitly out).
- **Consequences.** A new `kb_sequences` counter table (the only Phase-44 schema change); allocation happens inside the existing write transaction; the id displays on the stories grid, the story detail/workspace header, and the board card. Mirror in `reference/decision-log.md` (here) + `bible/04-adrs-and-constraints.md` on Accept.

## ADR-073 — Environment package management: the only sanctioned non-design-object write (Phase 45) — **Accepted**

- **Status:** **Accepted** — 2026-10-13, SHIPPED in genesis-appian-parser v0.3.0 → genesis v0.76.0 → genesis-workflows v0.21.0 (Phase 45). Drafted 2026-10-12. Spec: `specs/phase-45-incremental-delta-sync.md` (+ `45-05` §5 as built). Mirrored in `bible/04`. As built: the client also bisects a failed `addPackageObjects` batch (one unresolvable object fails its whole batch on 26.6.110).
- **Context.** Since Phase 16 every sync/KB path is read-only against Appian (ADR-036/037/038); the only write capability is the Phase-42 Implementation lane (ADR-068, design objects via `appian-dev-write`). Dev MCP 26.6.105+ adds package-management tools; an incremental KB sync needs to create a package, add the changed objects, export it and delete it. A later phase will also maintain one deployment package per implemented story.
- **Decision.** Package management (`createPackage`, `addPackageObjects`, `getPackage`, `listPackages`, `deletePackage`; plus the read-only `listObjects`) is sanctioned as the **only non-design-object write**, performed in this phase **exclusively by Genesis workflow code** through one client (`genesis/kb/dev_packages.py::DevMcpPackages`) over a direct Dev MCP session. The tools also get a **separate registry entry `appian-dev-packages`** (same managed binary + env; agent-facing allowlist excludes `deletePackage` and the DB-script tools) so a future agent node can be granted package maintenance explicitly; **no agent or chat is granted it in this phase**. The client enforces, in code: a fixed tool allowlist; `deletePackage` only for packages whose name starts with `genesis-delta-` (verified via `getPackage`); temporary delta packages are deleted in a `finally` and stale `genesis-delta-*` leftovers are swept at the start of each run. `listObjects` joins the read-only `appian-dev` allowlist.
- **Alternatives rejected.** No registry entry at all (blocks future agent use); adding the tools to `appian-dev-write` (mixes sync writes with the Implementation lane's object writes); one persistent `genesis-kb-sync` package refilled each run (a permanent Genesis artifact in the customer app; correctness depends on every refill).
- **Consequences.** Amends ADR-036/037/038 for this narrow write. Future implementation packages (backlog `implementation-packages.md`) reuse the client and can never be deleted by it. Requires Dev MCP **26.6.110** (matching the site plugin — the 26.6.105+ version gate).

## ADR-074 — Incremental, package-scoped KB sync (Phase 45) — **Accepted**

- **Status:** **Accepted** — 2026-10-13, SHIPPED in genesis-appian-parser v0.3.0 → genesis v0.76.0 → genesis-workflows v0.21.0 (Phase 45). Drafted 2026-10-12. Spec: `specs/phase-45-incremental-delta-sync.md` (+ `45-03`..`45-09`, each with an as-built section). Mirrored in `bible/04`. As built: the package holds the changed objects + `delta_roots` (all PMs/sites/web APIs/control panels, record types with actions/views, label documents, entry points); the first sync after a parser-minor upgrade is full; KB auto-pull also polls the Hub's KB version (the live Hub emits no blob change rows). Follow-up: `specs/backlog/incremental-sync-performance.md`.
- **Context.** The only refresh path is a full re-export (16-07 Option A); true incremental sync was deferred for lack of an Appian changed-objects API (`backlog/phase-16-deferred.md` §1.3). `listObjects` + package export now provide one. Evidence (`45-01-findings.md`): a live trial on merge-assist-dev (22 changed objects → 0.11 MB package, export 8.9 s); today's whole-app delta merge would shrink the KB 2,763 → 41 objects on a partial package; a KB-aware parse is lossless (edges 2,605/2,605; bundles 202/202 identical).
- **Decision.** An `incremental` sync mode: list objects modified since the last successful sync (UTC, one-day look-back on the date filter + exact timestamp filter) → temporary package of the **changed objects + all current entry-point roots** → Deployment REST export → `parse(zip, known_objects, known_edges)` (references resolved against the KB; whole-app bundles and derived fields) → `KbStore.apply(mode='incremental')` (touches only package objects and their outgoing edges; never removes objects; replaces bundles; updates derived graph fields in place). **Deletions are ignored** by incremental syncs. A sync **falls back to a full re-export** when the last full sync is ≥ 7 days old or the change set exceeds 500 objects / 25% of the app (configurable). After every successful sync a deterministic **snapshot built from the KB** is published to the Hub (existing blob format), and the always-on auto-pull also hydrates the KB. One **global, user-configurable schedule** (Settings → General): every N hours within a window, or fixed times; default every 4 h 08:00–20:00 IST, weekdays, enabled; with collaboration on, a per-machine "run scheduled syncs on this machine" switch (default off). Refresh = incremental with the auto rules; a separate Full sync action.
- **Alternatives rejected.** Inventory-diff deletion detection on every delta (270 s per run for 2.7k objects); updating only bundles touched by changed objects (a typical delta touches ~95% of bundles anyway — 212/222 for the last real delta); publishing the run's `result.json` (a partial result would wipe teammates' KBs on hydrate).
- **Consequences.** genesis-appian-parser v0.3.0 (KB-aware incremental parse, `root_uuid` fix); migration **m0023** (`scheduled_jobs.options_json/user_modified`, `kb_syncs.details_json`; DB → v23); `kb_syncs.kind` gains `full`/`incremental` (legacy `delta` = full); amends ADR-047 (user-configurable schedule; `application-sync` re-enabled) and refines ADR-063 (publish after every sync; KB auto-pull). Objects that `listObjects` doesn't return (AI Skills, Knowledge-Center root folders, the Application) and objects newly associated without modification refresh only on the weekly full sync.

## ADR-075 — Spec clause model and story↔spec traceability (Phase 46) — **Accepted**

- **Status:** **Accepted** — 2026-10-15, SHIPPED in genesis v0.77.0 → genesis-workflows v0.22.0 (Phase 46; m0024 → DB v24). Drafted 2026-10-14 (Phase 46 spec set: `specs/phase-46-spec-change-requests.md` + `phase-46-spec-change-requests/46-01..46-11`; findings `46-01-findings.md`). Mirrored in `bible/04`.
- **Context.** A feature's spec keeps changing after its stories exist (stand-up questions → PO edits). Genesis cannot say which of a feature's 100+ stories a spec change affects: the spec is free HTML with no stable structure (`_STEERING_SPEC`), the breakdown reads it as flattened text, and stories carry no reference back to the spec (`kb_stories` has only a free-text `dev_note_ref`). Research (DOORS, Jama, Polarion, Codebeamer, Doorstop, Kiro specs, Spec Kit, Linear, academic trace-link recovery) shows the working pattern is stable requirement IDs + links captured at derivation + content-fingerprint change detection; post-hoc AI recovery tops out around 80–85% and should only suggest.
- **Decision.** (1) Every spec section (`h2`–`h4`) and clause (`p`, leaf `li`, table row, `dt`/`dd`, `blockquote`, `pre`) carries a hidden `data-cid="c-<8 hex>"` ID. The agent is told to preserve IDs, but **program code owns them**: a normalizer runs after every spec-chat turn and before milestones/CR steps, keeps valid IDs, re-anchors dropped ones (exact fingerprint, then fuzzy ratio ≥ 0.85 in-section / ≥ 0.92 document-wide), mints new ones, never reuses an issued ID, and never changes text or other attributes. Labels (`§3.2-1`) are computed from document order and never stored. (2) Each clause has a fingerprint `sha256(normalized text)[:16]`. (3) The breakdown receives clause-tagged spec text and records `clauseRefs` per story (validated); Finalize stores them as `kb_stories.spec_refs` (`clause_id`, `fingerprint`, `origin` ∈ breakdown|cr|manual, `linked_at`). A link is suspect when its fingerprint differs from the clause's. (4) The spec preview shows clause labels and per-clause story coverage (uncovered clauses visible). (5) **Existing stories are left as they are** (user decision): no backfill or AI linking; only features whose breakdown ran with a clause map (*traceable*) get coverage and change requests — legacy features keep today's behaviour (Reopen).
- **Alternatives rejected.** Section/heading-level links (one edit flags whole sections); post-hoc AI linking as the primary mechanism (accuracy ceiling, opposite-meaning blind spot of embeddings); visible requirement numbers written by the agent (renumbering churn, agent errors); a separate clause table (the clause map is computed from HTML in milliseconds).
- **Consequences.** Amends ADR-042 (the spec HTML gets program-maintained IDs), ADR-059 (breakdown output gains `clauseRefs` + `specRevision`), ADR-060 (Finalize carries spec references; also fixes the dropped epic `workstreamRef`). m0024 adds `kb_stories.spec_refs`. `beautifulsoup4` becomes a direct pinned dependency. Basis for ADR-076.

## ADR-076 — Spec change requests: a chat-driven CR, a program-applied plan (Phase 46) — **Accepted**

- **Status:** **Accepted** — 2026-10-15, SHIPPED in genesis v0.77.0 → genesis-workflows v0.22.0 (Phase 46). Drafted 2026-10-14 (same spec set). Mirrored in `bible/04`.
- **Context.** Once a feature's breakdown is complete, editing the spec silently invalidates stories, the breakdown, UX Design and Technical Design; and every downstream run reads the spec's working copy, so unfinished PO edits leak into developer runs. The user wants the whole change handled from the spec's existing chat, with nothing taking effect until a final confirmation, and a document per change.
- **Decision.** (1) Once the breakdown stage is `completed` or the stories are finalized, a Completed spec offers **Initiate change request** instead of Reopen; this opens **CR-n** (per feature) and moves the spec to the new status **`under-change`** (`completed –initiate-change→ under-change –apply-change|discard-change→ completed`; preconditions make the rows unreachable elsewhere; `LifecycleService.allowed` becomes precondition-aware). One open CR per spec. (2) The PO edits the spec in the **same chat** (one chat per spec; each CR begins with a visible divider and fresh context files; agent-visible system notes replace transcript-only notes). (3) While a CR is open every downstream consumer reads the **last completed revision**; milestone saves are disabled. (4) **Analyze impact:** program code diffs the base revision against the working copy (unchanged / moved / formatting / modified / added / removed), finds linked stories (or backlog items when not finalized) and writes `impact-input.json`; the agent writes a structured **plan** (`genesis.cr-plan/1`: one decision per affected item — `update` / `no_change` / `remove` — plus new stories and answers to questions); program code validates it (completeness, IDs, lane rule, Gherkin, coverage of new clauses) and renders the **"CR-n Impact Analysis"** document from it. A plan is stale when the spec changed after the analysis. (5) **Lane rule:** To Do/Design stories may be updated; Design Review and later are not touched unless the user explicitly asks (and confirms in the Apply dialog). (6) **Apply changes** executes exactly the validated plan in one transaction — story updates/creations/removals, spec references and fingerprints, story change histories, a new spec revision, the CR row and the audited status change — then freezes the document as *Applied*, posts a chat divider and publishes. In backlog mode Apply rewrites the breakdown's embedded backlog and re-renders `breakdown.html` (a genesis port of the workflow renderer, kept identical by a parity test). **Discard** restores the base revision and changes no story. (7) Stories record `change_log` and question `answers`; UX/TD derive a notify-only "spec changed (CR-n)" badge from their recorded consumed spec revision. (8) The Hub gains `GH Story Item` item types `spec_ref` / `answer` / `change` and a `spec_change_request` record kind with the frozen document as a blob (additive).
- **Alternatives rejected.** A separate review screen outside the chat (the user prefers one place); one chat per CR (loses context; one chat + file-based memory instead); letting the agent write stories directly (no single human confirmation; ADR-031/045); regenerating the whole breakdown on every change (cost, churn, weak audit); a second review cycle after Apply (the PO is the author of the change).
- **Consequences.** Amends ADR-050 (new spec state + transitions, precondition-aware `allowed`), refines ADR-031/045 (chat proposes; the Apply button commits through program code), extends ADR-063/064 (additive Hub contract), reuses ADR-011/012 (the breakdown workflow's agent nodes keep the trio; no workflow import in genesis — the backlog renderer port is kept identical by a parity test), ADR-043 (Lavish on the CR document), ADR-060/061/062 (stories, boards, design re-run). m0024: `kb_spec_change_requests`, `kb_stories.answers` / `change_log`, `chat_messages.meta_json`; DB → v24. Releases genesis v0.77.0 → genesis-workflows v0.22.0.
- **As built (2026-10-15).** Every build decision is recorded in its sub-spec (46-05 §11, 46-06 §10, 46-07 §14, 46-08 §9,
  46-09 §10–§11) and the findings (§5.7–§5.12). Notable refinements: a garbage plan reads as `current` with a V1 error;
  Discard freezes the *Discarded* document; Apply's confirmation also covers answers on locked stories; the design re-run
  flag covers Design **and** Design Review; story trace elements travel as compact JSON strings in `GH Story Item`
  (item types `spec_ref` / `answer` / `change`; an absent key leaves them alone); a new Hub kind `spec_change_request` with
  the frozen document as an artifact blob `<feature_sync_uuid>:cr-<nn>`; manual answers auto-publish; a conflict merge is
  written locally; `GH_records_upsert` passes `rawBody` so timestamps round-trip byte-for-byte; a pull never re-applies a
  version the machine already holds (46-10 live finding).

## ADR-077 — Tiered, program-compiled agent context and role agents (Phase 47) — **Accepted**

- **Status:** **Accepted** — 2026-10-20.
- **Status:** **Accepted** — 2026-10-20 (Phase 47; project-tracker only, no Genesis release). Spec:
  `specs/phase-47-agent-context-system.md` + `47-01..47-10`; review `reviews/47-09-review.md` (SHIP, round 3); as-built
  `progress/phase-47-agent-context-system.md`.
- **Context.** "Read the bible" loaded ~1.12 MB (~300K tokens; 45–50 % of a 1M window) of mixed rules, state and
  history into every session, and grew 20–40K tokens per phase. Rules were only as reliable as the agent's recall of a
  huge context; a from-scratch rewrite of the corpus had already failed (120–200 sessions).
- **Decision.** (1) Context loads in tiers: **L0** always (`context/L0-core.md`, `bible/02`, `bible/07`, a one-line digest
  of **every** ADR and lesson, the area catalog, `context/state/current.md`; ≈1.5 % of the window); **L1** per role
  (agent prompt, coding standards, skills read on demand by absolute path); **L2** per task — `genesis-ctx pack` compiles
  the sub-spec's context manifest + area tags + path globs: **full text** for direct hits (manifest ids, path hits) and
  their amendment chains (everything that amends a loaded ADR, transitively; what a seed amends, one hop), **one line +
  id** for area-only hits; **L3** on demand (`archive/`, history via `genesis-ctx search --archive`). (2) Rules are
  selected **by program** (sidecar TOML tags in `context/tags/`, `context/areas.toml`); semantic search is never used to
  select rules. (3) History is moved verbatim to `archive/`; a strict `verify-lossless` proves no baseline paragraph is
  missing. (4) One home per fact; digests are generated (`genesis-ctx index`) and guarded by `genesis-ctx lint`.
  (5) Five Kiro-CLI-3 role agents (`genesis-spec/dev/review/release/docs`, JSON profiles, `claude-opus-5.5` pinned) with
  scoped `permissions` + a `shell-guard.sh` PreToolUse hook (blocks git push/tag and out-of-scope shell writes even under
  `--trust-all-tools`; only genesis-release may push/tag, always asking) are installed globally from
  `project-tracker/genesis/agent-system/` by `install.sh` / `update.sh` / `uninstall.sh`. (6) `genesis-docs` does the
  phase write-back; `genesis-dev` records an **As built** section per sub-spec and spawns `genesis-review` as a sub-agent.
- **Alternatives rejected.** Trimming the bible (growth continues); rewriting the corpus from scratch (cost ∝ corpus);
  role agents that still read the bible (problem moved, not solved); semantic search for rule selection (fuzzy recall
  is the wrong tool for non-negotiables); a second routing level (controlled evidence: never helps, can hurt).
- **Consequences.** Replaces the bible's "read every chunk" and, for the active layer only, "never summarize" (the
  archive stays verbatim). Every sub-spec from Phase 48 carries a `## Context manifest` listing areas, ADR/lesson ids
  and code paths. Agents are launched from the root workspace with `kiro-cli --v3 chat --agent genesis-<role>`, never
  with `--trust-all-tools`. Known limits (backlog `phase-47-follow-ups.md`): allow-listed commands that write through
  flags (B2, accepted minor); skills are listed by path in prompts because the V3 build does not register profile
  skills on `chat --agent`. No Genesis code, runtime or ADR-001..076 change.

## ADR-078 — The Test Design stage and the test model (Phase 49) — **Accepted**

- **Status:** **Accepted** — 2026-10-31, SHIPPED in genesis v0.79.0 → genesis-workflows v0.23.0 (Phase 49; m0025 → DB v25). Proposed 2026-10-26 (spec set `specs/phase-49-test-design.md` §12 + `49-01..49-09`; findings `49-01-findings.md`); review `reviews/49-08-review.md` (SHIP after H3); as built `progress/phase-49-test-design.md`.
- **Context.** Genesis takes a feature from Spec to finalized `GNS_` stories and implements them in the dev environment, increasingly by agentic workflows that change many objects quickly, but nothing recorded how a feature is tested. Part 1 of a testing framework needs tests as structured, identified, editable records that a later execution engine (part 2) can attach scripts to. Research (ISTQB, ISO/IEC/IEEE 29119, Azure Test Plans, Xray, Zephyr Scale, TestRail) gives the vocabulary: a test suite groups test scenarios (procedures), each an ordered list of test cases with preconditions and an expected result. Detail: `specs/phase-49-test-design/49-01-findings.md` §3–§7 (D1–D4, D11, D14–D16, F1–F13).
- **Decision.** (1) A fifth feature stage, **Test Design** (`test_design`), starts only after the Feature Breakdown is completed **and** the stories are finalized, enforced on both sides (409 + locked card, L-063; a web descriptor `gate` beside `requires`). (2) The `test-design-analysis` workflow writes cases per epic first, then one scenario turn over the whole case pool, a program assemble (HTML + embedded canonical JSON) and a grounded coverage critic with heal-in-place (ADR-011/067, L-064/L-076); the completion chat edits the document. (3) **Finalize once** turns the document into records: one suite per feature (no own id), ordered **scenarios** (`TS-000001`) that reference reusable **cases** (`TC-000001`) of the same suite; ids from `kb_sequences` inside the transaction, never reused or renumbered (the ADR-072 pattern). A case has a title, Given/When/Then, type (positive/negative/boundary/end-to-end), priority and automation status. (4) Cases and scenarios move **Draft → Ready → Retired** through `LifecycleService` (ADR-050); Finalize and accepted top-ups create Ready, manual adds start Draft; after Finalize removal is **Retire** (hard delete only for an unreferenced Draft); re-run and Reopen are refused after Finalize. (5) After Finalize, a **top-up** run proposes additions for chosen stories, accepted one by one into new records. (6) A generic CSV export (one row per case). (7) Test records are **local only**: the stage is refused on publish, left out of adoption and skipped on pull (`LOCAL_ONLY_STAGES`); the tables carry the collab columns for a later Hub phase.
- **Alternatives rejected.** Test Design before the breakdown (backlog ids are reassigned per run, so links would not last; the shipped breakdown would change); a parallel stage plus a linking step (another agent step, another place for links to go stale); per-scenario agent turns (cross-item duplication, L-076); copies of a case per scenario (no reuse, impact would find duplicates); re-finalize that replaces everything (breaks ids and future scripts); `GNTC_`/`GNTS_` ids (look like `GNS_`); Hub sync now (frozen-contract change, Appian build and two-machine acceptance).
- **Consequences.** Amends ADR-056: one more plug-in stage, gated on "stories finalized" (a second gate form beside ADR-058's stage prerequisites). m0025 adds seven tables and two `kb_sequences` rows (DB → v25). Basis for ADR-079 (the traceability that drives impact analysis). Machine-unique ids are a prerequisite of the later Hub phase (backlog `specs/backlog/phase-49-follow-ups.md`). Shipped in genesis v0.79.0 → genesis-workflows v0.23.0 (`test-design-analysis` 0.1.0).

## ADR-079 — Test traceability and test impact analysis (Phase 49) — **Accepted**

- **Status:** **Accepted** — 2026-10-31, SHIPPED in genesis v0.79.0 (Phase 49; m0025 → DB v25). Proposed 2026-10-26 (same spec set, umbrella §12); built in 49-02 (links + fingerprints), 49-05 (resolution, linker, impact engine) and 49-06 (routes); as built `progress/phase-49-test-design.md`.
- **Context.** Agentic implementation and edits made outside Genesis change many Appian objects; without links from tests to stories and objects, nobody can say which tests a change puts at risk. Upstream documents name objects, not UUIDs, and planned (NEW) objects have no UUID until they are built and synced. The Object Wiki is sparse (implemented or pulled objects only). Detail: `specs/phase-49-test-design/49-01-findings.md` §2.3–§2.4, D5–D10, R1–R8.
- **Decision.** (1) **Only cases store links.** A case links to the `GNS_` stories it verifies, each link holding a fingerprint of the story's title + acceptance criteria (the ADR-075 pattern): a changed story shows its cases **Needs review**, never auto-rewritten; Mark reviewed refreshes the fingerprint. A case links to objects by `(app_uuid, object_uuid)` + name and type (no FK to the wiki table, no stub wiki pages), with an origin `design` / `implementation` / `sync` / `manual`. Scenario and suite object sets are computed on read. (2) **Genesis program code resolves objects** and keeps a UUID only when the local KB has a current `kb_objects` row for it; otherwise it matches name + type, else the link stays **unresolved** (an agent's UUID is never trusted). Needs review, *suspect* (the object's `diff_hash` changed) and *object removed* are derived on read. (3) **Link maintenance is deterministic and level-triggered:** when a story's implementation completes, every case linked to that story gets every object the story changed (safe selection); after a KB sync, unresolved links resolve; a startup reconcile and an on-demand resolve on the suite, case, scenario, object and impact reads recover anything missed (L-058), taking a write lock only when work is pending. (4) **Impact analysis** is application-scoped and computed on demand from picked objects, a story or a KB sync: a program walks `kb_dependencies` **inbound** over current edges (no 200-object cap), labels hits direct (0 hops) or indirect (N hops; default 2, range 1–5), excludes retired cases, and groups suite → scenario → case, direct first. An object removed in the chosen sync is a direct hit labelled *object removed*. The route stores no impact data and makes no Hub call; it may resolve pending object links first.
- **Alternatives rejected.** Linking to `wiki_object_pages` (most objects unlinkable, or the wiki and the Hub flooded with empty pages, against ADR-070); storing scenario/suite object sets (they drift from their cases); resolve-only at implementation (misses objects the design did not predict); per-case agent judgement at implementation (credits per change, silent errors); direct-only impact (misses "rule changed → interface calls it → its cases"); a stored impact report (deferred to the backlog); auto-rewriting cases on a story change.
- **Consequences.** Complements ADR-070 (the wiki stays append-only and implementation-authored; its object page lists the cases covering the object) and ADR-075 (the same fingerprinted trace-link pattern, one level down: spec clause → story → test case; no stored case↔clause link). The `StoryImplementationFinalizer` runs the linker best-effort after submit-review; a sync observer runs the resolver. Hub sync of the links and a clause ↔ story ↔ test matrix are backlog (`specs/backlog/phase-49-follow-ups.md`). Shipped in genesis v0.79.0.

## ADR-080 — The platform is one repository (Phase 50) — **Accepted**

- **Status:** **Accepted** — 2026-11-01, SHIPPED in genesis v0.80.0 → genesis-workflows v0.24.0 (Phase 50; no migration, DB v25). Proposed 2026-10-31 (spec set `specs/phase-50-platform-monorepo.md` §12 + `50-01..50-09`; scope of the amendments confirmed by the user as D14); review `reviews/50-08-review.md` (SHIP; H1 + H2 SHIP); as built `progress/phase-50-platform-monorepo.md`.
- **Context.** The platform was split across four code repos that always shipped together: `genesis` pinned `genesis-core`, `kiro-agent-sdk` and `genesis-appian-parser` by `git+ssh` tag, and `genesis-core` pinned the SDK the same way. A change that crossed them needed a tag, a pin bump and a second tag per repo, and the pins drifted (L-057). Nothing outside Genesis uses the libraries. `genesis` and `genesis-core` are also names of unrelated projects on public PyPI, so a bare internal dependency name could be resolved there (dependency confusion). Detail: `specs/phase-50-platform-monorepo/50-01-findings.md` §2–§6 (D1–D22).
- **Decision.** (1) The genesis repo holds the app at its root and genesis-core, kiro-agent-sdk and genesis-appian-parser under `packages/<name>/`, imported with `git subtree add` without squash so every original commit and SHA is kept (old library tags stay in the archived repos). (2) No internal package declares another internal package as a dependency; every install path (installer, updater, CI, developer setup) runs the one command `scripts/install-packages.sh`, which installs the three local packages and the app in one `pip install`, so an internal name is never looked up on a package index. The `genesis` CLI checks for the three libraries before its first internal import and exits 1 with one line naming them and the fix. Tests guard both: `tests/test_no_internal_dependencies.py` and `tests/test_platform_packages.py` (each library installed from this repo's `packages/<name>`). (3) All four packages share one version, equal to the repo tag; `tests/test_version_sync.py` fails on any mismatch. Compatibility is carried by explicit constants: `CORE_MAJOR` (the ADR-019 loader gate, unchanged at 1) and the parser's `KB_FORMAT_VERSION` (1 = parser 0.3.x output; bumped only when the parse output needs a full re-sync; `sync-application` compares it instead of the parser's minor version). (4) genesis-workflows stays a separate repo and pins `genesis-core`, `kiro-agent-sdk` (runtime) and `genesis-appian-parser` (dev) as `…/genesis.git@vX.Y.Z#subdirectory=packages/<name>` and the dev `genesis` pin as `…/genesis.git@vX.Y.Z`, all on one tag; its CI gate 9 (`ci/check_internal_pins.py`, stdlib only) enforces that before anything is installed. (5) CI runs every package's lint and tests on every pipeline, one parallel job per package. (6) The old repos are archived read-only with a pointer README, never deleted.
- **Alternatives rejected.** Keeping four repos with tag pins (the drift and double tags this phase removes). Moving the app under `packages/` too (layout B: symmetry for about three times the path changes). Bare internal dependency names or self-referencing git refs (public-PyPI resolution; a release commit naming a tag that does not exist yet). Separate per-package versions (bookkeeping and drift; the parser's minor version drove full re-syncs, so it first moved to an explicit constant). A squashed or fresh-copy import, or `git filter-repo` (loses or rewrites SHAs cited in the docs). Path-filtered library CI jobs (a stale filter list skips tests silently, L-030). uv or another packaging tool; publishing to a package index. Deleting the old repos.
- **Consequences.** Amends ADR-019: the `CORE_MAJOR` loader gate and additive-only-within-a-major stay; genesis-core no longer has its own semver, its pip version is the platform version. Amends ADR-046: distribution is still clone + venv + install + git-tag self-update, but the install step is `scripts/install-packages.sh` over the local packages instead of `pip install .` with `git+ssh` tag pins; the updater runs the target tag's script. An install of genesis ≤ v0.79.0 must be reinstalled, not updated through the banner (its old updater runs `pip install .` and keeps the old libraries). The agent system routes the moved code under the same area names (`context/areas.toml`), and an area glob matching nothing is a lint error. Old history: `git blame` or `git log <subtree-merge>^2 -- <old path>` (path-limited `git log` on `packages/<name>` shows only the merge). Shipped in genesis v0.80.0 → genesis-workflows v0.24.0.

## ADR-081 — Test automation architecture: an action library, case scripts and program-run executions (Phase 51) — **Accepted**

- **Status:** **Accepted** — 2026-11-08, SHIPPED in playwright-appian v0.3.0 → genesis v0.81.0 → genesis-workflows v0.25.0 (Phase 51; m0026–m0028, DB v28; live acceptance open, D38). Proposed 2026-11-03 (`specs/phase-51-test-execution-engine/adr-drafts.md`, corrected against D20–D38 at the write-back); built in 51-04..51-11 and 51-14..51-18; review `reviews/51-12-review.md` (Re-run 2 SHIP, code level); as built `progress/phase-51-test-execution-engine.md`.
- **Context.** Phase 49 (ADR-078/079) records *what* to test: suites, ordered `TS-` scenarios of reusable `TC-` cases, linked to stories and objects. Nothing ran them. Phase 51 adds *how*: scripts that drive the Appian UI through `playwright-appian` (`apwt`), shared so a change to one screen is fixed once, and results with history. The industry rule is that test code lives in version control and its metadata in the test-management store; Playwright's own recipe is installed Node → `npm ci` → `npx playwright install` → `npx playwright test`. Detail: `specs/phase-51-test-execution-engine/51-01-findings.md` §4–§5 and D1, D2, D9, D10, D14, D16, D17, D20, D21, D24, D27–D29, D33–D36.
- **Decision.** (1) **Storage split (D1).** Test **code** lives as files in one **git repository per application** under `~/.genesis/testing/apps/<app_uuid>/` (F4), a self-contained npm + Playwright project (exact-version lockfile, own `node_modules`, the vendored `playwright-appian` tarball, D4) runnable on its own and portable to CI. Genesis writes the files and commits. The **catalog** — ids, contracts, where-used, suites, executions, results — lives in `genesis.db`, which records each file's workspace-relative path and content hash so an edit outside Genesis is detected ("changed outside Genesis", then Adopt). (2) **Layers, references only (D2).** **Actions** (`ACT-000001`) are the library; **data setups** (`DS-000001`) are named shared preconditions (action calls run as a main role plus any extra roles the setup declares, producing named outputs, D36); a **case script** (one per `TC-`) holds that case's When + Then; **scenario specs** are generated from the Phase 49 `TS-` scenarios (ordered cases + the scenario's data setup), committed, regenerated before every execution and never hand-edited; suites reference scenarios. Every piece of code exists in one file; `kb_test_refs` is a derived index of the code's imports. **A contract lives only in the code** (the literal `inputs`/`outputs` and roles in `defineAction`/`defineSetup`/`defineCase`): the catalog stores a copy read from the code, the item page shows it read-only, and every consumer reads it through one reader, the workspace's TypeScript scanner (`lib/scan-refs.mjs`) (D27, D37). (3) **Regression suite (D9, D21).** One per application: references to feature scenarios plus its own regression scenarios (same `TS-` sequence) whose steps may use any non-retired case of the same application; feature scenarios keep Phase 49's same-suite rule. A retired referenced scenario stays in the suite, shown as not run; a delete that removes references or steps writes a suite change note. (4) **Data setups (D10, D36).** Built once per execution and shared by the scenarios that name them (data is shared, browser state never); a scenario flagged *changes shared data* gets a private instance; a setup that fails marks its scenarios **Blocked**; implemented as Playwright setup projects, each depending on an `auth:<role>` project for every role it declares. (5) **Executions are program-only.** A test execution (`TE-000001`, kind verification / regression / impact / ad-hoc) runs no agent, from a clean export of the **committed** workspace at a recorded commit (`git archive` into the run folder, D16.7); a verification execution runs committed HEAD plus its own recorded overlay (D24). It records the QA environment, the commit and the `playwright-appian` / Playwright versions, and stores results per scenario and per case step (passed / failed / flaky / blocked / skipped / not-run, attempts, duration, error, attachments). One retry; fail-then-pass is **flaky**, never failed; a scenario flaky in ≥ 3 of its last 10 results gets a flaky badge (D14). One execution at a time per machine (F7). (6) **Library lifecycle (D16, D20, D28).** Actions and setups move **Draft → Ready → Retired** through `LifecycleService` (ADR-050). Items are created from a template, from a recording (`action-capture`, D13; optionally also a data setup, D34) or by the composer (`setup-composer`, library items only, D35), and agent-written items join the library only as reviewed proposals. A **data setup** is Ready after a passing Replay at its current code. An **action** never replays alone: it becomes Ready when a library execution of committed code passes a scenario or setup in which the action's own `test.step` ran and passed at its current code (proven in use; Run dependents re-proves it; verification executions never count); a restored action returns to Draft. A code change to a Ready item moves it back to Draft (the audited, program-only `changed` edge). Status never gates runs. Retire is refused while a non-retired action, setup, case script or scenario uses the item (the refusal names them); hard delete only for an item nothing ever referenced. Save = write → typecheck the workspace → one git commit; a breaking contract change (remove/rename an input or output, add a required input) is refused while the item is used (Save as new offered); a save that changes nothing says "No changes". (7) **Scheduling (D11).** One fixed backend job, `regression-run`, runs the due applications' regression executions one at a time; each application's cadence (off / daily / weekly, days, time) lives inside that one job's options (`options.apps`), written through the schedule store's settings path; off by default (F13). (8) **Local only (D17).** The new tables carry the m0019 collab columns, unused; `ACT-`/`DS-`/`TE-` ids are per-machine counters (as `TC-`/`TS-`) and must be made machine-unique before any sharing phase. (9) **Reports** are served from their own loopback origin with no `/api` (ADR-085).
- **Alternatives rejected.** Code in the database (no diffs, history or revert; not runnable by plain Playwright); one JSON library file (merge conflicts, no per-item history); copying steps into each scenario (a screen change is fixed in N places); agent-run executions (non-reproducible, credits per run; the agent authors, the program runs); a separate regression scenario model (duplicates Phase 49 scenarios); `globalSetup` for data (one failure blocks everything; Playwright recommends project dependencies); a contract form beside the code (two homes for one fact; the form's edits were silently ignored, 51-12 MJ2); a standalone replay of an action (it has no starting page or state to run from, 51-12 m5); a second, regex reader of roles (it disagreed with the scanner, 51-12 R-MJ1); serving reports from the app's own origin (ADR-085); quarantine of flaky tests now (deferred).
- **Consequences.** Amends ADR-078: `automation_status` takes the values not-automated · automated · broken (store validated; it follows the case's script binding and its last run); a scenario may be owned by the application's regression suite and reference other features' cases; a scenario may name a data setup. Amends ADR-047: the fixed, backend-defined job list stays, and `regression-run` is one fixed job whose per-application cadence is user-written inside its options — the first job with per-app entries. m0026 (DB → v26) rebuilds `kb_test_suites` (`kind` feature | regression, nullable `feature_id`, `app_uuid`; the first table rebuild in Genesis, run by the migration runner's new `foreign_keys_off` flag with a `foreign_key_check` before commit) and adds the settings, users, actions, setups, case-script, refs, regression-item, execution, result and capture tables, the scenario columns `setup_id` / `changes_shared_data` and three `kb_sequences` rows; m0027 adds `kb_regression_notes`; m0028 adds `kb_test_captures.request_json` (DB v28). Result rows are kept forever — a later scenario or case delete leaves them with the stored `scenario_key` / `case_key` — while trace/screenshot/report files follow ADR-022 retention (the newest 20 executions per application keep files, F11). `playwright-appian` stays its own repository with its own design record (D19); Genesis ADRs cover only how Genesis uses it. Basis for ADR-082 (where tests run), ADR-083 (how agents reach the browser), ADR-084 (the Verification lane) and ADR-085 (where reports are served).

## ADR-082 — The QA environment and test data writes (Phase 51) — **Accepted**

- **Status:** **Accepted** — 2026-11-08, SHIPPED in genesis v0.81.0 (Phase 51; built in 51-05, 51-09, 51-16/51-17; D22 settled the ADR-021 amendment). Proposed 2026-11-03 (`adr-drafts.md`); as built `progress/phase-51-test-execution-engine.md`.
- **Context.** Every Genesis write to Appian before Phase 51 was either a design-object write in the Implementation lane (ADR-068) or a `genesis-delta-*` package (ADR-073), both on the single dev-tagged environment (ADR-036/048). Running tests means creating, changing and deleting **application data** — evaluations, vendors, ratings — and doing it on Dev would pollute the environment the KB syncs from. Environments carried a free-text `type` and a single-select `is_dev` flag (`genesis/config/environments.py`). Detail: `specs/phase-51-test-execution-engine/51-01-findings.md` D5, D7, D8, D22, D33, D35, D36, F2, F3, F12.
- **Decision.** (1) **Environment type replaces the dev toggle:** Dev, QA, UAT, Production, Other; exactly one Dev (as before — KB sync, Implementation writes, core MCP credentials) and at most one **QA**, the testing environment. `type` is the stored home and `is_dev` a compatibility mirror (an explicit `is_dev: false` from an older client still wins). Migration on read: `is_dev: true` → Dev; an old free-text `type` → Production when it reads prod/production, else Other, with the old text kept in `notes` (F3). (2) **Every test execution and every agent browser session runs on the QA environment only** — story verification, regression, impact and ad-hoc runs, recordings, setup replays and composed-setup replays; there is no per-run environment choice. With no QA environment the Deployment → Verification drag is refused with a dialog that names Settings → Environments (F2). Genesis refuses to run tests when the QA host equals the Dev host or any other environment's host. (3) **Only the application's test users** (D5): a role key, label and username per application in `genesis.db`, the password in the SecretProvider under `testusers-<app hash>/<ROLE>_PASSWORD` (F12), never in a file or the agent's view; Settings warns when a username matches the Dev-MCP service account. A run signs in every role it needs (a data setup may declare several, D36), each role's credentials only in the subprocess that signs it in; readiness requires a test user with a password for each. (4) **Application data through the UI only:** sessions are pinned to the QA site with `apwt --allow-host`; no design objects, no MCP write tools, no deployments. (5) **Approvals:** the Verification confirm dialog is the single blanket approval for a story's run; turning a regression schedule on is the approval for its scheduled runs; every other run the person starts with a click is its own approval — Record workflow (the `action-capture` replay), Compose with AI (`setup-composer`), a data setup's Replay, Run now, Run impacted tests, Run dependents and an ad-hoc run (D33, D35). There are no per-step gates, and agent sessions run in `apwt --mode full` (every step lands in the session's action log, which the run keeps). (6) Every run uses unique per-run values so runs never collide; there is no automatic cleanup (QA data accumulates; cleanup actions can be library actions later). (7) The Deployment lane stays manual (D7): the user deploys dev → QA with their usual Appian deployment.
- **Alternatives rejected.** Testing on Dev (pollutes the KB source and the Implementation lane's environment); a per-run environment choice (several places where tests can run, harder to reason about); the Dev-MCP service account as the test user (a privileged identity driving the UI); a confirm on destructive-looking agent actions (QA exists to be written to — the host allow-list and the test-user rule are the boundary; the user dropped it); a `pre_mutation` gate inside each testing workflow (it would repeat the approval the person just gave with the click); Genesis deploying dev → QA now (needs ADR-068/073 amendments, a rollback design and its own gate — deferred).
- **Consequences.** Amends ADR-068: Implementation stays the only lane that mutates **design objects**; QA **application data** written through the UI by the test users is a second, narrower sanctioned write, on a different environment. Amends ADR-021 (D22): like ADR-068's Implementation confirm, the approvals of decision (5) replace the `pre_mutation` gate for these writes; `story-verification`, `test-execution`, `action-capture`, `setup-composer` and the `regression-run` job carry no `pre_mutation` gate, and ADR-021's "required before any write" no longer covers QA application data written through the UI as test users. ADR-036/048's single Dev environment is unchanged; the environment model gains a type. The application's Testing → Setup view holds the QA site path and the test users (D15). Automated dev → QA deployment and QA data cleanup are later phases.

## ADR-083 — Phase 51 browser agents and the isolation boundary (an accepted risk until Phase 52) — **Accepted**

- **Status:** **Accepted** — 2026-11-08, SHIPPED in genesis v0.81.0 → genesis-workflows v0.25.0 (Phase 51; D3 → D3a → D3b → D3c, D3d; spike 51-03, review SHIP). Accepted risk until Phase 52 (agent runtime isolation) amends it. Proposed 2026-11-03 (`adr-drafts.md`); as built `progress/phase-51-test-execution-engine.md`.
- **Context.** Phase 51's explore, author and capture steps need an agent to drive a real browser on the QA site through `apwt`. Workflow agents are ordinary `kiro_node` turns with an unrestricted shell: `auto_approve`, and `--trust-all-tools` for a node with no tool list (51-01 §2.3). Phase 51 adds a new untrusted input to such a turn: live QA page text, which can carry prompt injection. Four designs were tried in order: **D3** (Kiro's local command sandbox around the shell), **D3a** (the same with the mechanism corrected by the spike), **D3b** (no shell; a Genesis `appian-browser` MCP server in a fail-closed node) and **D3c** (the shell, as every workflow agent has it, with isolation solved for **all** workflow agents in Phase 52, `specs/phase-52-agent-runtime-isolation/52-01-findings.md`). The spike (`specs/phase-51-test-execution-engine/51-03-spike-sandboxed-shell.md`, both As built sections; review `reviews/51-03-review.md` = SHIP) measured each step on the user's macOS machine with `kiro-cli` 2.37.1.
- **Evidence (51-03).** *Sandbox sessions (S1, S5, S6):* `kiro-cli acp --agent-engine v3` ignores a project `sandbox.json` (the binary warns that the ACP launch path does not apply sandbox isolation; `s1-file.json`: `$HOME` write and network both succeeded). The sandbox turns on over ACP with the extension request `_kiro/sandbox/applyConfig` (`sandboxNetworkMode=default_blocked`, then `sandbox=enabled`) and reports `_kiro/sandbox/status {status:"active", backend:"seatbelt"}`; rules come from a per-run `KIRO_HOME/settings/permissions.yaml` (`s1-rpc.json`: `$HOME` write denied, network blocked, run folder and `$TMPDIR` writable). V3 ACP rejects `--trust-tools`, so "trust only the shell" is a client policy keyed on tool kind `execute`. A minimal allow-listed environment still authenticates (S5). Under the captured Seatbelt profile the bypass corpus is blocked at the OS layer, and the no-sandbox baseline allowed every item (S6). The model refused to run the corpus itself, so the proof is model-independent (L-088). **Residual 1:** Kiro's Seatbelt base profile always allows loopback, so a sandboxed shell can still call the unauthenticated Genesis API on `127.0.0.1:8760` (ADR-026) — start an Implementation run that writes to Dev, answer a HITL gate, change Settings — reachable by prompt injection from page text. *D3c session (L1, S4, S8–S11, P10):* a program step opened and signed in a role's session (10.0–13.5 s); one real `kiro_node` turn (194.2 s, 26 tool calls, 8.44 credits) recorded a flow with `npx --no-install apwt` and the generated spec replayed green (L1); the agent shell's `env`, `ps -Eww` of the 11 run processes, the session control files and every tool result and file held no password, while the same scan found it in 6 operator processes (the positive control) (S4); signed-in recording and one Chromium everywhere needed `playwright-appian` 0.3.0 (D-114: `record start --state`, `--browser chromium`) (S8/S9); provisioned skills and the blackboard MCP tools worked (S11); and a workflow turn **loads the user's global `~/.kiro/settings/mcp.json` servers and trusts them** (a `jira` server started with `JIRA_TOKEN`; `testcase-mcp` exposed Jira write tools) (P10, `d3c-p10.json`).
- **Decision.** (1) Phase 51 browser agents are **ordinary `kiro_node` agents** and use Kiro's shell like every other workflow agent; no `appian-browser` MCP server, no fail-closed node, no sandbox (D3c). (2) They run **`npx --no-install apwt` from the run's workspace export** — the workspace's own `playwright-appian` (D4), never a global install — with the prompt giving the exact prefix (`cd <ws> && PLAYWRIGHT_APPIAN_HOME=<run>/.apwt npx --no-install apwt -s <role> …`); the CLI `playwright-appian` skill from that package and the `genesis-test-authoring` skill are provisioned per ADR-069. (3) **Program nodes own the sessions:** they open and sign in one session per role with `apwt -s <role> open <QA site> --login --allow-host <QA host> --mode full --browser chromium`, with the credentials only in that one subprocess's environment and `PLAYWRIGHT_APPIAN_HOME` inside the run folder; they pass the session names to the agent, and close the sessions and replay the specs as program steps (the replay subprocess also gets the roles' credentials, and nothing else does). The `setup-composer` agent opens no browser and writes no screen steps (D35). (4) **Signed-in recording** (D13) saves the role's login to a state file, starts `apwt record start --detach --browser chromium --state <file>`, and deletes the file once the recorder has started, so the recorder process never holds the password. (5) **A replay proves only untouched code:** before every replay the program compares the run checkout's `actions/`, `setups/`, `cases/` and `lib/` with the export commit and refuses the replay on any difference, so an agent's edit in the checkout cannot be proven (D37, R-m2). (6) Explore, author and capture turns get `turn_timeout` 900 s (F10).
- **Accepted risks (until Phase 52).** (a) **None of the session rules is enforced against the agent.** With the shell it can open its own session to another host, read the user's files (`~/.genesis/secrets.json`, `genesis.db`, `~/.ssh`), and call the local Genesis API — as any workflow agent can — and Phase 51 adds live QA page text as a new untrusted input to such a turn. (b) The agent's shell **inherits the worker's whole environment** (S4 saw names such as `OPENAI_API_KEY` and `SSH_AUTH_SOCK`); the S5 clean environment is not applied. (c) A role's **password sits in the environment of the `open --login` and Playwright replay subprocesses** while they run (about 10 s), visible to a same-user `ps -Eww`; a `--password-stdin` option in `playwright-appian` would close that window (backlog). (d) **Every workflow turn loads the user's global Kiro MCP servers with full trust** (P10, D3d), which defeats ADR-004's "only the servers the step needs"; Phase 51 changes nothing here, since under D3c the shell can read that global configuration and its tokens anyway.
- **Alternatives rejected.** The sandboxed shell (D3/D3a): proven to box files, network and processes, but residual 1 leaves the most dangerous target — the local API — reachable, and it needs new `kiro-agent-sdk`/`kiro_node` surface (an `env=` launch override, ACP extension requests, sandbox-status notifications). The `appian-browser` MCP server with a fail-closed node (D3b): removes the shell for these nodes only, adds a server and a skill variant to maintain, and leaves every other workflow agent as it is; the user chose to fix isolation for all agents at once (Phase 52) rather than change working workflows now. A globally installed `apwt` (version drift with the workspace's generated specs — `VERSION_MISMATCH` — PATH differences between nvm and Homebrew Node, machines without it). A clean `KIRO_HOME` for Phase 51 nodes only, or for every workflow now (D3d options B/C): little gain while the shell can read the global configuration.
- **Consequences.** Amends ADR-029: records that its effective-trust cap (`node.tools ∩ server.allowlist`) does not cap tools under `auto_approve` / `--trust-all-tools` — a node with no tool list trusts every tool, including the shell and any server from the user's global Kiro configuration, which sits outside both registry tiers. Not an ADR-020 violation (Genesis mutates no global Kiro configuration) but contrary to ADR-004's intent; named here so it is not lost. ADR-077's "never `--trust-all-tools`" governs the role agents and is unchanged. **Phase 52 (agent runtime isolation) is the fix:** every agent turn runs in a sandbox that never sees `~/.kiro`, the user's files or the loopback API, with a clean environment (`52-01-findings.md` §8 option E, revised by §14 D1: Genesis and the agent sandboxes run inside a Genesis-owned Linux VM). The S1/S5/S6 Seatbelt recipe and its residuals are Phase 52 input as an optional second layer (§7 option B), not the fix. When Phase 52 ships, this ADR is amended (the accepted risks close) rather than the Phase 51 nodes being rebuilt.

## ADR-084 — Lane order and Verification lane automation (Phase 51) — **Accepted**

- **Status:** **Accepted** — 2026-11-08, SHIPPED in genesis v0.81.0 → genesis-workflows v0.25.0 (`story-verification` 0.1.0; Phase 51; built in 51-09, 51-14). The lane end to end is still to be checked live (51-12 steps 13–17, D38). Proposed 2026-11-03 (`adr-drafts.md`); as built `progress/phase-51-test-execution-engine.md`.
- **Context.** The eight Workbench lanes (ADR-061) ended Code Review → Verification → Deployment → Done, so a story would be verified before its changes reach the environment it is tested on. Phase 51 tests on QA only (ADR-082), and the Design and Implementation lanes already launch workflows from a confirmed drag (ADR-062/068). Detail: `specs/phase-51-test-execution-engine/51-01-findings.md` D6, D7, D12, D24, D25, F2, F10.
- **Decision.** (1) **Lane order:** To Do → Design → Design Review → Implementation → Code Review → **Deployment → Verification** → Done. Edges: `code-review --approve--> deployment`, `deployment --deployed--> verification`, `verification --verify--> done`, `verification --reject--> implementation` (replacing `code-review → verification`, `verification → deployment`, `deployment → done`). Lane values are unchanged, so stored story statuses and the Hub's board data need no migration. (2) **Deployment stays manual** (D7): the user deploys dev → QA, then drags the card into Verification. (3) That drag opens a **confirm dialog** — the user confirms the changes are on QA; without a QA environment the drag is refused (F2) — and starts the **`story-verification`** workflow, as a `verification` test execution in the one-at-a-time queue (ADR-081). (4) The workflow (D12): **explore** (one session per affected role, no testing) → **author** (a case script per story case from library actions, a data setup per scenario, new actions/setups where the library has none, written only in the run's checkout as a recorded overlay: nothing reaches the workspace or `genesis.db` until the proposals are accepted, D24; a program validator checks every case has a script, the workspace typechecks and `playwright test --list` sees every scenario) → **execute** (program only) → **triage** each failure: *script defect* → heal in place (ADR-067: ≤ 1 patch, ≤ 1 guided restart) and re-run that scenario; *product defect* → stays **Failed** with expected vs actual, screenshot and trace; *blocked* (QA unreachable, sign-in fails, a setup will not build) → an escalation gate (retry / send back / accept) → **decide**: all story cases pass → `verify` (**Done**); any product defect → `reject` (**Implementation**, automatically, with a defect report on the story); fail-then-pass = passed and flaky. Every agent node keeps the ADR-011 trio; a gate's prompt states what each answer will do in the run's current state. (5) On a pass the run prepares **proposals** — new actions/setups, the story's scenarios for the regression suite, changes to existing actions — accepted per item or all on the story page and committed to the workspace in one commit; the move to Done does not wait for them. (6) The story page shows Genesis's verification report (framed with no scripts and no same-origin access) and links the Playwright report on the reports origin (ADR-085). (7) Every status change goes through `LifecycleService` (ADR-050) and the m0013 audit, driven by a run→story finalizer that stores the terminal state before it announces it and recovers level-triggered (L-058, L-093). (8) **A queued verification never starts once its card has left Verification (D25):** every move out (the move routes, the Design and Implementation starts, Remove from board) cancels it, and the launch re-checks the lane twice; board cards carry `verification_active` (queued · running · null) and show Queued (movable; dragging it out asks first) or Verifying (locked). Known limit: a move by another path (a collaboration pull) in the instant between the last lane check and the run start still lets that run start once.
- **Alternatives rejected.** Keep the order and deploy before moving to Verification (the board would not say the story is deployed); Genesis deploys as part of Verification (needs ADR-068/073 amendments and a rollback design — deferred); verify on Dev (ADR-082); require a human pass/fail decision (the case's Then is the oracle; humans review proposals, not results); a `verify/<story>` branch with draft catalog rows for the agent's code (agent code in the workspace and the DB before review, D24 option B); locking a queued card (it trapped a never-launched card in the lane, 51-11 R1).
- **Consequences.** Amends ADR-061 (the order of the eight fixed lanes and the story-stage edges in `domain/transitions.py`). Extends the ADR-062/068 lane-automation pattern to a third lane: a confirmed drag launches the lane's workflow, the workflow's outcome drives the audited transition. `kb_story_stages` gains the `verification` stage. The Hub board contract is unchanged (lane values only). Automated dev → QA deployment from the Deployment lane is a later phase.

## ADR-085 — Playwright reports are served from their own loopback origin (Phase 51) — **Accepted**

- **Status:** **Accepted** — 2026-11-08, SHIPPED in genesis v0.81.0 (Phase 51; D26, built in 51-15; the isolation probe passed 12/12 on main, 51-12 Re-run 2 Part 3; userb's probe is open with live step 24). Raised as 51-12 re-run R-m6; as built `progress/phase-51-test-execution-engine.md`.
- **Context.** Phase 51 executions and setup replays write Playwright HTML reports, traces and screenshots, and the execution and story pages open them. The report is a scripted page that needs same-origin script access (blank in an opaque-origin sandbox), and it embeds QA page text, error messages and agent-written step titles — untrusted input under ADR-083. The first live pass (51-12 B2, probe on TE-000001) showed it served from the SPA's origin with no CSP: a top-level `fetch('/api/applications')` from the report returned 200, and Genesis has no auth (ADR-026), so a script in a report could drive every `/api` route. Detail: `specs/phase-51-test-execution-engine/51-01-findings.md` D26; 51-12 re-run R-m6; 51-15 As built.
- **Decision.** (1) `genesis serve` also listens on a **reports origin**: a second loopback port, by default the app port + 100 (8860 for :8760, 8861 for the fleet's :8761), set by `--reports-port` or `GENESIS_REPORTS_PORT`, on the same host as the app, started after the ADR-026 bind guard and stopped with the app; a busy port exits 2 with a hint. (2) It is a minimal read-only static file server (`testexec/reports_origin.py`) with **no `/api` and no other routes**: it serves only files under registered report roots (`executions/<workflow>/<run>/report/**` and `library-replays/<app>/<key>-<stamp>/report/**`, never a run's `checkout/`); refuses `..`, `.`, empty segments, backslashes, NUL, encoded traversal, absolute paths and symlinks that leave the root, and lists no directories (plain 404); answers only GET and HEAD (405 otherwise); refuses a foreign `Host` (421, a DNS-rebinding guard); sets `X-Content-Type-Options: nosniff` and `no-cache` on `index.html`. (3) Executions and setup replays answer `report_url` and labelled attachment links on that origin; the old `/api/…/executions/{key}/report/{path}` route answers 410 with the new URL. (4) Genesis's own `verification-report.html` (no scripts) stays on `/api`, served with `Content-Security-Policy: script-src 'none'; object-src 'none'` and framed on the story page with `sandbox="allow-popups allow-popups-to-escape-sandbox"`, its links rewritten to the reports origin with `target="_blank"`. (5) A script in a report then has the reach of any other website; reports on the reports origin can read each other (accepted: the same data the user already has).
- **Alternatives rejected.** Serving reports from the app's origin (a report script reaches `/api`, B2); an opaque-origin `sandbox` iframe or `Content-Security-Policy: sandbox` on the app origin (Playwright 1.59's report renders blank without same-origin script access); no in-app report (loses the one-click report and trace viewer); an auth token on `/api` now (an ADR-026 change for every route and client; backlog `phase-51-follow-ups.md` §20).
- **Consequences.** Amends ADR-028: everything the SPA calls stays under `/api`; the reports origin is the one backend surface outside it — static report files only, on its own loopback port, never an API route, and the web client builds no `/api` URL for it. Amends ADR-026's network surface: `genesis serve` binds two loopback ports, both under the same non-loopback refusal (`--i-understand-no-auth`); Genesis still ships no auth, and the pre-existing exposure — any web page can send a body-less cross-origin POST to `/api` — is unchanged (backlog §20, an Origin / `Sec-Fetch-Site` check). The fleet's instances each serve their own reports only. IPv6 loopback hosts are not bracketed yet (backlog §22 n-2). Shipped in genesis v0.81.0 (Phase 51).

## ADR-086 — Genesis drives Kiro only through the v3 engine, with a Genesis-owned Kiro home, projected trust and managed skills (Phase 53) — **Accepted**

- **Status:** **Accepted** — 2026-11-15 (Phase 53; drafted 2026-11-10 in 53-03; spec set `specs/phase-53-kiro-sdk-v3.md`
  + `53-01..53-13`; findings `53-01-findings.md`; spike `53-02-spike-v3-wire.md`, review `reviews/53-02-review.md` =
  SHIP). Data model built in 53-03 (m0029 → DB v29). Measured against `kiro-cli` 2.37.1 (KAS 0.66.70) on the user's
  macOS machine. Shipped in genesis v0.82.0 and genesis-workflows v0.26.0 (with playwright-appian v0.3.1), 2026-11-15.
- **Context.** Kiro CLI 3.0 makes the v3 engine the default and is retiring v2 ([Kiro blog](https://kiro.dev/blog/cli-3/)).
  Genesis starts every Kiro session with `--trust-tools` or `--trust-all-tools`, which `kiro-cli acp --agent-engine v3`
  rejects at launch (P1). Most of what the v2 SDK relied on is gone or moved on v3: credits (`_kiro.dev/metadata`), the
  command catalog and `_kiro.dev/commands/execute`, `_kiro.dev/{compaction,clear}/status`, `session/set_model`, slash
  commands sent as prompts (P10–P12). Separately, every Genesis session loads the user's global Kiro MCP servers,
  skills, steering and agents (P15; 51-03 P10, ADR-083 risk d), contrary to ADR-004. Phase 53 rebuilds
  `kiro-agent-sdk` for v3 only (D1, D5) and moves every caller: chat in every mode, workflow agent nodes
  (`kiro_node`), the catalog probe.
- **Decision.**
  1. **One engine, no trust flags.** Every Kiro process Genesis starts is `kiro-cli acp --agent-engine v3`, with no
     `--trust-tools` / `--trust-all-tools` (both exit 2 under v3, P1). The v2 path (`agent_engine`, the trust flags,
     `_kiro.dev/*`, `session/set_model`, slash commands as prompts) is deleted before the release; there is no engine
     setting and no fallback (D5). The minimum `kiro-cli` is the verified 2.37.1; below it, or without v3, preflight
     refuses chat and runs with "update kiro-cli"; a newer unverified release warns once and runs (F5, 53-08).
     *Reason:* one code path for an engine that is the only one left; a v2 fallback would live weeks (D5), and the
     user accepted the gap until this phase ships (D4, D12). *Evidence:* P1; P2 (`initialize`: `loadSession`,
     `sessionCapabilities`, `_meta.kiro.extensionMethods`).
  2. **A Genesis-owned `KIRO_HOME` for every process.** `<run folder>/_kiro/` per workflow run (shared by the run's
     agent turns, removed by run retention, ADR-022) and `~/.genesis/kiro-home/chat/` for chat and the catalog probe
     (D6). Genesis never reads the user's `~/.kiro` for agents, MCP servers, skills or steering. Genesis's own MCP servers
     are unaffected: they come from Genesis's registry and travel in `session/new.mcpServers` (ADR-002/004). The user's
     sign-in is unaffected: credentials are not under `KIRO_HOME` (P16). *Reason:* the only way to stop the engine
     loading the user's global configuration (P15), and per-run homes keep the engine's session records and logs with
     the run they belong to, which Phase 52's per-run sandbox needs (52-01 D11). *Evidence:* P15 (default home: the
     user's `jira`, `testcase-mcp`, `power-jarvis-jarvis` servers started, `~/.kiro/skills/appian` listed, the user's
     steering and every `~/.kiro/agents` agent offered as a mode) against P16 (empty private home: none of it loaded,
     sign-in worked); W1 (personal skills absent from the engine's skill list); W2 (`genesis-kb`, blackboard and a probe
     server reached `connected` under a private home, env as a list, L-001); W6 (the session record lives in the home,
     so `session/load` works across processes). *Reconciles* ADR-034 §2, ADR-069 alternative (c) and L-024 ("do not set
     `KIRO_HOME`"): that warning was about relocating the user's own agents, sessions and login inside the user's home.
     Genesis's homes are separate folders, the user's `~/.kiro` is left untouched, and the login does not live in
     `KIRO_HOME`. **What this does not promise.** The engine loads nothing from `~/.kiro`, but an agent's built-in read
     tools (`read_file`, `list_directory`, `grep_search`, `file_search`) can still read any path the user can, including
     `~/.kiro`: in W1 the agent listed `~/.kiro` and `~/.kiro/skills` unprompted, and W15 case A showed an
     `fs_read` rule with `match: ["**"]` allows absolute paths outside the cwd without asking. This is ADR-083 risk (a);
     it closes in Phase 52. **This phase adds no path scope** (D16): W15's finding that `match: ["./**"]` confines
     `read_file`/`list_directory`, and its untested cases (`../`, a symlink out, `~`, the search tools), are Phase 52
     input. The workflow shell can read anything as well (item 7). Also, the engine still offers three steering
     documents that ship inside `kiro-cli` (`builtin:` URIs, W1); they do not come from `~/.kiro`.
  3. **Trust is a projected custom agent, activated and verified, with a Genesis backstop.** Each session sends one
     agent in `session/new` (`_meta.kiro.customAgents`; re-sent on `session/load`) with an explicit `tools` list in v3
     ids and `permissions.rules` that allow only what Genesis trusts (effects `allow | deny | ask | evaluate`). Rules per
     caller (53-05): **chat** `read_only` and `copilot` list only the mode's MCP tools, MCP read tools with allow rules,
     copilot's mutating tools listed with no rule so they reach `ask` and the confirm card (ADR-033); the six
     spec-style modes add the file built-ins (`read_file`, `list_directory`, `fs_write`, `str_replace`, `fs_append`)
     with allow rules, writes still confined to `fs_write_root` by the client (P9); no chat mode has a shell (F2).
     **Workflow nodes** list D9's built-ins (`execute_bash`, `read_file`, `list_directory`, `fs_write`, `str_replace`,
     `fs_append`, `grep_search`, `file_search`, `web_fetch`, `remote_web_search`), auto-approved
     (`permission_mode="auto_approve"`), never `delete_file`; MCP tools are only `node.tools ∩ server allowlist` (a node
     with no tool list: every tool of its servers within each allowlist) plus the blackboard tools (D9). File reads keep
     an unscoped `fs_read` rule (`match: ["**"]`, D16). **Activation** (W4): `session/set_mode` answers `{}` whether or
     not the agent exists, so its answer proves nothing. Genesis requires (i) its id in
     `session/new.result.modes.availableModes` with `source.origin: "client"` before `set_mode`, and (ii) a
     `config_option_update` with `mode.currentValue` = its id after it. On `_kiro/customAgent/not_found` (the engine has
     dropped the agent and **moved the running session to its bundled `vibe` agent**, every built-in) or a missing
     signal, the SDK fails closed (`AgentNotActive`), never sends a prompt on that session and closes it; the drop
     reason is read from the session's own `KIRO_HOME` log (`client.agent.drop.invalid`). Agent ids avoid the bundled
     modes `vibe, spec, quick-spec, bug-fix, plan, autonomous, semantic_reviewer`. **Backstop:** behind the engine, the
     SDK checks every `session/request_permission` against the Genesis allowlist before answering, with the tool's
     identity taken from `_meta.kiro.toolId` / `mcpTool.identity` (never the title) and the measured id table (the shell
     is listed as `execute_bash` but asks as `run_command`, capability `shell`; W3, W15); a refusal gets a fixed,
     cause-specific notice (F11). ADR-031's fail-closed chat and ADR-029's `node.tools ∩ allowlist` cap are enforced
     this way (D9, F2). *Reason:* v3 has no trust flags; the projected agent is the engine's own trust surface, and its
     tool list is a hard limit, so the MCP cap becomes real instead of deciding only which calls skip a prompt.
     *Evidence:* P3–P7 (agent listed as `origin: client`; `tools` a hard limit, `tool_load` of an unlisted tool →
     `not_found`; allow rule runs without a request; a listed tool without a rule asks and a reject fails the call);
     W4 (`set-mode-active`, `set-mode-dropped` fixtures); W3 and W15 (`tool-ids.json`); KiroCrew
     `acp/runtime_session_create.py:856-930` (always activate, refuse a non-client mode).
  4. **Credits and context come from `session_info_update`.** Credits = the sum of the `unit: "credit"` entries in
     every non-replayed `turn_completion.promptTurnSummaries` until the `session/prompt` answer (one prompt can span
     several engine turns, W7b); context = `context_usage.usagePercentage`. **Provenance per turn (F17):** `metered`
     when the engine sent a credit entry, also for an aborted turn (a cancel after a finished tool round reported 0.05);
     `unavailable` when it did not (a cancel during a model call, a killed process). `partial` stays an aggregate value
     only (some turns reported, some not; `genesis/runs/eventlog.py:188-207`); a cancellation shows in the turn's status,
     not its provenance. Credits replayed by `session/load` (`_meta.kiro.replay: true`) are not counted again (W6). The
     ADR-032 rule is unchanged: real, per turn, provenance on every figure, never estimated. *Reason:* the v2 source is
     gone (P10); an engine-sent number is real metered data even for an aborted turn, and a per-turn `partial` would
     change what the run totals already mean. *Evidence:* P10; W5 (the per-case table: `aborted` with and without a
     credit entry, no `turn_completion` after a kill); W6; W7b (0.029 + 0.032 in one prompt).
  5. **The chat surface uses v3's own methods.** Models via `session/set_config_option {configId: "model"}`, validated
     against `configOptions.model.options` first (an unknown id is accepted and fails only at the next prompt, W10);
     the model is still chosen at creation and applies at the next start (21-05, F16). The `/` command list from the
     standard `available_commands_update`. Compact via `_kiro/session/compact` (progress `summarization_completed`).
     Clear = `session/close` + `session/new` (v3 has no clear method, W8); Genesis's transcript stays (F15). Steering
     (D10): Send during a turn calls `_session/steer` (text only, F16), and a steer the turn did not read is sent as the
     next message. **Stop** = `session/cancel`, which keeps the session (D10). Because v3 keeps a stopped prompt and the
     next turn may carry it out (W5 run 1; W19 a: 3/3), the next prompt to that chat starts with a fixed,
     program-owned note, "[The previous request was cancelled by the user. Answer only the request below; use the
     cancelled request only if this request refers to it.]", sent once per Stop and decided from the stored transcript
     (the latest turn ended cancelled), so it survives a restart and a `session/load`, which replays the stopped prompt
     (W19 d). The note never contains the stopped request's text or anything a model or tool produced. Genesis does not
     use `_kiro/checkpoint/revertMultiple` (D15). **Resume:** chat stores the v3 session id
     (`chat_sessions.kiro_session_id`, m0029) and resumes an idle-reaped or restarted chat with `session/load`, falling
     back to today's preamble replay if the load fails (F4, 53-07). `_kiro.dev/commands/execute` and `session/set_model`
     are not used. *Reason:* the v2 methods fail on v3 (P11: `set_model` → `-32603`; P12: `execute` → `-32603`, `/compact`
     as a prompt is plain text); the note is adapted from KiroCrew's one-shot cancelled-turn flag (`prev_turn_cancelled`,
     `session_parts/record.py:151`, consumed once in `dashboard/chat_turn/prompt_assembly.py:712`), but unlike KiroCrew's
     `cancelled_turn_preamble` (`context_assembly/replay.py:565`), which puts the stopped turn's user
     message and assistant text back into the prompt, Genesis's note carries no text from the stopped turn; it uses no
     unadvertised method. *Evidence:* P11–P13 (cancel keeps the session); W6 (load
     replays history and the next turn recalls it); W7 (`steering_queued` → `steering_injected`; an image is refused);
     W8; W10; W19 (b: a shorter fixed line, "The previous request was cancelled by the user. Do not continue it.",
     stopped the carry-over 0/3; the D15 wording itself is first tested in 53-11 A3; c: revert exists but is
     unadvertised; d: load replays the stopped prompt). *Risk:* the note relies on the model obeying it; 53-11 A3 tests
     the exact wording live, and revert stays a possible later fallback.
  6. **Skills come only from Genesis.** Chat sees only the managed workspace `~/.genesis/.kiro/skills/`, read in place
     with no copies: read-only chat and copilot reach it through their cwd (`state_dir`, workspace skills); the six
     spec-style modes, whose cwd is the per-session skill-output sandbox (L-041), reach it through the projected
     agent's `resources`, `["skill://<state_dir>/.kiro/skills/*/SKILL.md"]` (SDK `KiroAgentOptions.skill_dirs`: an
     absolute, existing directory; a relative path, `~`, a glob or `..` is refused). No session gets both, so no skill
     is listed twice (53-13). A
     workflow node's declared skills (`kiro_node(skills=[…])`, ADR-069) are provisioned into `<run>/.kiro/skills/` from
     that managed workspace. There is no fallback to `~/.kiro/skills` and Genesis does not copy personal skills in (D7,
     D8). The `appian` skill is published to the genesis-workflows library so it installs from Settings → Catalog →
     Skills, which gains only an Update button (D7). The one other source is Phase 51's `playwright-appian` skill, read
     from the run's own workspace export (`<run>/checkout/node_modules/playwright-appian/skills/`), so the agent reads
     the skill of the exact `apwt` version it drives (51-07 §7, 53-01 §9.3 item 5). **Front matter is checked** on every
     source before provisioning (`parse_skill_md` + `validate`, PyYAML `safe_load`, `genesis/skills/model.py`): an
     invalid file fails the node with a message naming the skill, the YAML error and the remedy ("Update testing runtime"
     for `playwright-appian`, Settings → Catalog → Skills for a managed skill); a declared skill that is not installed
     fails the run at the start, as today, pointing to the Skills tab (D8, D14). The defect W1 found is fixed upstream:
     `playwright-appian` 0.3.1 writes `description` as a `>-` block, its skill test parses front matter strictly, and
     genesis re-vendors the published tarball byte for byte (D14). Whether a skill loaded is read from the engine's
     skill list (`_kiro/progressive_context/items_changed`), not from a canary in the reply (§10.1). *Reason:* one rule
     for chat and workflows; a workflow no longer depends on one user's personal folder, and v3 drops a skill with bad
     front matter silently (log only). *Evidence:* W1 (managed `genesis-test-authoring` listed and loaded under a private
     home; `playwright-appian` 0.3.0 dropped, `skill.frontmatter.invalid … (3:112)`; the model found the file only by
     browsing); W1b (quoting the value lists it, 0 credits); 51-03 S11 (provisioned skills work in a run); 53-13 R1–R4
     (kiro-cli 2.37.1, 0.10 credits, fixture `agent-resources-skills`: a spec-style agent with `resources` and an
     empty sandbox cwd activated, the engine listed exactly the managed folder's three skills with scope `global`, a
     prompt loaded `gam` through `disclose_context` with its canary back and no browsing, a skill added later was
     listed after `session/load` and `session/new` in a new process; the same agent without `resources` listed none;
     an empty folder still activates; with the production nesting, cwd `<state>/skill-output/<id>`, each skill is listed
     once with `resources` and not at all without it, so the engine does not walk up from the cwd).
  7. **ADR-083 and ADR-029 (53-01 §9.3 item 7).** ADR-083's accepted risk (d) closes: no Genesis session, workflow turn
     or chat, loads the user's global Kiro MCP servers (item 2; P15 against P16). ADR-029/083's "a node with no tool list
     trusts every tool" becomes "D9's built-ins plus the node's own servers within their allowlists", enforced by the
     projected tool list (item 3; P5). ADR-083's risks (a) (session rules not enforced against the agent: its shell and
     read tools reach the user's files and the loopback API), (b) (the agent shell inherits the worker's whole
     environment, which Phase 51's `npx --no-install apwt` turns need for `PATH` and `PLAYWRIGHT_BROWSERS_PATH`; 53-01
     §9.3 item 2) and (c) (passwords in the `open --login` and replay subprocess environments) stay open until Phase 52.
     *Reason:* D6 and D9 remove (d) and the uncapped tool list for every session at once, before Phase 52; nothing in
     this phase isolates the shell. *Evidence:* 51-03 P10 (`d3c-p10.json`); P5, P15, P16; W3 (the Phase 51 recipe on
     v3, 0.42 credits).
- **Alternatives rejected.** A v2-pin hotfix or a pin in Phase 51's release (D4, D12: the user accepted the gap). Both
  engines behind a setting for a release (D5 B: two paths for an engine on its way out). One shared Kiro home for all
  runs (D6 A: every run's records and logs mixed, cleanup by per-turn deletes). Copying `~/.kiro/skills` into the chat
  home (D7 B: copies skills that may be unwanted). Keeping the `~/.kiro/skills` fallback for workflows (D8 B). Built-ins
  only when a node lists them (D9 B: breaks working nodes, e.g. `technical-design-analysis` `analyze_section` ran 26
  shell commands without listing the shell). A separate Steer button, or steering in the SDK only (D10 B, C). Genesis
  rewriting another package's front matter while provisioning (D14 B: hides the defect). Revert on Stop, alone or with
  the note (D15 A, C: an unadvertised method, and the engine would forget a request the transcript still shows).
  Path-scoped reads in the spec-style chat modes or everywhere (D16 A, B: deferred whole to Phase 52; for workflow nodes
  it would only look safer, since their shell reads anything). Trusting `session/set_mode`'s answer as proof of
  activation (W4: it answers `{}` for a dropped agent). A warm process pool (D1: only the 0.7 s start + `initialize` can
  be done ahead, and a pool shared across runs conflicts with ADR-012).
- **Consequences.**
  - **Amends ADR-029:** the effective-trust cap `node.tools ∩ server.allowlist` is now enforced by the engine's tool
    list, and a node with no tool list gets D9's built-ins plus its servers within their allowlists, not every tool.
  - **Amends ADR-031:** enforcement items 1–2 change mechanism: the read-only allowlist is the projected agent's tool
    list and allow rules (not `trust_tools`), and `auto_deny` answers anything else; the SDK backstop that checks
    identity from `_meta` is new. Item 3 (`allow_fs_write=False`, the client refuses `fs/write_text_file`) is unchanged,
    since the write is still a client call (P9). The "bounded transcript preamble" on a cold client becomes
    `session/load` with the preamble as the
    fallback (m0029). Chat is still in-process and still read-only where ADR-031/033/034/045/076 say so; a steered
    message is a user message (D10).
  - **Amends ADR-032:** the source moves from `_kiro.dev/metadata.meteringUsage` to `session_info_update`
    (`turn_completion`, `context_usage`); per-turn provenance is `metered` or `unavailable` (F17); the rule is unchanged.
  - **Amends ADR-034:** chat no longer sees the user's global `~/.kiro/skills` ("the user's own global skills remain
    active" no longer holds) and Genesis now sets `KIRO_HOME`, to its own folder, which leaves the user's personal Kiro
    home untouched (item 2). Skills stay filesystem-provisioned in the managed workspace, and the `fs_write_root` sandbox
    is unchanged.
  - **Amends ADR-045:** the CLI surface is reached through v3's methods (item 5); `session/set_model`,
    `_kiro.dev/commands/{available,options,execute}` and `_kiro.dev/{compaction,clear}/status` are no longer used; Stop
    keeps the session; steering is added (D10, F16). Write-capable actions stay human-confirmed (ADR-033).
  - **Amends ADR-069:** workflow skills come only from the managed workspace (plus the run checkout's
    `playwright-appian`), with front matter checked; the "rely on the global `~/.kiro/skills`" path is removed, and
    rejected alternative (c) is reconciled by item 2.
  - **Amends ADR-083:** accepted risk (d) closes; the "trusts every tool" consequence is replaced (item 7); risks (a)–(c)
    stay open until Phase 52.
  - Unchanged: ADR-002/004 (per-session MCP over ACP, now with no global servers beside them), ADR-020 (Genesis mutates
    no global Kiro configuration and now does not read it either), ADR-033 (confirm cards), ADR-051 (the
    `AgentProvider` seam), ADR-077 (role agents never `--trust-all-tools`). `kiro_node`'s signature is unchanged, so no
    workflow changes and `CORE_MAJOR` stays 1 (F1, ADR-019). Data: m0029 adds `chat_sessions.kiro_session_id`
    (nullable), DB v28 → v29. Phase 52 (agent runtime isolation) builds on this phase and closes ADR-083 (a)–(c) and the
    unscoped reads.

## ADR-087 — Schedules: one user-managed schedule model for system jobs, workflows, agent prompts and regression suites (Phase 54) — **Accepted**

- **Status:** **Accepted** — 2026-11-20 (Phase 54; drafted 2026-11-19 in
  `specs/phase-54-schedules-and-fixes/adr-drafts.md`). Shipped in genesis v0.83.0 (m0030, DB v30) and
  genesis-workflows v0.27.0, 2026-11-20.
- **Context.** ADR-047 made scheduled syncs fixed and backend-defined; ADR-074 later made the app sync configurable in
  Settings → General, and Phase 51 added a per-app regression cadence in Testing → Setup, run by one hourly
  `regression-run` dispatcher row. Document sync, Hub pull and the memory jobs had no UI. Runs recorded no trigger, a
  gate in an unattended run waited forever, `document-library-sync` recorded `ok` for a run that later failed, and the
  user could not schedule their own work (`specs/phase-54-schedules-and-fixes/54-01-findings.md` §2). Source of every
  clause: `54-01-findings.md` §8 (D-numbers) and §9 (F-numbers). Built in 54-04..54-09 and 54-12, reviewed and
  live-accepted in 54-10 (SHIP, round 2).
- **Decision.**
  1. **One page, one model.** A **Schedules** entry in the primary navigation (after Runs) lists every schedule; every
     schedule is a row of `scheduled_jobs` (`kind` `system` | `user`). System schedules (`application-sync`,
     `document-library-sync`, `kb-hub-pull`, `memory-consolidation`, `memory-maintenance`) are editable (frequency,
     on/off, run policy, their options) and resettable, never renamed, retargeted or deleted; their options live only on
     their row (D1, D15; the Settings → General sync card and the Testing → Setup editor are gone). User schedules are
     created, edited, duplicated and deleted. The list reuses the Runs page's filters, search box and grid, the whole row
     opens the schedule, system rows carry a lock icon, and there is no line above the grid (D22 as amended by D50). The
     row switch is on/off only (`enabled`); Pause and Resume are row-menu actions stored as `pause_reason` (D23).
  2. **Targets.** A user schedule runs (a) an installed workflow that declares `META.schedulable: true` (a literal
     `true`, mirrored in `workflow.yaml`), with stored inputs and no file input (D7); (b) an **agent prompt** through the
     library's `agent-prompt` workflow, which writes `output.md` into the run (D1, F4); or (c) one application's
     **regression suite** (D14). An application has at most one regression schedule; a second one, or a Duplicate of
     one, is refused with 409 naming the existing schedule (D40, D41). The `regression-run` dispatcher is retired and
     m0030 migrated each enabled cadence into its own row once (L-081).
  3. **Agent-prompt trust.** The node gets Phase 53 D9's built-ins, auto-approved, never `delete_file` (D2; ADR-083
     risks a–c accepted for unattended runs until Phase 52), and only **read-only MCP servers**: never
     `appian-dev-write` (ADR-068), `appian-dev-packages` (ADR-073), `appian-devops`, or a curated server with no
     `tool_allowlist`; a custom server only with the user's read-only mark, which Genesis records but does not verify
     (D3). So it is not a mutating MCP node and ADR-021 needs no `pre_mutation` gate. The rule has one home,
     `genesis_core/mcp/pickable.py`, and the node re-checks the picks against the worker's own registry before any skill
     is provisioned or any turn starts; it never trusts a flag in its inputs (D33). Workflow runs load custom-only MCP
     servers; a custom entry reusing a curated name is never used in a run and is never pickable (D32).
  4. **Custom agents** are Genesis-owned profiles (instructions, managed skills, read-only servers, model), maintained in
     Catalog → Agents, never read from `~/.kiro/agents` (ADR-086); usable by agent-prompt schedules, a one-off Run (which
     shows an Open run link, D41) and the read-only chat mode only (D4–D6). A run or a chat carries a snapshot of the
     profile, so an edit or a delete never changes it (F3); deleting a profile a schedule uses is refused. A model change
     is refused while Kiro's model list cannot be read (D35). Genesis still projects the real agent, so the mode's or
     node's trust wins: in chat a picked server contributes only its read-only allowlisted tools, a custom server with
     no allowlist contributes none (D43, ADR-031), each profile has its own engine agent id `genesis-chat-agent-<id>`,
     and a model named when the chat is created wins over the profile's (D44).
  5. **Frequency** forms: every N hours in a window, daily times, weekly days, monthly day (clamped to the month's last
     day), once; an IANA time zone (the picker shows and stores current names such as `Asia/Kolkata`, D42); the
     frequency in words and the next 5 runs come from the backend; times use a 24-hour control; no cron (D9, D29).
  6. **Unattended behaviour.** Missed slots: the most recent runs once within a grace window (default 12 h), older ones
     are recorded `missed`, with a reason that says whether Genesis was down or running but could not start it (D10,
     D49). Overlap: skip and record (D10). A run at a gate raises a notice and is cancelled if unanswered by the next
     slot or the max wait (default 24 h) (D8). Time at a gate or paused does not count toward the max run duration
     (default 2 h), a run paused by hand is never auto-cancelled, and the idle time is stored on the history row (D31). A
     schedule's result is its run's final status (D12). N consecutive failures (default 3) pause it as **Paused
     (failing)**; readiness skips are not failures, and a regression run whose tests fail is `failed` with a notice but
     does not count (D30). Whether a failure counted is stored on the row (`counts_toward_pause`), the one value the
     history shows (D36). No schedule-level retry: retries stay inside the run (ADR-011).
  7. **Traceability.** A run started by a schedule records `trigger_json {source: "schedule", schedule_id, slot}`; each
     slot's outcome is a `schedule_runs` row, with metered credits per run in the history (F1, F9, ADR-032).
  8. **Notifications** go to the top-bar notification center backed by a `notifications` table: unread count, mark
     read, and Remove / Clear read for read notices only (D11, D50).
  9. **API contract.** `/schedules*`, `/custom-agents*` and `/notifications*` under `/api`; a refusal the user can fix
     is 422 `{detail, field, refused?}` naming the field; the application-sync detail reads
     `GET /schedules/{id}/sync-status` (D38, D39). Removed: `/system/sync-settings*`, `/system/schedules` and
     `PUT /applications/{uuid}/testing/schedule` (F7).
  10. **A blocking step must not stall the schedules.** genesis-core's `program_node` runs its step off the worker's
      event loop, so a blocking program step no longer holds `genesis.db`'s write lock (L-026); scheduler, notification
      and run-status writes retry a busy database with a bounded wait, and a pause that could not be stored answers 503
      instead of 200 (D49).
  11. **Agent-written HTML opened read-only cannot script the app's origin.** Every read-only route that serves
      agent-authored HTML (spec, stage artifact, change-request document, design artifact, verification report) sends
      `Content-Security-Policy: script-src 'none'` and `nosniff`, and a pulled stage artifact's annotation frame is
      sandboxed (`allow-scripts`, no `allow-same-origin`; the annotation SDK keeps working over `postMessage`, ADR-043)
      (D48).
- **Alternatives rejected.** Cron expressions (a parser dependency, time-zone pitfalls); importing `~/.kiro/agents`
  (breaks ADR-086); write-capable servers in unattended agents (would gate every run, or break ADR-021 without one);
  schedule-level retries (double credits; retries stay inside the run, ADR-011); replaying every missed slot (credits);
  one system row with a per-app regression table (D14 B); trusting the user's read-only mark in chat too (D43 B, a
  deviation from ADR-031); deriving `counts_toward_pause` at read time from reason text (D36 C, a second reader of the
  rule); shipping with schedules that lose slots while app sync exports (D49 B, C).
- **Consequences.** genesis v0.83.0: migration m0030 (DB v29 → v30: `scheduled_jobs` columns, `schedule_runs`,
  `notifications`, `custom_agents`, `runs.trigger_json`, `chat_sessions.agent_json`); `runtime/schedule_model.py`,
  `scheduler.py`, `schedule_store.py`, `schedule_targets.py`, `notifications.py`; `genesis/agents/`; the
  `/schedules*`, `/custom-agents*` and `/notifications*` routes; the Schedules page, Catalog → Agents, the bell and the
  chat agent picker; `db/database.py` `retry_when_busy`. genesis-core (additive, `CORE_MAJOR` 1): `kiro_node` accepts
  per-run callables for `skills`, `mcp` and `model`; `mcp/pickable.py`; `McpRegistry` tiers; `program_node` off the
  loop. genesis-workflows v0.27.0: the `agent-prompt` workflow and `schedulable` on `agent-prompt`, `sync-documents`,
  `generate-business-map` and `hello-appian` (not the memory workflows, whose cursor has no concurrency guard, D34);
  `agent-prompt` needs genesis ≥ 0.83.0, which the major-only gate (ADR-019) does not enforce. Known issue shipped:
  a one-time schedule paused during its run and resumed afterwards gets a false `missed` row (m7, D52,
  `specs/backlog/phase-54-follow-ups.md` §1). Amends ADR-029: in a workflow run the worker's registry adds the custom-only
  names and never lets a custom entry replace a curated one of the same name (D32); chat and Settings keep the override. Amends ADR-047: scheduled jobs are no longer fixed and
  backend-defined in the UI sense; the system jobs stay backend-seeded but are user-editable rows on the Schedules page,
  and users create their own schedules. Amends ADR-049: the primary navigation as built is Home · Workbench · Chat ·
  Runs · Schedules · Catalog · Documents · Memory, with Settings pinned.

## ADR-088 — Memory brief: a program prefetch at run start plus the memory tools on every workflow agent node (Phase 55) — **Accepted**

- **Status:** **Accepted** — 2026-11-24.
- **Context.** Memory was distilled every night (ADR-053) but only chat read it; no workflow run used it
  (`specs/phase-55-workflow-execution/55-01-findings.md` §2). ADR-053 had deferred a prefetch and node-level MCP
  injection. Workflow inputs differ per workflow, so a per-workflow query declaration would put the burden on every
  author; KiroCrew prefetches by the request text plus a recall tool (55-01 §6.2). No embedder was installed, so
  retrieval was keyword-only. Source of every clause: 55-01 §9 (D-numbers) and §10 (F-numbers); built in 55-04
  (genesis `d1ab6d13`, `419d8363`), reviewed SHIP; shipped in genesis v0.84.0.
- **Decision.**
  1. **Program prefetch, no agent turn (D2).** Before the graph starts (`op == "run"` only, after `build(ctx)`), the
     worker renders a generic run description (`META` name, summary and node descriptions plus every input, with
     application, feature and story ids resolved to names through the KB), runs `HybridRetriever` for shared
     memories and the run owner's personal memories (D5), and writes `_memory/brief.md` atomically within the F1
     budget (`genesis/memory/brief.py`: 12 shared + 6 personal, 12,000 characters, a 5 s deadline on daemon
     threads). The file is marked as data, not instructions. No per-workflow configuration. Keyword and entity hints
     come from the most specific level that resolves (story or feature, else application), and there is no
     similarity floor (D17).
  2. **Pointer line and tools (D2, F4, F5).** When the brief exists, `kiro_node` appends one line to the prompt and
     adds the read-only `genesis-memory` MCP server (handed in through `ctx.extras["memory_mcp"]`, not the
     registry; trust exactly `@genesis-memory/<its six read tools>`, owner = the run owner). A node opts out with
     `kiro_node(memory=False)`. The memory server is read-only by its handle and its vector index
     (`ReadOnlyDatabase`, `readonly_vector_index`), for chat too.
  3. **Which runs (D4).** Every run whose compiled graph has an agent node; `META.memory_brief: false` opts a
     workflow out (the two memory workflows). Resume reuses the brief; a fork copies `_memory/` (ADR-025); a relaunch
     is a new run and gets a fresh brief.
  4. **Never fails a run (F3).** Any failure (no `memory.db`, no memories, no match, an embedder error or timeout)
     gives no brief, a `memory.brief` event with the reason, and no prompt line.
  5. **Privacy (D5, D25).** The brief stays in the local run folder; a personal memory is never copied into anything
     Genesis publishes to the Hub. Memory consolidation never reads a run-bound (Resolve) chat, which quotes the
     brief (`memory/chat_read.py` leaves out `RUN_CHAT_MODES` in its query).
  6. **Embedder (D3, D17).** fastembed `BAAI/bge-small-en-v1.5` is the default backend: the quantized ONNX
     `qdrant/bge-small-en-v1.5-onnx-q` at a pinned revision (5 files, about 67 MB, SHA-256 in
     `genesis/memory/model.py`), a core dependency (`fastembed==0.7.4`), fetched once into `<state>/models/` by
     `scripts/install-packages.sh` (`genesis memory fetch-model`, then `reembed` back-fills existing memories;
     `--no-model` skips it; a failure only warns) and loaded only from that folder with `local_files_only`, only in
     worker and MCP subprocesses. `genesis memory status` and the `memory-embedder` health check show the state.
- **Alternatives rejected.** An agent turn that queries memory and writes the brief (better relevance, but one turn
  and 30–90 s per run and an ADR-011 exception; kept as the upgrade path); per-workflow memory query declarations
  (authoring burden, messy anchors); KiroCrew's Qwen3-Embedding-0.6B (too heavy per worker); the fp32 bge-small model
  (twice the size, no gain measured); a similarity floor (bge-small similarities sit in 0.57–0.81 with no clean cut).
- **Consequences.** genesis-core additive (`kiro_node(memory=True)`, `MEMORY_LINE`), `CORE_MAJOR` 1; one new
  canonical event (`memory.brief`); no `genesis.db` or `memory.db` migration. Personal memories now reach workflow
  agents of the owner's own runs. Brief quality depends on the embedder and the run description; a run with no
  application context gets the nearest memories however weak. The install needs huggingface.co once; `gsm provision`
  does not run the install script, so a fleet instance needs `genesis memory fetch-model` / `reembed` itself.
  Amends ADR-053: memory is no longer injected through the MCP tool only; the deferred program prefetch and the
  node-level memory MCP are built for every workflow agent node. Amends ADR-054: the default embedder is fastembed
  bge-small (pinned, quantized), installed by default; model2vec stays an option.

## ADR-089 — One standard escalation gate with confirm-gated actions, resolved with a run-bound agent in Run Detail (Phase 55) — **Accepted**

- **Status:** **Accepted** — 2026-11-24.
- **Context.** Most escalation gates routed every answer, Reject included, to END, so the run ended `done` and its
  finalizer promoted whatever file existed; the payload carried no failure detail; and no run-level relaunch,
  override or retry-from-a-step existed (`specs/phase-55-workflow-execution/55-01-findings.md` §3). Source of every
  clause: 55-01 §9 (D6, D7, D12–D15, D21–D26, D31, D35) and §10 (F6–F9); built in 55-06 (gate and run actions),
  55-07 (Resolve), 55-08 (HTTP contract and the relaunch policy), 55-09 (web), 55-10 (library adoption) and the 55-11
  fix pass; shipped in genesis v0.84.0 and genesis-workflows v0.28.0.
- **Decision.**
  1. **One standard gate (D6, D21, F6, F8).** genesis-core's `escalation_gate` (`nodes/escalation.py`) is the gate
     every agent node escalates to; one gate per workflow serves every agent node (`attach_reliability` and
     `attach_healing` register their targets, the exhausting validator records which one escalated), and
     `escalation_gate(stop_to=)` sends a stop through the workflow's cleanup. The payload is extended additively:
     failed node, validator messages, retry/heal/restart history, last error, the run's files with their roles, the
     workflow's `extra_options`, and `allowed` (each action available or the reason why not), built from the run's
     state (L-106). The reliability lint requires an agent's escalation target to be an `escalation_gate` (F8).
  2. **Actions (D6 as amended by D13 and D15; keys `retry`, `accept`, `fix_accept`, `relaunch`, `restart_from`,
     `stop`, D12).** Retry the failed step with guidance (gate answer; fresh budget, guidance in its prompt until it
     passes); accept as is (gate answer, offered only when the step's output exists and is not empty); fix then
     accept (program code claims the gate, copies the confirmed file from the run's Resolve sandbox, records a
     `_resolve` write, then accepts); rerun from the start with additional instructions (`RunManager.relaunch`: every
     input reused, the instructions in every agent node's prompt and kept across pause, resume and fork, D13);
     restart from a step (`restart_from(from_step=)`: a fork from the latest checkpoint before that step, the run
     folder copied, retry and heal budgets and stop markers reset, the original's checkpoints untouched per
     ADR-025, D15, D21); stop with a reason (gate answer → `failed`). For relaunch and restart the stage or story
     binding moves to the new run first and only then is the escalated run cancelled and linked (`run.relaunched`),
     so a failed move fails only the new run (55-11 m1, L-061). A gate answer claims the gate with a compare-and-set
     before it logs or spawns (55-11 m3, L-091). The old answers map: approve → accept, reject → stop, feedback →
     retry; an unknown answer stops the run. The plain fork (ADR-009 mode 3) is unchanged.
  3. **Who may be started again (D21, D23, D26).** Rerun and restart are offered only for a workflow that declares
     `META.relaunchable: true` (default false; `relaunch_hint` says where to start it instead), read by one reader,
     `genesis/runs/relaunch_policy.py`, which the parity lint also uses. Whatever its flag, a workflow whose
     `required_mcp` or a graph node's `mcp` names `appian-dev-write` is never started again from a run: the
     Implementation lane's confirm stays the single approval for Dev changes. This guard honours ADR-068; it does
     not amend it. Queue- and record-bound workflows (test-execution, story-verification, setup-composer,
     action-capture, a test-design top-up) are refused by their bindings (ADR-081, ADR-082). `story-implementation`
     and `erd-generation` (D32) are `relaunchable: false`.
  4. **Resolve agent (D7, D14, D24, F7).** A chat in mode `run_resolve`, session id `resolve-<run_id>`, shown only in
     Run Detail's Resolve tab (`/runs/<id>/resolve`) and started when the user first opens it, with a
     Genesis-authored first turn. It reads the run through the introspection server and the run-scoped
     `genesis-resolve` server (escalation, documents, events, iterations) and a sandbox copy of the run's files
     (System files left out; tool outputs while the run waits, D9); reads stay unscoped and writes stay in the
     session sandbox (ADR-086). It records **proposals** only (`propose_action`); the user's Confirm on a card calls
     the API and program code applies it, re-checking `allowed` at apply time. It never answers a gate itself.
  5. **Audit (D22, D26).** Every action, from Resolve, the manual menu or the chat copilot, is recorded on the run's
     own events (`gate.resolved`, `run.relaunched`, the `_resolve` `file.written`) with `actor`, `source`
     (`manual`, `resolve` or `copilot`), `action`, `params` and `proposal_id`; `copilot_actions` holds only the
     Resolve proposal flow; no audit migration. One error mapping: 400 for a refused or invalid action, 409 for the
     wrong run state.
  6. **Notifications (D7).** Every escalation of any run raises one "needs you" bell notice per gate occurrence,
     linking to the Resolve tab; opening the notice does not start the agent.
- **Alternatives rejected.** Keep per-workflow gates (the `done`-on-reject bug stays); let the agent call mutating
  tools behind a permission prompt (weaker: the agent picks the parameters at call time); a Resolve session on the
  Chat page or a side panel beside the graph (the user chose a Run Detail tab, D14); keep the escalated run alive
  beside a restart's fork (the stage would stay bound to the old run, D15); call the stage re-run endpoints for a
  relaunch (they delete the stage folder the unchanged inputs point at, D21); an m0031 audit table (the run log is
  the audit, D22).
- **Consequences.** genesis-core additive (`CORE_MAJOR` 1): `escalation_gate`, `kiro_node` guidance and
  run-instruction lines, the healing `artifact=`. One new canonical event (`run.relaunched`), one chat mode, new run
  and Resolve routes, no migration. Every library workflow with an agent node adopts the gate (genesis-workflows
  v0.28.0), which needs genesis ≥ 0.84.0 although the major-only gate (ADR-019) does not enforce it. Known limitation
  (D35): a run started on a workflow version from before the adoption escalates through its old `hitl_gate`; answer
  it from the Flow tab's gate panel. ADR-001 holds: the graph routes every gate answer; relaunch and restart are run
  management. Amends ADR-011: an agent node's escalation must reach the standard `escalation_gate`, not any
  `hitl_gate` or END. Amends ADR-031: a new run-bound chat mode, `run_resolve`, that reads one run and records
  proposals, with writes only in its sandbox. Amends ADR-033: new human-confirmed run actions (fix then accept,
  rerun with instructions, restart from a step) beside the copilot's, confirmed from a Resolve card or the manual
  menu; the agent still never answers a workflow's gate itself.

## ADR-090 — Run Detail reads one versioned run snapshot; the live stream is only a hint (Phase 55) — **Accepted**

- **Status:** **Accepted** — 2026-11-24.
- **Context.** The backend never recorded a node start: the cursor was the last completed node, the web lit the edge
  into it, read that node as "running", and stopped polling between completions, so the live graph lagged, looked
  stuck during long nodes and lit the edge into a finished node. `/steps` re-read the whole log, and the SSE stream
  replayed from 0 and never reconnected (`specs/phase-55-workflow-execution/55-01-findings.md` §5). Source: 55-01
  §9 (D10, D12, D16) and §10 (F12, F13); built in 55-03 (genesis `793c04b6..29775149`) with a spike on LangGraph
  1.2.8, reviewed SHIP; shipped in genesis v0.84.0.
- **Decision.**
  1. **A real node start (D10).** The worker adds LangGraph's `tasks` stream mode and records `node.started`
     (`{task_id}`, with the node column) for every task; a gate task resumed, and a task resumed after a kill, start
     again with the same task id. Pseudo-nodes such as `__interrupt__` are dropped.
  2. **One snapshot (D10, D16).** `GET /runs/{id}/snapshot` is an incremental server fold of the event log
     (`genesis/runs/snapshot.py`): run status and gate, one row per node (status, executions, attempts, times,
     tool calls, messages, `entered_from`), edge counts, active nodes and edges. Its `version` is the highest folded
     event seq; it is rebuilt from the log after a restart and reads only the fold's kinds after the last folded seq
     (L-066). There is no `?since_version`: a pause writes no event, so an equal seq cannot prove the snapshot
     unchanged. A run is `legacy` when it has node activity but no `node.started`.
  3. **Hints, not state (D10, D16).** `GET /runs/{id}/live` sends lifecycle hints with `id:`; it never replays the
     log, sends one `resync` to a reconnect that missed hints, and puts `status` on `run.final` frames so the client
     closes only on a terminal one (L-003). The client re-reads the snapshot on each hint, keeps an equal version and
     drops a lower one, and polls every 3 s while the run is active and on focus, visibility, online and Refresh.
  4. **Edges from node states (D10, D12, D16).** An edge lights only when its target runs (the warning colour into a
     waiting gate); on a loop re-entry only the edge just taken; an edge count is the completed hops plus the hop into
     an unfinished node. The badge reads Live, Reconnecting, Polling or Finished. Old runs fall back without the
     cursor edge.
- **Alternatives rejected.** Keep the cursor and poll faster (still no start, still the wrong edge); a worker-emitted
  start event (the `tasks` spike showed LangGraph's own start is reliable on resume, retries, interrupts and kills);
  SSE carrying state or replaying history (a missed frame loses state; replay is O(events) per reconnect);
  `EventSource` (reconnect, backoff and `after` must be ours); "round k of N" (nothing generic in the log gives N).
- **Consequences.** One new canonical event kind (`node.started`), which updates L-005: "running" is a node's
  `node.started` without its completion, no longer `run.cursor`. `/steps` and `/transitions` stay for other readers
  (the introspection MCP server, chat); the event bus and SSE subscribers are bounded (history 500, a subscriber
  queue 1,000 then one `RESYNC`); the supervisor drains worker stderr on its own thread. No migration, no
  genesis-core change.

## ADR-092 — The Genesis Hub site: a read-only JavaScript site with its own web APIs beside the frozen contract (genesis-hub-site, 2026-12) — **Accepted**

- **Status:** **Accepted** — 2026-12-01.
- **Context.** The Hub (ADR-063, ADR-064) could be browsed only from Genesis itself or through the old SAIL site
  `GH Genesis Hub` (URL stub `genesis-hub`, `GH_UI_*` objects), which does not match the Genesis web app. Team members
  need to see what was published from inside Appian, with Genesis's look and its applications-first navigation. An
  Appian Web Application site serves a static JavaScript front end (one ZIP) under a fixed CSP (`script-src 'self'`,
  `style-src 'self'`) and reaches data only through the application's web APIs (skill `genesis-appian-js-site`). The
  site was built in the repo `genesis-hub-site` by the `genesis-appian-dev` agent (decided with the user 2026-12-01).
- **Decision.**
  1. **The Genesis Hub site is part of Genesis**: a read-only Appian Web Application site in the `Genesis Hub`
     application, with its sources in its own repo `genesis-hub-site` (branch `main`) under the code repos root.
     `genesis-ctx status` lists it and the area `hub-site` routes its files. Its own `docs/` are the home of how it
     works (start at `docs/README.md`); `api-contract.md` is the source of truth for its endpoints.
  2. **Read-only, with its own web APIs.** The site has its own GET-only web API family (`gh_mui_*`) and expression
     rules (`GH_MUI_*`). It never writes: no POST web API, no process model, no `a!writeRecords`. Every request is
     authorized on the server from the Hub's groups (GH Users, GH Administrators); the JavaScript only hides.
  3. **The frozen contract stays frozen.** The site reads the Hub's record types and never edits the contract web
     APIs, their `GH_*` rules or the record types. If a screen needs a value the Hub does not store, that is a contract
     change: it needs a Genesis spec first (handed to `genesis-spec`).
  4. **It follows the Genesis web app.** The front end is plain JavaScript that re-expresses `genesis/web` screens
     (its `tokens.css`, Poppins, Lucide icons), never a React build. The repo's `docs/genesis-sync-log.md` records
     the last ported genesis commit; the phase write-back reports when a release leaves the site behind.
  5. **Shipping is manual and untagged.** The user creates or updates the site, uploads the ZIP and attaches the web
     APIs in Site Designer (the Appian MCP cannot set those fields). The repo carries no version tags: each hand-off
     records the uploaded ZIP's sha256. `genesis-release` does not ship it.
- **Alternatives rejected.** Keep the SAIL site (`GH_UI_*`): it does not match Genesis's look or navigation and is
  being replaced. Add the site's reads to the frozen contract: it would change the Genesis↔Hub interface and the
  `AppianHubProvider` tests for a display concern. Build `genesis/web` with React: `react-dom` uses `innerHTML`, which
  the site CSP check refuses. Let the site write: Hub writes stay with Genesis (single writer per artifact, base-version
  CAS, payload-carried attribution, ADR-063/064). Keep the sources in the genesis repo: the site ships on its own
  cadence by manual upload, not with the genesis tag. Tag the repo: nothing consumes a version, and the ZIP sha256
  identifies what was uploaded.
- **Consequences.** A fourth code repo in the agent system (`genesis-ctx` and installer `REPO_NAMES`, area
  `hub-site`, ADR-063/064/065 and L-071/078/084 tagged with it); `genesis-appian-dev` builds it, `genesis-docs` may not
  write it. The Hub app now holds a second, read-only web API family beside the contract; the contract and its
  `contract_version` are unchanged. The site shows only what Genesis publishes, so the screens without Hub data (chat,
  runs, schedules, catalog, documents, memory, settings, testing) are not ported (ADR-063). A Genesis UI change leaves
  the site behind until it is ported. The site is not tested in Appian by an agent yet (no site testing): every report
  says so. Amends ADR-064: the Hub app also hosts the read-only Genesis Hub site and its `gh_mui_*` web APIs and
  `GH_MUI_*` rules, built outside the genesis repo in `genesis-hub-site`; the frozen contract still has one owner and
  only a Genesis spec changes it.

## ADR-091 — System items cannot be deleted or replaced (Phase 56) — **Accepted**

- **Status:** **Accepted** — 2026-12-02.
- **Context.** Before Phase 56 only the web hid Delete, and only for curated MCP/CLI (by `tier`); the backend accepted every delete. Uninstalling a workflow a system schedule targets (`sync-application`, `memory-consolidation`) silently broke that schedule (56-01 §2.6). The 56-09 review then found that saving a skill over a protected one (`POST /skills {replace: true}`) turned it into a deletable local skill (M1). Source: `specs/phase-56-ui-modernisation/56-01-findings.md` §2.6, decisions D5/D26/D27/D33/D43/D44/D47; built in 56-04/56-05 and fixed in 56-12, reviewed SHIP (56-09 round 2).
- **Decision.** "System" has one definition per entity, read from one list in code (`genesis/dist/system_items.py`); the UI offers neither delete nor replace, and every delete route answers 409 `{detail, code: "system_item"}` for a system item. Per entity: **MCP/CLI** — `tier == "curated"` (a curated name with no custom entry) or `built-in` (`apwt`, synthesized; its name is reserved, so a custom CLI named `apwt` answers 409 `name_reserved`). **Skill** — any skill whose id an installed workflow declares in its `META`/`workflow.yaml` `skills`, whether the copy is library or local, plus every library skill while any installed workflow has no `skills` key (unknown → fail-closed); exposed as `system: true` with `required_by` and `protected_reason`, the 409 naming those workflows (system workflows named as such); such a skill may be overwritten only with **library content** — Restore library version (after a confirm) or the Catalog's Install/Update — and never goes missing, local content over it is refused (D47). **Workflow** — the platform's `system_workflow_ids()` (system-schedule targets, `agent-prompt`, every workflow a feature stage or Workbench lane launches, Testing and Business Map), enforced by a source-scan test. **Agent** — `source == "library"`. Library workflows not on the list stay uninstallable (ADR-006); deleting a custom override of a curated MCP/CLI name stays allowed (it reverts to curated).
- **Alternatives rejected.** UI-only hiding with no backend refusal (the actual Phase 55 bug — the backend still deleted). A per-call allow flag (no single source of truth). Deleting then re-fetching from the library (a window with the item gone). Letting local content overwrite a protected skill (breaks the "never goes missing" guarantee; D47 allows only library content).
- **Consequences.** Relates to ADR-006 (selective install/uninstall), ADR-029 (curated vs custom MCP/CLI tiers), ADR-034 (skills as first-class items) and ADR-087 (system schedules already editable-not-deletable). New `genesis/dist/system_items.py` is the one definition; new API signals `system`, `source`, `required_by`, `protected_reason` and `library_differs`; `POST /skills/{id}/restore-library` (404 not installed / not in library, 409 `same_as_library`); the 409 `name_reserved` for a custom CLI named `apwt`. No migration. Shipped genesis v0.85.0.

## ADR-093 — Genesis-owned controls only (no native form controls) (Phase 56) — **Accepted**

- **Status:** **Accepted** — 2026-12-02.
- **Context.** Native browser controls look different in each browser and different from the rest of the app, and they cannot be themed from the design tokens. Ten native controls (7 `<select>`, 3 date inputs) plus two `window.confirm` calls remained at the end of Phase 55 (`specs/phase-56-ui-modernisation/56-01-findings.md` §2.4). Decisions D3, D4, D8 and F2; built in 56-03, reviewed SHIP.
- **Decision.** Amends ADR-027: use only Genesis controls from `web/src/shared/ui` — never a native `<select>`, a date/time `<input>`, or `window.confirm`/`alert`/`prompt`. The family is `Select` (with `disabled`, per-option `disabled`, `id`, `name`, `aria-label`, and a searchable Popover variant for lists over 10), `DatePicker` (`react-day-picker` 10.0.2, pinned exactly), `TimePicker` (a typed 24-hour field with the clock inside it), `ConfirmDialog` (moved to `shared/ui`) and `SegmentedControl` (the one filter style, which stays on one line in its own sideways scroller). An ESLint guard in `web/eslint.config.js` enforces the ban, matching input `type` case-insensitively, and exempts `src/shared/ui/**` and `src/dev/**`.
- **Alternatives rejected.** A review-time text search only (misses regressions; the guard makes it automatic). Keeping native date inputs for the picker (each browser's calendar differs). Adopting a third-party form kit such as `@mui/material` (ADR-055 says evolve our own tokens and shadcn-style primitives, not adopt MUI).
- **Consequences.** Amends ADR-027: the established web stack stays; this adds a standing prohibition on native form controls and browser dialogs. Known guard gaps (D31, to the backlog): the lint cannot see `type={CONST}` or `React.createElement("select")`, so a text search covers those at review. `CategoryChips` is deleted. New web dependency `react-day-picker@10.0.2` (+ `@date-fns/tz`), pinned exactly. Shipped genesis v0.85.0.

## ADR-094 — Workflows declare their skills statically (Phase 56) — **Accepted**

- **Status:** **Accepted** — 2026-12-02.
- **Context.** D27 (ADR-091) needs the app to know which skills an installed workflow uses, so a library skill is protected only while a workflow declares it. The only declaration was the `kiro_node(skills=…)` argument inside `graph.py`, which the app may not import (ADR-012) (56-04 build question). Decisions D33 and D37; built in 56-04 §0 (reader + lint) and 56-11 (every workflow declares the key), reviewed SHIP.
- **Decision.** Amends ADR-069: a workflow lists its agent nodes' skills in `META.skills` and `workflow.yaml` `skills` — the sorted union of the compiled agent nodes' `kiro_node(skills=…)`, no duplicates, `[]` if none. The key is required on every library workflow. `genesis.lint.check_declared_skills` fails when the declaration differs from the compiled graph (and also when the list is unsorted), for both `genesis test-workflow` and library CI (genesis-workflows gate 3, with gate 6 proving the checker on fixtures). The app reads only the declaration, never `graph.py`. A missing key means "unknown": while such a workflow is installed, every library skill stays protected (fail-closed). User-picked per-run skills (`agent-prompt`) are declared `[]`. genesis-core records `kiro_node` skills on the node (`_genesis_skills`) so the comparison can run; the change is additive and `CORE_MAJOR` stays 1.
- **Alternatives rejected.** Importing `graph.py` in the app to read `kiro_node(skills=…)` directly (breaks ADR-012: the app never imports workflow Python). A separate sidecar skills file (one more thing to drift from the graph). Deriving the skills at runtime from a dry run (cost; not a static declaration the app can read before a run).
- **Consequences.** Amends ADR-069: `kiro_node(skills=…)` stays the authoring API, now mirrored by a required static declaration the app reads. genesis-workflows v0.29.0 adds the key to all 19 workflows and `_template`. The key takes effect on genesis ≥ 0.85.0; an older app ignores it (additive, ADR-019). Shipped genesis v0.85.0 → genesis-workflows v0.29.0.

## ADR-095 — The test flow model (Phase 57) — **Accepted**

- **Status:** **Accepted** — 2026-12-17.
- **Context.** A test scenario picked one data setup and then ran its cases; the setup took the application only part way to a case's screen, and the steps from there (click *Edit Summary*, wait for the form) belonged to nothing — copied into each case script, mixed with the checks, coupled to the previous case's end page, and a navigation failure read as a product defect (57-01 §1–§2). The fix is state-transition model-based testing, whose industry failure mode is the cost of drawing and maintaining the model; Genesis avoids it by deriving the model from recordings (D1). Decisions D1–D5, D13, D21, D23, D27–D30, D32, D34, D37, D40, D50–D54, D59, D61–D67; built across 57-04..57-20; proposed in `specs/phase-57-test-flow-model/adr-drafts.md`, accepted at the combined 58-10 release.
- **Decision.** Two program-owned identities. A **screen** is a structural Appian location identified by its screen *fingerprint* — required *place* (the URL path normalised by 57-02's R1: per-instance ids removed, the hosting page stub dropped) and *overlay* (the top modal dialog's label, or none), plus optional *structure* landmarks, with a record view's record type matched by "every observed view tab is in the stored set" (KB view stubs ∪ tabs seen on QA, resolved at generation); yes/no signals read after `waitForAppian`; *stable* and *unique* checked separately; one reader in playwright-appian, used by the recorder and the generated specs (an older apwt refuses a v2 trace, D37). A **workflow state** belongs to one screen, keyed (screen, state key); the arriving action does not define a state (D2, D4, D27, D30, D32, D51). A state is verified by its screen fingerprint plus optional labelled state assertions; a state with none is *route-verified*; two indistinguishable states on one screen need a person's confirmation (D5, D40). The human marks states while recording (wins), the agent proposes the rest; Record from here starts a recording at a known state; edges are (from, action, to) deduplicated across recordings, an action may start from several states (one transition per (action, from) pair, keyed `action:…@screen:state`, with its own evidence and lifecycle; a reuse from a new state adds a start, never replaces — D53, m0032), a reuse of a stored screen maps its states onto the stored ones (D54), a role's landing state is reachable from `@start` with no step (D59, m0033), a mark may carry picked-element checks (D63), and a branch-deciding choice gets one action per value with the deciding input `locked` (D61). Storage (D13, D56, D57): declared in the files (`screens/*.ts`, action `from`/`to` + input defaults/links/locks, case `at`/`data`/`effect`/`fixtures`/`depends_on`, `fixtures/*.ts`); genesis.db holds only the index derived from the files by one reader (deleted with its source), program-held evidence and the lifecycle with provenance, and people's selections (regression marks, packs, flows, target screens). Lifecycle: proposed → accepted → verified → stale → broken, plus deprecated; planning uses accepted and verified only; runs re-check stale elements (D21, D66, D67). Validation reports and excludes from planning unreachable states, unknown references, ambiguous fingerprints, indistinguishable states, ambiguous record types and role hand-offs with no entry (D23, D30, D39).
- **Alternatives rejected.** A hand-drawn, hand-maintained model (the industry failure mode on cost, D1). Letting the arriving action define a state (ambiguous: the same screen reached two ways would be two states, D2). A fingerprint reader duplicated in genesis and apwt (it drifts; one reader lives in playwright-appian, D4). Storing SAIL/source in the KB to link screens to objects (ADR-037 stands; the KB links screens to design objects by URL stubs only).
- **Consequences.** Amends ADR-078: a scenario is a curated group of a story's cases, preferably on one screen, and a case carries a *target screen*; Test Design no longer composes end-to-end journey scenarios or hand-off cases — hand-off checks are ordinary cases on the screen where they are verified and the planner supplies the route; existing finalized scenarios are untouched (D6, D7, D11, D12). Amends ADR-081: the per-app workspace also holds screens (with states), fixtures and the new contract fields; the index is derived from the files by one reader and no form re-enters these facts (a case's effect is shown, not edited). A Flow map per application (D14, D31); the KB links screens to design objects through their stubs, keeping impact-driven selection possible (D26 deferred); old test code without states keeps running (D12). Relates to ADR-079, ADR-082, ADR-083. Migrations m0031–m0033 (DB v33), `FLOW_INDEX_VERSION` 7; genesis-workflows action-capture 0.10.0, test-design-analysis 0.3.0, genesis-test-authoring 0.11.0; playwright-appian trace v2 (v0.4.1). Shipped genesis v0.86.0 (live acceptance open: 57-12 part 7 not run, L-111).

## ADR-096 — Route-planned execution and regression packs (Phase 57) — **Accepted**

- **Status:** **Accepted** — 2026-12-17.
- **Context.** Appian writes cannot be undone, so branches cannot share a data instance; a navigation failure must not read as a product defect (ADR-084); running every case in regression would create a very large number of requests (57-01 D8); and a program cannot tell from the graph alone which step after a role hand-back needs the other role's result (D41, D43). Decisions D6, D7, D9, D10, D17–D20, D22, D24, D33, D35, D36, D41, D43, D45, D56–D61; built in 57-08 (planner, execution), reworked for regression in 57-14 (packs supersede 57-10's walk), fixed across 57-15..57-20; accepted at 58-10.
- **Decision.** Execution model: *route*, *execution instance* (a fresh browser context per role + fresh data; reset = a new instance), *checkpoint* (an expected-screen check with a timeout, then the state's assertions), *recovery* (stop the route; downstream Blocked; no agent healing at run time). Outcomes Passed / Failed / Blocked / Unverified / Stale / Skipped stored per route step, each with a cause (assertion, infrastructure, state_corruption, prerequisite, fixture, unbound). A scenario runs only its own cases; the planner packs them into as few data instances as it can and shows the request cost first (an upper bound — there is no "creates" marker; a mutating case on a fixture is a warning). Data (D10, D20, D56, D57): route values (recorded defaults, case overrides, runtime-resolved outputs proposed as input→output links at capture) and fixtures; the planner tracks produced values and takes a step with a linked input only after its producer; instance key = route + resolved inputs + fixture keys + role context + declared dependencies; fixtures validated before every run. Roles: a role change is a session boundary, the next role starts from its start state, and a route may hand back to a role it already used but never through an empty session (D22, D41). Regression (D9, D19, D43, D45): a person selects regression **flows** — ordered routes from a role's start state through named via states, proposed by Genesis and confirmed by the person — grouped into regression **packs** (many per application, usually happy paths); a pack run executes each valid flow as one instance on one request (a broken flow reads Blocked, a stale one Stale, never skipped), and a case marked *regression* rides along when its state is on a flow of the pack, it needs no extra data and its declared effect is read-only or navigation. One orchestrator with a legacy adapter (today's path, frozen) and a graph adapter, one result model (D24).
- **Alternatives rejected.** Run every case in regression (a prohibitive request count, D8). Walk the whole graph for coverage (57-10; replaced by person-selected packs, D43). Read a navigation or prerequisite failure as a product defect (ADR-084 forbids it). Offer the cheapest route as a test (it skips the work the end state needs; the person adds via states, D45, 57-14 review M1).
- **Consequences.** Amends ADR-081: executions go through the one orchestrator with a legacy and a graph adapter and stay program-only; routed specs are generated into each run's checkout and never committed (they embed values resolved at run time, so the run's `plan.json` and the execution row — not committed files — make a routed run reproducible). Amends ADR-084: in story verification the card goes to Done only when every story case Passed and to Implementation only for a Failed case the triage classes a product defect; Blocked, Unverified, Stale and Skipped cases, and cases the binding gate is still asked about, go to the gate; a **binding gate** (prompts built from the run's state, L-106) asks the person when a proposed state disagrees with the target screen, names an unknown state, or no state fits, and offers Record from the nearest known state. Amends ADR-087: a user schedule may run one regression pack of an application (at most one schedule per pack), beside the Phase 51 regression suite. Relates to ADR-082, ADR-083. Shipped genesis v0.86.0 (live acceptance open, L-111).

## ADR-097 — Colour themes and consistent pages (Phase 58) — **Accepted**

- **Status:** **Accepted** — 2026-12-17.
- **Context.** The approved mockup B (rev 5) offers seven colour themes, each a brand colour plus a deep rail colour of the same hue, and the user wants the choice in Settings → Appearance (58-01 D1, D4). The app also grew page by page, and the user asked that every page be consistent with every other (D10). Built in 58-03 (tokens, the theme store, the shared page parts and the guard test); shipped in genesis v0.86.0 (D21).
- **Decision.** (1) **Colour themes.** One list in code (`web/src/styles/themes.ts`): Indigo (default), Appian, Ocean, Forest, Plum, Ember, Graphite. Each sets `--brand` and `--rail` (and, where 58-01 §6.1 requires, a per-theme dark-primary mix); everything else derives with `color-mix`. The appearance mode is Light · Dark · System, System following `prefers-color-scheme` live; both choices persist in the browser's localStorage and apply before first paint. Every theme × mode meets WCAG AA for text, rail labels and active rows. (2) **Tokens only.** No component hard-codes a palette colour (hex, `rgb()`, `hsl()`, Tailwind palette classes such as `emerald-300`); app tiles take their hue from a token-driven list; the `/dev` mockups are exempt. (3) **Consistent pages.** Every page builds from one set of page parts — the page header (breadcrumb, title, description, actions), the section box, the table header and row style, the filter chips (`SegmentedControl`), the empty state, the health/result marker and the badge. A test scans the pages for hand-rolled equivalents (an `<h1>` outside the page header, a table without the shared head) and fails on one, the same way the ADR-093 ESLint guard fails a native control.
- **Alternatives rejected.** Free colour pickers (contrast cannot be guaranteed). A theme stored by the backend (the no-flash first paint needs a synchronous read, D4). Consistency by review only (Phase 56 showed drift returns without a guard).
- **Consequences.** Amends ADR-055: the one brand knob (`--brand` + light/dark) becomes a fixed list of brand + rail pairs; light stays the default. Amends ADR-093: the shared-controls rule extends to the page parts — a test-enforced guard with an allow-list for `/dev` and for any page part's own implementation (58-08 left the list empty; 58-11 added two entries). A new theme means one list entry plus a contrast row in the acceptance. Shipped genesis v0.86.0.

## ADR-098 — The rail and context panel navigation (Phase 58) — **Accepted**

- **Status:** **Accepted** — 2026-12-17.
- **Context.** Phase 56 modernised Home, the Application page and Memory one page at a time. The user then designed and approved a new frame for the whole app — mockup B rev 5, "Rail + context panel": a dark rail in the theme's colour, a context panel that lists what each section holds, and section trees for applications and Settings (58-01 D1, D11, D12, D19). Built across 58-04..58-08 and 58-11 and shipped in genesis v0.86.0 (D21).
- **Decision.** The primary navigation is a 72 px rail: Home · Boards (the Workbench) · Chat · Runs · Schedules · Knowledge (Documents + Memory) · Catalog, with Settings, the light/dark toggle and the account avatar pinned at the bottom (D1, D16). A 248 px context panel lists what a section holds (boards, chat sessions, run views, knowledge pages, catalog tabs); an opened application and Settings show a section tree. The top bar, the sidebar's board sub-links and the update banner are removed (D11, D12). Below 1100 px the panel overlays the page (D19). The run metrics ("At a glance": totals, success rate, duration, credits, the sparkline, the range) move from Home to the Runs page, reversing the 27-11 amendment's "metrics on the landing" (D5). Every existing URL keeps working (`/workbench`, `/documents`, `/memory`, `/settings/:tab`, the app `?tab=` ids); only Settings tree pages and Quality children get new paths, and the old forms resolve (D13).
- **Alternatives rejected.** Keep the sidebar and restyle it (not the approved design). Rename the URLs to the new labels with redirects (every backend-built link would change, D13).
- **Consequences.** Amends ADR-049: the rail, the context panel with section trees and the run metrics on Runs supersede the ADR-049/087 nav line ("Home · Workbench · Chat · Runs · Schedules · Catalog · Documents · Memory"); every existing URL is kept. Each page is built from one set of shared page parts (ADR-097). Shipped genesis v0.86.0 (live acceptance open: the three redesigned pages were not opened in a browser on the fleet, L-111).

## ADR-099 — QA may share the Dev host behind a per-instance override (temporary) (Phase 58) — **Accepted**

- **Status:** **Accepted** — 2026-12-17.
- **Context.** The user tests on one Appian environment that is also the dev-tagged one. ADR-082 (2) refuses to run tests when the QA host equals the Dev host or any other environment's host, in three places (`EnvironmentRegistry._check_qa_rules`, `qa_host_conflicts`, and `upsert`'s "one record both Dev and QA"). The user asked for a recorded, temporary way to run QA on the Dev host until a separate QA environment exists (58-01 D33, D34, D36). Built in 58-14 and shipped in genesis v0.86.1; reviewed SHIP (`reviews/58-14-review.md` round 2).
- **Decision.** As a temporary, recorded deviation, an instance whose `environments.json` carries `"allow_qa_on_dev_host": true` accepts a QA environment on the **Dev** environment's host and no other. The flag is set only by `genesis env qa-on-dev-host on|off|status` (CLI only, never the UI), is off by default, is absent from every new store, and `gsm add` copies it with main's environments; one reader and one writer take the existing `path_lock` plus a cross-process `flock` on a sidecar `.environments.json.lock`. A QA host shared with any other environment (UAT, Production, Other) is still refused, and one record is still never both Dev and QA. A separate read `GET /config/environments/qa-on-dev-host` carries `{allow_qa_on_dev_host, qa_shares_dev_host}` (`GET /config/environments` is unchanged, D36). While `qa_shares_dev_host` is true, Settings → Environments and every application's Quality → Setup show a warning that test application data is written to Dev.
- **Alternatives rejected.** Let one record be both Dev and QA (refused — the record has one `type`). Let any environment share the QA host (only the Dev host, and only behind the flag). A UI toggle (CLI only, so turning it on is a deliberate per-instance act).
- **Consequences.** Amends ADR-082: test runs on such an instance write application data into the environment the KB syncs from and Implementation writes to; the KB itself is unaffected (metadata only, ADR-037). **Removal:** delete the flag and its code paths (`_flag_on` and its callers, the CLI `env` group, the route, the warning row) once a separate QA environment exists for the applications under test (a backlog item opened with 58-14). Instances with the flag on: **none** (main off, userb off). Shipped genesis v0.86.1.

## ADR-100 — Chat turn delivery: server-task turns over one checked WebSocket (Phase 60) — **Accepted**

- **Status:** **Accepted** — 2026-12-29.
- **Context.** Genesis cancelled every chat turn at a 300 s wall-clock ceiling while the agent was still working, the failure was never stored or shown, a closed SSE stream cancelled the turn, and a page change lost the live reply (`specs/phase-60-chat-reliability-and-experience/60-01-findings.md` §2: six heavy stage-chat turns ended at 299.995–300.008 s with `stopReason: "cancelled"`). KiroCrew keeps turns as server tasks, treats live frames as best effort and recovers every loss by re-reading a snapshot that includes the partial reply (60-01 §4.1). Decided with the user in D2, D3 and D13 (60-01 §7); measured in 60-02 on kiro-cli 2.37.1; built in 60-04..60-06, 60-09 and 60-14; shipped in genesis v0.87.0.
- **Decision.** (1) A chat turn is a server task (`genesis/chat/turns.py` `TurnRunner`) owned by the chat manager. Closing a tab, reloading, sleeping or a dropped connection never cancels it; only Stop, its own end, a progress check or the backstop end it. (2) Progress checks: **600 s** with no frame at all (D13: the SDK's measured value; 60-02 §1.1 found at most 124 s on ten heavy stage turns); **720 s** with no update from a running tool; **60 s** after a `summarization_failed` frame. No "ended without a result" check: 60-02 §1.3 showed kiro-cli always answers the prompt. Backstop: **4 h** by default, 5 min–24 h, never disabled; set globally in Settings → General → Kiro (`/config/chat`, `<state>/chat.json`) and per session (`…/turn-limit`). The SDK's transport wait outlives the backstop by 60 s, so the person gets the card, never a raw timeout. The copilot permission wait has its own value (600 s, kept 60 s under the turn limit). `GENESIS_CHAT_TURN_TIMEOUT` is no longer read (one warning at start). (3) Every end is stored before it is announced (L-093) with one `outcome` (`end_turn`, `stopped`, `limit`, `error`, `interrupted`); a limit hit is a stored card with Continue and a WARNING log line. (4) Stop sends `session/cancel` and waits 10 s for the engine's answer; Force stop is offered after 5 s and kills the client. An end whose cancel Kiro did not confirm (a Stop or a limit, `cancel_ack: "unconfirmed"`) also drops the engine: Genesis kills the kiro-cli process tree before announcing the end, and the next send loads the session in a new process (D17 (1), 60-14 B2). (5) Live chat output goes over one WebSocket, `GET /api/chat/ws` (`genesis/api/chat_ws.py`, `genesis/chat/hub.py`), for the Chat page, the stage chats and Resolve. The upgrade is refused with 403 before accept unless `Origin` is exactly the app's own loopback origin on the bound port (or a loopback `GENESIS_DEV_WEB_ORIGIN`) and `Host` is a loopback host on that port: Genesis ships no auth (ADR-026) and browsers apply no CORS to WebSockets. (6) Every frame carries a per-session `seq`; the session read (`GET /chat/sessions/{id}`) carries the server generation, the `seq` and the in-flight partial reply; the hub holds a watch's frames behind its snapshot; the client keeps a replay floor, drops duplicates, shows a gap and re-reads on every loss (reconnect, a tab coming back, a silent socket, a `gen` change, a turn with no end). (7) Backpressure: a socket with more than 4 MiB unsent for 5 s, or 16 MiB at once, counting the transport's own write buffer, is closed 4408 and aborted 5 s later; this needs **`uvicorn>=0.52.1`**, whose WebSocket protocol has write flow control (60-06 measured 2.5 GB queued in 30 s on 0.51), and `websockets` declared directly. (8) The reply is stored at each segment cut; a turn marker written before dispatch makes an app restart mid-turn a stored `interrupted` card with Resume, recovered at startup under the run-owner lock (L-097). The SSE send stream and the chat notification stream are removed (60-09); SSE stays for every other live view.
- **Alternatives rejected.** Keep SSE per send and add a join-from-event-N stream (rejected by the user, D3). A short ceiling with an automatic "continue" (it restarts mid-tool-call and hides the failure). Raising the ceiling only (still silent, and a closed tab still cancels). A 90 s silence check (D2's first value; D13 kept the measured 600 s because a healthy turn composing a large document was silent for 287 s, Phase 53 W14). Keeping the frozen engine after an unconfirmed stop (60-12 B2: the next send ran on the frozen process).
- **Consequences.** Amends ADR-028: `/api` now holds one WebSocket route, `GET /api/chat/ws`; every other live view keeps SSE. A new server path with its own backpressure, cancellation (shielded cleanup, L-118) and Origin/Host tests (a bypass and a positive corpus, L-088); the web chat client is a snapshot + live merge (`web/src/features/chat/live/`). A runaway turn can spend credits until the backstop unless stopped. Known issue at release (D18, 60-14 m-1): while Genesis kills a frozen engine (up to about 8 s after the 10 s grace) the session read already says idle, so another tab or a reload shows an idle chat and a send there gets `409 turn_running`; fix planned for v0.87.x (`specs/backlog/phase-60-follow-ups.md` §2).

## ADR-101 — Sub-agents in chat, fail closed (Phase 60) — **Accepted**

- **Status:** **Accepted** — 2026-12-29.
- **Context.** The user wanted KiroCrew's sub-agent cards and panel in every chat (60-01 D4 item 6, D5). Genesis chat agents had no sub-agent tool, and a Kiro sub-agent runs as an agent of its own, which could carry tools the read-only chat must not have (ADR-031). The 60-02 probe on kiro-cli 2.37.1 (§2, PASS) measured the mechanism: two `subagent` rules on the parent (deny `*` except the allowed ids; allow them) refuse any other target, an unlisted target that reaches the client is refused by the SDK ladder (`no_identity`), a child's own tool requests are judged by the parent session's policy, and the child's frames reach the parent live, tagged `_meta.kiro.agentSubtaskId`. Built in 60-07 (review SHIP at round 2); accepted live in 60-12 A8/A8a; shipped in genesis v0.87.0.
- **Decision.** (1) Every chat mode's projected agent lists Kiro's sub-agent tool (`invoke_sub_agent`) and the two `subagent` rules. (2) Each chat has exactly one allowed target, `genesis-sub-<x>`, sent in the same `customAgents` batch on `session/new`, `session/load` and the Clear's `session/new`. It is a projection of the chat's own profile: the same built-ins, the same MCP reads minus every tool whose call reaches a person's card (the copilot's `@genesis-control` tools, ADR-033; Resolve's `propose_action`, ADR-089), the same mode and skill folders, and no sub-agent tool of its own. `TrustPolicy.wider_parts` refuses any target wider than its parent. Every other target (Kiro's own agents included) is denied by the rule, fail closed. (3) A child's request in `ask` mode is refused without asking the person. (4) A child's frames count as progress of its parent's `invoke_sub_agent` call, so the 720 s tool-stall check does not cut a sub-agent that is still streaming; a silent child still hits it, and the 600 s silence check is unchanged (60-07 decision 1). (5) **No per-sub-agent credits** (D14): the engine meters parent and child in one `turn_completion`, which the parent turn's total already counts once; a sub-agent record's credits are `null` with provenance `unavailable`, and Genesis never estimates a share (ADR-032). (6) A child's text, thinking and tool calls stay out of the parent's reply; they go to a per-child record (`<state>/chat-sessions/<session>/subagents/<child_id>.json`, deleted with the session) shown as a card and a side panel.
- **Alternatives rejected.** No sub-agents (option (b) of D5). Sub-agents with any agent, or with Kiro's built-in agents (breaks ADR-031: they carry the shell and file writes). One shared target for every mode (each mode's trust differs, so the target must be narrower than its own parent).
- **Consequences.** Amends ADR-031: the read-only chat may delegate, only within its own trust. Amends ADR-086: the projected agent's tool list includes the sub-agent tool and the projection sends its targets in the same batch; targets are Genesis-projected agents only. The trust projection gains a target list tested on every session path that sends it. A probe with a negative control must re-prove the restriction on every kiro-cli upgrade (L-117); the 60-02 spike harness (`scripts/spikes/60-02/lib.py` `Case.product`) still builds the old single agent and must send `project_agents`' batch first (`specs/backlog/kiro-cli-3x-reverify.md`).
