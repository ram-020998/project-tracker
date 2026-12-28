# Review 60-12 — base 892cccb4, candidate f613051e (genesis-review, 2026-12-28)

What this change does: Phase 60 turns every chat turn into a server task that no viewer can cancel. Its output goes
over one Origin/Host-checked WebSocket, with progress-check limits, a 4 h backstop and stored end cards. The phase also
rebuilds the chat web on a snapshot-plus-live store with a virtualized transcript, and adds KiroCrew's chat functions:
tool lines, file diffs, sub-agents, quotes, the queue, reruns, sessions and notifications. This is the phase-level
code review plus the live acceptance on a separate acceptance instance (D16).

**Verdict: NEEDS_CHANGES.** There are four blockers. The thread stops following the conversation after you send a
message (B1). Force stop cannot be reached when Kiro never answers a cancel (B2). The candidate's CI pipeline is red
(B3). A real stage document's diff is never compared line by line (B4). Live acceptance passed every other row that
ran. The fixes go to 60-14 (genesis-spec), then a scoped re-review and re-acceptance of A5, A7, A18, A19, A20 and the
follow checks.

- Candidate: genesis `f613051e` (master, local, 39 commits on `892cccb4`; tree clean). The per-sub-spec bases are the
  ones §1 names. Commits `4138c7f7` and `0f60ded1` are the other session's test-isolation fixes.
- The pre-release CI run (L-112): the user pushed `f613051e` to `release/v0.87.0-candidate`. The shell guard refuses
  `git push` to genesis-review and to a genesis-release sub-agent started from this session. That run is pipeline
  **#7983397**. The branch is still on origin, for 60-13 to reuse or delete.

## Checklist (`genesis-ctx check --since 892cccb4 --repo genesis`, 492 files)

### ADRs
- [N/A] ADR-001 — no LangGraph graph or node changed (`git diff 892cccb4 --stat -- packages/genesis-core` is empty); chat turns are not graph control flow.
- [OK] ADR-002 — turns still go through `kiro-agent-sdk` over ACP, with MCP injected per session (`chat/mcp.py` `build_chat_mcp`, unchanged); sub-agent targets are projections (`mode_profile.subagent_target`).
- [OK] ADR-003 — local app; nothing new is remote (the socket is loopback only).
- [OK] ADR-004 — MCP is injected per session; a target carries the parent's MCP reads minus `_withheld`.
- [N/A] ADR-005 — the registry is not changed.
- [N/A] ADR-007 — no roles or bundles touched.
- [N/A] ADR-008 — no change to the app/UI bundling model.
- [N/A] ADR-009 — no run HITL path changed; the copilot confirm cards are unchanged (A8a(3)).
- [OK] ADR-010 — tool payloads and file copies live on disk under `chat_sessions_dir/<id>` (`chat/files.py`). `meta` holds ids only, and `output_ref` stays null.
- [N/A] ADR-011 — no agent node added (genesis-workflows `validate_library` 19 passed).
- [OK] ADR-012 — the app still never imports workflow Python; chat turns run in the app as before.
- [N/A] ADR-013 — no config UI concepts imported.
- [N/A] ADR-018 — no node hand-off changed.
- [OK] ADR-019 — `CORE_MAJOR` is unchanged (genesis-core untouched).
- [OK] ADR-020 — no global Kiro config is touched; targets go in the `customAgents` batch under the Genesis-owned `KIRO_HOME`.
- [N/A] ADR-021 — no workflow gate changed.
- [N/A] ADR-022 — run artifacts are unchanged; the chat session folder is under the state dir, outside the agent sandbox (`settings.chat_sessions_dir`).
- [OK] ADR-023 — the socket is a route on the same FastAPI app (`api/chat_ws.py` `register_chat_ws`).
- [OK] ADR-024 — async; the blocking folder scans run in threads (`turns.py:327` `asyncio.to_thread(self.files.begin)`).
- [OK] ADR-025 — a chat fork is a new session and the original is untouched (A10a(3): `original_unchanged: true`).
- [OK] ADR-026 — the socket's Origin/Host corpus ran on the installed uvicorn 0.58.0: 16 negative cases refused before accept (15 with 403, plus a doubled `Origin` refused 400 by websockets) and 5 positive cases accepted with 101 (`/tmp/genesis-review/60-12/ws_corpus_8770.txt`).
- [OK] ADR-027 — the three new web dependencies are pinned exactly (`@tanstack/react-virtual` 3.15.4, `highlight.js` 11.12.0, `diff` 9.0.0, per D7); colours use tokens.
- [OK] ADR-028 — the socket is `/api/chat/ws`, and its URL is built once (`lib/api/client.ts` `socketUrl`).
- [OK] ADR-029 — trust is the node's tools ∩ allowlist; a target must be ⊆ its parent (`TrustPolicy.wider_parts`). The chat's Dev MCP allowlist has 73 tools and none exports.
- [OK] ADR-030 — still SQLite; m0034.
- [OK] ADR-031 — the chat stays read-only. Live: a stage chat's edit to a path outside its sandbox was refused ("filesystem write outside the permitted directory was refused", A1 attempt 2). Copilot's target has no `@genesis-control` tool.
- [OK] ADR-032 — credits are metered; a sub-agent record has `credits: null` and `provenance: "unavailable"` (all A8 records); fork copies carry no usage. (The model is missing from the footer, m1, but that is not ADR-032.)
- [OK] ADR-033 — the copilot child got no confirm card (A8a(3), 0 cards); acking a notice never answers a gate.
- [OK] ADR-034 — writes stay in the sandbox (the ADR-031 evidence above).
- [N/A] ADR-035 — chat images are not run inputs.
- [N/A] ADR-036 — the KB source is unchanged.
- [OK] ADR-037 — code is still read live (A0: `get_object_code` → Dev MCP); the KB stores no SAIL.
- [N/A] ADR-038 — managed MCP installs unchanged.
- [N/A] ADR-040 — gws unchanged.
- [N/A] ADR-041 — documents unchanged.
- [OK] ADR-042 — stage chats still author HTML; the diff shows visible text only.
- [N/A] ADR-043 — Lavish unchanged.
- [N/A] ADR-044 — superseded.
- [OK] ADR-045 — `/clear` and `/compact` run as runner turns (60-05 decision 3); model and commands unchanged.
- [OK] ADR-046 — the install path is unchanged. The acceptance venv was a non-editable `install-packages.sh` (genesis 0.86.1, origin `file://…/src`), and CI clean-install passed.
- [N/A] ADR-047 — schedules unchanged.
- [OK] ADR-048 — Dev MCP credentials came from the dev-tagged env (A0 on the userb copy).
- [OK] ADR-049 — every chat URL is kept (`/chat/:id`, the stage pages, `/runs/:id/resolve`).
- [N/A] ADR-050 — no lifecycle transition added.
- [N/A] ADR-051 — the workflow agent path is untouched.
- [N/A] ADR-052 — no document provider change.
- [OK] ADR-053 — memory distillation skips hidden rows and fork copies (`memory/chat_read.py`).
- [N/A] ADR-054 — `memory.db` is untouched.
- [OK] ADR-055 — tokens only (the guards in ADR-093 and ADR-097 are green).
- [N/A] ADR-056 — stage containers unchanged.
- [N/A] ADR-057 — the UX stage workflow is untouched.
- [N/A] ADR-058 — the TD stage workflow is untouched.
- [N/A] ADR-059 — the breakdown workflow is untouched.
- [N/A] ADR-060 — finalize is untouched.
- [N/A] ADR-061 — boards untouched.
- [N/A] ADR-062 — superseded.
- [N/A] ADR-063 — collaboration is untouched (the acceptance copies ran with it off).
- [N/A] ADR-064 — the Hub contract is untouched.
- [N/A] ADR-065 — both gates are unchanged.
- [N/A] ADR-066 — run capture unchanged.
- [N/A] ADR-067 — healing unchanged.
- [N/A] ADR-068 — no design-object write.
- [N/A] ADR-069 — workflow skills unchanged; the chat target reuses the parent's `skill_dirs` (A8a(1) listed the three managed skills).
- [N/A] ADR-070 — the wiki is untouched.
- [OK] ADR-071 — the story design chat stays on the canonical story page (`StoryDesignWorkspace.tsx`, only the ⋯ menu was added).
- [N/A] ADR-072 — ids unchanged.
- [OK] ADR-073 — chat has no package tool (no export, package, deploy or import tool in the allowlist).
- [N/A] ADR-074 — KB sync unchanged.
- [OK] ADR-075 — a change diff never shows `data-cid`. Live: `has data-cid: false` (A7), and the before/after texts of change `f-1c9f3b323395` carry no `<div` or `data-cid`.
- [OK] ADR-076 — the CR flow is unchanged (`ChangeRequestFlow.test.tsx` passes).
- [OK] ADR-077 — this review loaded the pack and fetched the lesson texts with `genesis-ctx`.
- [N/A] ADR-078 — Test Design untouched.
- [N/A] ADR-079 — case links untouched.
- [OK] ADR-080 — one repo; versions stay 0.86.1 until 60-13; the libraries have no internal dependency entry.
- [N/A] ADR-081 — test workspaces untouched.
- [N/A] ADR-082 — no test execution.
- [N/A] ADR-083 — browser agents untouched.
- [N/A] ADR-084 — the board lanes are untouched.
- [OK] ADR-085 — the reports origin is unchanged (it ran on :8870/:8871).
- [OK] ADR-086 — v3 only. Every fork's first turn is `meta.rerun.via: "fork"` after activation per session (A10a, all five), and skills come only from Genesis.
- [N/A] ADR-087 — schedules untouched.
- [N/A] ADR-088 — the run brief is untouched.
- [OK] ADR-089 — Resolve only proposes; the person confirms or dismisses (A12: `resolve.proposal` frame, then Dismiss → `dismissed`). `propose_action` is withheld from the target.
- [N/A] ADR-090 — the Run Detail graph is untouched (`run_routes.py` gained only a 404 code).
- [N/A] ADR-091 — system items untouched.
- [N/A] ADR-092 — the Hub site is untouched.
- [OK] ADR-093 — the ESLint guard is green and `git diff 892cccb4 -- web/eslint.config.js web/src/test/page-guard*` is empty (no allow-list entry). Lint shows 0 errors and the same 20 warnings, none in a Phase 60 file.
- [N/A] ADR-094 — no workflow skill declaration changed.
- [N/A] ADR-095 — flow model untouched.
- [N/A] ADR-096 — regression untouched.
- [OK] ADR-097 — the page guard is green (vitest), and A13 rendered 36 combinations of widths, modes and themes.
- [OK] ADR-098 — the rail Chat dot works (A11), and the URLs are kept.
- [N/A] ADR-099 — QA-on-Dev untouched.

### Lessons
- [OK] L-001 — no MCP env shape changed.
- [N/A] L-002 — `kiro_node` untouched.
- [N/A] L-003 — the run SSE is unchanged; chat no longer uses SSE.
- [OK] L-004 — every new store is SQLite (m0034) or a program-written JSON on disk.
- [N/A] L-005 — run event kinds unchanged; chat frames are a separate list.
- [N/A] L-006 — topology untouched.
- [N/A] L-007 — the run transcript fold is untouched.
- [N/A] L-008 — run errors untouched.
- [N/A] L-009 — no LangGraph change.
- [OK] L-010 — all routes are under `/api`.
- [OK] L-011 — golden fixtures and `phase60-contract.test.ts` compare both ways (vitest green).
- [N/A] L-012 — MCP settings untouched.
- [N/A] L-013 — no `workflow.yaml` change.
- [OK] L-014 — jest-axe runs on the new parts (vitest green).
- [OK] L-015 — highlight.js is its own lazy chunk (60-10; the build output lists the `hljs-*` chunk).
- [OK] L-016 — credits are real (see ADR-032).
- [OK] L-017 — trust is fail-closed; a target must be ⊆ its parent.
- [OK] L-018 — Run Detail's `readSse` moved to `lib/api/sse.ts` with its CRLF tests (`sse.test.ts`).
- [OK] L-019 — `chat.json` is written atomically under the copilot `_path_lock`.
- [N/A] L-020 — no recursion limit change.
- [OK] L-021 — tool payloads are stored by reference; a read is capped at 1 MiB.
- [N/A] L-022 — no workflow `graph.py`.
- [OK] L-023 — tool titles tolerate unknown arguments (`_FALLBACK_NAMES`); live: a UUID passed as `app_name` did not break a title (m2 is display only).
- [OK] L-024 — skills still load from the filesystem.
- [OK] L-025 — ruff 0.15.20 pinned; clean.
- [N/A] L-026 — no LangGraph node writes.
- [OK] L-027 — ruff is pinned in every CI job (`.gitlab-ci.yml`).
- [N/A] L-028 — introspection untouched.
- [N/A] L-029 — managed launch untouched.
- [OK] L-030 — the candidate changes `web/**`, and CI `frontend` ran and passed.
- [N/A] L-031 — no deployment REST.
- [N/A] L-033 — no new workflow.
- [N/A] L-034 — run graph untouched.
- [OK] L-039 — the session list rows carry the same marks as the session read (`running`, `outcome`, `unread`, `pinned`; 60-11 decision 1).
- [N/A] L-040 — documents untouched.
- [OK] L-041 — stage chats keep cwd = sandbox and their fs tools trusted (A1: 64 and 89 tool calls including edits).
- [OK] L-042 — stage context is still files in the working folder.
- [N/A] L-043 — SDK embedding untouched.
- [OK] L-044 — the engine surface was probed on the installed CLI (60-02, 60-08 spikes).
- [OK] L-045 — the read-only posture is kept with the human confirm.
- [OK] L-046 — slash commands go through the runner's prompt path (60-05 decision 3).
- [N/A] L-047 — the MD export is untouched.
- [OK] L-048 — the SPA ships as package data (CI clean-install served `/`; the acceptance install served the SPA).
- [N/A] L-049 — no bundle env.
- [N/A] L-050 — no sync.
- [N/A] L-051 — shipping model untouched.
- [N/A] L-053 — no workflow credentials.
- [N/A] L-054 — no gws.
- [N/A] L-055 — documents untouched.
- [N/A] L-056 — a release-time check (60-13).
- [N/A] L-057 — a release-time check (60-13).
- [OK] L-058 — every turn end calls the turn-end listener once, and a watch reconciles the supervisor (`app.py` `on_watch`).
- [N/A] L-059 — run graph untouched.
- [N/A] L-060 — run node status untouched.
- [OK] L-061 — before the copy, demo-v1 had no running run or chat turn (only `r-e3e9ab204d5f` paused at an escalation gate, with no worker; 0 running `chat_turns`). The acceptance instance was restarted only with no chat turn running (`restart-a.sh` refuses otherwise).
- [N/A] L-062 — finalizers untouched.
- [N/A] L-063 — stages untouched.
- [N/A] L-064 — workflow turn timeouts unchanged (D2 chat only).
- [N/A] L-065 — run terminal paths untouched.
- [N/A] L-066 — the run graph is untouched.
- [N/A] L-067 — ELK untouched.
- [N/A] L-068 — SPA cache headers untouched.
- [OK] L-069 — no `<Button asChild>` in the new code (60-11 decision list; lint clean).
- [N/A] L-070 — no Appian URL secret.
- [N/A] L-071 — no Hub.
- [N/A] L-072 — no pull mirror.
- [N/A] L-073 — stage HTML resolution untouched.
- [N/A] L-074 — boards untouched.
- [N/A] L-075 — no verify loop.
- [N/A] L-076 — no fan-out.
- [OK] L-081 — `GENESIS_CHAT_TURN_TIMEOUT` only warns (`runtime/settings.py:43-48`); the new settings home has its own file (`chat.json`).
- [N/A] L-082 — no pull.
- [OK] L-083 — fixtures use real shapes (60-04; `session-list.json` recorded by its producer).
- [N/A] L-084 — no Hub.
- [N/A] L-085 — no publish hook.
- [N/A] L-086 — clause ids untouched.
- [N/A] L-087 — no doc migration.
- [OK] L-088 — the socket check has a bypass corpus and a positive corpus, run against a real installed uvicorn (above); the dev origin is accepted only with `GENESIS_DEV_WEB_ORIGIN` (unset → 403, `http://localhost:5173` → 101, `*` → 403 with a warning; `/tmp/genesis-review/60-12/dev-origin.txt`).
- [OK] L-089 — every bundle commit was checked. A fresh `npm run build` in the clean acceptance worktree at `f613051e` left `git status` empty (apart from my `node_modules` link). `git show --stat 605f8ddb -- web/static` shows 86 files, and `605f8ddb..f613051e` touches only two web test files.
- [VIOLATION] L-090 — the probes measured geometry, but 60-09's follow probe was not re-run after 60-10/60-11 restyled the rows (60-09 As built "For 60-12" asked for it). It now fails at the candidate (B1).
- [OK] L-091 — every check-then-write takes `BEGIN IMMEDIATE` first (`chat/store.py` `ChatQueueStore`, `ChatTurnStore.finish`).
- [N/A] L-092 — no workflow tests.
- [OK] L-093 — the store comes before the announce: `turns.py` `_store` (reply row and marker in one transaction) runs before `_announce`. Live: every `turn.ended` had a stored row (A3 `interrupted` stored before the card, A4 `limit`).
- [OK] L-094 — 60-09's §0 consumers are all reachable live: copilot cards (A8a(3)), the CR banner (tests), Resolve proposals (A12), `SessionOutputs` (A1 screenshots), steer and queue (A9).
- [OK] L-095 — a UUID shows by its KB name only when the KB confirms it. Live: "Get record type AS_GSS_TMG_Task_Review_SYNCEDRECORD" has `ref` = the UUID (A6), and "Get interface AS_GSS_TMG_CPS_viewRecordTasks" came from a UUID argument (A0).
- [OK] L-096 — no route-order conflict among the new chat routes (behaviour: every route answered as specified in A0–A20).
- [OK] L-097 — restart recovery runs under the run-owner lock (`manager.py:1441`). Live: SIGKILL, restart, the turn stored `interrupted`, Resume continued (A3 kill).
- [OK] L-098 — CI clean-install with the websockets smoke passed. The acceptance venv's non-editable install has uvicorn 0.58.0 (≥ 0.52.1) and websockets 17.4.
- [N/A] L-099 — no version-keyed behaviour.
- [OK] L-100 — no CI-variables call; only `glab ci get/list/trace`.
- [OK] L-101 — no bare `npx` (the drivers run `node` from the checkouts).
- [N/A] L-102 — m0034 rebuilds no table.
- [N/A] L-103 — no derived index without a key.
- [OK] L-104 — Force stop closes the recorded process group (`turns.py` `_kill` → `client.close()`). B2 is about the stop path, not reaping.
- [N/A] L-105 — no Playwright report.
- [N/A] L-106 — no gate prompt.
- [OK] L-107 — every turn reached a terminal state on every path seen live (end_turn, limit, stopped, error, interrupted, process_died).
- [OK] L-108 — the terminal write is a compare-and-set (`ChatTurnStore.finish` on `state = 'running'`).
- [OK] L-109 — one home each: titles only in `tool_titles.py` (no `rawInput` reader in `web/src/features/chat`), actions only from `mode_profile.py`, frame types parity both ways.
- [OK] L-110 — every row below is marked by what ran; rows not run say Not run.
- [OK] L-111 — this is the live pass; open rows are listed.
- [VIOLATION] L-112 — the one CI run of the candidate is red (B3).
- [OK] L-113 — activation is per session: no fork was ever prompted on `vibe` (every `rerun.via` is `fork`, with `error: null`).
- [OK] L-114 — MCP titles read `rawInput.arguments` ("Get object code AS_GSS_TMG_CPS_viewRecordTasks").
- [N/A] L-115 — no SKILL.md change.
- [OK] L-116 — trust was tested on the real registry (the 73-tool allowlist; Dev MCP calls ran with no prompt).
- [OK] L-117 — the product's own shapes were probed (60-02, 60-08), and the live sub-agent cases used the real projection with a negative control (A8a(4) denied by the rule).
- [OK] L-118 — the hub's cleanup is shielded (`hub.py` `serve` `CancelScope(shield=True)`, tested).
- [N/A] L-119 — no npm tarball fetch.
- [OK] L-120 — a send answers a receipt, and the turn is followed to `turn.ended`.
- [N/A] L-121 — no run side operation.
- [OK] L-122 — `CHAT_FRAME_TYPES` equals the web union both ways (`phase60-contract.test.ts`); live socket frame types all parsed.
- [OK] L-123 — the opacity-modifier borders were replaced (60-10).
- [OK] L-124 — the queue's claimed state and the turn markers live on durable rows.
- [OK] L-125 — `genesis.db` and `memory.db` were copied by SQLite online backup from a read-only source; `integrity_check` ok and 0 foreign-key rows on all four copies.
- [OK] L-126 — engine shapes were spiked first (60-02).
- [N/A] L-127 — run fork untouched.
- [OK] L-128 — every id is checked before it joins a path: `wire.check_id` (tool, change, child ids), `subagents.session_dir` (one plain segment), `files._resolve_inside` and `list_files` (resolve inside the folder).
- [OK] L-129 — no personal path, secret or memory text in the phase diff (scan of `git diff 892cccb4 -- . ':!web/static'`); fixtures are synthetic. Live evidence stays in `/tmp` and is not committed (see Evidence).
- [OK] L-130 — files are keyed on sha256 (`files.scan`).
- [OK] L-131 — the read-only claims hold by mechanism (target projection, sandbox root; the live refusal above).
- [N/A] L-132 — no protected write path.
- [N/A] L-133 — no cached status route.
- [N/A] L-134 — no shell guard.
- [VIOLATION] L-135 — two pytest tests wait a fixed number of loop turns around a thread hop: they pass locally and fail under CI load (B3), the same failure L-135 records for a browser wait.
- [OK] L-136 — the post-SHIP fix `f613051e` was reviewed (60-11 round 3).
- [OK] L-137 — the session list is re-read on `turn.started` / `turn.ended` / `session.changed` (60-11 m4; live list marks moved in A9).
- [OK] L-138 — the swap is tested under a MutationObserver (60-09/60-10).
- [OK] L-139 — the notification source filter is in SQL (60-11 M2).
- [N/A] L-140 — no CLI writes `chat.json`.

### Gates (run on a clean tree at `f613051e`)
- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` → **3520 passed, 5 skipped, 1 failed** in 23 min 27 s. The failure is `test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`, the known `/live` load flake. That file alone gave 37 passed, then 36 passed and 1 failed, then 37 passed; `/live` code is untouched by the phase. **CI (Linux) is red, see B3.**
- [OK] `cd genesis && .venv/bin/ruff check genesis` → clean (ruff 0.15.20).
- [OK] `cd genesis/packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q` → **454 passed**; `ruff check src tests` → clean.
- [OK] `cd genesis/web && npm run lint && npm run typecheck && npm test` → lint 0 errors (20 old warnings, none in a Phase 60 file), typecheck clean, vitest **148 files, 2232 passed**.
- [OK] `npm run build` in the clean acceptance worktree, then `git status` empty and `git show --stat 605f8ddb -- web/static` (86 files) — the committed bundle is fresh.
- [OK] `cd genesis-workflows && ../genesis/.venv/bin/python -m pytest -q workflows --ignore=workflows/_fixtures` → **762 passed**; `ci/validate_library.py` → 19 workflows validated (genesis-workflows `4ce508c`, unchanged, run against the candidate).
- [N/A] playwright-appian gates — that repo is unchanged by the phase (only the genesis-side probes use its Playwright).
- [VIOLATION] CI pipeline **#7983397** (`release/v0.87.0-candidate` at `f613051e`):
  - passed: `clean-install` (including the 3b websockets smoke), `frontend`, `genesis-core`, `kiro-agent-sdk`, `genesis-appian-parser`;
  - **failed:** `genesis` — 2 failed, 3369 passed, 155 skipped, 44 min (B3).

## §1.4 hardening checks
- **WebSocket security:** **OK.** Corpus 21/21 on the real installed uvicorn; the dev origin only with the variable (above).
- **No viewer cancels a turn:** **OK.**
  - Every `client.cancel()` caller is the Stop route (`api/chat.py:342` → `manager.cancel`), the shutdown/delete path (`manager.py:718` `runner.task.cancel()` → `_stop_engine`) or a Genesis fault.
  - The hub's `task.cancel()` calls end its own reader, writer and feed tasks only (`hub.py:198,365`).
  - The web calls `/cancel` only from Stop (`live/hooks.ts:143`, `ResolveTab.tsx:582`); there is no `beforeunload` or `pagehide` handler.
  - Live (A2): reload, page switch and a closed tab never stopped the turn.
- **Store before announce / peers:** **OK** (L-093, L-097 above).
- **Limits:** **OK.**
  - Chat passes `silent_timeout=CHAT_SILENT_S` (600) and `tool_stall_timeout=CHAT_TOOL_STALL_S` (720) (`manager.py:421-422`).
  - genesis-core is untouched, so workflow nodes keep the SDK defaults (`TOOL_STALL_TIMEOUT_S` 300).
  - `GENESIS_CHAT_TURN_TIMEOUT` only warns.
  - The permission wait is its own setting, clamped 60 s under the limit (`chat_settings.permission_wait_for`); it no longer equals the turn limit.
  - One SDK default changed for everyone: `TRANSPORT_MARGIN_S` went from 30 to 60. It only lengthens the transport wait after a ceiling, so it is harmless.
- **One home (L-109, L-122):** **OK** (above).
- **Sub-agents:** **OK.**
  - The negative control is refused live (A8a(4): `denied`, the engine's "deny subagent matching \"*\"").
  - Credits are counted once: one turn total, child `credits: null`.
  - ADR-101 draft items 1–7 match the code (`mode_profile.subagent_target`/`_withheld`, `agent_spec.subagent_rules`, `session.py` `_Turn.subtasks`). Item 7 held live: a 12 min 45 s child with 235 tool calls was not cut (A8a(5)).
- **Paths (L-128):** **OK** (above).
- **Every consumer kept (L-094):** **OK** (above).
- **Tokens, controls, page parts:** **OK** (ADR-093, ADR-097 above).
- **Secrets and memories:** **OK.** No `.db`, `/tmp` or image file is in the phase diff (`git diff 892cccb4 --name-only`). No personal path, host name or secret appears in the non-bundle diff.

## Findings

### Blockers

- **B1 — The thread stops following the conversation after you send a message (a regression from 60-10).**
  (`web/src/features/chat/live/Transcript.tsx` follow / `END_THRESHOLD_PX`; `render/WorkingStrip.tsx` mounted above
  the composer by `ChatThread.tsx` / `ResolveTab.tsx`.)
  - **What:** the transcript follows only while the reader is within 48 px of the end.
  - **Problem:** when you send a message while at the end, the working strip appears above the composer and the
    scroller shrinks. Then your own message and the reply land under the fold behind "Jump to latest", and the view
    stays there after the turn ends. Every send on every surface needs a manual jump.
  - **Live evidence (Chat page, `follow.mjs`):**
    - before the send: distance 11 px, client height 682 px, no pill;
    - +300 ms: distance 146 px, client height 639 px, pill shown;
    - after the end: distance 219 px, pill shown (`shots/follow-c-8ea73f3b3957-ended.png`).
    - The same happened on the Technical Design stage chat (`shots/a1-running-20s.png`, "Jump to latest · 1 new"
      right after the send).
  - **Probe evidence:** 60-09's own probe (`scripts/probes/phase60-09-transcript.mjs`) now fails "follows the growing
    reply while at the end" (worst 543 px), "no jump pill while at the end", and the soak's "still following at the
    end".
  - **Bisect, same probe, `--only follow`:**
    - `661c5feb` (end of 60-09): worst 0 px, passes;
    - `a887aa3d` (end of 60-10): worst 512 px, fails;
    - `f613051e`: worst 543 px, fails (`/tmp/genesis-review/60-12/bisect-follow.txt`).
  - **Likely mechanism:** the strip takes about 43 px out of the scroller (682 → 639 px measured at the moment the
    distance jumped). That pushes the distance past the 48 px threshold, so the at-end state is lost and
    `followOnAppend` stops.
  - **Fix:**
    - keep the at-end state through a resize of the scroll element: a ResizeObserver on `[data-chat-scroll]` that
      scrolls to the end if the view was at the end before;
    - or draw the strip without changing the scroller's height;
    - and always scroll to the end on your own send.
  - **Regression test:** add a check to 60-09's probe that a turn starting with the working strip stays at the end
    (and to 60-10's probe), and re-run 60-09's probe in every sub-spec that touches the transcript. jsdom cannot
    catch this (L-090).
  - **If skipped:** the main chat behaviour of D4 item 14 is broken on every send.

- **B2 — Force stop cannot be reached when Kiro never answers a cancel, and the stuck process is kept.**
  (`genesis/chat/turns.py` `CANCEL_ACK_WAIT_S` 10 s and `:487`; `web/src/features/chat/compose/StopControl.tsx:11`
  `FORCE_AFTER_MS = 10_000`.)
  - **What:** Stop sends `session/cancel`. The SDK waits the 10 s cancel grace, then the turn ends `stopped` with
    `cancel_ack: "unconfirmed"`. The web offers Force stop only after 10 s of `soft_pending`.
  - **Live test (A18/A20; `a18f.mjs`, `a18g.mjs`, `a18h.mjs`):** the session's kiro-cli tree was frozen with
    SIGSTOP mid-turn, then Stop was pressed.
    - `soft_pending` at seconds 1–9; at second 10 the turn is gone (`stopped`, `unconfirmed`, 1,467 characters of
      partial reply kept). Force stop was never visible in any per-second sample.
    - The three processes stayed stopped (`T`). Only Force stop or a fatal error drops the client (`turns.py:487`),
      so the next send ran on the frozen engine: still silent after 70 s, heading for the 600 s silence limit.
    - Stop on that turn repeated the same 10 s loop.
    - Recovery needed the process to die (I killed it), then one `process_died` error turn.
  - **Fix (smallest):** when a Stop ends with `cancel_ack: "unconfirmed"`, drop the client as Force stop does
    (`await live._drop_client()`), so the next send starts a new process with `session/load`. The alternative is to
    keep the turn in `soft_pending` until the ack or a Force stop, instead of ending it at the grace.
  - **Regression test:** a fake client whose `cancel()` never answers. After Stop, the client is closed, and the next
    send starts a new client.
  - **If skipped:** D4 item 12 (staged Stop → Force stop) never works in the one case it exists for, and a hung
    engine wedges the chat until the server restarts.

- **B3 — The candidate's CI run is red (L-112, L-135).** (`tests/test_chat_hub.py:68` `until(turns=5000)`;
  `tests/test_chat_turns.py:~133` `for _ in range(100)`.)
  - **What:** two tests wait a fixed number of `asyncio.sleep(0)` loop turns for a turn's first output.
  - **Problem:** the runner now awaits `asyncio.to_thread(self.files.begin)` before prompting (`turns.py:327`,
    added in 60-08). A thread hop takes wall-clock time, not loop turns, so the slower Linux runner never got there:
    - `test_resolves_first_turn_is_ordinary_session_frames` — "the condition never held";
    - `test_the_snapshot_partial_follows_the_live_frames` — `'' == 'part'`.
  - Pipeline #7983397, job `genesis`: 2 failed, 3369 passed (`/tmp/genesis-review/60-12/ci-genesis-trace.txt`).
  - Eleven more loop-turn waits in `tests/test_chat_*.py` have the same shape.
  - **Fix:** wait by time instead: a deadline with short sleeps in `until` and in those loops. Then give the fix one
    more CI run before the release commit.
  - **If skipped:** the release tag's pipeline goes red.

- **B4 — A real stage document's diff is never compared line by line.**
  (`web/src/features/chat/render/FileDiff.tsx:23,34` `DIFF_MAX_CHARS = 400_000`.)
  - **What:** a change is compared only when before + after are at most 400,000 characters together.
  - **Problem:** the live Technical Design edit (change `f-1c9f3b323395`) has 243,721 + 235,245 = 478,966
    characters of visible text, so the panel shows only Before/After with "It is too long to compare line by line
    here", at 1024 and 1440 px (`shots/a7-diff-1440.png`).
  - The real stage documents in this copy are 280–360 KB of HTML, so this is the normal case. D4 item 5's "before/after
    diff for a stage chat's document edits" does not show what changed on any of them.
  - **Fix:** compute the line diff where the main thread does not pay for it. Have `files.read_change` return hunks
    (stdlib `difflib`) for large texts, or diff in a Web Worker. Keep `ROWS_MAX` for drawing.
  - **Regression test:** a test with a 250K + 250K text pair that shows changed rows.
  - **If skipped:** the diff panel is useless for the documents it was built for.

### Majors
None beyond the blockers. B1's missing probe check is part of B1's fix.

### Minors

- **m1 — The reply footer never shows the model on a real turn.** (`packages/kiro-agent-sdk/src/kiro_agent_sdk/usage.py:95-108`; `render/TurnFooter.tsx:24`.)
  - **What:** `usage.model` is set only from a model-fallback frame, so `turn.ended.model` and the stored usage have
    no model on a normal turn.
  - **Live:** every reply footer read "duration · credits" with no model. A1's usage was `{credits, context_pct,
    turn_duration_ms, provenance}`.
  - **Fix:** record the model the prompt ran with (the session's model, or the client's current model) on the turn's
    usage, or on `turn.ended` in `_announce`.
  - **If skipped:** D4 item 7 ("duration, model, credits") is two-thirds built.
- **m2 — Tool titles name the app by its raw UUID.** (`genesis/chat/tool_titles.py`.)
  - **What:** when the agent passes the app UUID as `app_name`, the title reads "Search objects “X” in
    _a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416" (A1, A6).
  - **Fix:** resolve an app UUID to its `kb_applications` name, as object UUIDs already are.

### Nits

- **n1 — The 5-minute limit can't be chosen in the UI.** The turn-limit pickers start at 30 min
  (`compose/limits.ts:12` `LIMIT_PRESETS`), so D2's 5-minute minimum, which A4 uses, is reachable only through the
  API.
- **n2 — The wrong fix is offered for an unknown model.** The `model_unavailable` error card offers "Open Settings →
  Kiro", but the fix is the chat's own model picker (A5).
- **n3 — "Not done" reads as still pending.** The working strip's "(2 not done)" counts failed and denied calls
  (`WorkingStrip.tsx:42`).

### Observations outside this phase (backlog candidates, not findings)
- A `genesis serve` started right after a graceful stop failed twice with "could not open its reports port 8870 ([Errno 48] Address already in use)". The ADR-085 reports server seems not to reuse its address; this is pre-existing.
- The HTTP API answers any `Host`: `http://127.0.0.1.nip.io:8770` loaded the SPA. Only the socket checks Host; it refused that origin, so the chat stayed empty there. This is pre-existing (the ADR-026 posture) and outside D3 (6).
- The `test_run_liveness.py` `/live` reconnect tests flake under load (60-09 and 60-11 saw it too).
- An artefact of the acceptance copy: a stage chat resumed from copied state kept the source's absolute paths in its Kiro history. Its edit to `/Users/…/demo-v1/state/skill-output/…` was refused by the sandbox (ADR-031 holding). The A1 attempt that tripped it does not count toward A1.

## Live acceptance (§2)

### §2.0 The environment
- **Worktree and venv:**
  - worktree `~/.genesis-accept/60/src` at `f613051e` (`git worktree add --detach`, tree clean);
  - venv `~/.genesis-accept/60/venv` (Python 3.13.3), non-editable `scripts/install-packages.sh`: genesis,
    genesis-core, kiro-agent-sdk and the parser 0.86.1 (`direct_url` `file://…/src`), **uvicorn 0.58.0**,
    **websockets 17.4**, fastapi 0.169.1, starlette 1.11.2; the embedding model was fetched into the acceptance state.
- **demo-v1 copy (accept-60):**
  - demo-v1 had no running run or chat turn before the copy;
  - `rsync` of everything except the stores, logs and pids (`secrets.json` kept 0600 and was never printed);
  - `genesis.db` and `memory.db` by online backup from a `mode=ro` source: integrity ok, 0 foreign-key rows; counts
    equal to the source (32 sessions, 161 messages, 48 runs, 138,765 run events, 6,025 KB objects).
- **Deviation from §2.0 (4):** demo-v1 had been restarted at 19:05 IST that day from the dev `.venv` (pid 83030), and
  m0034 had already run on its real store (`schema_migrations` 34 at 13:35:47 UTC, 4 chat turns). The copy was
  therefore already v34. m0034 was recorded on the userb copy instead (next bullet). D16 assumed demo-v1 was
  untouched; reported to the user.
- **userb copy (accept-60-b, :8771 / :8871):** the first start ran **m0034 v33 → v34** (applied 14:54:16 UTC),
  integrity ok, 0 foreign-key rows; counts unchanged (162 runs, 2,030 run events, 2,790 KB objects); all new tables
  present and empty.
- **Started:** `GENESIS_INSTANCE_NAME=accept-60 genesis serve --host 127.0.0.1 --port 8770 --reports-port 8870`, and
  accept-60-b the same way.
- **Collaboration:** `GENESIS_COLLAB_ENABLED` was unset on both, so the clones never published to or pulled from the
  shared Hub.
- **Fleet:** main (:8760), userb (:8761), demo-v1 (:8762) and the dev `.venv` were not restarted or modified. Their
  stores were only read through `mode=ro`.
- **Credits:** **≈ 263 metered credits**, against the 60–120 estimate the user approved; reported to the user. The
  big ones:
  - A1 needed three tries: 49.4 (Opus, ended at 204 s) and 12.8 (Sonnet, the copied-path refusal) did not count;
    70.1 (Sonnet, 352 s) passed;
  - A8a(5): 72.9;
  - A4: 27.8;
  - everything else was Haiku, mostly under 2 credits a turn.

### Rows
| # | Result | Evidence (under `/tmp/genesis-review/60-12/`) |
|---|---|---|
| A0 | **PASS** (read tools) | Run on accept-60-b against MergeAssist Dev (it resolves; demo-v1's genesis-agentic-sdlc host had no DNS record at 20:19 IST). Socket-timed calls: `@genesis-kb/get_object_code` ×10, max 6.01 s; `@appian-dev/getInterface` ×5, max 2.47 s; `@appian-dev/getExpressionRule` ×5, max 1.56 s. All far under 720 s (`a0-tools.json`). A package export cannot run inside a chat turn (no export tool in the 73-tool allowlist, ADR-073), so it cannot stall one; **Not run** as a measurement |
| A1 | **PASS** | Feature Breakdown stage chat: a whole-document pass of **352 s** (`turn_duration_ms` 351,979), 89 tool calls, `end_turn`, reply complete (6,427 characters), `breakdown.html` changed (`a1a2-a1c.json`, `shots/a1c--*`). The first TD attempt ended normally at 204 s, under the bar |
| A2 | **PASS** | During that turn: a reload, `/runs` and back, then the tab closed for 20 s and a new tab opened. Each time the partial reply reappeared and kept growing (935 → 2,256 → 2,567 → 2,745 characters; 43 → 61 tool calls), and the turn was never cancelled (`a1c.log`) |
| A3 | **PASS** | SIGTERM mid-turn: reply stored `interrupted`; card "Genesis restarted while this turn was running… Resume asks Kiro to carry on"; Resume → a `continue` row, then `end_turn` (10,001 characters). SIGKILL mid-turn: startup recovery stored `interrupted`; Resume → `end_turn` (9,052 characters) (`a3-*.json`, `shots/a3-*`) |
| A4 | **PASS** | Session limit 300 s (set via API, n1). Card "This turn hit the 5-minute limit and was stopped… A tool that was already running may still complete its work", with Continue and Change turn time limit (opens the picker). Continue started a `continue` turn. Log line `WARNING genesis.chat.turns: chat turn t-60e9b7971428 … hit backstop after 305 s (limit 300 s, scope session)`. Settings → Kiro "Chat turn limit" 4 h → 2 h → `/config/chat` 7200 → shown "2 h" after reload → restored 14400 (`a4.json`, `shots/a4-*`) |
| A5 | **FAIL** (Force stop) | Stop: `stopped`, `cancel_ack: confirmed`. Error end (unknown model): card "The turn ended with an error.", the detail and `model_unavailable`, no Continue (n2). Force stop after a stuck cancel: **never offered (B2)** |
| A6 | **PASS** | Titles name the file or object: "Read technical-design.html", "Get record type AS_GSS_TMG_Task_Review_SYNCEDRECORD" (UUID confirmed by the KB), "Get interface AS_GSS_TMG_CPS_viewRecordTasks" (Dev MCP). Groups fold ("16 tool calls ✓16"). Input/Output loads in the panel (Formatted/Raw). App-scope titles show a UUID (m2) |
| A7 | **FAIL** (diff) | Thinking with its live tail and file chips ("technical-design.html edited") pass. The HTML diff has no markup and no `data-cid`, but is never compared line by line on a real stage document (**B4**). "No change" and `too_large` were not produced live (**Not run**) |
| A8 | **PASS** | Spec, read-only and copilot chats. The card shows input, thinking, output and tool calls; no per-sub-agent credit figure (`credits: null`, `unavailable`). The child's 66 KB of text stayed out of the parent's 922-character reply (A8a(5)). The refused target shows the engine's reason (`shots/a8-deny-ended.png`) |
| A8a | **PASS** (1)–(5) | (1) the spec-mode child listed `appian, appian-object-generation, genesis-test-authoring`. (2) After a restart, the reopened spec chat's child ran (`REOPENED`). (3) The copilot child ran `list_runs` with 0 confirm cards. (4) `general-task-execution` was denied by the rule. (5) A child of 12 min 45 s with 235 tool calls ended `done`, not cut at 720 s (`a8-*.json`) |
| A9 | **PASS** | Selection quote (toolbar Quote, author `agent`, excerpt kept) and a whole-message quote. Copy as Markdown and as rich text (`text/html` + `text/plain` on the clipboard). Two messages queued mid-turn, reordered (TWO first), both sent after the turn in the new order. Not observed: the quote card's jump-and-flash (the click target was not found) (`a9*.json`, `shots/a9*`) |
| A10 | **PASS** | Chat page `actions` all true. TD stage chat: rewind, fork, edit and regenerate answer `409 not_in_mode`, and the UI offers only Copy. Resolve `actions` all false |
| A10a | **PASS** (1)–(6) | (1) Control "AMBER-41, COBALT-77"; after a rewind "AMBER-41" (`via: fork`). (2) Regenerate twice → 3 versions; switch to v0; rewind → "AMBER-41" (`via: fork`). (3) Fork; original rows unchanged. (4) See A10 and A7. (5) A bell notice with the chat's title per unwatched end. (6) A fork of a fork knew "AMBER-41, TEAL-3" (`via: fork`). A forced fork or load failure: **Not run** (tests only) (`a10a.json`) |
| A11 | **PASS** | Search ("AMBER-41" → 13 hits); pin (pinned first); a stage chat cannot be pinned (409); auto-title of a "New chat". A toast "Chat finished · PRB A11 toast: the agent replied · Open" within 3 s while in another chat, and on return to a hidden tab. Bell links `/chat/<id>` and `/applications/…/features/1/spec` open. Resolve link: **Not run** (no unwatched Resolve end) |
| A12 | **PARTIAL** | A Resolve turn on the real escalation `r-e3e9ab204d5f` streamed over the socket (`turn.started`, `agent.*`, `resolve.proposal`, `turn.ended`); Confirm and Dismiss shown; Dismiss → `dismissed`; Confirm not clicked. **Not run:** the Genesis-authored first turn (that escalation already had its first turn, and the re-escalation posts a note) |
| A13 | **PASS** | 36 renders: Chat page and TD stage chat × 1024/1280/1440 × light/dark × Indigo/Ocean/Ember. No sideways scroll; no clipped control (the only flags were session-list rows below the fold of the scrolling sidebar); minimap hidden at 1024, shown at 1280/1440. Stage panel at 1024: section 952 px, push, rows 472 px (60-10 decision 10). Follow is B1 (`a13.json`, `shots/a13-*`) |
| A14 | **PASS** (the user) | Reduce motion on, VoiceOver: no speech per chunk, the finished reply said once, the end card once |
| A15 | **PASS** Chrome, Firefox; Safari **Not run** | The user: socket catch-up after a laptop sleep in Chrome and Firefox. The 60-11 probe re-run: image drop and queue drag pass in Chromium and Firefox. Panel focus returns to the card on Esc in Chromium and Firefox (`a15.mjs` log). Safari: not run (the user said it is not needed) |
| A16 | **PASS** (the user) | Side by side with mockup rev 1: reads as Genesis, not KiroCrew. The plan checklist and the sub-agent credit line are absent by design (D14, D15) |
| A17 | **PASS** | On the two acceptance copies (D16): a socket on :8770 watching accept-60-b's session got only `error` for it (session_not_found) and no frame of its turn. The :8771 socket got `turn.started` … `turn.ended`. A :8771-origin socket to :8770 got 403 (`a17.py`) |
| A18 | **FAIL** | Two tabs on one session ended with identical text (the turn took 2 s, so streaming in both was barely sampled). Laptop sleep caught up (the user). **Force stop on a real stuck cancel: B2.** 4408: tests only (632 KB maximum session). 60-09 probe re-run: **3 follow checks fail (B1)**; minimap, paging and scroll-up checks pass (26 OK) |
| A19 | **PASS** except B1, B2, B4 | Real end cards: limit (A4), stopped-unconfirmed ("Kiro did not confirm the stop; wait until this chat is idle…"), error (A5), interrupted (A3), sub-agent card and panel (A8), stage file chip; Appian titles (A0/A6). 60-10 probe re-run: **300 checks, all passed**. A stage chat measured live (A7, A20). Not produced live: a limit with an unconfirmed stop |
| A20 | **FAIL** (Force stop) | Keyboard drag of a queue card (Space ↓ Space) reorders it in Chromium. A multi-line queued message edited in place kept its `\n` and was sent. Stage composer at 1024 light/dark: buttons inside the textarea (text right edge 1012 px, Stop at 1004 px, `padding-right` 264 px), no sideways scroll; a queued message waits after Stop. Rich-text paste (the user). Rail Chat dot and toasts (A11). Reruns against real Kiro were driven through the API (A10a), not by clicking the UI buttons. **Fails:** a real `soft_pending` over 10 s does not exist (B2), so Force stop and the Resolve 1024 Force-stop textarea were **Not run**. The refused clipboard on a non-localhost origin is **Not reachable**: on `http://127.0.0.1.nip.io:8770` the socket is refused, so no reply renders. Safari: Not run |

## Not checked
- Safari / WebKit (A15, A20): the user chose not to run them.
- A12's Genesis-authored first turn, and Confirm of a proposal (it would resume a run whose folder is demo-v1's).
- A10a's forced fork or load failure falling back to the preamble (tests only).
- A7's "no change" and `too_large` chips, and A19's limit with an unconfirmed stop: not produced by any real turn.
- The 4408 slow-consumer path (tests only; unreachable on real data).
- Rerun buttons clicked in the browser (the mechanism ran live through the API; the buttons are jsdom-tested).
- m0034 on the demo-v1 copy (already v34, see §2.0); recorded on the userb copy.

## Evidence
`/tmp/genesis-review/60-12/`: the drivers (`*.mjs`, `*.py`, `*.sh`), their logs and JSON results, `shots/`, the
probe outputs (`probe-*`, `follow-*`), the CI trace and the gate outputs. **Not committed and not to be committed:**
the screenshots and logs show real stage-document text and real session titles from the copied states (L-129).
Delete them after 60-14's re-review.

## Teardown (§2.0 (6)), 2026-12-28 ~22:10 IST, after the verdict
- **Stopped:** both instances, by SIGTERM, with no chat turn running on either (accept-60 pid 60228 on :8770/:8870,
  accept-60-b pid 68543 on :8771/:8871). All four ports were free afterwards. Their six kiro-cli children exited, and
  no process with `genesis-accept` in its environment or command line was left.
- **Worktrees removed:** `git worktree remove ~/.genesis-accept/60/src`, after deleting the `node_modules` link I had
  added (the dev checkout's `web/node_modules` is intact, 517 entries). The two temporary bisect worktrees
  `/tmp/genesis-review/60-12/wt-661c5feb` and `wt-a887aa3d` are removed too. `git worktree list` shows only the dev
  checkout, and its tree is clean.
- **NOT yet deleted: `~/.genesis-accept/60/`** (1.5 GB: `venv`, `state`, `state-b`, `artifacts`, `artifacts-b`).
  The genesis shell guard refuses a review agent's `rm` outside `/tmp` and `specs/`. The folder holds copies of real
  conversations (L-129), so **the user must run `rm -rf ~/.genesis-accept/60`**. Until then it is the only copy left
  of the acceptance state.
- **Also left:** the remote branch `release/v0.87.0-candidate` on origin (pushed by the user for the CI run), for
  60-13 to reuse or delete; and the local evidence under `/tmp/genesis-review/60-12/` (see Evidence).
