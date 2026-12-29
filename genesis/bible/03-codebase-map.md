<!-- GENESIS BIBLE — CHUNK 03. DO NOT summarize or drop content when editing; keep it verbatim-faithful. -->
> **Part of the Genesis context layer (Phase 47, ADR-077).** Agents load this file **per task** through
> `genesis-ctx` (pack / adr / lesson / area) or by ranged reads — never whole, and there is no "read the bible"
> any more (see [`../AGENT_ONBOARDING.md`](../AGENT_ONBOARDING.md)). This file holds: **§4 Codebase map — where every module lives across the five repos.**
> Section numbers (§0–§10) are the original bible sections, kept so old references still resolve.

---

## 4. Codebase map (where things live)

```
genesis/packages/genesis-core/genesis_core/
  types.py        PlatformContext (run_id, workspace, mcp, clis, settings, emit, secrets,
                  environments, checkpointer, extras); ValidationResult; Node(name,fn,kind);
                  CORE_MAJOR=1; CompatError; check_compat; CTX_KEY="genesis_ctx"; ctx_from_config.
  state.py        PlatformState TypedDict + reducers; new_state, record_artifact, record_decision.
  workspace.py    RunWorkspace (per-run blackboard) + Doc + default_artifacts_root.
  validators.py   toolkit: non_empty, parses_json, json_schema, required_keys, values_in_set,
                  count_between, first_field_is, excludes, referential_integrity, all_items_present,
                  matches_predicate, all_of, any_of (`_dig` dotted paths w/ []).
  mcp/registry.py   McpRegistry.acp_servers(names) -> ACP entries {name,command,args,env:[{name,value}]}
                    (env is a LIST — see §7). from_layers(curated,custom) merges the two tiers (ADR-029);
                    allowlist()/servers(). Resolve: SecretProvider → EnvironmentRegistry → os.environ.
  mcp/custom_store.py  CustomMcpStore: JSON-file CRUD + tool allowlist + validation (custom tier).
  mcp/introspect.py    direct MCP stdio client (JSON-RPC 2.0 initialize + tools/list) — agent-independent.
  clis/registry.py     CliRegistry.ensure/run + from_layers/clis; CliError.
  clis/custom_store.py CustomCliStore: JSON-file CRUD + validation.
  nodes/  program.py; agent.py (kiro_node: prompt_fn(state,ctx,out_path), output_doc, mcp=[],
          tools→trust_tools, _compute_effective_trust = node.tools ∩ server.allowlist, turn_timeout=420,
          startup_timeout=120; emits agent.message|thought|tool_call|tool_update|result; the result
          carries Phase-11 credits/context_pct/provenance from turn.usage); cli.py;
          validator.py; gate.py (hitl_gate via interrupt(); kinds approval|escalation|pre_mutation|review);
          subgraph.py; reliability.py (attach_reliability = the trio); tool_store.py + mcp/blackboard_server.py
          (Phase 9: per-run ToolOutputStore + save_tool_output/list_tool_outputs — save-by-reference).
  state.py `_telemetry_merge` sums `credits` (None never clobbers an accumulated total; Phase 11).

genesis/genesis/
  db/       database.py (Database: connection factory + PRAGMA WAL/busy_timeout/foreign_keys/row_factory
            + tx()); runner.py (Migration + migrate() + current_version/pending + contiguity guard);
            migrations/ (m0001_baseline adopts runs+run_events; m0002_chat adds chat_sessions+chat_messages;
            m0003_chat_usage adds chat_messages.usage; m0004_copilot adds chat_sessions.mode +
            chat_run_links + chat_permissions; m0005_supervision adds chat_notifications; m0006_copilot_actions adds the copilot audit trail; **m0007_kb adds the code-free temporal `kb_*` Appian KB tables (Phase 16-02); m0008_business_map adds `kb_business_maps` (17-01); m0009_documents adds `kb_documents`/`kb_document_links`/`kb_document_sections` (Phase 19); m0010_features adds `kb_features`/`kb_feature_specs`/`kb_feature_spec_revisions` (Phase 20); m0011_chat_model adds `chat_sessions.model` (Phase 21); m0012_scheduled_jobs adds `scheduled_jobs` (Phase 23); m0013_lifecycle adds `lifecycle_transitions` (SDLC audit, Phase 25-01); m0014_row_version adds the optimistic-lock CAS column (Phase 25-08); m0015_feature_stages adds `kb_feature_stages`/`kb_feature_stage_revisions` (the generalized per-(feature,stage) artifact model; copies Spec rows in as stage='spec', Phase 29)** — current_version=15). Schema is owned HERE (spec 01).
  kb/       (Phase 16-02) store.py (KbStore over `kb_*`: app lifecycle incl. table-scoped untrack; begin/apply
            [baseline+delta SCD-2]/finish syncs; recompute-on-sync bundles [flow_json verbatim]; tag_release/
            list_releases + point-in-time helper; contract-shaped reads; **+ list_syncs/latest_sync (16-04)**). **dev_mcp.py — Dev-MCP `listApplications` via a direct-stdio `tools/call` (16-04).** No source code stored (ADR-037);
            duck-types genesis-appian-parser's KbParseResult (pin lands in 16-03).
            **Phase 19 (Document Library): documents.py (DocumentStore over `kb_documents`/`kb_document_links`/
            `kb_document_sections` — global dedup store; list populates `linked_apps`; untrack unlinks-not-deletes);
            doc_parsing.py (ParsedDocument + parse_document/parse_bytes: PDF/DOCX/XLSX/CSV/MD/TXT → Markdown + per-tab JSON +
            heading sections + content_hash; google_export_target convergence; store_parsed); doc_sync.py (DocumentSyncEngine
            — injected via ctx.extras['document_sync']: resolve/fetch[gws]/parse/write + add_upload/add_gdrive + remove);
            build_evidence_pack extended with a `documents` key (bounded excerpts).**
            **Phase 20 (Features & Specs): features.py (FeatureStore over `kb_features`/`kb_feature_specs`/
            `kb_feature_spec_revisions` — feature CRUD; single spec per feature with a validated status
            draft→in-progress→in-review→completed; milestone revisions; untrack cascades features [ADR-042
            intrinsic-to-app]). `KbStore.untrack_application` also deletes `kb_features` (cascades specs+revisions).**
  integrations/gws/ (Phase 19, ADR-040) client.py (GwsClient — read-only Drive/Docs/Sheets/Slides allowlist, exit-code map,
            reuse vs isolated mode, list/get/export/download_file); login.py (GwsLogin — spawn `gws auth login`, capture the
            sign-in URL from stderr, track idle/pending/connected/failed); factory.py (build_gws_client/build_gws_login,
            isolated mode). Genesis owns an isolated config dir; reads the OAuth client from the dotfiles client_secret.json.
  cli_tools/native/ (Phase 19, ADR-040) installer.py (NativeCliInstaller — drop-in single-binary install/version/rollback/
            active_launch_spec/status) + lockfile.py (NativeCliLockfile — own atomic JSON store). The CLI analog of mcp/native/.
  runtime/  settings.py (Settings: state_dir ~/.genesis, artifacts_dir ~/Genesis/runs, db_path,
            library_dir, lockfile_path, secrets_path, environments_path, custom_mcp_path,
            custom_cli_path, **skills_dir=~/.genesis/.kiro/skills + skill_output_dir=~/.genesis/skill-output [Phase 14]**,
            **mcp_servers_dir=~/.genesis/mcp-servers [16-08]; cli_tools_dir=~/.genesis/cli-tools + isolated gws_config_dir + gws_client_secret_path (dotfiles ~/.config/gws/client_secret.json) + kb_documents_dir=~/.genesis/kb-documents [Phase 19]; feature_specs_dir=~/.genesis/feature-specs [Phase 20 — spec.html + revisions/<n>.html]**,
            retention_keep_last/max_age_days, retention_on_start); checkpoint.py
            (AsyncSqliteSaver); context.py (build_context); engine.py (async run/resume/get_state/stream).
            **Distribution (Phase 22): launcher.py (`genesis up/down/status/logs` — background serve + health-wait + open
            browser; PID/log under ~/.genesis/run); updater.py (dist config ~/.genesis/dist.json + semver tag compare +
            `apply` = checkout tag → pip install . → db upgrade → detached restart); kiro_auth.py (kiro-cli whoami status /
            pty device-flow login / logout); preflight.py (first-run `{items, ready}` readiness).**
            **Scheduling (Phase 23): scheduler.py (pure `due_slot` + a 60s asyncio tick engine — jobs as
            background tasks, handler-gated, mark-before-work, restart-safe within-day; started/stopped in the app
            lifespan); schedule_store.py (ScheduleStore over m0012 `scheduled_jobs`); sync_jobs.py (DEFAULT_JOBS +
            register_sync_jobs → `application-sync` [all apps, serialized; Phase 45: `interval_window` every 4 h 08:00–20:00 IST wkdays, enabled, user-configurable via `/system/sync-settings`, designated-machine + old-library skips — was 07:00 IST, disabled] + `document-library-sync`
            [scope=library, 08/12/16/20 IST wkdays], preflight-skips).** **memory_jobs.py (Phase 26-06): DEFAULT_MEMORY_JOBS
            + register_memory_jobs → `memory-consolidation` [nightly 02:00 IST] + `memory-maintenance` [weekly Sun 03:00 IST,
            via `due_slot`'s `days` filter], preflight-skips (no Kiro / not installed / no new sessions); threads
            `memory_owner_username`.**
  dist/     gitlab.py, local.py, catalog.py, lockfile.py (**+InstalledSkill / Lockfile.skills — Phase 14, additive/back-compat**),
            install.py, loader.py (check_compat gate, meta_of [yaml, no import], graph_of, installed, load_build);
            **skill_catalog.py (reads skills-registry.json) + skill_install.py (SkillInstaller: pull skills/<id>/** at a
            ref into settings.skills_dir + record Lockfile.skills; update/remove) — Phase 14-02**.
  config/   secrets.py (SecretProvider/PlaintextProvider 0600; **atomic writes: temp+os.replace, and
            set/delete serialize read-modify-write under a per-path lock** — v0.20.1 crash fix), fields.py (mcp_cards/cli_cards/
            secret_fields/missing_secrets; GLOBAL_KEYS={GITLAB_TOKEN}), environments.py, retention.py
            (disk_usage, plan_prune/apply_prune [artifacts], prunable_runs + RetentionService [events +
            blackboard, spec 04]), health.py, service.py (ConfigService facade: merged registries, MCP/CLI
            CRUD, introspect, allowlist, test_server, secrets, environments, health).
  runs/     store.py (RunStore/RunRecord; statuses pending|running|awaiting_input:gate|
            awaiting_input:paused|done|failed|cancelled; TERMINAL set), eventlog.py (EventLog — durable
            run_events; append/list/last_seq/latest/purge/count/aggregate_tool_calls; **aggregate_credits/
            run_credits/credits_provenance via json_extract over agent.result — Phase 11**), steps.py
            (fold_steps → per-node summary incl. credits/context_pct/executions; **fold_transitions → per-edge traversal counts + per-node executions folded from the node.completed sequence — the executed-path fold for the run graph, v0.58.0**), events.py (Event +
            single canonical EventBus — legacy dual bus removed in spec 04), validation.py, worker.py
            (SUBPROCESS entry; ops run|resume|get_state|update_state|fork; emits JSONL; sets the
            LangGraph `recursion_limit` from `META.execution.recursion_limit`, default 150 — 12-01; **`_snapshot` reports a TERMINAL status for a completed graph (no next / no interrupt) so a `gate → END` path — e.g. an approved escalation — finalizes instead of stranding the run 'running', v0.58.0**), supervisor.py,
            manager.py (RunManager: start/pause/resume/cancel/respond/patch_state/fork/list/wait; writes
            canonical events to EventLog + fans out on cbus; `_CANONICAL_CUSTOM` persists agent.result &c
            with node+full payload; pending_gate [durable + checkpoint cold path]; log_events; steps).
  chat/     (Phase 10) manager.py (ChatManager/ChatSession: persistent read-only ACP client per live
            session, in-process — NOT a subprocess; stream_turn persists per-message usage + emits credits),
            store.py (ChatStore/ChatMessageStore on genesis.db: sessions + messages + usage; session_usage_total),
            events.py (map_message_to_events → canonical agent.* shapes), mcp.py (Atlas + introspection wiring
            + read-tool trust set). Read-only enforcement (ADR-031): trust_tools allowlist + permission_mode
            auto_deny. Phase 14: allow_fs_write=True but **sandboxed** via SDK fs_write_root to the per-session
            skill-output dir only (skill_output_dir/<session_id>); reload_skills/reload_all_skill_clients close
            live clients so a workspace change is picked up next turn.
  mcp/      introspection_server.py (read-only Genesis-introspection MCP server: list_runs/get_run/steps/
            events/list_failures/list_workflows/get_workflow/integration_health/platform_stats over a
            read-only genesis.db connection — Phase 10-02);
            **kb_server.py (Phase 16-05) — read-only genesis-kb MCP: the 17 Tier-1 KB tools over a `mode=ro`
            KbStore with Atlas-mirrored shapes; get_object_code/get_orphan fetch live SAIL via the Dev MCP
            (kb/dev_mcp.object_code), graceful code_status:unavailable. Launched `-m genesis.mcp.kb_server --db <db>`;
            wired into chat (chat/mcp.py) in place of appian-atlas**;
            **memory_server.py (Phase 26-05) — read-only genesis-memory MCP: hybrid retrieval + entity/graph tools
            (search_memory/get_personal_memory/get_entity/get_entity_memories/get_related_entities/get_relationships)
            over a `mode=ro` memory.db; builds the embedder in-subprocess; owner-scoped; launched
            `-m genesis.mcp.memory_server --db <memory.db> --owner <u>`; chat-wired alongside genesis-kb**;
            **memory/ (Phase 26, ADR-053/054) — the agentic memory layer: migrations/mm0001_memory.py (separate
            memory.db); store.py (MemoryStore + GraphStore [recursive-CTE traversal]); models.py; embedder.py
            (Embedder Protocol; Null/Fake/Local[model2vec/fastembed] + build_embedder); vector.py (VectorIndex;
            SqliteVecIndex + BruteForceVectorIndex + build_vector_index/embed_pending/purge_vectors); retrieval.py
            (pure hybrid fuse — semantic+keyword+entity/graph × recency × importance); chat_read.py (read-only chat
            accessor for consolidation); db.py. api/memory.py = the browser-only curation API; web/features/memory/ =
            the /memory workspace (graph/list/inspector/review). The two workflows live in genesis-workflows.**
            **native/ (Phase 16-08, ADR-038) — installer.py (NativeMcpInstaller: install(id,bundle_path)→uv sync under
            settings.mcp_servers_dir/<id>/versions/<v>/ → verify entry → sha+lockfile → set current; rollback;
            active_launch_spec [launch from the per-server venv, not uv]; status; NO network update) + lockfile.py
            (NativeMcpLockfile — atomic own JSON store, not genesis.db)**.
  skills/   (Phase 14, ADR-034) model.py (parse_skill_md/validate SKILL.md frontmatter + SkillInfo +
            shadows_personal), store.py (SkillStore: filesystem repo over settings.skills_dir =
            ~/.genesis/.kiro/skills; path-traversal-safe create/list/get/remove + .genesis-source.json marker),
            service.py (facade + reload hook). dist/skill_catalog.py + dist/skill_install.py pull a library
            skill into the workspace + record Lockfile.skills. Chat auto-discovers the workspace (cwd/.kiro/skills)
            + writes documents to the per-session skill-output sandbox (SDK fs_write_root).
  api/      app.py (create_app FastAPI; its `version` = the package version, bumped every release — the running server reports it as `/openapi.json` `info.version`; **`_resolve_web_static` serves the SPA from packaged `genesis/web_static` [installed wheel] with a repo `web/static` fallback [dev]**; instantiates ChatManager + ChatRunSupervisor + SkillService + **Scheduler (Phase 23)**; registers chat/copilot/skills + **native-mcp** + **applications** + **documents** + **features** + **system** + **schedules** routes + per-session skill-output endpoints).
            ALL routes on an APIRouter at prefix="/api" (ADR-028) + a catch-all SPA fallback. Routes:
            catalog(+available), library install|update|DELETE; workflows/{id}(+/graph); config/health,
            gitlab-token, mcp-cards, cli-cards, mcp-cards/{server}/test, secrets, environments;
            config/mcp-servers CRUD(+tools+allowlist+test), config/clis CRUD; **config/environments(+/{label}/dev + /dev/check, 16-08 §2.0); config/native-mcp (GET status) + config/native-mcp/{id}/install|rollback (POST, 16-08 Stage B)**; **applications(+/available) + applications/{uuid}(+/sync +/sync-status +/objects(+/{uuid}) +/bundles(+/{id})) + DELETE (16-04)**; **config/native-cli (GET status) + config/native-cli/{id}/install|rollback + config/gws/auth (GET) + config/gws/auth/login(+/state) + config/gws/auth/logout (Phase 19); documents/upload + documents/gdrive + documents/{id}/link (POST/DELETE) + documents/{id}/sync + documents/sync + applications/{uuid}/documents/sync + GET documents(+?app_uuid) + documents/search + documents/{id} + DELETE documents/{id} + documents/{id}/tables (v0.51.1 — per-sheet spreadsheet grid) (Phase 19)**; **applications/{uuid}/features + features/{id}(+PATCH/DELETE) + features/{id}/spec (POST create-opens-a-feature_spec-chat / GET) + features/{id}/spec/context (GET candidates / POST inject-as-./context/-files) + features/{id}/spec/milestone + features/{id}/spec/status + features/{id}/spec/{artifact,sdk.js,export.md} (Phase 20)**; config/retention/{plan,apply};
            artifacts/usage; home (metrics incl. **total_credits + credits_provenance**); runs (POST/GET),
            runs/{id}(+gate), runs/{id}/state (GET/PATCH), pause|resume|cancel|respond|fork,
            runs/{id}/artifacts(+/{name}(?mode)+/download), runs/{id}/events(?after,kinds,node)+/steps+**/transitions [v0.58.0 executed-path fold: per-edge traversal counts]**,
            runs/{id}/events/stream (canonical SSE); **chat/sessions CRUD + chat/sessions/{id}/messages
            (SSE turn) + /cancel (Phase 10); chat/sessions/{id}/mode + /notifications + GET/PUT config/copilot
            + chat/actions + resolve-permission (Phase 13 copilot); skills (GET/POST author/DELETE) +
            skills/available + skills/install + skills/update + chat/sessions/{id}/reload +
            chat/sessions/{id}/outputs(+/{name}(?mode)+/download) (Phase 14 skills)**. studio.py.
  cli/      main.py (genesis serve|install|list|create-workflow|test-workflow|db upgrade|db status|**mcp install-native|mcp status|mcp rollback-native**|**up|down|status|logs|update [Phase 22]** …).
  (scripts/  **install.sh — Phase-22 bootstrap; genesisctl.sh — thin wrapper over `genesis up/down/…`**.)
  lint/     contract.py (workflow.yaml↔META parity; YAML_ONLY_KEYS exempts UI-only keys like `graph:`),
            reliability.py (trio enforcement).
  web/      React + TS + Vite (ADR-026/027): Tailwind + Radix/shadcn-style + Zustand + React Router +
            TanStack Query + React Flow + Recharts + react-markdown/remark-gfm + mermaid (lazy) +
            CodeMirror (JSON editor) + lucide + sonner. Structure:
            src/styles/{tokens.css,index.css}; src/lib/{cn.ts, api/** [typed client PREPENDS /api +
            ApiError; resource modules], query/** [keys + client]}; src/stores/**; src/shared/ui/**
            (primitives: Button/Card/Badge/Chip/Dialog+Drawer/Tabs/SegmentedControl/Switch/Input+Field+
            Textarea/HealthDot/MetricCard/TrendChart/format/icons); src/shared/layout/** (AppShell/
            Sidebar/SplitPane/Page + **Phase-27 shell: `nav.ts` [single-source PRIMARY_NAV, Home-first], `TopBar`
            [glassy — route breadcrumbs + ⌘K search + theme toggle], `breadcrumbs.ts` [route-pattern trail + `useSetCrumb`],
            `CommandPalette` + `command-palette-store` [⌘K]; differentiated Sidebar with a version card + edge collapse]**);
            **`src/version.ts` (GENESIS_VERSION shown in the sidebar)**; src/shared/feedback/** (Empty/Error/Loading); src/app/**
            (providers, router, RootLayout, routes); src/features/{overview,settings,catalog,runs,
            run-detail,documents,chat,applications,library,features}/**; src/test/fixtures (golden contract fixtures); src/dev/KitchenSink.
            **features/features (Phase 20): FeaturesTab + CreateFeatureDialog + FeaturePage + SpecWorkspace (reused ChatThread
            + a sandboxed review `<iframe sandbox="allow-scripts">` served by the API + a postMessage annotation→chat bridge via
            an optional `registerSend` prop on ChatThread + status/milestone/Export-.md/Add-context). api/assets/lavish/ holds
            the vendored MIT Lavish SDK (artifact-sdk.js + mermaid-node.js, Genesis-themed) + the esbuild-built `sdk.js`.**
            **features/features (Phase 28, ADR-056 — the Feature Workspace framework): `stages.ts` (React-free core — self-describing `StageDescriptor` {key,name,icon,artifactKind,available,deriveStatus} + `STAGE_DEFS` [spec live; ux/design/breakdown not-available] + `deriveStages`/`deriveFeatureStatus` pure fns) + `stage-registry.tsx` (data-only plug-in point: key→{Workspace,CardActions}) + `FeaturePage` rebuilt as the **workspace** (derived rolled-up status + non-gating ProgressMeter; ARIA tabs Overview/Artifacts/Activity/Stories[reserved]; generic `StageCard` grid) + `StageWorkspacePage` (routed `…/:stage`, registry-dispatched; spec→builder else first-class not-available) + `StageWorkspaceHeader` (shared) + `SpecCardActions` + `SpecBuilderPage` (Expand→immersive, Esc-to-exit). Replaced `ArtifactPipeline`. A future stage plugs in via a `STAGE_DEFS` row + a registry entry + a `LifecycleService` machine — no shell edits.**
            **static/ = the COMMITTED, built app** served by `genesis serve`.
            Settings (Phase 8): SettingsPage = Tabs shell (/settings/:tab?/:id?); components/manager/**
            (ResourceManager, ResourceFormDialog, SpecForm, ConfirmDialog — the standardized pattern);
            components/mcp/** + cli/** (tabs+detail on that framework); EnvironmentsSection/GitlabSection/
            StorageSection reused; hooks.useMcpResources/useCliResources merge cards ⋈ custom entries.
            Run-detail conversation (spec 06): conversation.ts buildTranscript + groupTurns; inspector/
            TurnView + ThinkingTimeline + AssistantAnswer + conversationParts.
            Chat (Phase 10): features/chat/** — ChatThread REUSES the run-detail Conversation via a
            `hideResultChip` prop; Composer; SessionList; lib/api/chat.ts `readSse` (CRLF SSE framing).
            Skills (Phase 14): features/catalog/CatalogPage = Tabs shell (Workflows | Skills; static
            `catalog/skills` route ahead of `catalog/:workflowId` to dodge the dynamic-route collision);
            features/catalog/skills/** (SkillsTab + SkillCard + SkillAuthorDialog + hooks); shared/ui/file-drop
            (FileDropList); lib/api/skills.ts (+ client.postForm multipart). Chat `/` palette (Composer) is a
            unified Workflows(copilot-only)+Skills(both modes) menu → skill pick sends `/<name>`; features/chat/
            SessionOutputs renders the per-session skill-output sandbox via the shared DocumentPreview.
            Credits (Phase 11): shared/ui `formatCredits` + `CreditBadge` + `Coins`; Overview "Credits
            Used" KPI (replaced Tool-Calls); run-detail TelemetryStrip Credits stat + per-node + header
            run-total; chat per-message credit footer (in the ResultChip's old position).
            **Run graph (v0.58.0 revamp): features/run-detail/graph/{layout.ts [**elkjs** layered LR + orthogonal edge routing; back-edges pre-reversed by DFS so validator/gate layering stays correct; deterministic longest-path fallback], ElkEdge.tsx [draws ELK's routed poly-line so no line cuts through a node — executed edges GREEN + a ×N traversal-count pill, running pulses, idle dashed slate], RunGraph.tsx [async ELK layout, no minimap], NodeCard.tsx}. The executed path + counts come from `useRunTransitions` (`GET /runs/{id}/transitions`). PERF: the Inspector fetches only the selected node's events via `useRunNodeEvents` (`/events?node=`), the graph derives status from `/steps` (no per-SSE-tick fold of the whole event log), and `useRunStream` streams only while active + refreshes `/steps` on transitions — fixes graph lag on large agent-heavy runs. Credit badge shows honest `partial` provenance when an agent turn ran but didn't meter (ADR-032).**

genesis-workflows/
  registry.json (catalog + genesis_core_major=1), mcp-registry.json (REAL internal images:
  appian-atlas [read-only], jarvis [read-write-deploy], appian-data-generator, **appian-dev [read-only] + appian-devops [export-only] — managed-native, ADR-038, resolved the old `lcp` placeholder**, jira),
  cli-registry.json, bundles.json, schemas/, steering/01-07, ci/validate_library.py (7-gate publish
  runner), workflows/{_template, hello-appian, erd-generation, code-review, design-doc, sync-application, _fixtures/noncompliant}, MIGRATION.md.
  skills/{gam/SKILL.md + references/, _fixtures/noncompliant} + skills-registry.json + ci/validate_skills.py
  (self-contained pyyaml validator: registry+manifest+parity+fixture gate; a `skills-validate` CI job) — Phase 14-02.

# ── Phase 25 — Architectural Foundation Hardening (genesis v0.49.0 + genesis-core v0.9.4) ──
genesis/packages/genesis-core/genesis_core/
  util/atomic_json.py   (25-03) path_lock / atomic_write_json (temp+os.replace) / read_modify_write_json —
                        the shared atomic-write primitive the custom MCP/CLI stores + genesis config use.
  agents/               (25-05, ADR-051) AgentProvider Protocol + KiroAcpProvider (wraps nodes/agent._load_real)
                        + get/set_agent_provider; nodes/agent._run drives turns through the provider.
genesis/genesis/
  domain/               (25-01, ADR-050) enums.py (EntityKind/LifecycleState/ArtifactKind), entities.py
                        (Feature/Spec/Story/Stage), transitions.py (declarative SPEC/STORY_STAGE tables +
                        preconditions + allowed_actions), lifecycle.py (LifecycleService — the single
                        transition authority; EntityLifecycle; build_spec_lifecycle/build_default_lifecycle;
                        state-CAS write, 25-08), events.py (LifecycleEvent), errors.py (Domain/Illegal/
                        Precondition/UnknownEntity/UnknownEntityKind/**StaleWriteError**). Import-clean, no FastAPI.
  services/             (25-06, C-5) ApplicationSyncService — the one add-app→baseline / refresh orchestration
                        used by BOTH api/applications.py + runtime/sync_jobs.py (SyncBusyError).
  runtime/logging.py    (25-02) zero-dep structured logging + contextvars correlation IDs + JSON/console
                        formatters + secret redaction; configure_logging wired into create_app (request_id
                        middleware) + worker (run_id) + CLI.
  kb/_{graph_reads,relationship_reads,evidence,object_reads}_mixin.py  (25-06, C-3) KbStore split into four
                        behavior-preserving read mixins via MRO (KbStore 1373→652); the SCD-2 write/sync path
                        stays in store.py (the to_thread deadlock lesson, §7). features.py adds row_version CAS
                        (_cas_update) + StaleWriteError (25-08, m0014).
  api/{config_routes,run_routes,catalog_routes}.py + api/_shared.py  (25-06, C-3) the core routes extracted
                        from create_app into register_config/run/catalog_routes(...); _shared.py holds the
                        request models + formatters (kills the create_app↔route-module import cycle). app.py is
                        now a 189-LOC composition root. run_routes threads StartRun.idempotency_key (25-08).
  chat/mode_profile.py  (25-07, C-4) ChatModeProfile + PROFILES{read_only,copilot,feature_spec} + resolve_profile;
                        ChatSession resolves ONE profile per session (no `self.mode ==` branching).
  db/migrations/        m0013_lifecycle (lifecycle_transitions audit, 25-01) + m0014_row_version (optimistic-lock
                        CAS column on kb_features/kb_feature_specs, 25-08); current_version=14.
  runs/manager.py       RunManager.start(idempotency_key=…) — in-memory dedupe of a double-submit (25-08, §17).
genesis/packages/genesis-core/genesis_core/
  nodes/reliable.py     (25-10) reliable_agent_step(...) + add_reliable_step(g, step, …) — compose the ADR-011
                        trio (kiro_node agent + validator_node + retry/escalation) in one call; ReliableStep.
genesis/genesis/
  integrations/documents/  (25-09, ADR-052) provider.py (DocumentProvider Protocol + DocRef/DocMeta +
                        DocumentProviderError), gdrive.py (GoogleDriveProvider — wraps the read-only gws
                        connector), __init__.py (build_document_providers registry). DocumentSyncEngine depends
                        on the interface (not GwsClient).
  api/metrics.py        (25-13, §22) register_metrics_routes: GET /system/metrics (JSON snapshot — runs/features/
                        credits; no Prometheus) + GET /runs/{id}/provenance (reproduction view over run_events).
                        api/features.py adds GET /features/{id}/activity (lifecycle feed over m0013). Web:
                        features/features/ActivityFeed + settings/components/MetricsSection.
                        (Overview trimmed: Active-runs + Installed-workflows sections removed.)

# ── Global ⌘K search (genesis v0.56.0) ──
genesis/genesis/api/search.py   register_search_routes: GET /search?q= → typed navigable hits across
  applications (name/uuid) + features (name, per-app) + documents (DocumentStore.search). web: lib/api/search.ts
  + shared/layout/CommandPalette.tsx (debounced entity search merged into the palette groups).

# ── Phase 29 — UX Design stage (grounded mockup→implementation analysis; ADR-057) ──
genesis/packages/kiro-agent-sdk/src/kiro_agent_sdk/
  __init__.py           query/collect/collect_streaming gain an optional `images` kwarg → client.prompt(images=)
                        (passed ONLY when present → byte-identical for image-unaware peers). Additive.
genesis/packages/genesis-core/genesis_core/
  nodes/agent.py        kiro_node(image_docs=[blackboard png names]) → _load_image_parts base64→ACP image parts
                        (missing files skipped); AgentProvider.collect/collect_streaming + KiroAcpProvider gain
                        `images` (passed only when present; SDK gates on promptCapabilities.image). Additive.
genesis/genesis/
  kb/pdf_render.py      (29-04) render_pdf_to_pngs(pdf, out_dir, *, dpi=150, max_pages=40) -> [png paths]
                        (PyMuPDF==1.28.2 pinned; PDF-only; writes NNN.png; PdfRenderError on non-pdf/empty/>max).
  kb/stages.py          (29-04) StageStore over m0015 — the generalized per-(feature, stage) artifact repo
                        (mirrors FeatureStore: get_or_create/get/get_for_feature/list_for_feature/set_html/
                        set_status/set_source/set_md_export/set_chat_session [row_version CAS → StaleWriteError];
                        add_revision/list_revisions; reset_for_reupload).
  db/migrations/m0015_feature_stages.py  kb_feature_stages(+_revisions); copies Spec rows in as stage='spec'
                        (Decision A); current_version → 15. kb_feature_specs kept as a dead table (rollback).
  domain/lifecycle.py   build_stage_lifecycle / build_stage_lifecycle_service — reuse SPEC_TRANSITIONS under
                        EntityKind.STAGE (entity id = the stage row id); the Spec stage transitions here too now.
  chat/mode_profile.py  a `ux_design` ChatModeProfile (clone of feature_spec — read-only genesis-kb + appian-dev,
                        sandboxed fs-write) + _STEERING_UX. (chat/store.py mode whitelist gains 'ux_design'.)
  chat/stage_finalizer.py  (29-04) StageFinalizer — a RunManager event observer: on a `done` ux-design-analysis
                        run it opens the ux_design completion chat, copies analysis.html into its sandbox, points
                        the stage (html_path/chat_session_id) + moves it to in-review (idempotent; startup reconcile).
  runtime/context.py    build_context injects ctx.extras['pdf_render'] = render_pdf_to_pngs.
  runtime/settings.py   feature_stage_artifacts_dir (~/.genesis/feature-stage-artifacts/<stage_id>/).
  runs/worker.py        _load_registries wraps launch_provider to resolve the internal MANAGED 'genesis-kb'
                        (python -m genesis.mcp.kb_server) so workflow nodes can inject @genesis-kb (ADR-038 pattern).
  api/features.py       generalized per-stage API (D12): GET stages/{stage}; upload/reupload (PDF → run-launch,
                        friendly 409 if the workflow isn't installed); allowed + actions/{action}; milestone;
                        context; artifact; export.md. Feature detail returns `stages`. Spec repointed onto
                        StageStore (Decision A); the /spec/* routes kept (same rows).
  web/src/features/features/  StageArtifactWorkspace (generalized SpecWorkspace) + AnnotatablePreviewDialog
                        (extracted PreviewDialog) + StageBuilderPage (generalized SpecBuilderPage) + UxCardActions;
                        stage-scoped hooks/api (stage='spec'→legacy /spec/*, else /stages/{stage}/*); STAGE_DEFS.ux
                        flipped live. (SpecBuilderPage deleted.)
genesis-workflows/
  workflows/ux-design-analysis/  graph.py — 9-node graph (D1): resolve_inputs → render_pages [ctx.extras
                        ['pdf_render'] off-loop via asyncio.to_thread] → load_spec → screen_inventory [kiro_node
                        image_docs, multimodal] → spec_reconcile → live_grounding [@genesis-kb structure +
                        @appian-dev code, read-only allowlists] → synthesize [analysis.html] → verify [grounded
                        critic] → route_verify [bounded loop → synthesize, retries reset; exhausted → escalate] →
                        present. D2 validators + the reliability trio. workflow.yaml (inputs match the upload
                        endpoint) + tests. registry.json entry + a managed `genesis-kb` in mcp-registry.json.
```

---

# ── Phase 31 — Feature Breakdown stage (grounded, Jira-ready backlog; ADR-059) ──
genesis/genesis/
  api/features.py       (31-04/05) _fb_prereqs_ready (three-way: spec+ux_design+technical_design in-review/
                        completed) + _launch_breakdown (snapshots the 3 artifacts + files={"doc1..3"} uploads →
                        run feature-breakdown-analysis) + _read_uploads (≤3) + multipart POST /features/{id}/
                        stages/breakdown/start + /rerun (registered BEFORE the generic /stages/{stage}/start so
                        the literal 'breakdown' route wins) + _STAGE_ARTIFACT_FILE['breakdown']='breakdown.html'.
                        **Jira export:** GET /features/{id}/stages/breakdown/export.csv → _parse_embedded_backlog
                        (reads <script id=genesis-backlog> from the current breakdown.html) → _backlog_to_jira_rows
                        (Issue ID → Parent ID; create-new-epics) → _backlog_csv (stdlib csv).
  chat/stage_finalizer.py  _BINDINGS += 'feature-breakdown-analysis' → _Binding(stage='breakdown',
                        artifact='breakdown.html', chat_mode='feature_breakdown', seed=_seed_fb).
  chat/mode_profile.py  a 'feature_breakdown' ChatModeProfile (read-only KB/live + sandboxed fs-write) +
                        _STEERING_FB (refine the backlog; keep the embedded canonical JSON in sync).
  chat/store.py         set_mode whitelist gains 'feature_breakdown'.
  web/src/features/features/  stages.ts STAGE_DEFS.breakdown available:true + requires:["spec","ux","design"];
                        stage-registry breakdown → {StageBuilderPage, BreakdownCardActions}; StageBuilderPage
                        BreakdownEntry (notes + ≤3 dropzone + Start; blocked/running states) + RerunBreakdownButton;
                        BreakdownCardActions (Locked/Start/View/Export/Re-run); lib/api startBreakdown (multipart)
                        + exportCsvUrlFor + useStartBreakdown. NO shell edits (ADR-056 plug-in invariant).
genesis-workflows/
  workflows/feature-breakdown-analysis/  graph.py — resolve_inputs → load_inputs → plan_epics →[v_epics]→
                        start_breakdown → next_epic →(break) break_epic [genesis-kb+appian-dev, read-only]
                        →[v_stories]→ advance_epic → next_epic └─(done)→ assemble (DETERMINISTIC: backlog.json +
                        Lavish-safe breakdown.html w/ embedded JSON; self-checks check_backlog+check_html) →
                        verify [grounded coverage critic] →[v_verify]→ route_verify →(ok) present → cleanup → END;
                        (revise, bounded 2) → next_epic; (exhausted) → escalate. FBState(epics/break_queue/
                        current_epic); MAX_EPICS 15; recursion_limit 300; validators enforce Gherkin AC on
                        Stories (Task AC optional) + single-well-formed-HTML + embedded-JSON round-trip.
                        workflow.yaml + tests + registry.json (12 workflows).

# ── Phase 32 — Finalize Stories (the finalized backlog; ADR-060) ──
genesis/genesis/
  db/migrations/m0016_stories.py  kb_epics + kb_stories (+ kb_features.stories_finalized_at); current_version → 16.
                        kb_epics(feature_id FK CASCADE, key, title, description, workstream, position); kb_stories
                        (feature_id FK CASCADE, epic_id FK SET NULL, key, title, story_type, category, appian_part,
                        description, acceptance_criteria[JSON], dev_note_ref, questions[JSON], labels[JSON],
                        status[default 'design', not surfaced], position, row_version).
  kb/stories.py         StoryStore — finalize(feature_id, backlog) [one tx: insert epics+stories + stamp the
                        one-time marker; AlreadyFinalizedError]; list_for_feature/list_epics/get_story;
                        create/update(row_version CAS→StaleWriteError)/delete_story; epic_id validated to feature.
  domain/entities.py    Story promoted to live (full fields) + Epic added (ADR-060); Stage stays reserved (25-11).
  domain/errors.py      + AlreadyFinalizedError (→ 409).
  api/features.py       POST /features/{id}/stages/breakdown/finalize (parse embedded backlog via
                        _parse_embedded_backlog + _current_stage_html, run backlog.json fallback; 409 unless the
                        breakdown is completed + not finalized; 422 on empty) + story CRUD routes
                        (GET/POST /features/{id}/stories, GET/PATCH/DELETE /stories/{story_id}); StoryCreate/StoryUpdate
                        models; feature detail already exposes stories_finalized_at (SELECT *).
  web/src/features/features/  StoriesTab (FinalizeStoriesControl [header; disabled→enabled+warning-dialog→
                        "finalized ✓" badge] + StoriesGrid [Epic·Type·Title colored tags, search + Type/Epic
                        Select filters, epic-grouped sort, client pagination, whole-row click] + AddStoryDialog) +
                        StoryForm (shared; Select for type/category/parent-epic) + StoryDetailPage (routed
                        …/stories/:storyId — modern two-column read + Edit + Delete). FeaturePage: header
                        Finalize control (replaces Back-to-application), Stories tab live, tab seeded from the URL
                        (…/stories opens the grid). types/api/hooks/query-keys for stories.
  web/src/shared/ui/select.tsx  Select — a themed single-select on Radix DropdownMenu (accessible, portaled,
                        app-styled) replacing native <select> in the Stories + Runs filters + the StoryForm.
  web/src/app/router.tsx  + …/features/:featureId/stories (grid) + …/stories/:storyId (StoryDetailPage).
  web/src/shared/layout/breadcrumbs.ts  + Stories + story-detail route patterns (trail: App / Feature / Stories).
  web/src/features/run-detail/  graph UX fixes (v0.60.0): RunGraph refresh Panel + path legend + edge paint-order
                        (drop per-edge zIndex so the ×N label stays above), NodeCard standard icons, hooks
                        useRunStream also invalidates /transitions (live executed path).

# ── Phase 33 — The Workbench (per-application Kanban execution board; ADR-061) ──
genesis/genesis/
  db/migrations/m0017_workbench.py  workbench_boards (curated app→board registry; app_uuid UNIQUE FK→
                        kb_applications ON DELETE CASCADE) + kb_board_cards (board_id FK→workbench_boards +
                        story_id FK→kb_stories, both CASCADE; board_position; UNIQUE(board_id,story_id); NO lane
                        column — lane = kb_stories.status); current_version → 17.
  domain/enums.py       LifecycleState += TO_DO('to-do') + DESIGN_REVIEW('design-review') → the 8 Workbench lanes.
  domain/transitions.py STORY_STAGE_TRANSITIONS reconciled to the 8-lane order (deployment after verification;
                        forward-compat, NOT enforced on a board drag — ADR-061) + STORY_LANES (the canonical
                        lane order + valid-lane set); exported from domain/__init__.
  kb/boards.py          BoardStore (exported from kb/__init__ + BoardExistsError/WorkbenchNotFoundError):
                        list_boards (per-lane counts) / available_applications (tracked, no board yet) /
                        add_board(409 dup, 400 untracked) / remove_board / get_board (lanes=STORY_LANES + cards;
                        card = story fields + lane=status + board_position + epic_title + feature_id/name +
                        row_version) / importable (finalized + app-owned + not-carded, grouped feature→epic) /
                        import_stories (batch → To Do, idempotent skips, one tx) / move_card (row_version CAS) /
                        reorder_lane (bulk: set each card's board_position=index + status=lane, one tx — intra-lane
                        order + cross-lane status) / remove_card. KbStore.untrack_application also drops the board.
  api/workbench.py      register_workbench_routes(app, settings) — GET /workbench/boards · GET /workbench/
                        applications/available · POST/DELETE /workbench/boards[/{app_uuid}] · GET .../{app_uuid}
                        [+ /importable] · POST .../cards {story_ids} · PATCH .../cards/{story_id} (move, CAS→409) ·
                        PATCH .../lanes/{lane} {story_ids} (reorder) · DELETE .../cards/{story_id}. Registered in
                        api/app.py. 409/404/400 mapping.
  web/src/features/workbench/  WorkbenchPage (renders ONLY the active board — app name + Remove board + BoardPage;
                        empty-state add when no boards; the board NAV lives in the sidebar) · BoardPage (@dnd-kit
                        multiple-containers Kanban: a per-lane id mirror synced from the server [never mid-drag],
                        onDragOver relocates between lanes, onDragEnd finalizes the index + persists via
                        useReorderLane; DragOverlay; search + Type/Epic/Label filters + Import) · BoardColumn
                        (droppable + SortableContext; bordered lane panel) · StoryCard (useSortable; grip drag,
                        body click → drawer; line-clamp title) + StoryCardFace (overlay body) · ImportStoriesDialog ·
                        AddApplicationsDialog · BoardCardDrawer · lanes.ts (labels/tones) · epic-tone.ts ·
                        hooks/api/types.
  web/src/shared/layout/Sidebar.tsx  WorkbenchNav — the Workbench row + a `+` (AddApplicationsDialog) + one
                        **sub-tab per board** (→ /workbench/:appUuid) from useBoards. (The one sanctioned shell edit.)
  web/src/shared/layout/nav.ts  PRIMARY_NAV += Workbench (SquareKanban) after Home. router.tsx + breadcrumbs.ts:
                        /workbench[/:appUuid].

# ── Phase 34 — Design Lane Automation (Workbench Design + Design Review; ADR-062) ──
genesis/genesis/
  db/migrations/m0018_story_stages.py  kb_story_stages (per-(story, stage) artifact — story_id FK→kb_stories
                        ON DELETE CASCADE; stage='design'; status; html_path; content_hash; chat_session_id;
                        run_id; row_version; UNIQUE(story_id,stage)) + kb_story_stage_revisions;
                        current_version → 18. The story-grain analog of m0015.
  kb/story_stages.py    StoryStageStore (mirrors StageStore; exported from kb/__init__): get/get_for_story/
                        get_or_create/set_html/set_status/set_source/set_chat_session/add_revision/
                        list_revisions/reset_for_rerun (re-run updates in place). VALID_STAGES=('design',).
  kb/stories.py         StoryStore.get_status/set_status (the story-lane lifecycle accessor, row_version CAS).
  kb/boards.py          board card DTO += design_story_stage_id / design_run_id / design_chat_session_id /
                        design_status + design_run_status (LEFT JOIN kb_story_stages[stage='design'] + the
                        runs table — running/failed is authoritative from durable state).
  domain/lifecycle.py   build_story_lifecycle(_service) — the STORY kind over STORY_STAGE_TRANSITIONS; the
                        finalizer drives the audited design--submit-->design-review edge (m0013).
  runtime/settings.py   story_stage_artifacts_dir (~/.genesis/story-stage-artifacts/<story_stage_id>/).
  chat/story_design_finalizer.py  StoryDesignFinalizer — a RunManager observer bound to story-design-analysis:
                        on run.final{done} opens the story_design completion chat, copies design.html into the
                        sandbox, binds it to the story-stage row, sets in-review, and advances the story lane
                        design→design-review (audited). Bound-run guard + idempotency + reconcile_story_stage
                        (on-read recovery) + startup reconcile. Attached in api/app.py.
  chat/mode_profile.py  a 'story_design' ChatModeProfile (clone of technical_design) + _STEERING_STORY_DESIGN;
                        chat/store.py mode whitelist gains 'story_design'.
  api/workbench.py      register_workbench_routes(api, settings, *, run_manager, config, story_finalizer):
                        POST .../cards/{story_id}/design/start (move to Design + snapshot the feature's Spec/UX/
                        Technical-Design + launch/re-run story-design-analysis + bind the run; fail-fast 409) ·
                        GET .../design/artifact (Genesis-themed + Lavish-injected) · GET /workbench/design-sdk.js.
                        Reuses the features Lavish helpers (_theme_style/_SDK_PATH/_placeholder_html).
  web/src/features/workbench/  BoardPage (drag into Design → StartDesignDialog [Yes=start/re-run, No=just move];
                        pointer-first collisionDetection so every lane accepts a drop + highlights; a design-review
                        card click routes to the full page) · StoryCard (running=locked + run link / failed=light-red
                        + run link; isDesignRunning/isDesignFailed in types/workbench.ts) · StoryDesignWorkspace
                        (reused ChatThread + AnnotatablePreviewDialog bound to the story_design chat + design
                        artifact) · StoryCardPage (route /workbench/:appUuid/cards/:storyId) · hooks.useStartDesign
                        · lib/api/workbench startDesign/designArtifactUrl. router + breadcrumbs: the card route.
genesis-workflows/
  workflows/story-design-analysis/  graph.py (v0.3.0, ADR-062 amendment — SINGLE-CONTEXT design): resolve_inputs
                        → load_inputs → research [grounded, ONE turn: mine Spec/UX/TD + @genesis-kb/@appian-dev
                        RO → research.json implementation plan] →[v_research]→ design [ONE turn, mcp=[], FULL
                        context → design_body.html; lean impl-plan: per object what-exists/what-changes/
                        what-to-build + targeted code only where it matters; process models described, not
                        dumped] →[v_design]→ render [DETERMINISTIC wrap → one well-formed, script-free,
                        Lavish-safe design.html] → verify [grounded critic → VerificationReport] →[v_verify]→
                        verify_route →(ok) present → cleanup; (revise ≤MAX_VERIFY_ROUNDS=2: re-author `design`
                        with the critic's fixes as carry-forward guidance + reset retries[design]=0) /
                        (exhausted → escalate). Removed the per-object loop (plan_objects/design_object×N/
                        synthesize/assemble) + attach_healing (it broke cross-object coherence — each object was
                        its own turn). workflow.yaml + registry.json (12 workflows). **design-doc removed.**

# ── Phase 35 — Collaboration Foundations & Identity (local-first → shared Hub; ADR-063) ──
genesis/genesis/
  db/migrations/m0019_collab.py   sync_uuid (+ backfill + UNIQUE) on kb_features/kb_feature_stages/kb_epics/
                        kb_stories/workbench_boards/kb_board_cards; row_version on the 4 lacking it; owner/team/
                        provenance cols (owner_username/team_uuid/published_by/published_at/published_version) on
                        kb_features/kb_stories/workbench_boards; upstream_versions_json on the stage tables;
                        collab_identity/collab_teams/collab_memberships/collab_sync_state local tables. Additive +
                        idempotent (guarded ADD COLUMN + IF NOT EXISTS). current_version → 19.
  collab/               (ADR-063) provider.py (SyncProvider Protocol [runtime_checkable] + DTOs Record/BlobRef/
                        Change/Activity/PutResult/Team/Membership + HubConflict — the transport seam, no Appian);
                        providers/local.py (LocalHubProvider — file-backed emulator under settings.collab_hub_dir:
                        records w/ base-version CAS→HubConflict, content-hash blob dedup, changelog.jsonl manifest,
                        activity TTL, teams/memberships; the test double); service.py (CollaborationService —
                        publish/pull over an injected provider; _BINDINGS kind→table [feature this phase], _LOCAL_ONLY
                        no-leak payload, provenance/version stamping, collab_sync_state cursor, advisory heartbeat,
                        is_enabled opt-in gate; content_hash=sha256); identity.py (Identity + IdentityStore over
                        collab_identity + local team cache; current_user(); canonical_username(settings) →
                        appian_username | memory_owner_username | "local", defensive); __init__.py
                        (build_sync_provider(settings) → SyncProvider|None — None unless collab_enabled + provider
                        ∈ {local}); providers/__init__.py.
  runtime/settings.py   + collab_enabled/collab_provider/collab_hub_url (env GENESIS_COLLAB_*) + collab_hub_dir property.
  runtime/preflight.py  + an optional "Collaboration identity" item (only when a Hub provider is configured).
  api/collab.py         register_collab_routes(api, settings, *, collab): GET /collab/config; GET/PUT /collab/identity;
                        GET/POST /collab/teams; POST /collab/teams/{uuid}/join; PUT /collab/active-team;
                        GET /collab/teams/{uuid}/members. Teams gated 409 when disabled; identity always works.
  api/app.py            build_sync_provider(settings) → CollaborationService on app.state.collab + register_collab_routes.
  chat/stage_finalizer.py · chat/story_design_finalizer.py · api/features.py   actor=canonical_username(...) threaded
                        into every LifecycleService.transition (m0013 audit rows now attributed). api/system.py ·
                        runtime/memory_jobs.py · chat/mcp.py · api/memory.py — memory owner derives from canonical_username.
  scripts/acceptance/phase-35-collab-acceptance.py   the live-acceptance check (local provider, two instances).
genesis/web/src/
  types/collab.ts · lib/api/collab.ts (collabApi) · lib/query/keys.ts (qk.collab) · features/collab/
  {hooks.ts, CollaborationSection.tsx [Settings→Collaboration: Hub status/opt-in + identity form + team mgmt],
  OnboardingDialog.tsx [first-run, gated on enabled && !identity_set]} · features/settings/SettingsPage.tsx
  (+ "collaboration" tab) · shared/layout/AppShell.tsx (mounts OnboardingDialog) · shared/ui/icons.ts (+ Users).


# ── Phase 37 — Hub Wire-up (AppianHubProvider + KB sharing + identity/teams + sync-UX; genesis v0.64.0) ──
genesis/genesis/
  collab/provider.py       + HubTransportError / HubAuthError (transport-neutral, beside HubConflict; re-exported
                           from genesis.collab so the API can map them to 503/401).
  collab/providers/appian.py  AppianHubProvider(SyncProvider) — every Protocol method over the frozen Phase-36
                           contract v1.0.0: urlAlias map (§1.1); put_record (base-version → 409 HubConflict);
                           get/list_records; put_blob (dedup 200 / new 201) / get_blob (latest) / list_blob_versions
                           (re-sorted ascending so [-1]==latest); changes_since (drains pages); set/clear/list_activity;
                           teams/memberships as generic 'records' kinds (deterministic uuid5 membership key);
                           injectable transport (default requests + retry/backoff on 5xx/429; key never logged);
                           is_available() pings /meta + warns on contract_version mismatch. Reads are
                           eventually-consistent (trusts the PUT version, never re-GETs — contract §4a).
  collab/__init__.py       build_sync_provider('appian') resolves the Hub key from the ADR-048 dev-env
                           SecretProvider scope (APPIAN_API_KEY); re-exports NotOnboardedError + the transport errors.
  collab/service.py        publish_kb / pull_kb_if_newer (pull-first, collab_sync_state kind='kb:<app_uuid>' version
                           marker; content-hash dedup; Hub-app exclusion via settings.collab_hub_app_uuid) +
                           is_onboarded/require_onboarded + NotOnboardedError (onboarding-before-first-publish gate;
                           attribution) + is_available/changes_since (sync-UX) + a KB blob helper.
  kb/store.py              KbStore.hydrate_from_blob + _close_all_current — SCD-2 replace-current in ONE tx (close all
                           current → baseline-open the pulled snapshot → recompute bundles → mark business-map stale →
                           record a 'hub-pull' sync). Blocking → callers use asyncio.to_thread.
  kb/blob.py               serialize_result / deserialize_result — the gzipped code-free KB blob (result.json shape;
                           gzip mtime=0 for a stable content_hash; a _ResultShim decoupled from the parser dataclasses).
  api/applications.py      POST /applications/{uuid}/pull (pull-first) + /publish (deliberate refresh→publish); Hub app
                           excluded from add; onboarding + HubTransport/HubAuth → 409/401/503.
  api/collab.py            GET /collab/status (enabled+available) + GET /collab/changes?cursor= (manifest; degrades to
                           empty when disabled/unreachable → the poll no-ops).
  runtime/sync_jobs.py     + kb-hub-pull scheduled job (off by default; pull-first every tracked app; asyncio.to_thread).
  api/app.py               collab_service is constructed BEFORE the applications + scheduler wiring so all three share it.
  scripts/acceptance/phase-37-hub-acceptance.py  the headless live-acceptance harness (two instances over a local hub).
genesis/web/src/
  features/collab/HubStatus.tsx   <HubStatus> — live reachability (offline-first) + Check-for-updates; nothing when disabled.
  features/collab/StalenessBadge.tsx + staleness.ts  <StalenessBadge> + pure isStale (notify-then-apply; never auto-overwrites).
  features/collab/hooks.ts        useHubStatus / useHubChanges (refetchInterval polls) + useSyncNow.
  lib/api/collab.ts · types/collab.ts · lib/query/keys.ts  status()/changes() + HubStatusInfo/HubChange(Response) + qk.collab.status/changes.


# ── Phase 38 — Collaborative SDLC (features/stories/boards publish-pull + UX + adoption; genesis v0.65.0) ──
genesis/genesis/
  collab/service.py        per-entity publish/pull over the Phase-37 provider (no migration):
                           _ParentRef (local int FK ↔ parent sync_uuid; optional for nullable epic) +
                           _EntityBinding(parents/json_cols/blob_kind/html_col); _BINDINGS feature/feature_stage/
                           epic/story. publish_feature_stage[+_by_kind] (publish-on-complete, artifact bytes,
                           lazy feature); publish_feature_backlog (Finalize — ALWAYS republishes the feature so
                           stories_finalized_at propagates) + publish_epic/publish_story + publish_deletion
                           (tombstone); publish_board_move/publish_board_state + reconcile_board_membership +
                           pull_boards (seeds per-story board_state CAS cursor); adoption_preview/adopt_publish
                           (idempotent, never automatic). _map_out (drop _LOCAL_ONLY + parent FK→sync_uuid +
                           json_cols→arrays); _upsert_local (read-only mirror: parent resolve w/ skip-retry,
                           arrays→JSON text, tombstone delete, artifact bytes → puller's disk); version tracked
                           via published_version col (features/stories/boards) else collab_sync_state cursor.
  api/collab_sync.py       register_collab_sync_routes (wired in app.py): POST /collab/publish/stage/{id} +
                           /publish/feature/{fid}/stage/{stage} + /publish/backlog/{fid} + /publish/story/{id} +
                           /publish/board-move + /publish/deletion; POST /collab/pull (pull_all + pull_boards);
                           GET/POST/DELETE /collab/activity/{kind}[/{su}]; GET /collab/adopt/preview + POST
                           /collab/adopt. Hub error mapping: NotOnboarded/publish-on-complete/HubConflict→409,
                           HubAuth→401, HubTransport→503, KeyError→404; disabled→409; advisory/adopt-preview→empty.
  scripts/acceptance/phase-38-collaborative-sdlc-acceptance.py  headless full-SDLC hand-off (2 instances / local hub).
genesis/web/src/
  features/collab/SdlcControls.tsx  <PublishToTeamButton> (publish-on-complete + opt-in gated) + <PublishedBy> +
                           <AdvisoryMarker> + <AdoptionSummary> (+ SdlcControls.test.tsx, jest-axe).
  features/collab/hooks.ts  usePublishStage{featureId,stage}/usePublishBacklog/usePublishBoardMove/usePull/
                           useActivity/useSetActivity/useClearActivity/useAdoptPreview/useAdopt.
  features/collab/CollaborationSection.tsx  + Sync-now + AdoptionCard (two-step confirm).
  features/features/StageArtifactWorkspace.tsx  mounts <PublishToTeamButton> in the action bar (all 4 stages).
  features/workbench/{hooks.ts,BoardPage.tsx}  a cross-lane move auto-publishes only the crossed card (gated on
                           the cached opt-in config; in-lane reorders stay local).
  lib/api/collab.ts · types/collab.ts · lib/query/keys.ts  publish*/pull/activity/adopt* client + PublishResult/
                           PullResult/ActivityMarker/AdoptionCounts + qk.collab.activity/adoptPreview.


# ── ADR-065 — Two-toggle collaboration enablement (Settings switch + Hub availability; genesis v0.66.0/v0.66.1) ──
genesis/genesis/
  collab/config.py         CollabConfigStore over ~/.genesis/collab.json (settings.collab_config_path) via
                           genesis_core.util.atomic_json — {ui_enabled (default False), hub_app_uuid}. No migration.
  collab/__init__.py        build_sync_provider('appian') derives base_url via _resolve_hub_base_url =
                           dev_environment().url + "/suite/webapi" (collab_hub_url is the no-dev-env fallback).
  collab/service.py         is_enabled() = provider is not None AND _ui_enabled() (reads collab.json); hub_configured()
                           (env master only); _hub_app_uuid() (config wins over the env fallback); _require() gates on
                           is_enabled(); is_hub_app() reads the persisted UUID.
  collab/providers/appian.py  AppianHubProvider.base_url property (exposes the Web-API prefix for the status display).
  api/collab.py             GET /collab/availability (env_enabled + Hub reachable → can_enable) + PUT /collab/config
                           (409 unless env master + reachable) + extended GET /collab/config (enabled/env_enabled/
                           ui_enabled/available/hub_app_uuid/hub_url).
  runtime/settings.py       collab_config_path property (~/.genesis/collab.json).
genesis/web/src/
  features/collab/CollaborationSection.tsx  HubStatusCard = a Switch toggle (availability-guarded) + Hub-app-UUID field
                           + fixed copy. features/collab/hooks.ts (useCollabAvailability + useSetCollabConfig);
  lib/api/collab.ts (availability + setConfig); types/collab.ts (CollabConfig +env_enabled/ui_enabled/available/
                           hub_app_uuid + CollabAvailability + CollabConfigInput); lib/query/keys.ts (collab.availability).


# ── Collaboration auto-pull: frontend driver (v0.67.0/1) + backend loop (v0.68.0) + sticky board ──
genesis/genesis/
  collab/service.py          autopull_tick() — change-gated backend pull (persisted `autopull` cursor;
                             pull_all+pull_boards only when the Hub manifest advances; no-op when disabled).
  runtime/collab_autopull.py CollabAutoPuller — an always-on asyncio loop (10s) started in the app lifespan
                             (api/app.py `_start/_stop_collab_autopull`), gated live on is_enabled(), ticking
                             off the event loop (asyncio.to_thread). Keeps a puller synced regardless of any
                             browser tab (browsers throttle background-tab timers — the frontend driver alone
                             is unreliable for a passive second instance).
genesis/web/src/
  features/collab/hooks.ts   useAutoPull (foreground driver: board-aware 10s/30s interval + event-driven pull
                             on manifest advance + force-pull on load/reload) + CollabAutoPull (mounted in
                             AppShell). features/workbench/hooks.ts useBoard gains a 10s local refetchInterval.
  features/workbench/{WorkbenchPage,BoardPage,BoardColumn}.tsx  full-height flex layout → the app name +
                             filters + lane headings stay fixed while each lane's card body scrolls (sticky header).


# ── v0.69.0 — Workbench board fixes (explicit membership + to-do default + drag guard) ──
genesis/genesis/
  db/migrations/m0020_story_on_board.py  kb_stories.on_board INTEGER NOT NULL DEFAULT 0 — the explicit,
                        SHARED board-membership flag (rides the story sync payload). Backfill: on_board=1 for
                        every currently-carded story (preserve existing boards). current_version → 20.
  kb/stories.py         finalize() + create_story() default status 'to-do' (the board entry lane), not 'design'.
  kb/boards.py          import_stories() sets on_board=1 (+ status 'to-do'); remove_card() clears on_board=0.
  collab/service.py     reconcile_board_membership() cards ONLY stories with on_board=1 (was: every finalized
                        story of the app). on_board rides the story payload (to_payload/_upsert_local — a plain
                        shared column, so it publishes + pulls automatically).
genesis/web/src/features/workbench/
  hooks.ts              useImportCards / useRemoveCard publish the affected stories (propagate on_board). useBoard
                        keeps the 10s refetchInterval.
  BoardPage.tsx         the lane-mirror resync is guarded on `!draggingRef.current && !reorder.isPending` — the
                        10s background refetch no longer clobbers an optimistic move mid-persist (Fix 3).
  BoardColumn.tsx / BoardPage.tsx  one shared scroll container + sticky lane headings (all lanes scroll together).
# Hub (Appian, user-owned): GH Story record type + records upsert/get/list Web APIs carry an `on_board` (0/1)
# field (JSON key `on_board`) — an ADDITIVE extension to the frozen Phase-36 contract (round-trip verified).


# ── Phase 39 — Run inspection & node observability (SHIPPED genesis v0.70.0 + genesis-core v0.9.7; ADR-066 Accepted) ──
# Additive; no DB migration. Released core→genesis→workflows.
genesis/packages/genesis-core/genesis_core/
  nodes/agent.py   kiro_node writes each turn's rendered prompt to a blackboard file `_prompts/<node>-p<pass>[-i<idx>]-a<attempt>-<ms>.txt`
                   + emits `agent.prompt` {prompt_ref, model, mcp, tools(effective), image_docs, iteration, attempt};
                   adds attempt+iteration to agent.result. POINTER-ONLY (prompt bytes never inlined — ADR-010/018).
  state.py         PlatformState gains a reserved `_iteration` channel {pass,item_label,item_index} (last-writer),
                   stamped by workflow loop/heal program nodes so kiro_node can label each turn.
genesis/genesis/
  runs/manager.py  `agent.prompt` ∈ _CANONICAL_CUSTOM (persisted to run_events); node_iterations(run_id, node).
  runs/steps.py    fold_iterations(events) — per-node per-turn fold: agent turns delimited by agent.prompt→agent.result
                   (a has_agent guard attaches a trailing node.completed delta to the just-closed turn, never a spurious
                   program turn); a program/validator node = one turn per node.completed.
  api/run_routes.py  GET /runs/{id}/nodes/{node}/iterations (guarded).
  web/src/features/run-detail/  Inspector.tsx = single-click SUMMARY (node description + per-execution metrics:
                   Turns/credits/tool-calls/time) + View-details → components/NodeIterationsDialog.tsx = the adaptive
                   Pass›Item›Attempt turn explorer (renders only the dimensions that occurred; lazy prompt fetch via
                   prompt_ref; per-turn Conversation = node events sliced to [seq_start,seq_end]). types/event.ts
                   NodeTurn/NodeIterations; lib/api/runs.ts nodeIterations; hooks.ts useNodeIterations;
                   lib/query/keys.ts runs.nodeIterations; types/catalog.ts GraphNode.description (loader.graph_of passes it through).
  web/src/dev/mockups/RunInspectionMockups.tsx  /dev/run-inspection hi-fi mockup (5 adaptive shapes).
genesis-workflows/  a `description` on EVERY graph node of all 12 workflows (175 nodes); the 4 analysis workflows
                   stamp state._iteration in their loop drivers (feature-breakdown _next_epic=epic; technical-design
                   _next_analysis/_next_draft=workstream; story-design _next_object=object; pass=verify-round; + re-stamp
                   pass on the revise branch of _route_verify); ci/validate_library.py WARNS (non-fatal) on a graph node
                   missing a description.


# ── Phase 40 — Self-Healing Reliability: the second reliability tier (SHIPPED genesis-core v0.9.7 + genesis-workflows v0.17.0; ADR-067 Accepted) ──
# Additive; CORE_MAJOR unchanged; no DB migration. genesis needs NO code change (the run-detail graph renders
# the new heal/reassemble nodes from the workflow topology). Released core→genesis→workflows.
genesis/packages/genesis-core/genesis_core/
  nodes/healing.py   attach_healing(g, *, verify, heal, reassemble, restart_target, nxt, gate, retry_max,
                     max_heal=1, max_restart=1, verdict_artifact="verify.json", heal_artifact="heal.json",
                     guidance_key="_healing", verify_check=check_verification_report, heal_check=check_heal_decision)
                     — the SECOND reliability tier (beside attach_reliability). Wires verify(agent,trio)→
                     verify_route→{ok→nxt | not-ok→heal(agent,trio)→heal_route→{patch(heals_used<max_heal)→
                     reassemble→verify | one guided restart(restarts_used<max_restart)→set guidance+pass→
                     restart_target | budgets spent→gate}}. Wraps BOTH verify+heal with attach_reliability
                     (ADR-011). Emits verify.result / heal.decision{mode} / heal.applied / workflow.restart{pass}.
                     healing_bounds(META)→(max_heal,max_restart); read_guidance(state)→carry-forward guidance.
  contracts.py       VerificationReport{ok,summary,fixes:[Fix]} / Fix{target_id,issue,reason,evidence,
                     suggested_change,severity} / HealDecision{mode:patch|restart,rationale,guidance,patches}
                     typed helpers + parse_* + check_verification_report / check_heal_decision (CheckFn shape,
                     the "stub hid the contract" lesson). VALID_SEVERITIES / VALID_HEAL_MODES.
  state.py           PlatformState gains a reserved `_healing` channel Annotated[dict, _merge] (shallow per-key
                     merge — a patch's {heals_used:n+1} and a restart's {restarts_used:n+1,guidance} preserve
                     each other, so the budget can't be clobbered → the ladder is provably bounded).
  __init__.py        re-exports attach_healing/healing_bounds/read_guidance + the contracts + check_* .
genesis-workflows/   all four analysis workflows adopt attach_healing (verify→VerificationReport; a heal agent;
                     a deterministic _reassemble that merges the healer's corrected items into the granular
                     aggregate by id + re-renders; guidance injected into the restart-target's prompts; retired
                     MAX_VERIFY_ROUNDS/route_verify/_pick_verify/check_verify; META.healing {1,1}; workflow.yaml
                     graph += heal/v_heal/heal_route/verify_route/reassemble + heal.json):
  feature-breakdown-analysis v0.2.0  _apply_patches parses story-N-M/epic-N in epic_stories.json; restart→plan_epics.
  technical-design-analysis  v0.3.0  section-N ids on the rendered workstream blocks; patches design_sections.json; restart→plan_sections.
  story-design-analysis      (was v0.2.0) — DROPPED attach_healing in v0.3.0 (single-context design, ADR-062
                             amendment): no per-object blocks to patch → a plain bounded verify→revise loop.
  ux-design-analysis         v0.2.0  synthesize wraps screens in <section id="screen-N">; heal regex-patches analysis.html (full-doc fallback); restart→screen_inventory.

**Phase 45 — Incremental Delta Sync (genesis-appian-parser v0.3.0 · genesis v0.76.0 · genesis-workflows v0.21.0):**
```
genesis/packages/genesis-appian-parser/
  api.py               parse(source, *, known_objects=, known_edges=) — KB-aware incremental parse (objects/edges =
                       package only; bundles + stats.derived whole-app; stats.incremental{…skipped_entry_points,
                       incomplete_flow_bundles}); delta_roots(known_objects); _stub(KnownObject).
  result.py            KnownObject / KnownEdge (the KB reference context); KbBundle.root_uuid now populated.
  diff_hash.py         Decision a!decisiondesigner_cache versionKey blanked for hashing (per-export random key).
genesis/
  db/migrations/m0023_incremental_sync.py   kb_syncs.details_json; scheduled_jobs.options_json + user_modified (DB v23).
  kb/dev_mcp.py        + classify_tool_error / parse_version_info / version_info (26.6.105+ version gate);
                       DevMcpSession (one stdio process + handshake, many tools/call; private loop thread);
                       DevMcpToolError(kind); tool_result_data.
  kb/dev_packages.py   DevMcpPackages (ADR-073: ALLOWED_TOOLS, DELTA_PREFIX, list_changed, create_delta_package,
                       add_objects [batches of 50, bisects a poisoned batch], get/list/delete_delta_package [re-read
                       guard], sweep_leftovers); package_type(); resolve_spec + open_packages (ctx factory).
  kb/store.py          apply(mode='incremental') → _apply_incremental + _apply_derived; partial-result guards;
                       full-mode _refresh_object_in_place; known_context; export_snapshot; last_successful_sync
                       (FULL_KINDS); finish_sync(details=) + update_sync_details; hydrate_from_blob diff path.
  runtime/context.py   ctx.extras['devmcp_packages'] (factory) + ['kb_publish'] (best-effort snapshot publish).
  runtime/scheduler.py schedule_times (interval_window) + validate_schedule + Scheduler.run_now / is_running.
  runtime/schedule_store.py  ScheduledJob.options/user_modified; ensure_defaults one-time adoption; update_settings.
  runtime/sync_jobs.py APP_SYNC_DEFAULT_OPTIONS; designated-machine + old-library skips; kinds summary.
  runtime/collab_autopull.py + collab/service.py  autopull_tick(kb_store, is_syncing=) → KB pulls on Hub blob changes
                       + a 60 s KB-version poll; deferred pulls persisted (autopull:kb-pending).
  services/application_sync.py  resolve_mode → auto|baseline|full|incremental, adapted to the installed enum;
                       supports_incremental; start_sync(options=).
  api/schedules.py     GET/PUT /system/sync-settings + POST /system/sync-settings/run-now.
  api/config_routes.py GET /config/devmcp/version; dev check ?live=true.
  web/src/features/settings/components/ApplicationSyncSection.tsx (+ syncSchedule.ts)  Settings → General card.
  web/src/features/settings/components/mcp/DevMcpVersionBanner.tsx  plugin/bundle mismatch banner.
  web/src/features/applications/{ApplicationDetail.tsx, syncLabels.ts}  Refresh (auto) + Full sync; Syncs tab details.
genesis-workflows/
  workflows/sync-application v0.3.0  resolve_inputs → plan_sync → {export_package | build_delta_package |
                       record_empty_sync} → v_export → parse_package → v_parse → write_kb → v_kb → publish_hub → present.
  mcp-registry.json    appian-dev += listObjects; appian-dev-packages (package tools, no delete; injected by nothing).
```

**Phase 46 — Spec Change Requests & Story Traceability (genesis v0.77.0 · genesis-workflows v0.22.0 · Hub addition):**
```
genesis/
  db/migrations/m0024_spec_change_requests.py  kb_stories.spec_refs/answers/change_log, chat_messages.meta_json,
                       kb_spec_change_requests (+ one-open-CR-per-spec partial index) (DB v24).
  kb/spec_clauses.py   block extraction, normalize_text/fingerprint/formatting_key, labels, normalize_spec (keep →
                       re-anchor → mint; start-tag edits only), clause_map, overlay_labels (+ coverage badges, the
                       genesis:clause click script, the #c-… focus script).
  services/spec_clauses.py  SpecClauseService — normalizes the sandbox spec.html (post-turn hook + milestones),
                       working/last-normalized.html + clause-registry.json, revision_html, reset_working.
  kb/spec_changes.py   is_traceable, make_spec_refs, build_coverage/coverage_counts, story/backlog items,
                       SpecChangeStore (cr_no = max+1, one open CR, close CAS), cr_label.
  kb/spec_diff.py      diff_specs → unchanged/moved/formatting/modified/added/removed (per-section LCS positions).
  kb/spec_impact.py    build_impact_input (genesis.cr-impact-input/1: changes, affected, new_clauses + candidates).
  kb/cr_plan.py        load_plan, validate_plan V1–V12, plan_counts.
  kb/cr_document.py    the script-free "CR-n Impact Analysis" document (live / Applied / Discarded).
  kb/cr_apply.py       link refresh/add/remove, move_answers, change_entry (CLAUSE_CAP 40), apply_backlog.
  kb/backlog_doc.py    render_breakdown — the breakdown renderer port (parity-tested in genesis-workflows).
  kb/story_trace.py    answers (answer/edit/reopen, ANSWER_MAX 3000), enrich_refs, workflow_story_fields,
                       story_flags (design_rerun / not_applied), stage_spec_changed (the UX/TD/breakdown badge).
  services/stage_artifacts.py  current_stage_html / consumer_stage_html (base revision while under change),
                       write_revision, consumer_spec_map.
  services/spec_change.py  SpecChangeService — stage_ctx/downstream_locked, initiate, analyze, analysis state,
                       plan, document, detail (can_apply, apply_blockers, locked_confirmations, next_revision_no,
                       chat_busy), apply (A1–A8 + one transaction + post-commit publish), discard, the Hub marker.
  api/change_requests.py  /features/{id}/change-requests[/{n}[/analyze|/plan|/document|/export.md|/apply|/discard]].
  api/features.py      /spec/clauses, /spec/coverage, /spec/allowed (+ change_requests), /spec/artifact
                       (labels, coverage=0, revision=<n>), story answers routes, spec-reviewed, the activity cr_label.
  chat/                ChatMessageRecord.meta + ChatManager.enqueue_agent_note (CR dividers; Add context fixed).
  collab/service.py    story trace arrays (compact JSON elements, ELEMENT_MAX 4000), spec_change_request binding,
                       publish_story_merging, publish_change_request, _known_version (no re-apply of a held version).
  collab/story_merge.py  merge_story (the 46-09 §2 conflict rules).
  collab/providers/local.py  STRICT emulator: CONTRACT_KINDS, string story arrays, absent-key rules, null text → "".
  web/src/features/features/{ChangeRequestFlow.tsx, cr-flow.ts, SpecChangedBanner.tsx, PulledChangeRequests.tsx,
                       AnnotatablePreviewDialog.tsx (tabs, coverage popover), StageArtifactWorkspace.tsx (CR toolbar)}
  web/src/features/workbench/{StoryTraceCards.tsx, story-trace.ts, StoryCard.tsx (spec-changed icon)}
  web/src/features/chat/{ChatThread.tsx (CR dividers, onStreamingChange), cr-divider.ts}
genesis-workflows/
  feature-breakdown-analysis 0.3.0  optional spec_clauses_path → clause-tagged spec, clauseRefs + specRevision,
                       uncovered-clause critic input; renderer parity test vs genesis.kb.backlog_doc.
  story-design-analysis 0.3.1 / story-implementation 0.1.1  ticket block: answered questions, open questions
                       (unresolved), spec clauses this story implements.
Genesis Hub (Appian):  GH Spec Change Request (kind spec_change_request), GH Story Item item types
                       spec_ref / answer / change; GH_records_upsert passes rawBody (contract/spec-change-contract-addition.md).
```

**Phase 48 — The Object Wiki in the application page (genesis v0.78.0; read-only, no migration):**
```
genesis/genesis/
  kb/object_types.py   (new, pure) normalize_object_type(raw) -> canonical key (lower-case, drop non-alphanumerics,
                       one alias table; unknown/empty → "other") + CANONICAL_TYPES (record_type, interface,
                       expression_rule, process_model, constant, integration, connected_system, web_api, data_type,
                       site, group, translation_set, document, folder, decision, report, other).
  kb/object_wiki.py    ObjectWikiStore read model (writes unchanged, ADR-070): list_objects(app_uuid) — ONE statement
                       (pages ⟕ current kb_objects row [MAX(id), L-032] + correlated entry aggregates);
                       get_object(app_uuid, object_uuid) — row + entries newest first + one batched, app-scoped story
                       query (_resolve_stories: sync_uuid, else a UNIQUE key; ambiguous → null). One row builder
                       _object_row (L-039); _NAME/_FIRST_AT/_LAST_AT computed once in SQL and reused by ORDER BY;
                       latest change derived from entries by julianday(created_at), never latest_entry_id (null on
                       pulled pages; L-084).
  api/object_wiki.py   (new) register_object_wiki_routes(api, settings, kb_store): GET /applications/{app}/wiki →
                       {app_uuid, app_name, objects:[WikiObjectRow]}; GET /applications/{app}/wiki/{object_uuid} →
                       {…, object, entries:[WikiEntry]}; 404 "Application '…' not tracked" / "No wiki page for object".
                       Registered in api/app.py after register_search_routes.
genesis/web/src/
  features/applications/ApplicationDetail.tsx  application tabs are URL-addressable: ?tab= business-map (default for
                       absent/unknown) · overview · object-wiki · features · syncs · releases · business-artifacts;
                       APP_TABS + resolveTab; tab change = setSearchParams(…, {replace:true}), other params kept.
  features/object-wiki/  ObjectWikiTab + ObjectWikiTable (search, Type/Change filters, sortable aria-sort headers,
                       fixed-px metric columns, min-w 600 px, scrolls inside its card) · ObjectWikiPage + HistoryTimeline
                       (route /applications/:appUuid/wiki/:objectUuid; Business/Technical/Both switch; "Why: <reason>"
                       on every entry; story → canonical story page, ADR-071) · wiki-logic.ts (pure filter/sort/
                       nextSort) · badges.tsx · hooks.ts (useObjectWiki/useObjectWikiPage, refetch on focus, 404 not
                       retried) · fixtures.ts (the 48-02 samples).
  shared/ui/appian-object-types.ts  APPIAN_OBJECT_TYPES (canonical key → label + lucide icon) + objectTypeMeta(key, raw)
                       (other → raw label); re-exported from shared/ui/index.ts.
  types/objectWiki.ts · lib/api/objectWiki.ts (objectWikiApi.list/get) · lib/query/keys.ts qk.objectWiki.list/detail.
  app/router.tsx       applications/:appUuid/wiki → WikiRedirect (?tab=object-wiki); …/wiki/:objectUuid → ObjectWikiPage.
  shared/layout/breadcrumbs.ts  "Object Wiki" crumb + the wiki:<uuid> object crumb.
```

**Phase 49 — Test Design: test suites, scenarios, cases and test impact analysis (genesis v0.79.0 · genesis-workflows v0.23.0; m0025):**
```
genesis/genesis/
  db/migrations/m0025_test_design.py  Migration `testdesign` (name test_design, v25): kb_test_suites, kb_test_scenarios,
                       kb_test_cases, kb_test_scenario_steps (ordered refs, 1-based), kb_test_case_stories (fingerprint),
                       kb_test_case_objects (app_uuid, object_uuid|NULL, name/type, diff_hash, origin), kb_test_topups;
                       partial unique indexes, sync_uuid per table, kb_sequences rows test_case / test_scenario (DB v25).
  kb/testdesign.py     TestDesignStore (enums validated in the store, no CHECK): create_from_design (rigid; F10 order;
                       TC-/TS- inside the tx), get_case/get_scenario + _scenario_dtos (one builder; steps carry
                       case_title/case_status), cases_for_story/object/scenario (retired last or excluded),
                       create_case/create_scenario (+ links, one tx), set_steps, set_case_stories, set_status (re-checks
                       invariants), lifecycle_context (store-derived preconditions), topups (create/get/list/topup_for_run/
                       set_topup_status/apply_topup); _suite_stories(keep=) refuses a NEW Task link; _check_step_cases
                       (refusals name TC- keys); the only writers of kb_test_case_objects: _link_object,
                       _resolve_object_link, _delete_object_link. LinkRef, ObjectResolver, story_fingerprint
                       (normalize_text), object_link_state (resolved/unresolved/suspect/removed, derived on read).
  domain/              EntityKind.TEST_CASE/TEST_SCENARIO; LifecycleState.READY/RETIRED; TestStatus; TEST_TRANSITIONS +
                       preconditions/reasons; build_test_lifecycle_service; ConflictError; AlreadyFinalizedError(what=);
                       LifecycleService: EntityLifecycle.context (store ctx overrides the caller's) + callable
                       precondition_reasons. transitions.py _reopen_locked_reason / TEST_DESIGN_REOPEN_REASON (stage-aware).
  services/testimpact.py  TestImpactService: resolve_object + resolver() (caching; keeps a UUID only with a current
                       kb_objects row, else name+type, else unresolved), link_implemented_objects / link_feature_implemented
                       (the D7 linker), resolve_unresolved (read-only _has_unresolved first) / reconcile_all (startup),
                       changed_from_objects|story|sync, list_syncs, impact (inbound walk over current_adjacency, no cap,
                       hop labels, depth 1–5); SyncLinkObserver; ImpactNotFoundError (404) / ImpactConflictError (409).
  services/testdesign_stage.py  TestDesignStageService: prereqs_ready, start/rerun/launch_test_design (multipart,
                       upstream.json snapshot), finalize_test_design (sandbox-first HTML, id-matched embedded JSON, pre-clean,
                       validate_design → 422), suite_view/suite_coverage, start_topup/latest_topup/reconcile_topup(s)/
                       settle_topup/apply_topup/discard_topup (snapshots under <stage_dir>/topups/<hex>/), suite_csv;
                       TopupRunObserver; TestDesignError family with .status.
  api/testdesign.py    register_testdesign_routes (registered BEFORE register_features_routes so
                       /stages/test_design/start|rerun|finalize beat /stages/{stage}/…): suite, coverage, export.csv,
                       top-ups, case/scenario CRUD + transition (+ allowed), story/object test-case reads, POST
                       /applications/{app}/test-impact + /test-impact/syncs; one _call error map; on-read _resolve (R8).
  api/app.py           one TestImpactService (app.state.test_impact) + TestDesignStageService (app.state.test_design),
                       their observers, startup reconcile_all + reconcile_topups (to_thread); the startup hook's first step
                       is RunManager.fail_orphaned_runs.
  runs/manager.py      _store_status (status stored BEFORE run.final, terminal + gate/pause paths; logged, never blocks the
                       announcement); fail_orphaned_runs (startup sweep behind the state_dir/run/runs.lock flock —
                       _hold_run_owner_lock/_run_owner_lock_path; adopt terminal run.final or last gate, else fail with
                       ORPHANED_DETAIL).
  chat/supervisor.py   reconcile back-fills a terminal note only from a durable run.final whose status matches.
  chat/stage_finalizer.py  _Binding.skip_modes; the test-design-analysis binding (test-design.html, chat mode
                       test_design, _seed_test; skips mode == "topup").
  chat/mode_profile.py the test_design ChatModeProfile + _STEERING_TEST (embedded JSON ↔ cards, `<` as \u003c).
  chat/story_implementation_finalizer.py  runs the D7 linker (_link_tests) best-effort after submit-review.
  kb/stages.py / chat/store.py / stage_artifacts.py  test_design in VALID_STAGES, STAGE_CHAT_MODES, STAGE_ARTIFACT_FILE;
                       ArtifactKind.TEST_DESIGN; stage_artifacts.spec_version (shared).
  services/spec_change.py  stage_ctx: test_design downstream_locked = suite finalized; carries "stage".
  collab/service.py    LOCAL_ONLY_STAGES = {"test_design"}: publish refuses, adoption skips, pull skips (cursor advances).
  kb/_graph_reads_mixin.py  module-level current_adjacency(conn, app_uuid, direction) (the mixin delegates).
genesis/web/src/
  features/test-design/  TestDesignEntry, StageControls (Re-run, Finalize tests, banner, Generate tests),
                       TestDesignCardActions, NotesAndFiles, TopupDialog/TopupPanel, TestsTab (+ CoveragePanel: SVG donut
                       Covered/Needs review/Not covered, legend buttons, Tasks line, CategoryDialog), CasesTable (probe-sized
                       columns, KeyList), LifecycleActions (server `allowed` only), ObjectPicker, TestCasePage,
                       TestScenarioPage, TestsSections (story + Object Wiki), TestImpactTab; logic.ts (filters/sort,
                       previewDecisions, groupImpact, coverageBreakdown/sharePct), hooks.ts, paths.ts, badges.tsx.
  features/features/stages.ts  StageKey "test-design"; StageDescriptor.gate + localOnly; isLocalOnlyStage;
                       stageRunInFlight + STAGE_RUN_POLL_MS (useFeature polls while a stage run is in flight);
                       deriveFeatureStatus: Completed → Draft (none started) → else In progress.
  FeaturePage.tsx      Tests tab (/tests), stage grid sm:2 · lg:3 · 2xl:5, wrapping card footers.
  types/testdesign.ts · lib/api/testdesign.ts · qk.testDesign.* · shared/ui/popover.tsx · test/fixtures/testdesign/ (9).
  app/router.tsx       …/features/:id/tests, …/test-cases/:caseId, …/test-scenarios/:scenarioId; app tab ?tab=test-impact.
genesis-workflows/
  workflows/test-design-analysis 0.1.0  resolve_inputs → load_inputs → plan_epics → per-epic design_cases loop (v_cases)
                       → compose_scenarios (v_scenarios) → assemble (suite.json → test-design.json + test-design.html, or
                       proposals.json + topup.html) → verify + attach_healing(heal_check=check_heal) → present; modes
                       design | topup; tests/fixtures = the golden contracts vendored by genesis.
  ci/validate_library.py  gate 8: no workflows/*/tests/__init__.py.
```

**Phase 50 — Platform monorepo (genesis v0.80.0 · genesis-workflows v0.24.0; no migration):**
```
genesis/                       one repo, one tag vX.Y.Z = the version of the app and all three packages (ADR-080)
  packages/genesis-core/ · packages/kiro-agent-sdk/ (src/ layout, hatchling) · packages/genesis-appian-parser/
                       each with its own pyproject.toml ([dev] = pytest + ruff==0.15.20), README, tests/; no internal
                       dependency entries; the old repos are archived pointers (history imported by git subtree, unsquashed).
  scripts/install-packages.sh  THE one install command [--editable] [--dev] [--python PATH]: one pip install of
                       ./packages/kiro-agent-sdk ./packages/genesis-core ./packages/genesis-appian-parser . (--dev = each
                       path with its own [dev]); the only file listing the four paths; --python defaults to <repo>/.venv
                       (a relative path is made absolute before the cd). Called by install.sh, the updater, CI, dev setup.
  scripts/install.sh   REPOS=(genesis); SSH preflight of the genesis repo only; step 5 calls install-packages.sh.
  genesis/cli/main.py  _INTERNAL_PACKAGES + missing_packages() (importlib.util.find_spec), first in main(): exit 1 with
                       "Missing Genesis packages: <folders>. Run scripts/install-packages.sh …" (D15); create_workflow/
                       test_workflow imported inside main() after the check.
  genesis/runtime/updater.py  apply = checkout tag → bash <repo>/scripts/install-packages.sh --python sys.executable (the
                       target tag's script) → db upgrade → genesis install → detached restart; _scope = git diff
                       --name-only v<current>..<tag> touching pyproject.toml, packages/ or the script → deps, else code
                       (unknown → deps; label only, backlog phase-50-follow-ups §1).
  .gitlab-ci.yml       .python-packages template (python:3.13, editable install via the script) → jobs genesis,
                       genesis-core, kiro-agent-sdk, genesis-appian-parser (always run, parallel); frontend (changes
                       web/**); clean-install (non-editable via the script; changes include packages/**). No insteadOf.
  tests/test_version_sync.py   the seven version sources (four pyproject.toml, parser __version__, create_app version,
                       web/src/version.ts) must match; collected by the genesis job.
  tests/test_no_internal_dependencies.py  no pyproject in this repo lists genesis/genesis-core/kiro-agent-sdk/
                       genesis-appian-parser in any form (stdlib PEP 508 name parse, PEP 503-normalized).
  tests/test_platform_packages.py  each library's PEP 610 direct_url.json = this repo's packages/<name> (L-098).
  tests/test_cli_missing_packages.py · tests/test_install_packages_script.py (the real script, fake interpreter).
  packages/genesis-appian-parser/genesis_appian_parser/__init__.py  KB_FORMAT_VERSION = 1 (exported; 1 = parser 0.3.x
                       output; bump only when the parse output needs a full re-sync); pinned by tests/test_kb_format_version.py.
  packages/genesis-core/genesis_core/types.py  CORE_MAJOR = 1, independent of the package version (ADR-019 as amended).
genesis-workflows/
  pyproject.toml       genesis-core, kiro-agent-sdk (runtime) + genesis-appian-parser (dev) @ git+ssh://…/genesis.git@vX.Y.Z
                       #subdirectory=packages/<name>; dev genesis @ …/genesis.git@vX.Y.Z — all on ONE tag (L-057).
  registry.json        genesis_core_version = the genesis version; genesis_core_major = 1.
  ci/check_internal_pins.py  gate 9 (stdlib only): the four names only as direct genesis.git references on one vX.Y.Z tag,
                       subdir packages/<name> for the libraries, none for the app; self-proof on 9 bad + 1 good tables.
                       CI .setup runs it (python -I) before the GITLAB_PUSH_TOKEN insteadOf line and pip install.
  ci/validate_library.py  gate 9 delegates to check_internal_pins.run_gate.
  workflows/sync-application 0.3.1  KB_FORMAT = getattr(parser, "KB_FORMAT_VERSION", None); _recorded_kb_format
                       (details.kb_format_version, else 1 when parser_version ≥ 0.3); full_sync_reason compares formats
                       (no constant → the Phase 45 minor rule); kb_syncs.details.kb_format_version recorded.
```

**Phase 51 — Test execution engine: action library, regression suite and story verification (playwright-appian v0.3.0 · genesis v0.81.0 · genesis-workflows v0.25.0; m0026–m0028):**
```
genesis/genesis/
  db/runner.py         Migration.foreign_keys_off (keys off before an explicit BEGIN, checked) + ForeignKeyCheckError:
                       commit refused on a foreign_key_check row the migration added, compared on (table, rowid, parent);
                       pre-existing violations logged and tolerated.
  db/migrations/m0026_test_execution.py  `testexecution` (v26, foreign_keys_off): kb_test_suites rebuild (kind
                       feature|regression, nullable UNIQUE feature_id, app_uuid NOT NULL FK CASCADE, CHECK, partial UNIQUE
                       regression per app); kb_test_settings, kb_test_users, kb_test_actions, kb_test_setups
                       (ever_referenced), kb_test_case_scripts, kb_test_refs, kb_regression_items, kb_test_executions,
                       kb_test_results (scenario_id/case_id SET NULL + stored scenario_key/case_key), kb_test_captures;
                       kb_test_scenarios.setup_id / changes_shared_data; kb_sequences test_action/test_setup/test_execution.
  db/migrations/m0027_regression_notes.py  `regression_notes` (v27): kb_regression_notes (suite FK CASCADE, kind, cause,
                       cause_key, detail_json, dismissed_at).
  db/migrations/m0028_capture_request.py  `capture_request` (v28): kb_test_captures.request_json (setup / compose request).
  kb/testexec_store.py TestSettingsStore (no password parameter), TestLibraryStore (create with the key in the tx, CAS
                       update, record_replay(inputs=, report=, screenshot=; ANSI stripped), restore_replay,
                       remove_uncommitted, replace_refs, where_used, delete only when never referenced), TestScriptStore
                       (upsert/delete; _follow_script = THE automation_status rule: bind → automated, delete →
                       not-automated, record_run passed → automated over broken, mark_broken), RegressionStore
                       (get_or_create, items/add_items/remove_item/reorder, selection, notes/get_note/dismiss),
                       RegressionSelection + regression_selection (the one selection: preview, Run now, job, generator),
                       ExecutionStore (create queued TE-, set_running(selection=), finish(selection=) with every result
                       row in one tx, by_status, ran, latest, scenario_history/case_history, prunable keep 20),
                       CaptureStore (CAS status edges, set_trace_path, set_decisions, bind_run, create(request=));
                       VALID_CAPTURE_KINDS recording|verification|compose; is_flaky (≥ 3 of the last 10).
  kb/regression_notes.py  record_losses / note_feature_delete — written under the write lock before the cascade by
                       FeatureStore.delete_feature, the collab feature tombstone, delete_case and delete_scenario.
  kb/testdesign.py     allocate_key; regression scenarios may use any non-retired case of the same app; last_result,
                       referenced_by_regression and changes_shared_data on the one scenario/case DTO builders;
                       set_scenario_setup (CAS first); delete_case clears its refs.
  kb/boards.py         card queries join the verification story stage + run; _VERIFICATION_ACTIVE (one subquery in
                       get_board and get_card) → verification_active queued|running|null; BoardStore.card_lane.
  kb/story_stages.py   VALID_STAGES + "verification"; run_states_for_feature filtered to design + implementation.
  domain/              EntityKind.TEST_ACTION/TEST_SETUP; LIBRARY_TRANSITIONS (+ program-only (ready, changed) → draft,
                       never in allowed()), ACTION_TRANSITIONS ((retired, restore) → draft, actions only),
                       LIBRARY_/ACTION_PRECONDITIONS + reasons (approve: setups after a passing Replay at the current
                       hash, actions only when proven in use); build_library_lifecycle(_service). STORY_LANES … CODE_REVIEW,
                       DEPLOYMENT, VERIFICATION, DONE; edges approve → deployment, deployed → verification, verify → done,
                       reject → implementation.
  services/testimpact.py  the impact result gains regression {hop, scenarios} (totals.scenarios stays feature-only).
  config/environments.py  ENV_TYPES dev|qa|uat|production|other (+ labels); type is the home, is_dev a mirror (an
                       explicit is_dev false wins); normalize_record; one Dev, at most one QA, no shared QA host;
                       qa_environment(_label), qa_host_conflicts, host_of.
  runtime/settings.py  testing_dir (GENESIS_TESTING_DIR) / testing_browsers_dir / testing_apps_dir; reports port.
  runtime/schedule_store.py  update_option_entry(job, section, key, entry) (sets user_modified; other entries kept).
  runtime/sync_jobs.py DEFAULT_JOBS + REGRESSION_JOB.   runtime/context.py  ctx.extras['apwt'] = ApwtFactory;
                       _skill_source("playwright-appian") = the run checkout's package skill only.
  runtime/preflight.py optional node + chromium items.
  runs/manager.py      start(prepare=) (called before the record and the spawn; removes its run folder on failure);
                       _reap_run_processes (finalize, pause, startup sweep); pause stores paused and cancel claims
                       cancelled per worker BEFORE the kill (the killed worker's events, exit and late final are dropped);
                       _resumable (resume/respond of a missing or terminal run → RunStateError 409); reconcile_status
                       never moves a paused run; _worker_state dropped on the terminal announce.
  runs/store.py        claim_status (CAS terminal write; only the winner announces run.final), note_progress.
  testexec/            the engine (ADR-081). vendor.py VENDORED_APWT_VERSION 0.3.0 / _SHA256 / _SOURCE_COMMIT d3ed993,
                       MIN_APWT_VERSION; vendor/playwright-appian-0.3.0.tgz (package data, the published tarball).
    procs.py           minimal_env, run_bounded (own group, pgid in <run>/.pids, killed on timeout),
                       record_children_in (ContextVar), start_long_lived(log_path=), record_group/forget, kill_group,
                       reap (only groups whose processes still name a recorded marker; full command lines from
                       /proc/<pid>/cmdline on Linux, ps -A -ww elsewhere; a ps failure is logged).
    runtime.py         detect() (node ≥ 20, npm, git, Chromium CHROMIUM_REVISION 1217 for PLAYWRIGHT_TEST_VERSION 1.59.1,
                       TYPES_NODE_VERSION), install_chromium() (explicit, serialized).
    templates/         package.json (exact versions, playwright-appian file:vendor/…), tsconfig.json (noUnusedLocals),
                       gitignore.txt, README.md, lib/index.ts (defineAction → each call in test.step('<key> <name>'),
                       defineSetup({role, roles?}), defineCase(key, {role}), loginAs, unique), lib/scan-refs.mjs (the
                       TypeScript-compiler scanner: defines, imports, refs, roles, dynamic).
    workspace.py       TestWorkspace (one git repo per app under ~/.genesis/testing/apps/<app>/): create/ensure/install,
                       update_runtime (+ _update_tsconfig, RuntimeUpdateRefused naming file:line), write/change (files →
                       checks → tsc → ONE commit → catalog, under path_lock), write_generated, sync_lib, scan_refs,
                       lib_files, export(commit, dest) (git archive; node_modules linked|installed|missing), history/
                       revert/status/file_hash, library_drift (actions/ setups/ cases/ lib/ vs the export commit).
    settings_service.py  TestSettingsService (site, browser, users, passwords under testusers-<sha1[:16]>/<ROLE>_PASSWORD,
                       Dev-account warning, readiness(app, roles=), secret_values); TestCredentialResolver.
    generator.py       build_catalog(conn, app, role_reader=, overlay=) → generate(): suites/** + playwright.config.ts +
                       suites/_support.ts (auth:<role> / setup:<instance> / scn:<instance> projects; private instances
                       for changes_shared_data; ordered_folders; grep_for anchored tags); Overlay; Roles protocol.
    roles.py           THE roles reader (D37): case_role_of / setup_roles_of on the scanner's defines, scan_texts (scratch
                       folder + the template scanner), read_defines (cached by sha256), RoleReader.
    runner.py          PlaywrightRunner (credentials only in the child env, hard timeout, run(config=)), scrub_dir /
                       scrub_text (raw, JSON, \u-JSON and XML forms; the HTML report's embedded zip and nested trace zips).
    replay.py          replay_spec_ts(steps, role, roles=), replay_config_ts(html=), replay_outcome, action_steps,
                       passed_action_keys.
    execution_service.py  TestExecutionService: plan/start/start_impact/start_regression(selection=)/cancel(reason=,
                       queued_only=)/pump (one execution per machine, F7)/launchers (kind → launcher)/detail;
                       ExecutionCancelled.
    finalizer.py       TestExecutionFinalizer (live run.final, bound run, CAS-idempotent, startup + on-read reconcile,
                       automation status, F11 prune, deferred _promote_actions from results.json actions).
    regression_job.py  REGRESSION_JOB (hourly window, per-app {cadence, days, time, since} in options.apps), is_due,
                       next_slot.   regression_service.py  RegressionService (references, own scenarios, plan, run_now,
                       apply_verification_proposal, latest/trend/summary, schedule_view/save_schedule).
    library_service.py TestLibraryService: create/create_many(cases=)/save (code-declared contract only, D27;
                       SaveResult.changed)/save_as_new/revert/adopt/transition/delete, _check_code (scanner rules,
                       _setup_roles_problems), breaking_changes → BreakingContractError, dependent_scenarios/run_dependents,
                       check_replay/replay (setups only, D28)/prune_replays, promote_proven_actions(passed_actions=),
                       save_case_script, remove_case_script (CaseScriptInUse names queued/running executions).
    recording.py       RecordingService (open --login → state-save → record start --detach --state; one per machine;
                       setup_request; PROOF_WORKFLOW_VERSION 0.2.2 gate at Start and Stop; _drop_debug_trace; reap_stale).
    compose.py         ComposeService + compose_request (POST …/testing/compose; COMPOSE_WORKFLOW_VERSION 0.1.1,
                       COMPOSE_SKILL_VERSION 0.3.0; one per app).
    capture_finalizer.py  CaptureFinalizer (WORKFLOW/KIND guards on every sweep), ComposeFinalizer, composed_from_run.
    proposals.py       ProposalService (CAS decisions, actions before setups in ONE commit, rewrite_imports,
                       dependency_problems(library=), _stale_composed over the refs closure at request.commit,
                       ProposalDependencyError).
    verification.py    overlay_problems/parse_overlay/overlay_hash/copy_overlay, story_context(role_reader=),
                       VerificationTools (worker side).   verification_service.py  StoryVerificationService (check
                       codes no_qa/no_cases/no_scenario/not_installed/not_ready/busy, start, _launch + _withdraw_if_moved
                       twice, withdraw_queued, view, decide, apply; LEFT_VERIFICATION).
    jobs.py            TestingJobs (D23: in memory, single flight, a thread per job, children in jobs/.pids, scrubbed,
                       cancel for library-replay, reap_stale).
    reports_origin.py  ReportsServer (D26): stdlib read-only static server on the app port + 100 (--reports-port /
                       GENESIS_REPORTS_PORT), registered report/ roots only, no traversal/symlink escape, GET/HEAD only,
                       Host checked (421), nosniff, no-cache index.html; started in `genesis serve` after the ADR-026 guard.
  testing/scan_recording.py  test support: the recorded real-scanner output per text hash (GENESIS_WRITE_SCAN_FIXTURES=1).
  integrations/apwt/   ApwtClient (the workspace's own apwt; QA host pin before any spawn; --mode full, --allow-host;
                       credentials only on open --login/login; output scrubbed; daemon pid recorded; record_*/generate;
                       agent_prefix), errors.py, ApwtFactory (for_run, for_recording, playwright, verification,
                       run_bounded, library_drift, cleanup_run).
  chat/story_verification_finalizer.py  StoryVerificationFinalizer (results + triage classes, overlay kept, verify →
                       Done / reject → Implementation with defects.json, proposals as a verification capture).
  api/testing.py       register_testing_routes(jobs=) (runtime, setup, users, passwords, workspace jobs, GET
                       /testing/jobs/{id}), register_execution_routes, register_regression_routes, register_library_routes
                       (literal /testing/actions and /testing/setups, save-as-new, replay jobs, changes/adopt, case scripts
                       incl. DELETE …/test-cases/{case_key}/script, recordings, captures, POST …/testing/compose,
                       _settle_on_read); error helpers refused / stale_write / typecheck_failed / accepted.
  api/workbench.py     POST …/cards/{story}/verification/start; story verification read/report/decisions/apply;
                       _withdraw_queued after moves, Design/Implementation start and remove.
  api/app.py           wiring on app.state (test_jobs, test_library, test_regression, story_verification, finalizers) +
                       startup reconcile / reap / prune under the run-owner lock.   cli/main.py  starts/stops ReportsServer.
genesis/web/src/
  features/testing/    TestingTab (?view=library|regression|executions|setup), LibraryView (?kind=), NewItemDialog,
                       ComposeDialog (+ NewSetupChoiceDialog), RecordDialog, RecordingBar, CapturesPanel, ProposalsReview,
                       LibraryItemPage (+ ContractForm read-only contract, LazyCodeEditor → CodeEditor), CaseScriptPage,
                       AutomationBadge (CaseScriptView + Remove script), RegressionView, ScenarioPicker, PassRateChart
                       (lazy), ExecutionsView, ExecutionPage (D32), SetupView + setup/*, RegressionBadge; grid.tsx +
                       grid-logic.ts (the D31 grid pattern); hooks.ts (useJobRunner), logic.ts, problems.ts, paths.ts,
                       automation.ts; contract.test.ts.
  lib/api/testing.ts (testingApi) · types/testing.ts · test/fixtures/testing/ (from real responses) · lib/api/client.ts
                       ApiError.body (the whole error body) · qk.testing.* + qk.workbench.verificationGate.
  features/workbench/  lanes.ts order (D6), VerificationDialog, QueuedVerificationDialog (QUEUED_CANCEL_SENTENCE),
                       VerificationSection (report iframe sandbox="allow-popups allow-popups-to-escape-sandbox"),
                       BoardPage move()/resolveQueued; types/workbench.ts verification_active helpers
                       (isVerificationQueued/NotStarted, isVerifying, queuedLeavingVerification).
  features/settings/   EnvironmentsSection Type select (sends type only); components/cli/TestingRuntimeCard.tsx.
  features/test-design/  case page automation + script, scenario page data setup picker / regression-owned scenarios
                       (NoFeatureRef), CasesTable Automation column (min-w 980), TestImpactTab Run impacted tests.
  shared/layout/breadcrumbs.ts  Testing › Executions and Testing › Regression crumbs.
genesis/scripts/probes/  reports-origin-isolation.mjs (step 24) · testing-widths.mjs (L-090 probe, 3 widths × 2 themes).
genesis-workflows/
  workflows/test-execution 0.1.1  program only: prepare_env → run_playwright → parse_results → present
                       (normalize_report, action_steps → results.json actions).
  workflows/action-capture 0.2.2  generate → segment (kiro_node, trio, 900 s) → v_segment (proposal + setup rules on the
                       workspace scanner, tsc via run_bounded) → replay (library_drift first; setup-first when asked;
                       per-action status from its own step) + attach_healing → present.
  workflows/story-verification 0.1.0  resolve_inputs → open_sessions → explore → author (D24 overlay) → v_author →
                       execute → triage/heal/reexecute → decide → propose → cleanup → render_report → present; gates
                       escalate_blocked / escalate; no pre_mutation.
  workflows/setup-composer 0.1.1  prepare → compose (library items only, no screen steps) → v_compose → replay as
                       every role (library_drift first) + attach_healing → escalate → present.
  skills/genesis-test-authoring 0.3.0  workspace layout, lib/ API, generated-spec contract, recording setups (§5),
                       multi-role setups, composing (§7); skills-registry.json entry.
playwright-appian 0.3.0  record start --browser / --state (D-114); its own design record in planning/.
```

**Phase 53 — Kiro SDK v3: kiro-agent-sdk rebuilt for kiro-cli's v3 engine (genesis v0.82.0 · genesis-workflows v0.26.0 · playwright-appian v0.3.1; m0029):**
```
genesis/packages/kiro-agent-sdk/src/kiro_agent_sdk/   (v3 only; the v2 client, the Legacy* aliases and _v3client.py are gone)
  launch.py           resolve_binary (option → PATH → ~/.local/bin), --version probe cached on (path, mtime, size),
                      MIN_KIRO_VERSION 2.37.1, argv `acp --agent-engine v3 [--auth-method client]`, build_env (KIRO_HOME
                      required), KiroProcess (own group, record_tree, terminate → CloseReport), probe_engine_v3,
                      check_kiro() → {installed, version, engine_v3, minimum_ok, verified, minimum, binary} (public).
  transport.py        newline JSON-RPC (readuntil; over-limit line recovered), bounded writes, handlers per method,
                      unknown request → -32601, FrameLog (token keys + registered secrets redacted, joined chunk text).
  session.py          initialize; new/load with customAgents; activate (listed origin client → set_mode →
                      config_option_update, else AgentNotActive + close); wait_mcp_ready (65 s); prompt (prompt key only);
                      steer (text only); cancel (5 s grace); compact; set_config_option (model validated); close; delete;
                      Session.calls (ToolIndex on arrival).
  updates.py · usage.py · errors.py · timeouts.py
                      session/update → messages (MCP @server/tool, rawInput.arguments, update for an unknown id);
                      PromptUsage (credits summed over every non-replayed turn_completion, F17 provenance, model /
                      fallback_from read defensively); KiroError + 15 ERROR_CODES, classify_rpc_error / classify_stderr;
                      named limits (silent 600, tool stall 300, MCP readiness 65, notice 2, access token 30 s).
  agent_spec.py       TrustPolicy(builtins, mcp_tools, auto_approve, mode) (public); project() → one customAgents entry
                      (explicit tools, capability allow rules, mcp srv/* | srv/tool split at 64, includeMcpJson/Powers
                      false, reserved mode ids renamed genesis-<id>); skill_resources(skill_dirs) → resources.
  permissions.py      the ladder: identify() from _meta.kiro only; decide() (D18 skill loads, backstop, mode; *_once only);
                      NOTICES / ELICITATION_NOTICE.   tool_ids.py + tool_ids.json (package data, measured on 2.37.1).
  client.py           KiroAgentOptions (F1 + trust, kiro_home, skill_dirs, agent_id/agent_prompt, …) and KiroACPClient
                      (start, load, new_session, delete before start, prompt, steer, steer_state, cancel, compact,
                      set_config_option, set_mode, close; policy, notices, mcp_status); elicitation decline and
                      access-token responder.  __init__.py  query() ends a turn with mcp_failed before the prompt.
  messages.py         ToolCall.server, ResultMessage/TurnResult.error_code, SessionStatus (public).
genesis/packages/kiro-agent-sdk/tests/  fake_engine.py (replays fixtures/v3/*: 30 pairs + tool-ids.json; D19 agent
                      checks schema/genesis/recorded problems, CHECK_CUSTOM_AGENTS on), test_v3_replay / units / trust /
                      process_tree / fixtures, test_public_surface (the exact F1 pin).
genesis/packages/genesis-core/genesis_core/
  nodes/agent.py      kiro_node on v3: KIRO_HOME <run>/_kiro, NODE_BUILTINS (D9), NODE_AGENT_ID genesis-node,
                      NODE_AGENT_PROMPT, _node_mcp_trust (was _compute_effective_trust) + _trust_policy, _tool_name,
                      _is_engine_step (engine steps not stored as tool output), SkillSourceError (exported).
  workspace.py        KIRO_HOME_DIR "_kiro" (kept on disk, hidden from manifest()).
genesis/genesis/
  db/migrations/m0029_chat_kiro_session.py  chat_sessions.kiro_session_id (TEXT, nullable; DB v29).
  chat/store.py       ChatSessionRecord.kiro_session_id, ChatStore.set_kiro_session (leaves updated_at).
  chat/manager.py     ChatSession on v3: _build_options (chat home, mode TrustPolicy, skill_dirs for cwd_sandbox modes),
                      _resume (session/load, else session/new + preamble), STOPPED_TURN_NOTE (D15, from the stored
                      transcript), steer (409 when not queued; _no_slash), stop (session/cancel, client kept), _clear
                      (new_session), _compact, _turn_scope / _close_after_turn, _finish_abandoned (shielded),
                      ENGINE_TURN_BREAK; engine_commands / catalog_commands (/clear, /compact only, D21), skill_prompt
                      ("Use the <id> skill.", D25), strip_steering_acks, ChatNotRunningError; ChatManager.steer,
                      ensure_agent_catalog (throwaway client, cache keyed on the kiro-cli version), _reload_live.
  chat/mode_profile.py  ChatModeProfile.builtins (was extra_trust), .agent_id genesis-chat-<mode>, trust_policy().
  chat/mcp.py         chat_confirm_tools(mode) (copilot's three mutating tools).
  api/chat.py         POST /chat/sessions/{id}/steer → {ok, message_seq, status}.
  api/skills.py       install/update off the loop (asyncio.to_thread) under library_lock (also delete, author).
  api/system.py       GET /system/kiro + version, minimum, verified, engine_v3.
  runtime/preflight.py  KIRO_INSTALL_URL, kiro_cli_status(), items kiro-cli (required) + kiro-cli-verified (optional) first.
  runtime/kiro_auth.py  _kiro() = check_kiro()'s binary (one resolver with the SDK).
  runtime/context.py  _skill_source: the managed workspace, or the run checkout for playwright-appian; front matter
                      checked (parse_skill_md + validate) → SkillSourceError with the remedy; no ~/.kiro/skills.
  runtime/settings.py Settings.chat_kiro_home (state_dir/kiro-home/chat).
  skills/store.py · model.py  SkillStore(skills_dir) (no personal dir; any bundle folder, D17); SkillInfo without
                      shadows_personal.
  testexec/vendor.py  VENDORED_APWT_VERSION 0.3.1 (sha256 1388cf9b…, source commit 38f87fd); vendor/…-0.3.1.tgz.
genesis/web/src/
  features/chat/      steering.ts (stripSteeringAcks, textsAfterTurn, steerLabel), hooks.ts useChatTurn (steer, stopping,
                      unread, draft, STOP_FALLBACK_MS), Composer (Send + Stop during a turn), ChatThread (McpNoticeCard,
                      AnsweredBy).   shared/ui/format.tsx AnsweredBy.   types/system.ts, features/system/hooks.ts
                      (usePreflight), KiroSection (version, minimum, the kiro-cli items).   catalog/skills SkillCard Update.
  test/fixtures/{chat,system,skills}/ (recorded by test_phase53_api_contract.py) + phase53-contract.test.ts.
genesis/scripts/spikes/53-02|53-05|53-06|53-07|53-13/  probe harnesses + evidence (outside the import gates).
genesis/scripts/probes/chat-steer-widths.mjs  the chat/skills width probe on a fixture mock (L-090).
genesis/tests/        test_sdk_import_boundary.py (F13), chat_fakes.FakeV3Client, test_chat_v3_engine.py,
                      test_kiro_readiness.py, test_phase53_api_contract.py; contract_fixtures.record(folder=, every=).
genesis-workflows/skills/appian 1.0.0  the Appian skill in the library (with registry/components-registry.json, D17).
playwright-appian 0.3.1  SKILL.md description as a >- block; strict front-matter test (js-yaml); install --skills keeps
                      the source front matter (D-115).
```

**Phase 54 — Schedules, custom agents, fixes and UX revamps (genesis v0.83.0 · genesis-workflows v0.27.0; m0030):**
```
genesis/genesis/
  db/migrations/m0030_schedules.py  scheduled_jobs + kind/target_json/policy_json/failure_count/pause_reason/runs_count;
                      schedule_runs (one row per slot; gate_opened_at, idle_since, idle_s, counts_toward_pause);
                      notifications; custom_agents; runs.trigger_json; chat_sessions.agent_json. Data step: rows → system,
                      each enabled regression-run entry → its own user row, then regression-run deleted (DB v30).
  db/database.py      Database(busy_timeout_s=30); retry_when_busy (BUSY_RETRIES 3, 1 s doubling; re-runs one whole tx).
  runtime/schedule_model.py  validate_schedule (days, monthly, once; refuses a no-day schedule) / validate_policy,
                      POLICY_DEFAULTS, SYSTEM_POLICY, slots_between, next_runs, due (grace), describe, run_days, slot_key,
                      slot_instant, parse_instant, machine_timezone (pure; re-exported by scheduler.py).
  runtime/scheduler.py  Scheduler (register, register_target, tick under the run-owner lock, run_now, gate_cancel_at,
                      _up_since), Fire, Started, status_outcome, MAX_MISSED_ROWS, MISSED_DOWN/MISSED_UP.
  runtime/schedule_store.py  ScheduleStore (BEGIN IMMEDIATE + retry_when_busy on every write; update(options_check=,
                      target_check=); _one_regression_per_app; _agent_exists; _insert_user; set_pause; history; last_runs;
                      names), ScheduledJob, validate_target, RETIRED_JOB_KEYS, ScheduleError/Refused/NotFound/Forbidden/
                      Conflict(existing).
  runtime/schedule_targets.py  register_target_handlers (workflow, agent_prompt, regression), file_inputs, has_agent_node.
  runtime/notifications.py  NotificationStore (add dedupes by ref+kind while unread, list, unread_count, mark_read,
                      mark_all_read, remove, clear_read), NotificationUnread.
  runtime/sync_jobs.py  handlers take a Fire; document-library-sync returns Started; app_sync_timeout_min;
                      validate_sync_options (moved here); regression-run gone.   runtime/memory_jobs.py  returns Started.
  agents/             store.py CustomAgentStore (CustomAgent, snapshot, used_by/used_by_map, CustomAgentError/Refused(field,
                      refused)/NotFound/Conflict); prompt_inputs.py build_agent_prompt_inputs (schedule hook + Run route).
  chat/custom_agent.py  agent_engine_id (genesis-chat-agent-<id>), agent_prompt, agent_servers (NO_ALLOWLIST),
                      session_snapshot.   chat/mode_profile.py takes_custom_agent.   chat/manager.py _build_options
                      projects the agent; create_session(agent=).   chat/store.py writes agent_json.
  runs/manager.py     start(trigger=); _spawn_edit (state edits never write status); CANONICAL_KINDS (+ artifact.saved,
                      tool_output.recorded); reconcile_status adopts a terminal run.final with a tracked worker; pause
                      stores → marks → kills.   runs/store.py RunRecord.trigger, RunStopNotStored.   runs/steps.py
                      event_node, _legacy_custom.   runs/worker.py _load_registries (curated + custom-only), _EMIT_LOCK.
  dist/loader.py      schedulable_of, InstalledWorkflowInfo.schedulable.   lint/contract.py MIRRORED_BOOL_KEYS.
  services/feature_activity.py  FeatureActivity.items/page/summary, with_run_status, STAGE_NAMES.
  testexec/           regression_job.py DELETED; regression_service.regression_pointer; execution_service
                      _schedule_trigger; recording._discard (failed + gated captures) + _cancel_bound_run.
  kb/spec_clauses.py  overlay_labels(interactive=) + :target anchors (_ANCHOR).   kb/testdesign.py live_case_count.
  api/                schedule_routes.py (/schedules*, sync-status), notifications.py, custom_agents.py (CRUD + run);
                      schedules.py DELETED; _shared._record(trigger), kiro_models, READ_ONLY_HTML_HEADERS; config_routes
                      POST /config/environments/dev + DELETE {label:path}; app.py every-method SPA catch-all (404/405 JSON);
                      chat.py mode/agent_id; features.py activity {items,total} + summary + run_status; testing.py
                      schedule pointer (PUT …/testing/schedule removed); workbench.py design artifact CSP + nosniff.
genesis/packages/genesis-core/genesis_core/
  nodes/agent.py      kiro_node(mcp=, skills=, model=) accept PerRun callables (_per_run).   nodes/program.py step via
                      asyncio.to_thread.   mcp/registry.py tier, overrides_curated, from_layers(override=).
  mcp/pickable.py     the read-only server rule (D3): PICKABLE_CURATED, NOT_PICKABLE_CURATED, classify, pickable_servers,
                      check_picks, NotPickableError.
genesis/web/src/
  features/schedules/  SchedulesPage, ScheduleDetailPage, ScheduleWizardPage, hooks, logic, zones (ZONE_RENAMES), wizard-model,
                      components, useScheduleActions, pickers, ScheduledBadge.
  features/catalog/agents/  AgentsTab, hooks, notes (CHAT_TOOLS_NOTE).   features/catalog/LaunchFields.tsx.
  features/notifications/  NotificationBell (in TopBar), hooks.   features/chat/agent.tsx  NewChatPicker, ChatAgentHeader.
  features/testing/setup/SchedulePointer.tsx (replaces ScheduleSection).   settings ApplicationSyncSection DELETED.
  features/workbench/  frame-theme.ts, story-view.ts (designRerunBlock, codeReviewState), StoryWorkspacePage tabs.
  features/features/   overview.ts (needsAttention, prerequisiteText, waitsAtGate), ActivityFeed (Timeline, paged).
  shared/ui/          SectionCard, DefinitionList, StatusHeader, Timeline, MultiSelect, RowMenu, TimeInput, StatGrid,
                      DataTable, SearchInput.   shared/layout/nav.ts Schedules after Runs.   app/router.tsx schedules*,
                      catalog/agents, /dev/phase-54.   types/{schedules,customAgents,notifications}.ts + lib/api clients.
  test/fixtures/{schedules,agents,notifications,events}/ + phase54-contract.test.ts.
genesis/scripts/probes/  phase54-mockups.mjs, phase54-seed.py, phase54-pages.mjs, phase54-ux-seed.py, phase54-ux-pages.mjs,
                      phase54-12-probe.mjs.   scripts/spikes/54-08/  the zero-credit chat-agent probe.
genesis-workflows/workflows/agent-prompt/  0.1.0: run_agent (per-run skills/servers/model, D3 re-check) → validate_output
                      → 2 retries → escalate (approve/feedback → retry_agent, reject → give_up); schedulable.
                      schedulable: true + 0.1.1 on sync-documents, generate-business-map, hello-appian.
```

**Phase 55 — Workflow execution: memory brief, escalation gate + Resolve, Documents, run snapshot (genesis v0.84.0 · genesis-workflows v0.28.0; no migration):**
```
genesis/genesis/
  runs/snapshot.py    FoldCache (one fold per run, reads only its kinds after the last folded seq; LRU 64, idle 300 s),
                      RunFold, SnapshotCache, snapshot_of, FOLD_KINDS (ADR-090).
  runs/writes.py      scan(root, excluded_dirs=, excluded_names=, fingerprint_max=, memo=) → Stat (bytes, mtime_ns,
                      change key: blake2b ≤ FINGERPRINT_MAX_BYTES 1 MiB, else ctime+inode), Memo (SETTLED_NS 3 s),
                      WriteTracker, Stamps, FILE_WRITTEN, LAUNCH/MEMORY/PARALLEL/RESOLVE, PSEUDO_NODES, EXCLUDED_DIRS.
  runs/documents.py   DocFold, categorize, name_category, is_system_path, DOC_KINDS, BRIEF (the view scans with
                      fingerprint_max=None; _parallel carries nodes).
  runs/artifact_roles.py  parse_artifacts, roles_of, declares_roles, role_for, ArtifactRole.matches, ROLES (one reader).
  runs/bindings.py    Binding {workflow_id, find, rebind, label, refusal}, BindingRegistry (register, refuse, get, refusal).
  runs/relaunch_policy.py  parse_relaunch (the one D23 reader), RelaunchPolicy (write_refusal, flag_refusal, refusal),
                      WRITE_SERVERS, DEFAULT_REFUSAL, HINT_MAX.
  runs/node_models.py parse_models, NodeModels.extras(), MODELS_KEY, DEFAULT_KEY.
  runs/manager.py     CANONICAL_KINDS + node.started, file.written, memory.brief, run.relaunched, model.fallback;
                      snapshot(), documents(), _log_writes, _stamps; _enrich_gate, gate_allowed, pending_escalation,
                      respond(source, session_id, proposal_id) → _claim_gate/_resume_gate (CAS), fix_and_accept,
                      relaunch, restart_from(from_step=), _new_run_refusal, replaced_by, current_run, _replacing,
                      _audit_fields; start(run_id=, before_spawn=), cancel(detail=), bindings; _copy_memory_brief.
  runs/store.py       RunStore.claim_transition (expected → status compare-and-set).
  runs/worker.py      stream_mode + "tasks": _task_start/_task_finish, _internal (drops __* pseudo-nodes); WriteTracker;
                      _memory_brief, _memory_extras, _internal_launch_spec (genesis-memory), run_instructions and
                      node-model extras; fork op _restart_point, _rewrite_pointers, merge_dicts.
  runs/events.py      bounded EventBus (HISTORY_MAX 500), Subscription (SUBSCRIBER_MAX 1,000 → RESYNC), CLOSED.
  runs/supervisor.py  stderr drain thread (logger genesis.worker, STDERR_TAIL 64 KB); on_event failures logged.
  memory/brief.py     describe_run, entity_ids, render_brief, prefetch, event, graph_has_agent_node, _off_loop (daemon
                      thread deadline), SHARED_TOP 12, PERSONAL_TOP 6, BRIEF_MAX_CHARS 12,000, DEADLINE_S 5 (ADR-088).
  memory/model.py     MODEL_ID, HF_REPO qdrant/bge-small-en-v1.5-onnx-q, HF_REVISION, MODEL_FILES (SHA-256), model_dir,
                      installed, fetch_model, ModelFetchError.   memory/embedder.py DEFAULT_BACKEND "fastembed".
  memory/db.py        ReadOnlyDatabase.   memory/vector.py readonly_vector_index, reembed.   memory/store.py
                      mark_vectors_stale, search_memories(phrases=).   memory/chat_read.py leaves out RUN_CHAT_MODES.
  mcp/memory_server.py  read-only handle and index.   mcp/resolve_server.py  genesis-resolve (get_escalation,
                      get_run_documents, get_run_events, get_node_iterations, propose_action; X-Genesis-Resolve-Token).
  chat/resolve.py     ResolveService (open, refresh, propose, confirm, dismiss, mark_stale), validate_proposal, seed_text.
  chat/store.py       RUN_CHAT_MODES, HIDDEN_CHAT_MODES, resolve_session_id, resolve_run_of; CopilotActionStore
                      supersede_and_propose, claim, reopen, mark_open_stale.   chat/mode_profile.py run_resolve.
                      chat/mcp.py build_resolve_mcp.   chat/manager.py start_genesis_turn, queue_live_note.
  runtime/notifications.py  EscalationNotifier, escalation_ref, resolve_link, add(once=).   runtime/scheduler.py
                      _successor (follows a relaunched run).   config/retention.py removes the Resolve run/ copy.
  config/health.py    check_memory_embedder.   runtime/settings.py models_dir.   cli/main.py genesis memory
                      fetch-model|reembed|status.
  lint/reliability.py F8 ESCALATION_GATE, _fn_of.   lint/contract.py check_artifacts, check_relaunch, check_models,
                      check_required_mcp, check_node_models.   cli/create_workflow.py role map, relaunchable: false,
                      commented models keys.   cli/test_workflow.py D26 + [models].
  testing/escalation.py  gate_context, exhausted, ladder_exhausted, raise_gate, answer_gate → GateRun, topology_gaps,
                      cleanup_losses (route-test harness for the standard gate).
  api/run_routes.py   GET /runs/{id}/snapshot, /live (hint SSE), /documents; POST /fix-and-accept, /relaunch,
                      /restart-from; _action_errors (400/409); System paths 403.   api/resolve_routes.py the six
                      Resolve routes.   api/_shared.py FixAndAccept, Relaunch, RestartFrom, RUN_TRIGGER_SOURCES.
                      api/features.py _register_stage_bindings.   api/workbench.py STORY_BINDINGS.
  kb/stages.py, kb/story_stages.py  get_by_run.   testexec/procs.py _names_a_marker, _REREAD_S (reap re-read).
genesis/packages/genesis-core/genesis_core/
  nodes/escalation.py escalation_gate(name, failed_node, retry_to, accept_to, prompt_fn, extra_options, stop_to) →
                      EscalationGate, ExtraOption, normalize_answer, ACTIONS, GATE_ACTIONS, RUN_ACTIONS, FROM_KEY,
                      STOPPED_KEY, GUIDANCE_LINE, INSTRUCTIONS_LINE (ADR-089).   types.NodeKind + "escalation_gate".
  nodes/agent.py      MEMORY_LINE, _memory_for, kiro_node(memory=), _user_lines, model choice + model.fallback,
                      _genesis_output_doc, _genesis_mcp.   nodes/reliability.py EscalationGate path, agent_output.
                      nodes/healing.py artifact=, verify@healing.   nodes/validator.py target_artifact.
  agents/models.py    model_candidates, choose_model, ModelChoice, MODEL_FALLBACK, NODE_MODELS, DEFAULT_MODEL.
                      agents/kiro.py KiroAcpProvider.advertised_models (one locked read per worker, failure cached).
genesis/web/src/
  types/{snapshot,runDocuments,escalation,resolve}.ts; lib/api/resolve.ts resolveApi; runs.ts documents, fixAndAccept,
  relaunch, restartFrom.   features/run-detail/: hooks useRunSnapshot, useRunLive, useRunDocuments; node-states
  snapshotNodeStates, edgeState; components/LiveStatus.tsx; graph/NodeCard.tsx (84 px, status tint), card-tone.ts;
  components/docs/run-docs.ts (visibleDocuments), DocumentsTab, DocumentViewer; components/resolve/{actions,hooks,
  ActionDialog,ResolveTab}; RunDetailPage Resolve tab + /runs/:runId/resolve.   shared/ui icons NODE_STATUS_ICON,
  format ModelFallbackNote, badge awaiting_input:escalation; features/runs runPillStatus.   Removed: deriveNodeStates,
  useRunSteps/Transitions/Stream, useRunArtifacts, doc-utils.ts.   dev/mockups/phase55/ (/dev/phase-55).
  test/fixtures/runs/*, resolve/*, phase55-contract.test.ts.
genesis/scripts/       install-packages.sh model step + --no-model; probes phase55-mockups.mjs, phase55-run-graph.mjs,
                      phase55-09-seed.py, phase55-09-pages.mjs, phase55-13-seed.py.
genesis-workflows/     every agent workflow on one escalation_gate("escalate") (extras, stop_to), META.artifacts role
                      maps, relaunchable / relaunch_hint, memory_brief: false on the memory jobs; story-verification
                      accept_as_passed + send_back; story-implementation reverify_gap; schemas/workflow.schema.json;
                      ci/validate_library.py schema check, check_required_mcp, check_node_models, catalog fields.
```

**Phase 56 — UI modernisation: design-system controls, Home, grouped Application page, Memory page, delete protection, skill declarations (genesis v0.85.0 · genesis-workflows v0.29.0; no migration):**
```
genesis/genesis/
  dist/system_items.py   the ONE system-item definition: SKILLS_KEY, parse_declared_skills, SkillRequirements
                      (protection() keys on the declared id whatever the source + required_by_system; refusal_detail()
                      names system workflows, lead "can't be deleted or replaced"), system_skill_requirements,
                      system_workflow_ids() (schedule targets, agent-prompt, feature-stage + Workbench-lane launches,
                      Testing + Business Map; a source-scan test fails on a missing launch), BUILTIN_CLI, refusal codes
                      (system_item, name_reserved) (ADR-091).
  dist/skill_install.py  blob_id(data) (git blob id), installed_fingerprint(store, sid),
                      SkillInstaller.library_fingerprints(ids=, ref=) → (ref, {id: {path: blob id}}) from tree ids,
                      _blobs() shared with _fetch_skill_files (D44 library_differs).
  skills/store.py     SkillStore.files(id) → {relative path: Path} (no source marker).
  kb/app_signals.py   the application work signals (open features, stories in progress, newest regression, last
                      activity) in 4 queries, on the Applications list and the single get (D12).
  api/skills.py       GET /skills + GET /skills/{id} protection fields (system, required_by, protected_reason,
                      unknown_workflows) from one system_skill_requirements reader (D36); library_differs on every item
                      from _item(); the library check (_library, _invalidate_library, LIBRARY_TTL, LIBRARY_TIMEOUT —
                      one in-flight fetch on a daemon thread, TTL reuse, asyncio.shield, L-133); POST /skills/{id}/
                      restore-library + SAME_AS_LIBRARY; the replace refusal in create_skill (replace of a protected id
                      → the delete's 409 system_item under library_lock, L-132).
  api/system.py       GET /system/shell-status (dev-env reachability, update, Kiro; 60 s cache, updater.check(fetch=
                      False) — reads local tags, no fetch under the lock, L-133) (D28).
  api/home.py         GET /home?days=1|7|30|all: WINDOWS, ALL_WEEKS_CAP (windowed KPIs + hourly/daily/weekly buckets;
                      no days = the old response byte for byte) (D25).
  api/memory.py / memory/store.py  GET /memory offset/sort/order/has_more through the read-only store; _MEMORY_SORTS
                      + type, scope (D41, 56-08 deviation).
  api/applications.py, catalog_routes.py, config_routes.py, custom_agents.py, _shared.py  system on /catalog, source on
                      agents, 409 {detail, code: system_item} on every delete route; apwt a built-in CLI card (tier
                      built-in, vendored version, name reserved → 409 name_reserved); .html/.htm preview as html with
                      the read-only HTML headers on raw downloads.
  chat/stage_finalizer.py  bound_workflow_ids().   lint/contract.py check_skills_key, check_declared_skills (exported
                      from genesis.lint; sorted + compiled-graph parity for genesis test-workflow and 56-11 CI) (ADR-094).
genesis/packages/genesis-core/genesis_core/nodes/agent.py  kiro_node sets _genesis_skills on the node for the
                      declaration-vs-graph comparison (additive, CORE_MAJOR 1) (ADR-094).
genesis/web/src/
  shared/ui/          date-picker.tsx DatePicker (react-day-picker 10.0.2, pinned), time-picker.tsx TimePicker (clock
                      inside the field; time-input.tsx internal), confirm-dialog.tsx ConfirmDialog (moved from
                      settings), select.tsx Select (disabled, option disabled, id, name, aria-label, searchable
                      Popover variant), segmented.tsx SegmentedControl (one line, own scroller), popover.tsx
                      PopoverAnchor, appian-mark.tsx AppianMark + APPIAN_MARK_PATH/VIEWBOX, system-badge.tsx SystemBadge
                      + SYSTEM_ITEM_REASON, logo.tsx GenesisMark; CategoryChips DELETED (ADR-093).
  features/applications/  appSections.ts the one section list (APP_GROUPS, APP_SECTIONS, AppSectionId, DEFAULT_SECTION,
                      resolveSection, groupSections, rememberSection, openingSection, LAST_SECTION_KEY), AppSectionNav.tsx
                      (group tabs + sub-tab row, direction B), AppSectionViews.tsx (OverviewSection, SyncsSection,
                      ReleasesSection), AppCard.tsx (AppCard, AppGrid, AppList, SyncStatus, RegressionSignalBadge,
                      ReleaseBadge), app-signals.ts (appPath, appSectionPath, REGRESSION_BADGE, needsAttention),
                      syncLabels.ts syncTone, ApplicationsPage.tsx (Home direction A), ApplicationDetail.tsx.
  features/overview/  AtAGlance.tsx (AtAGlance, Sparkline), range.ts; hooks.ts useHome(days); OverviewPage.tsx DELETED
                      (TrendSection/OverviewSection off Home, D17).
  shared/layout/      NavBrand.tsx (NavTop, NavFooter), nav-brand.ts; Sidebar takes status; AppShell useShellStatus +
                      stored collapse; SplitPane.tsx second may be null (same tree, no remount — 56-08 B1, L-094).
  features/memory/    graph.ts layoutGraph (settle-once), capGraph(…, keepId), isDot, edgeEnds, labelPoint,
                      neighbourInDirection, kindCounts/Color/Label, chipLabel/Width, NODE_CAP 300, BIG_GRAPH 120,
                      DOT_ZOOM 1.3, CHIP_H (removed kindStyle/KIND_STYLE/nodeRadius); MemoryGraph.tsx direction A;
                      MemoryList.tsx on DataTable; MemoryInspector.tsx on SectionCard + DefinitionList; hooks.ts
                      useMemoryPages, MEMORY_PAGE 25 (useMemoryList removed).
  features/catalog/skills/  protection.ts skillSystemReason (reads required_by_system), SkillCard onRestore/restoring,
                      SkillAuthorDialog takes installed: SkillInfo[].   features/settings/components/cli/CliDetail.tsx
                      apwt built-in (TestingRuntimeCard.tsx DELETED).   features/runs/components/RunsTable.tsx (Current
                      node removed, D35).   features/documents/DocumentPreview.tsx (html iframe sandbox="").
  lib/api/catalog.ts systemItemRefusalOf; lib/api/skills.ts restoreLibrary + useRestoreLibrarySkill; lib/query/keys.ts
                      qk.home(days?), qk.shellStatus; stores/prefs.ts navCollapsed, homeView; types/skill.ts
                      SkillProtection (+ required_by_system), *.library_differs.
  styles/tokens.css   --primary-subtle (10 %/18 %) + Tailwind bg-primary-subtle (replaces bg-primary/NN, L-123); the
                      --mem-* set (canvas, edge, edge-active, edge-invalid, node kinds).   eslint.config.js the control
                      guards (native select, date/time input, browser dialog; exempts shared/ui + dev), test/lint-guards/*.
  features/schedules/zones.ts todayIn/endDateMin; catalog/launch-schema.ts enumOptions; dev/mockups/phase56/ (/dev/
                      phase-56) + AppianMark.
genesis/scripts/probes/  phase56-mockups.mjs, phase56-appian-trace.py, phase56-home-nav.mjs, phase56-tints.mjs,
                      phase56-app-page.mjs, phase56-memory.mjs, runs-widths.mjs, segmented-widths.mjs, phase56-12-n1.mjs.
  New web dependency: react-day-picker@10.0.2 (+ @date-fns/tz), pinned exactly.
genesis-workflows/    META.skills + workflow.yaml skills on all 19 workflows + _template (the sorted union of the
                      agent nodes' kiro_node(skills=…), [] if none); ci/validate_library.py gate 3 (_skills_violations,
                      SKILLS_BAD_CASES via genesis.lint.check_declared_skills), gate 6 (_skills_fixture_failures on
                      _fixtures/skills-declared pass, skills-mismatch fail); schema + steering 07; all four internal
                      pins + registry.json genesis_core_version on genesis.git@v0.85.0 (ADR-094, D33, L-057).
```

**Phase 57 — The test flow model: screens, states, routes and regression packs (playwright-appian v0.4.1 · genesis v0.86.0 · genesis-workflows v0.30.0; m0031–m0033, DB v33; ADR-095/096):**
```
playwright-appian/src/
  fingerprint/         the ONE screen-fingerprint reader (place R1 + overlay + structure landmarks; identify = two
                       agreeing reads, expected-screen check with --expect-timeout; record-type view-tab match), used by
                       the recorder and the generated specs; trace schema v2 ($id v2: landmarks, marks, start_state, picks).
  recorder/            the Mark-state toolbar (CSSOM-styled, shadow DOM, window-phase guarded), record-from-a-driven-page;
                       pick.ts (PICK_HELPERS, PICK_KINDS, MAX_PICKS), page-model.ts; components/file-upload.ts
                       (FileUploadAddress, dialog/section fileUpload). Vendored into genesis testexec/vendor/ at 0.4.1.
genesis/genesis/kb/
  flow_model.py        contracts → model, GraphView, validate, ISSUE_KINDS, START; transition_key/parse_transition_key
                       (action:…@screen:state, D53), assertions_hash, add_action_from, StateDecl.start_of/landing,
                       indistinguishable_pairs, parse_link/link_*, ScreenFile writers, SCREEN_LIB_HELPERS, set_input_locks.
  flow_lifecycle.py    decide, verified_by, route_floor (D21, D66).  flow_store.py FlowIndexStore, landings, locked.
  screen_objects.py    record_type_view_stubs (the D30 set), screen_objects, kb_record_types.
  result_outcomes.py   the per-route-step outcome model.  flow_views.py graph/screen/state/fixtures views, start_of.
  regression_packs.py  packs, flows, rewrite_step_keys (D43).
genesis/genesis/testexec/
  flow_index.py        FlowIndexService, FLOW_INDEX_VERSION 7 (the one reader; rows deleted with their source file).
  workspace.py         FLOW_DIRS, screens/ + fixtures/, tree_texts.
  planner.py           plan_scenario, data_key, route_values, (state, role, produced) search, step_needs/gives, landings,
                       session_starts, locked/locked_overrides, stale_on_route, Walk (superseded by packs, D43).
  route_service.py     read_plan_graph, walk_plan, build_landing_module, landing_problems, plan warnings.
  routed.py            the routed generator (instance_spec_ts, route_module_js, expected_fingerprint, ROUTED_MIN_APWT,
                       Link, the landing check, ride-along); checkpoints, step_results, Blocked propagation.
  graph_adapter.py     record_evidence(source=), data_key_of, overrides, the stale floor.
  recording.py         CAPTURE_WORKFLOW_VERSION 0.10.0, rerun_segment, STATE_CHECKS, _landing, LOGIN_REFUSED_MESSAGE.
  proposals.py / capture_checks.py / capture_apply.py / capture_finalizer.py  screen/state proposals, the program flags
                       (CAPTURE_FLAG_KINDS), the reuse-state map (D54), multi-start (D53), input links (D56), picks/locks,
                       landing/upload/stale flags; the ONE orchestrator with a legacy and a graph adapter, one result model (D24).
  picked_checks.py     RULES, checks_for, with_picked_checks (D63).  verification_flow.py / verification*.py the binding
                       gate, check-only scripts, MIN_WORKFLOW_VERSION, Blocked/Unverified mapping (ADR-084 amendment).
  templates/lib/index.ts  defineScreen, defineFixture, appianOf, routeValue, LockedField; templates/route-build.mjs,
                       templates/lib/scan-refs.mjs (ship as package data, L-048).  settings_service.py _roles_changed.
genesis/genesis/db/migrations/  m0031 (the flow index), m0032_action_starts (multi-start pair keys), m0033_landing_states → DB v33.
genesis/genesis/api/  testflow.py register_flow_routes (graph, screens, states, proposals, fixtures, plan, walk, packs,
                      runs, steps); testing.py captures/rerun-segment + CaptureApplyBody; testdesign.py target_screen +
                      regression-mark; one FlowIndexService on app.state.test_flow.
genesis/web/src/features/testing/  flow/ the product Flow map (React Flow + elkjs; hierarchy, inspector, execution overlay),
                      CaptureReviewPage.tsx + flow/CaptureGraph.tsx (route …/testing/captures/:captureId), CapturesPanel,
                      transition-key.ts, badges.tsx; features/test-design (target screen), features/workbench/Verification*.
genesis/genesis/domain/transitions.py  restore, GRAPH_PLANNABLE with stale.
genesis-workflows/   action-capture 0.10.0, test-design-analysis 0.3.0 (screen-first, target screen), story-verification
                     0.3.0 (bind gate, check-only), skills/genesis-test-authoring 0.11.0; pins + registry.json
                     genesis_core_version on genesis.git@v0.86.0 (L-057).
```

**Phase 58 — UI revamp: the rail and context panel, colour themes, consistent pages (genesis v0.86.0; +v0.86.1 = 58-14/15/16; ADR-097/098/099):**
```
genesis/genesis/
  services/needs_you.py  needs_you, SYNC/REGRESSION_WORKFLOWS, FAILED_RUN_WINDOW, GATE_LABELS (the one needs-you source).
  api/needs_you.py       register_needs_you_routes (GET /needs-you).  api/run_routes.py run_counts (GET /runs/counts).
  runs/store.py          filter_counts, latest_failed_since, latest_by_app (newest-per-key in one SQL window, L-139).
  runs/manager.py        pending_gate_occurrence.  services/application_sync.py latest_sync_runs, sync_running.
  kb/app_signals.py      application_quality, failing_count, active_executions.  kb/features.py progress.
  kb/boards.py           card_attention.  kb/store.py application_quality.
  config/environments.py allow_qa_on_dev_host (reader/writer, qa_shares_dev_host, dev_and_qa_hosts, _write_lock = path_lock
                         + an fcntl.flock on a sidecar .environments.json.lock, L-140) (ADR-099).
  cli/main.py            the `env` group: genesis env qa-on-dev-host on|off|status (QA_ON_DEV_HOST_WARNING).
  api/config_routes.py   GET /config/environments/qa-on-dev-host ({allow_qa_on_dev_host, qa_shares_dev_host}; D36).
  testexec/settings_service.py  qa_shares_dev_host on GET …/testing/setup.
  runtime/settings.py    parse_instance_name, Settings.instance_name (GENESIS_INSTANCE_NAME).  api/system.py _instance,
                         shell-status `instance` (58-15).  runtime/preflight.py KIRO_SETTINGS_PATH (Kiro links → /settings/kiro).
genesis/web/src/
  styles/themes.ts       THEMES (Indigo default · Appian · Ocean · Forest · Plum · Ember · Graphite), PaletteId, THEME_COLOR;
                         tokens.css [data-palette] + rail/hero/float/tile tokens, --primary-dark-mix, --instance-banner-*.
  stores/theme.ts        mode/theme/palette, setMode/setPalette/toggle, resolveAppearance/applyAppearance (localStorage,
                         pre-paint).  stores/pins.ts genesis.pinned-apps.
  shared/layout/         AppShell (Rail · ContextPanel · main; palette, bell, preflight, onboarding, auto-pull, UpdateCheck,
                         InstanceBanner mounted once), Rail, ContextPanel, panel-parts (PanelLabel/Row/Tree), panel-registry,
                         panels, panel-state (RouteHandle/CANVAS), escape-stack, shell-hotkeys, bottom-bar, account, nav
                         (sections, sectionOf), breadcrumbs (usePageCrumbs), PageHeader (the only h1), CommandPalette,
                         InstanceBanner.tsx + instance.ts (documentTitle, instanceTooltip; 58-15).
  shared/ui/             section-box, stat-tile, health-icon, kbd, app-tile(+hue), DataTable(+Head/Header/Cell/Row),
                         SegmentedControl, EmptyState (framed), Badge, Page (layout page|home|bleed), ThemeScope.
  test/page-guard/       scan + allow-list + page-guard.test.ts (the ADR-097 consistency guard; allow-list = CopilotSection,
                         StorageSection after 58-08/58-11).
  features/applications/ ApplicationsPage (Home), HomeHero (Constellation), HomeComposer, FirstRun, AppCard/AppGrid/AppList,
                         app-signals (appHealth, sortApps), app-tree.ts (the one ?tab= resolver), AppPanel, add-app-store.
  features/needs-you/, features/notifications/NotificationBell (+ group.ts); features/chat/first-message (+ images) +
                         SessionList + session-groups; features/runs/ (the AtAGlance metrics strip moved here, metrics-range,
                         useRunCounts, RUN_COUNTS_POLL_MS; features/overview removed); features/run-detail/RunDetailPage (the
                         shown tab derived during render, 58-16/D37; resolve.test.tsx watchTabs MutationObserver, L-138).
  features/settings/     tree.ts (resolveSettingsPage), SettingsPanel, SettingsHeader, components/manager/ResourceManager,
                         components/SecretField, components/QaSharesDevHostWarning (58-14), hooks.ts useDevMcpMismatch;
                         features/system/UpdateCheck + hooks (UPDATE_POLL_MS); the tabs/CatalogSection tab bar removed.
  features/workbench (Boards, BOARDS_POLL_MS), features/library/source.ts, features/memory (MemoryList/Workspace on Page bleed).
genesis-fleet/genesis_fleet/manager.py  _env passes GENESIS_INSTANCE_NAME to each instance (58-15; the remote default branch is main).
genesis-hub-site/     58-13 ports the Phase 58 design (rail, context panel, palette, colour themes) onto Hub data: site/
                      assets/js/{theme,core,shell,pages-home,pages-app,pages-board,main}.js, tools/smoke.cjs (BUILT, not
                      released). Its own docs are the home: genesis-hub-site/docs/ (porting-genesis-ui.md, component-map.md).
```

**Phase 60 — Chat reliability and experience: server-task turns over one WebSocket, KiroCrew's chat functions (genesis v0.87.0; m0034, DB v34; ADR-100/101):**
```
genesis/genesis/
  chat/wire.py           the Phase 60 chat contract (Pydantic): every HTTP body + socket frame; SERVER_FRAME_MODELS →
                         CHAT_FRAME_TYPES, SOCKET_FRAME_TYPES, CHAT_CLIENT_FRAME_TYPES; VALUE_SETS (every Literal by name);
                         CHAT_ERROR_STATUS; ID_PATTERNS + check_id (L-128); CLOSE_CODES + limits (TURN_LIMIT_MIN/MAX/DEFAULT_S
                         300/86,400/14,400, PERMISSION_WAIT_DEFAULT_S 600, DIFF_* 60-14); parse_frame, dump (the one
                         serializer), error_body; MessageMeta's validator = the one meta reader; RunNotificationRow,
                         ToolLine.segment, ChangeDiff (too_large, hunks), SubagentRecord, SessionSnapshot.
  chat/turns.py          TurnRunner (a turn is a server task holding the session lock): _absorb, segments cut + stored at each
                         cut, _store (end computed once, reply + marker in one tx) → _announce; outcomes end_turn/stopped/
                         limit/error/interrupted; CHAT_TOOL_STALL_S 720, CHAT_SILENT_S 600, CHAT_COMPACTION_FAILED_S 60,
                         CANCEL_ACK_WAIT_S 10, FORCE_STOP_WAIT_S 15; an unconfirmed end drops the client (60-14 B2); _usage
                         (the model, m1); _new_line/_update_line (titles, segment); sub-agent split (_subagent_*); _fold.
  chat/hub.py            ChatHub: one feed per watched session (ChatManager.subscribe_frames → FrameSubscription), hold behind
                         the snapshot + release floor, status every 5 s, backpressure over queue + held + transport buffer
                         (4408; 1009/1011/1012), per-watch limits, shielded cleanup that never touches a turn (L-118).
  api/chat_ws.py         GET /api/chat/ws: refusal(scope) (exact loopback Origin + Host on the bound port, 403 + one WARNING
                         before accept), dev_origin (GENESIS_DEV_WEB_ORIGIN), allowed_origins/hosts, find_transport.
  chat/tool_titles.py    title_for(tool, arguments, raw, root, resolve_object, resolve_app) → (title, target); ARGS (129 tools
                         from the 60-02 table), kb_resolver (UUID by KB name only when confirmed, L-095), kb_app_resolver.
  chat/files.py          tool payloads (tools/<id>.json, 1 MiB output cap), TurnFiles (sha256 manifests, L-130; content-addressed
                         blobs/), visible_text (HTML without markup or data-cid), read_change, line_hunks + with_server_diff
                         (difflib over 400,000 chars, 2 s / 5 MB bounds), list_files (@), copy_session_dir.
  chat/reruns.py         plan_prime (kiro_session_id cleared before any await), apply_prime / fork_kiro (session/fork, then
                         session/load in a new process), rewind, edit_plan, regenerate_plan, switch_version, fork_session,
                         auto_title, search.  chat/notices.py ChatTurnNotifier (only when no socket watches), chat_link,
                         unread_sessions.
  chat/subagents.py      SubagentRun, new_child_id (s-<12 hex>), end_status, records at <state>/chat-sessions/<id>/subagents/
                         (Settings.chat_sessions_dir), session_dir (one plain segment), delete_session_dir (ADR-101).
  chat/manager.py        start_turn, continue_turn, cancel(force), the queue (queue_add/edit/reorder/delete, _dispatch_queue),
                         turn limits, recover_interrupted (startup, run-owner lock), publish/session_seq/snapshot/_wire_message,
                         subagent, add_turn_end_listener, chat_kiro_env; stream_turn and the SSE paths removed (60-09).
  chat/store.py          ChatTurnStore (finish = CAS, BEGIN IMMEDIATE), ChatQueueStore, visible()/VISIBLE_SQL, page, search,
                         versions (archive/show_version), hide_from, copy_rows.  chat/mode_profile.py SESSION_ACTIONS,
                         session_actions, allows, subagent_target(_id), _withheld, subagent_hint.
  config/chat_settings.py  /config/chat: {turn_limit_secs, permission_wait_secs} in <state>/chat.json (atomic, clamped).
  runtime/settings.py    chat_turn_timeout removed; warn_retired_env (GENESIS_CHAT_TURN_TIMEOUT warns once); chat_sessions_dir.
  db/migrations/m0034_chat_turns.py  DB v34: chat_turns, chat_turn_segments, chat_queue, chat_message_versions, session title
                         source + pinned + turn limit, chat_messages.kiro_message_id.
  api/chat.py            _register_phase60_turn_routes, _register_phase60_action_routes, ChatSessionNotFound +
                         install_chat_errors, the session list marks (running, outcome, unread), _quote_refusal.
  runtime/notifications.py NotificationStore.list(source=); api/notifications.py GET /notifications?source= (L-139).
genesis/packages/kiro-agent-sdk/src/kiro_agent_sdk/
  timeouts/session/client  TRANSPORT_MARGIN_S 60, TurnWatch compaction-failed check, SessionStatus kinds (user_message_id_
                         assigned, turn_start/turn_end, summarization_*, pending_interaction), stop-reason codes, cancel_grace,
                         ResultMessage.answered/stop_details/user_message_id; fork_session + Session._foreign.
  agent_spec.py          SubagentTarget, TrustPolicy.subagent_tool/subagent_targets/wider_parts, subagent_rules, project_agents.
  updates.py             SubagentFrame / subagent_frame (agentSubtaskId split).  tool_ids.json `subagent`.
genesis/web/src/features/chat/
  live/                  the socket client + transcript engine: socket.ts (ChatSocket: backoff, 4408/1006, silence watchdog),
                         reduce.ts (SessionView: snapshot + replay floor, settling, dispatched), store.ts (chatLive(): re-reads,
                         batching, send), hooks.ts (useChatLive, useLiveTurn), Transcript.tsx (@tanstack/react-virtual, pill,
                         minimap, one polite live region), follow.ts (followThroughResize, 60-14 B1), rows, parts, smooth, announce.
  render/                one ReplyModel (model.ts) drawn by Reply.tsx for live, snapshot and stored replies: ToolLine,
                         ThinkingBlock, TurnEndCard + endText, continue, FileChips/FileDiff/diff (jsdiff; server hunks), SubagentCard,
                         ChatSidePanel + panel, TurnFooter, WorkingStrip, ChatMarkdown/markdown/liveTail, highlight + hljs (lazy).
  compose/               store (quote, Steer|Queue, model picker), quote/QuoteCard/SelectionToolbar, jump (?m=), MessageActions +
                         reruns, UserMessage, QueueCards/queue (@dnd-kit), StopControl (Force stop at 5 s), input, limits/TurnLimit,
                         ChatMenu.  messages.tsx (UserBubble, SystemNudge, CrDivider, McpNoticeCard).
  (also) lib/api/chat.ts chatWireApi (+ socketUrl in lib/api/client.ts); lib/api/sse.ts (Run Detail only); types/chat.ts Phase 60
                         section (parseChatFrame, CHAT_VALUE_SETS); settings/components/ChatTurnSettings.tsx; notifications/
                         chat-notices.ts + ChatNoticeToasts.tsx; test/chat-live.ts, test/chat-server.ts; fixtures chat/{frames,
                         client,shapes}/ + contract.json.
genesis/scripts/       spikes/60-02/ (probes on kiro-cli 2.37.1; Case.product still builds the single agent), spikes/60-08/
                       (todo_list FAIL), probes/chat_ws_smoke.py (CI clean-install), probes/phase60-09-transcript.mjs,
                       phase60-10-rendering.mjs, phase60-11-composer.mjs.
Removed: POST …/messages as SSE and …/messages/stream, GET …/notifications/stream, legacy_events, stream_turn, useChatTurn,
useSession, useSessionNotifications, useResolveStream, AssistantBlock/LiveAssistant, stoppedUserSeqs.
```
