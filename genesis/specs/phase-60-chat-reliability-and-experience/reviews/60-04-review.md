# Review 60-04 — base 49f34d3e, change e0a98d60 (genesis-review, 2026-12-27)

What this change does: it adds the Phase 60 chat wire contract as Pydantic models in `genesis/chat/wire.py` (every
§2–§4 body and every §3 socket frame, the frame list derived from the frame models, the §6 error table, id checks,
`read_meta`, one serializer). It registers the 20 §2.2 routes as `501 not_built` stubs (`404 session_not_found`, then
`400 bad_id`), mirrors every shape in `web/src/types/chat.ts` with a runtime frame guard, adds `chatWireApi` (one method
per route) and a central `socketUrl`, and commits synthetic golden fixtures that both sides parse. No handler, no
socket route and no UI ship here. The dev also edited §1, §2.1, §2.2, §3.3 and §4.3 of the sub-spec (uncommitted in
project-tracker) to settle open shapes; those edits are reviewed below as contract changes.

Commit resolved: `git rev-parse --short e0a98d60` → `e0a98d60` (HEAD of master, one commit on 49f34d3e).

## Spec edits (contract changes made during the build)

All of them are allowed by "change 60-04 first and say so", and each is marked or self-explanatory:

- §1 Keys rule (every key present, optional = null; stored-row parts as stored; unknown keys refused): sound, and it
  is what `wire.dump` + `_Stored` implement (`wire.py:121-132`). See M2: the "one reader" half is not enforced.
- §1 id formats (`t-/q-/f-/s-<12 hex>`, `tool_call_id` one plain segment, `resolve-<run_id>` sessions): matches
  `ID_PATTERNS` (`wire.py:88-95`) and the real engine ids in the 60-02 fixtures (`tooluse_…`, `invoke_subagent_…`).
- §2.1 `session.pinned` + `session.actions`: consistent with the existing §2.2 paragraph that already named
  `session.actions` from `mode_profile.py`; the table now says where it lives.
- §2.2 `before` null for a create; `mtime` ISO 8601 UTC; search `limit` default 20, max 100: fine; the stub enforces
  the limit range (`api/chat.py:461`, test `test_a_bad_body_is_refused_before_the_stub`).
- §3.3 socket frames carry no `seq`, socket `error` frame shape, sub-agent frame fields (`counts {tool_calls}`,
  `last_tool`, `started_at`, `ended_at`), preview ≤ 2,048 characters: consistent with §5 (only session frames are
  floor-checked). One downstream leftover: 60-08 line 54 still says "`preview` (≤ 2 KiB)" (n1).
- §4.3 `limit.scope` null for the fixed progress checks, `wire.read_meta` the one reader: fine as a rule; see M2.
- The As built section is still the placeholder; expected, since it records this review's verdict.

## Checklist

ADRs (from `genesis-ctx check --since 49f34d3e --repo genesis`):

- [N/A] ADR-001 — LangGraph owns control flow — no graph or orchestration code changed.
- [N/A] ADR-002 — narrow Kiro turns via kiro-agent-sdk — no turn path changed.
- [N/A] ADR-004 — per-node MCP injection — no MCP wiring changed.
- [N/A] ADR-005 — library registry — untouched.
- [OK] ADR-010 — small state, bulk by reference — `ToolIO.output_ref` (`wire.py:477`), preview capped at
  `TOOL_PREVIEW_MAX` (`wire.py:610`), test `test_value_limits_hold`.
- [N/A] ADR-011 — reliability trio — no agent node.
- [N/A] ADR-012 — subprocess worker — app code imports no workflow Python.
- [N/A] ADR-019 — CORE_MAJOR — packages untouched.
- [N/A] ADR-020 — global Kiro config — untouched.
- [N/A] ADR-021 — gates/auto-approve — untouched.
- [OK] ADR-023 — FastAPI embedding — stubs are plain routes on the existing `/api` router (`api/chat.py:361`).
- [OK] ADR-026 — loopback only, no auth — no new listener; the WebSocket route is not registered (60-06 adds it with
  the Origin/Host checks, 60-04 §3.1).
- [OK] ADR-027 — established web stack — no new dependency; types, fetch client and MSW tests only.
- [OK] ADR-028 — all under `/api`, prefix added centrally — stubs on `api` (`api/chat.py:384-467`); `socketUrl`
  adds `/api` in `client.ts:31-33`; test "the socket URL is built centrally" and every route test asserts
  `pathname === /api…` (`phase60-contract.test.ts`).
- [N/A] ADR-029 — tool trust — untouched.
- [N/A] ADR-030 — SQLite — no store change.
- [OK] ADR-031 — chat read-only — the socket carries no mutation: client frames are only `watch`/`ping`
  (`wire.py:552-562`); new mutating HTTP routes are human calls, all 501 for now.
- [OK] ADR-032 — real credits with provenance — `TurnEndedFrame.credits: Optional[float]` + required `provenance`
  (`wire.py:745-746`); `SubagentRecord.credits: None`, `provenance: "unavailable"` (`wire.py:331-332`), test
  `test_value_limits_hold` refuses `credits: 0.2` on a sub-agent.
- [OK] ADR-033 — copilot mutation human-confirmed, no config tools — no chat tool added; `/config/chat` is an HTTP
  route for the person, a stub.
- [N/A] ADR-034 — skill sandbox — untouched.
- [N/A] ADR-035 — run input files — untouched.
- [N/A] ADR-037 — KB holds no SAIL — untouched.
- [N/A] ADR-041, ADR-042, ADR-043 — documents, features, Lavish — untouched.
- [OK] ADR-045 — CLI/ACP surface within ADR-031 — the contract adds stop/force-stop, queue, compaction status; no
  write tool.
- [N/A] ADR-046, ADR-047, ADR-049 — shipping, schedules, IA — untouched.
- [N/A] ADR-050 — LifecycleService — untouched.
- [N/A] ADR-051 — AgentProvider — untouched.
- [N/A] ADR-053 — memory — untouched.
- [N/A] ADR-055 — design language — no UI.
- [N/A] ADR-059, 060, 061, 062, 063, 065, 068, 069, 071, 073, 074, 075, 076 — not touched by this diff.
- [N/A] ADR-077 — agent system — untouched.
- [N/A] ADR-080 — one repo, one version — no version or package change.
- [N/A] ADR-081, 082, 083, 084, 085 — testing / reports — untouched.
- [N/A] ADR-086 — Kiro start/trust — untouched.
- [N/A] ADR-087, 088, 089 — schedules, memory brief, escalation — untouched (the Resolve frames are "as today").
- [OK] ADR-090 — Run Detail snapshot — untouched; the chat snapshot follows the same seq-floor idea (§5).
- [N/A] ADR-091, 093, 094, 095, 096, 097, 098, 099 — not touched.

Lessons:

- [N/A] L-001 — ACP env list — untouched.
- [N/A] L-003 — SSE bus open until terminal — the SSE send is unchanged; test
  `test_the_changed_routes_keep_their_current_behaviour`.
- [OK] L-004 — SQLite data plane — no JSON store added.
- [N/A] L-007 — transcript fold — the old web chat is unchanged (vitest 2092 green).
- [OK] L-010 — `/api` central — as ADR-028.
- [OK] L-016 — credits real — as ADR-032.
- [N/A] L-017 — chat trust — untouched.
- [N/A] L-018 — SSE CRLF — untouched.
- [N/A] L-019 — secret writes — untouched.
- [N/A] L-024 — skills over the filesystem — untouched.
- [OK] L-025 / L-027 — pinned ruff — `ruff check genesis` clean with the venv's pinned ruff.
- [N/A] L-030 — frontend CI job trigger — this change touches `web/**`, so the job runs.
- [N/A] L-031 — Appian deployment contract — untouched.
- [N/A] L-039 — list/get derived fields — no repository method.
- [N/A] L-041, L-042, L-044, L-045, L-046, L-047 — chat agent authoring, slash commands, export — untouched.
- [OK] L-048 — SPA as package data — the bundle did not change; out-of-tree `vite build` diff against `web/static`
  is empty.
- [N/A] L-051 — shipping — untouched.
- [N/A] L-056 / L-057 — release commit / pins — no release.
- [N/A] L-058 / L-061 — run→artifact bridges — untouched.
- [N/A] L-068 — index.html no-cache — untouched.
- [N/A] L-069 — `<Button asChild>` — no UI.
- [N/A] L-073, L-081, L-086, L-087, L-088 — not touched.
- [N/A] L-089 — bundle commit check — no bundle commit (the build left `web/static` unchanged).
- [OK] L-092 — pytest module names — `tests/test_chat_wire.py` is unique; no `tests/__init__.py` added; nothing
  non-test is named `test*`.
- [N/A] L-093 — store before announce — no handler yet; `TurnEndedFrame` docstring records the rule for 60-05.
- [OK] L-096 — specific before generic route, proved by behaviour — no new route overlaps an existing one
  (`PUT …/queue/order` vs `PATCH|DELETE …/queue/{queue_id}` differ by method; `/config/chat` and `/chat/search` have
  no generic sibling); every stub answers 501 in `test_every_new_route_is_a_501_stub`, which would fail if another
  route caught the path; the route walk handles `original_router` (`test_chat_wire.py`).
- [N/A] L-098, L-099, L-100, L-101, L-104, L-105, L-107 — not touched.
- [VIOLATION] L-109 — one home, one reader — the rule is written (§4.3 "`wire.read_meta`, the one reader") but the
  snapshot model reads stored `meta` a second way (M2). The rest holds: `CHAT_FRAME_TYPES` derived from the models,
  `contract.json` written from `wire`, web lists compared to it.
- [N/A] L-111 — live acceptance — no handler or UI; none needed for this sub-spec (see below).
- [N/A] L-112 — CI before release — no release here; the phase release must give this one CI run.
- [N/A] L-113, L-114, L-115, L-116, L-117 — Kiro v3 trust/MCP/skills/probe — untouched.
- [N/A] L-118 — sse-starlette cancel — untouched.
- [N/A] L-119, L-125, L-130 — not touched.
- [OK] L-128 — ids checked as one plain segment — `check_id` + `ID_PATTERNS` (`wire.py:88-100`); tests
  `test_path_ids_are_one_plain_segment` (`..`, `/`, `\`, newline, 201 chars) and `test_a_malformed_path_id_is_bad_id`
  (`%2E%2E`, `.x`, `-x` → 400 on every path-id route); unknown sessions are looked up first (404).
- [OK] L-129 — synthetic fixtures — scanned `web/src/test/fixtures/chat/**`: probe names (`PRB_*`, `prb-probe`),
  synthetic ids, no emails, URLs, paths or user text.
- [N/A] L-131 — safety claim by mechanism — see M2 (the agent-only text guard lives only in `read_meta`).
- [N/A] L-132, L-133, L-134, L-135, L-136 — not touched.
- [VIOLATION] L-011 (pack) — stubs/fixtures must mirror the real contract — the "as today" `run.notification`
  fixture carries `context_refs: []`, the fallback, and hides the real dict shape (M1; also L-083).
- [OK] L-005 / L-122 (pack) — one frame list, no generic catch-all — `CHAT_FRAME_TYPES` from `SERVER_FRAME_MODELS`
  (`wire.py:770`); `test_a_frame_type_not_in_the_list_is_refused` (`agent.result`, `custom`); web compares the list
  with `contract.json` both ways and `expectTypeOf<ChatFrame["type"]>` equals the list; the guard drops `custom`.
- [OK] L-021 (pack) — large payload by reference — `output_ref`, `TOOL_PREVIEW_MAX`, tested.

Gates (run by me at e0a98d60):

- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` → **3168 passed, 5 skipped, 1 deselected** in
  23 min (3169 with the deselected one, the dev's count). The first full run hung in
  `tests/test_config.py::test_server_readiness_probe`, which does a real docker handshake for `appian-atlas`: on this
  machine a `docker-credential-osxkeychain get` (pid 4199) waits on the keychain. That is the environment, not this
  diff (`test_config.py` and the config service are untouched), so I re-ran with that one test deselected.
- [OK] `.venv/bin/ruff check genesis` → "All checks passed!" (also over `tests/test_chat_wire.py`).
- [OK] `tests/test_chat_wire.py` alone → 123 passed in 19.29 s.
- [N/A] `cd genesis/packages/kiro-agent-sdk && pytest` — no SDK file changed.
- [OK] `cd web && npm run lint` → 0 errors, 20 warnings, none in a changed file (files: router.tsx, catalog, documents,
  library, settings, workbench, shared/ui — all untouched).
- [OK] `npm run typecheck` → exit 0.
- [OK] `npx vitest run` → 138 files, 2092 tests passed.
- [OK] Stale bundle: `npx --no-install vite build --outDir /tmp/60-04-static` then `diff -r /tmp/60-04-static
  static` → no difference.
- [OK] Real data probe (read-only, `mode=ro`): every one of the 170 `chat_messages` rows in `~/.genesis/genesis.db`
  (sessions in all nine modes, CR dividers, Resolve notes, stopped turns) reads through `wire.MessageUsage` and
  `wire.read_meta` with no validation error.

## Findings

### Blockers

None.

### Majors

- M1 **The "as today" `run.notification` payload types `context_refs` as a list; the producer sends a dict**
  (`genesis/chat/wire.py:701`, `web/src/types/chat.ts:767`, fixture `frames/run.notification.json`).
  What: `RunNotificationPayload.context_refs: Optional[list[str]]` (web: `string[] | null`), and the fixture holds
  `"context_refs": []`. Problem: the producer is the gate payload, where `context_refs` is
  `dict(state.get("artifacts", {}))` — blackboard name → path (`packages/genesis-core/genesis_core/nodes/gate.py:41`,
  `escalation.py:277`; the run types already say `Record<string, string>`, `web/src/types/run.ts:63`). The
  supervisor passes it through as `payload.get("context_refs") or []` (`genesis/chat/supervisor.py:109`), so `[]`
  appears only when the run has no artifacts. Case: a copilot-supervised run reaches an approval gate after a step
  wrote `spec.html`; the payload is `{"context_refs": {"spec": "…/spec.html"}, …}`; I ran
  `wire.RunNotificationPayload.model_validate` on it and it raises `context_refs: Input should be a valid list`. Once
  60-06 builds frames through `wire` (its one serializer), that gate notification cannot be sent. The empty-list
  fixture is the fallback value, so it hides the real shape (L-011, L-083). Fix: `context_refs:
  Optional[dict[str, str]]` in `wire.py`, `Record<string, string> | null` in the Phase 60 web type, a non-empty
  synthetic dict in `frames/run.notification.json` (and correct the pre-Phase-60 `context_refs?: string[]` at
  `chat.ts:270` in the same commit, since it is the same frame). If skipped: copilot gate notifications fail on the
  socket in 60-06 and the web type is wrong for 60-09.

- M2 **"`wire.read_meta`, the one reader" is not enforced: a snapshot built through the models keeps the agent-only
  text and does not map 53-07's `turn_status`** (`genesis/chat/wire.py:208-262`, fixture
  `shapes/snapshot-cards.json` seq 4). What: `read_meta` drops `agent_text` and maps `turn_status: "cancelled"` to
  `outcome: "stopped"`, but `ChatMessage.meta: Optional[MessageMeta]` validates a raw dict directly and
  `MessageMeta` allows extra keys. Case: `wire.ChatMessage.model_validate({…, "meta": {"kind": "cr-divider",
  "agent_text": "AGENT ONLY", "turn_status": "cancelled"}})` dumps `meta` as `{'kind': 'cr-divider', 'agent_text':
  'AGENT ONLY', 'turn_status': 'cancelled'}` (run by me). So the Phase 46-04 guard (the agent-only CR text never
  shown) and the §4.3 old-row mapping hold only if every future builder (60-06 snapshot, 60-08 `VersionResult`)
  remembers to call `read_meta` first. The golden snapshot already encodes the unmapped form: seq 4 is sent as
  `{"turn_status": "cancelled"}` with no `outcome`, and `test_stored_meta_is_read_by_one_reader` has to call
  `read_meta` on it by hand. A web built on that fixture must re-derive "stopped" itself, which §4.3 and L-109 forbid.
  Fix (deletes the second path): move the transform into a `@model_validator(mode="before")` on `MessageMeta` (drop
  `PRIVATE_META_KEYS`, map `turn_status`), make `read_meta` return `MessageMeta.model_validate(raw) if raw else None`,
  set seq 4's fixture meta to `{"turn_status": "cancelled", "outcome": "stopped"}`, and add a test that a
  `ChatMessage` built from a raw row with `agent_text` and `turn_status` dumps neither the text nor a missing
  outcome. If skipped: one missed `read_meta` call in 60-06 or 60-08 leaks the agent-only CR text to the browser and
  shows old stopped turns as plain replies.

### Minors

- m1 **Most value sets are not in the parity check** (`genesis/chat/wire.py:103-121`, `contract.json`). What: the
  web compares frame types, outcomes, error codes, modes, close codes and two limits with `contract.json`; the other
  Literals (`ToolStatus`, `ToolUpdateStatus`, `StopState`, `TurnKind`, `LimitKind`, `LimitScope`, `SubagentStatus`,
  `PlanStatus`, `SegmentReason`, `FileOp`, `FileKind`, `TargetKind`, `CancelAck`, `CompactionStatus`) are typed twice
  and never compared, and `contract.json` carries `socket_error_codes` that the web test never reads. Case: add
  `"timeout"` to `wire.ToolUpdateStatus` and every backend and web test still passes (fixtures only use values both
  sides know), while the web's union lacks it. Fix: write `{name: list(get_args(Literal))}` into `contract.json` and
  export the web unions as `as const` arrays compared to it (as `TURN_OUTCOMES` already is), plus one line for
  `socket_error_codes`.

### Nits

- n1 60-08 line 54 still says "`preview` (≤ 2 KiB)"; 60-04 §3.3 now says 2,048 characters. Make 60-08 cite §3.3.
- n2 `WatchFrame.sessions` has `max_length=16` (`wire.py:555`), so `parse_client_frame` raises the same
  `ValidationError` for 17 sessions as for a malformed frame, while §3.2 wants `error {code: "too_many_watched"}` for
  the first. 60-06 must count before it parses, or drop the bound from the model and check it in the hub. Note it for
  60-06.
- n3 `PermissionOption` allows extra keys on the backend (`wire.py:651`) but the web test checks its keys exactly; a
  fixture with an engine `_meta` key would pass one side and fail the other. Use the web's `stored` mode for it.

## Not checked

- Live acceptance: none needed for this sub-spec (no handler, no socket route, no UI); the live checks belong to
  60-05..60-11 and 60-12.
- CI on GitLab: not run (no push); the phase release must give it one CI run (L-112).
- `tests/test_config.py::test_server_readiness_probe` at e0a98d60: deselected here because of the local keychain
  hang (above). It is outside this diff, and the dev's run passed it.
- The dev's mutation (an extra key in `frames/agent.thought.json` fails both sides): not repeated (I am read-only on
  the tree); the code paths that make it fail (`extra="forbid"` + `dump(parse(f)) == f`, `hasExactKeys`) were read.

## Verdict: NEEDS_CHANGES

Fix M1 (`context_refs` as a name → path dict, with a non-empty fixture) and M2 (the `meta` transform inside
`MessageMeta`, the seq 4 fixture with `outcome: "stopped"`, and a test). m1 should go in the same round; the nits can
ride along or be noted for 60-06/60-08.

---

# Round 2 — fixes ff90e02d on e0a98d60 (genesis-review, 2026-12-27)

Commit resolved: `git log --oneline -1` → `ff90e02d` (HEAD of master, one commit on e0a98d60). Reviewed
`git diff e0a98d60 ff90e02d` (7 files: `wire.py`, `test_chat_wire.py`, `chat.ts`, `phase60-contract.test.ts`,
`contract.json`, `frames/run.notification.json`, `shapes/snapshot-cards.json`). The working tree also holds
`tests/test_config.py` (modified) and an untracked `tests/conftest.py` from another session; they are not part of
ff90e02d and are not reviewed here (`genesis-ctx check --since e0a98d60` lists them because it reads the tree).

## Round 1 findings

- **M1 — half fixed, see R2-M1.** The type is now right: `RunNotificationPayload.context_refs:
  Optional[dict[str, str]]` (`wire.py:728-729`), `Record<string, string> | null` in the Phase 60 web type, the
  pre-Phase-60 `RunNotification.payload.context_refs?: Record<string, string>` (`chat.ts:269-270`), a non-empty
  fixture (`{"spec": "artifacts/spec.html"}`), a backend test refusing a list (`test_value_limits_hold`) and a web
  check for a non-empty object. My probe: a two-entry dict and `{}` both parse and dump unchanged. But the producer
  still sends a list in one case (R2-M1).
- **M2 — fixed.** The transform is `MessageMeta._read_stored` (`wire.py:257-267`, `mode="before"`), `read_meta` only
  validates (`wire.py:290-292`), the golden seq 4 meta is `{turn_status: "cancelled", outcome: "stopped"}`, and
  `test_stored_meta_is_read_by_one_reader` builds a `ChatMessage` and a `SessionSnapshot` from a raw row. My probes:
  `ChatMessage.model_validate({…, "meta": {"agent_text": "SECRET", "turn_status": "cancelled", "outcome": None}})`
  dumps `meta` as `{'outcome': 'stopped', 'turn_status': 'cancelled'}`; a stored `outcome: "error"` is kept;
  re-validating the dumped meta gives the same dict (idempotent). L-109 and L-131 now hold by mechanism: no path into
  the model keeps `agent_text`.
- **m1 — fixed.** `wire.VALUE_SETS` names 25 sets (`wire.py:131-141`), the as-today frames use the named Literals,
  `contract.json` has `value_sets`, the web derives its unions from `CHAT_VALUE_SETS` and compares it with
  `contract.json` by `toEqual` (both ways: an extra or missing key or value fails), plus `socket_error_codes`.
  `test_every_value_set_of_a_model_is_a_named_set` works: I added a throwaway model with
  `Optional[Literal["running", "timeout"]]` to the `wire` namespace in a probe (no file written) and the test failed;
  a nested `list[dict[str, Literal["a", "b"]]]` failed it too. The remaining exceptions (modes, `ErrorCode`, the
  300/86400 limits, `"unavailable"`) each have their own check or are constants.
- **n1 — fixed.** 60-08 line 54 now reads "≤ 2,048 characters, `wire.TOOL_PREVIEW_MAX`, 60-04 §3.3".
- **n2 — fixed.** `WatchFrame.sessions` is unbounded (`wire.py:517-521`, docstring says the hub counts); the test
  parses 17 sessions. `MAX_WATCHED = 16` stays in `wire.py:52` and `CHAT_SOCKET_LIMITS.max_watched`; §3.2 line 88
  ("≤ 16; more → `error {code:"too_many_watched"}`") is consistent.
- **n3 — fixed.** `PermissionOption` is checked `open` on the web (all named keys present, more allowed), matching
  `extra="allow"` on the backend.

## Checklist (round 2 diff)

Every ADR and lesson line answered in round 1 is unchanged by this diff except the ones below; the rest stay as
recorded above (the diff touches only the contract module, its tests, the web types and the fixtures).

- [OK] ADR-010 / L-021 — unchanged; `TOOL_PREVIEW_MAX` still enforced (`test_value_limits_hold`).
- [OK] ADR-032 / L-016 — `TurnEndedFrame.provenance` is now `ValueOf<"Provenance">` (`chat.ts:843`), the same three
  values as the removed `CreditsProvenance` import, compared with `contract.json`.
- [VIOLATION] L-011 / L-083 — stubs and fixtures must carry the real shapes: the type now matches the gate payload,
  but the composed payload for a gate with no artifacts is `[]`, which the contract refuses (R2-M1).
- [OK] L-109 — one reader: `MessageMeta._read_stored` is the only transform (M2).
- [OK] L-131 — the agent-only text guard holds by mechanism, not by the caller remembering `read_meta` (M2).
- [OK] L-005 / L-122 — every value set is in one backend list and compared with the web both ways (m1).
- [OK] L-092 — no new test module; nothing non-test named `test*`.
- [OK] L-129 — the new fixture values are synthetic (`artifacts/spec.html`, `AGENT ONLY` only in a test literal).
- [N/A] L-111 — no handler or UI; live acceptance belongs to 60-05..60-12.
- [N/A] L-112 — no release here.
- [N/A] all other ADR/lesson lines in `genesis-ctx check --since e0a98d60` — not touched by this diff (no Kiro,
  trust, run, DB, release or UI code).

Gates (run by me on the tree at ff90e02d plus the two foreign test files):

- [OK] `.venv/bin/python -m pytest -q -p no:warnings` → **3170 passed, 5 skipped** in 23:52 (the dev's count). This
  time `test_server_readiness_probe` did not hang; that is the foreign `tests/conftest.py`/`test_config.py` change,
  not 60-04.
- [OK] `tests/test_chat_wire.py` → 124 passed in 20.70 s.
- [OK] `.venv/bin/ruff check genesis tests/test_chat_wire.py` → "All checks passed!".
- [N/A] kiro-agent-sdk pytest — no SDK file changed.
- [OK] `npm run lint` → 0 errors, 20 warnings (the same untouched files as round 1).
- [OK] `npm run typecheck` → exit 0.
- [OK] `npx --no-install vitest run` → 138 files, 2092 tests passed (the new checks sit in existing `it` blocks, so
  the count is unchanged); `phase60-contract.test.ts` alone 86 passed.
- [OK] Stale bundle: `npx --no-install vite build --outDir /tmp/60-04-r2-static` then `diff -r … static` → no
  difference.

## Findings (round 2)

### Blockers

None.

### Majors

- R2-M1 **The gate notification is still composed with `context_refs: []` when the run has no artifacts, and the
  contract now refuses `[]`** (`genesis/chat/supervisor.py:109`). What: `_compose` writes
  `"context_refs": payload.get("context_refs") or []`. The gate payload is `dict(state.get("artifacts", {}))`
  (`genesis_core/nodes/gate.py:41`, `escalation.py:277`), so a run with no artifacts gives `{}`, and `{} or []` is
  `[]`. Case: a copilot-supervised run whose first agent node exhausts its retries before writing an artifact reaches
  the escalation gate; the notification row and today's SSE payload carry `context_refs: []`. I ran
  `wire.parse_frame` on `frames/run.notification.json` with `context_refs: []`: it raises `payload.context_refs: Input
  should be a valid dictionary [type=dict_type, input_value=[]]`. So the round 1 failure moved from the non-empty case
  to the empty one: once 60-06 builds frames through `wire`, the notification for an artifact-less gate cannot be
  sent, and the corrected pre-Phase-60 web type is wrong for those rows today. My round 1 fix text named only the
  types and the fixture and missed this producer line; it is still part of the same contract. Fix: `or {}` in
  `supervisor.py:109`, and a test that `_compose("…", "gate", {"kind": "escalation", "context_refs": {}, …}, None)`
  parses through `wire.RunNotificationPayload`. Rows already stored in `chat_notifications` on fleet machines may
  hold `[]` (main and demo have none; userb's DB could not be opened read-only under WAL), so either read a stored
  `[]` as `{}` in a `mode="before"` validator on `RunNotificationPayload` (with a test), or state in §3.3 that 60-06
  composes the frame fresh and never re-sends a stored payload. If skipped: escalation and approval gates of runs
  with no artifacts fail on the socket in 60-06.

### Minors

None.

### Nits

- n4 §4.3 line 151 of the sub-spec and the `ChatMessageMeta` doc comment (`chat.ts:90-92`) still call
  `wire.read_meta` the one reader; since M2 it is `MessageMeta`'s own validator (`read_meta` only delegates). Reword
  both to name `MessageMeta`.

## Not checked (round 2)

- Live acceptance: none needed for this sub-spec (unchanged from round 1).
- CI on GitLab: not run (no push); the phase release must give it one CI run (L-112).
- userb's `chat_notifications` rows: its `genesis.db` could not be opened `mode=ro` (WAL needs the `-shm` write), and
  I did not copy it; whether any stored row holds `context_refs: []` there is unknown.
- The foreign `tests/test_config.py` and `tests/conftest.py` changes: outside 60-04, not reviewed.

## Verdict (round 2): NEEDS_CHANGES

M2, m1 and n1–n3 are fixed and verified. Fix R2-M1 (`or {}` at `supervisor.py:109`, a test that an artifact-less gate
payload parses through `wire`, and a decision on stored `[]` rows); n4 can ride along. A round 3 needs only that
diff and `tests/test_chat_wire.py`.


# Round 3 — fix 6dc29729 on ff90e02d (genesis-review, 2026-12-27)

Reviewed `git show 6dc29729` (4 files: `chat/supervisor.py`, `chat/wire.py`, `tests/test_chat_wire.py`,
`web/src/types/chat.ts`) and the uncommitted §4.3 wording in the sub-spec. 4138c7f7 and 0f60ded1 (another session's
`tests/conftest.py`, `tests/test_config.py`) sit between ff90e02d and 6dc29729 and are not part of 60-04; not reviewed.

## Round 2 findings

- **R2-M1 — fixed.** `supervisor.py:109` now writes `payload.get("context_refs") or {}`, so an artifact-less gate
  (`{}`) and a gate payload without the key both compose as `{}`; a non-empty dict passes through.
  `RunNotificationPayload._old_empty_refs` (`wire.py:734-739`, `mode="before"`) reads exactly `[]` as `{}`. The
  stored-row decision is the validator option from round 2, which also covers 60-06's replay on the socket.
  My probes:
  - Old producer, loaded from `git show 6dc29729^:genesis/chat/supervisor.py` into a scratch module (no file
    written): `{}` → `[]`, absent → `[]`, a dict → the dict. So the new test's producer assertion fails on 2 of 3
    cases with the old line, as the dev said. The test does catch the bug.
  - New validator: `[]` → `{}`; `["x"]`, `()` and `{"a": 1}` are refused (`ValidationError`); `{}` and `None` are
    kept. Only the empty list is coerced, so the guard is not widened.
  - `wire.parse_frame` on `frames/run.notification.json` with `payload.context_refs: []` gives a
    `RunNotificationFrame` whose payload is `{}` and dumps as `{}`. In round 2 this raised `dict_type`.
  - Both new tests exercise the real `ChatRunSupervisor._compose` and the real `wire` model. The run-manager stub
    supplies only `store.get(...).workflow_id`, which is all `_compose` reads. The `final` branch is checked too.
- **n4 — fixed.** Sub-spec §4.3 (line 151) now says "`wire.MessageMeta`'s own validator, the one reader", and the
  `ChatMessageMeta` doc comment (`chat.ts:92`) names `wire.MessageMeta`'s own validator. No other text in the
  sub-spec names `read_meta` (`grep read_meta|MessageMeta`).

## Checklist (round 3 diff)

Every line from rounds 1 and 2 is unchanged by this diff except the ones below.

- [OK] L-011 / L-083 — the producer now writes the shape the contract and the web type declare (a dict), and
  `test_a_composed_gate_notification_parses` ties the real producer to `wire`. The round 2 violation is closed.
- [OK] L-109 — one reader for a stored notification payload: the coercion lives in `RunNotificationPayload` itself,
  so every path into the model gets it, not just one caller.
- [OK] L-131 — the guard still holds by mechanism: a non-empty list is refused (`test_a_stored_empty_list_of_refs_
  reads_as_none_given`, plus my probe with `()`).
- [OK] Regression test for a fixed bug — present, and it fails on the old line (probe above).
- [OK] L-092 — the new tests are in the existing module; nothing non-test is named `test*`.
- [OK] L-129 — synthetic values only (`prb-probe`, `artifacts/spec.html`).
- [N/A] L-111 / L-112 — no handler, UI or release in this sub-spec.
- [N/A] every other ADR/lesson — not touched (no Kiro, trust, run, DB or UI code; `chat.ts` changed a comment only).

Gates (run by me at 6dc29729):

- [OK] `.venv/bin/python -m pytest -q -p no:warnings tests/test_chat_wire.py` → **128 passed** in 15.40 s (124 + the
  3 parametrized cases + 1).
- [OK] `.venv/bin/ruff check genesis/chat/supervisor.py genesis/chat/wire.py tests/test_chat_wire.py` → "All checks
  passed!".
- [Not rerun] Full backend pytest (dev: 3175 passed, 5 skipped) and the web gates (dev: lint 0 errors, typecheck
  clean, vitest 138 files 2092 passed). The diff touches two backend lines, a validator and a TS comment. No web
  behaviour or bundle input changed, so the round 2 web and stale-bundle results still apply. The dev's first full
  run failed 5 tests in `tests/test_run_liveness.py` while another session ran its suite at the same time; that file
  shares nothing with this diff, and the dev reports it passing alone (37) and on the full rerun.

## Findings (round 3)

### Blockers

None.

### Majors

None.

### Minors

None.

### Nits

None.

## Not checked (round 3)

- Full backend and web suites not rerun by me (see Gates). CI on GitLab not run (no push). The phase release needs
  its one CI run (L-112).
- Today's pre-Phase-60 notifications SSE still sends stored rows raw, so an old `[]` row reaches the web as `[]`
  despite `RunNotification.payload.context_refs?: Record<string, string>` (`chat.ts:270`). Nothing on the web reads
  that field (grep: type only), and 60-06 replaces the path with `wire`, which coerces it. So this is not a finding.
- userb's `chat_notifications` rows are still unread (round 2). The validator makes their content irrelevant.

## Verdict (round 3): SHIP

R2-M1 and n4 are fixed. The regression test fails on the old producer line, and the stored-`[]` decision lives in the
contract model, where every reader gets it. All findings from rounds 1–3 are closed.
