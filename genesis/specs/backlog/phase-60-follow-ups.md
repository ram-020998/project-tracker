# Phase 60 — follow-ups and deferred items

> Created by 60-08 (2026-12-28) for the first deferred item; the Phase 60 write-back (60-13, genesis-docs) adds the
> rest. References: `specs/phase-60-chat-reliability-and-experience/60-01-findings.md` §7 (D4, D15),
> `60-08-chat-actions-backend.md` As built.

## 1. D4 item 4: the live plan checklist (60-08 §2a probe FAILED)

- **What:** a live plan checklist in the chat (D4 item 4), mirroring kiro-cli's `todo_list` tool (D15).
- **Why deferred:** the 60-08 §2a probe on kiro-cli 2.37.1 (`genesis/scripts/spikes/60-08/`, evidence `todo-tool`,
  `todo-control`) found no such tool on the v3 engine Genesis runs (ADR-086): a projected agent given `todo_list` in
  its `tools` made no tool call and answered `NO-TODO-TOOL`, `_kiro/tools/didChange` announced no such tool, no `plan`
  / `plan_update` frame came, and the engine bundle (`acp-server.js`) holds no `todo_list` (its only task tools are the
  spec workflow's `task_list` / `task_get` / `task_update` / `task_status` over a workspace `tasks.md`). 60-02 §4.1 had
  already found that 2.37.1 sends no ACP plan frame. KiroCrew's checklist mirrors the `todo_list` tool of kiro-cli's own
  (v2, Rust) engine, which Genesis does not run.
- **Consequences in Phase 60:** no projection change; `agent.plan` stays in the frame list (60-04 §3.3) but nothing
  sends it; `meta.plan` and `partial.plan` stay null; 60-10 §2.4 (`PlanChecklist.tsx`) is not built.
- **To pick it up:** re-run `scripts/spikes/60-08/probe.py todo-tool` (and `todo-control`, `self-test`) on a newer
  kiro-cli (`specs/backlog/kiro-cli-3x-reverify.md`); if the v3 engine gains a todo tool or starts sending ACP `plan`
  frames, build 60-08 §2a 2 (add the tool to every mode's projection, map its calls or the plan frames to
  `agent.plan`, store the last list on `meta.plan`) and 60-10 §2.4.

## 2. m-1: the chat reads as idle while Genesis kills a frozen engine (60-14 re-review, D18)

- **What:** when Kiro does not confirm a Stop or a limit's cancel, Genesis kills its kiro-cli tree before announcing
  the end (60-14 decision 3, D17 (1)); that takes up to ~8 s after the 10 s grace (8.1 s after Stop, 8.3 s after Force
  stop, measured). Meanwhile the session read already reports the chat as idle: a reload or a second tab shows the end
  card and an idle composer, and a send there fails with a `409 turn_running` banner; the first tab keeps a Force stop
  button that does nothing after 10 s. Nothing is lost, and the next send after the end works.
- **Source:** `specs/phase-60-chat-reliability-and-experience/reviews/60-14-review.md`, finding m-1.
- **Fix (the reviewer's smallest):** report the turn as running (`stop_state: "killing"`) until `turn.ended` is sent,
  and show the existing disabled "killing" spinner in place of Force stop during the drop. Test with a fake client
  whose `cancel()` never answers: the snapshot and `status` say running/killing until the end frame; a reload in
  between shows the spinner, never an idle composer.
- **Ships as:** a v0.87.x patch after the Phase 60 release (D18); the release notes name it as a known issue.

## 3. Nits from the 60-14 re-review

- **n-1:** the "Jump to latest" pill flashes for 50–200 ms when the working strip appears or disappears (one 50 ms
  sample 158 px from the end on a stage chat at 1440 px; the view still ends at the end). Hide the pill while a resize
  re-pin is pending.
- **n-2:** the probes' "the strip shrank the scroller" check also passes when the scroller grows (it did in 60-10's
  stage and Resolve cases); make it assert the direction it means, or drop it in favour of the follow check.
- **n-3:** the reply footer shows the model id (`claude-haiku-5.5`) rather than its display name; use the name the
  model list (`GET /chat/models`) gives.

## 4. Kiro's history lacks the partial reply after a kill (60-14 re-review observation)

- **What:** after Genesis kills a frozen engine (or Force stop), the partial reply Genesis kept is in `genesis.db` but
  not in Kiro's own session history, so the next Continue may redo work the partial already shows.
- **To consider:** include the kept partial (or a short summary of it) in the continue prompt when the last end was a
  kill (`cancel_ack: "unconfirmed"`); measure the credit cost first.

## 5. `read_file` cuts a document at 30,000 characters (60-02 §1.2)

- **What:** on kiro-cli 2.37.1, the engine's `read_file` returned the first 30,000 characters of a 347,241-byte
  document ("truncated to fit the available context") in 0.01 s, and a one-line document cannot be paged by line
  (60-02 decision 2: the first `silence-b` run's model refused to write). A stage chat may therefore not see the whole
  of a large document (real stage documents are 280–360 KB of HTML, 60-12 B4).
- **To investigate:** whether `read_file`'s `offset` / `limit` page past the cut on a multi-line document (60-02 §4.2
  records both arguments), and whether a stage chat's steering should tell the agent to page; measure on the real stage
  documents first. Re-check on a kiro-cli upgrade (`specs/backlog/kiro-cli-3x-reverify.md`).

## 6. The `/live` reconnect tests flake under load (moved from `phase-58-follow-ups.md` §5)

- **What:** `tests/test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` (`['resync'] ==
  ['run.final']`) and its sibling `::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` fail when
  another suite runs at the same time and pass alone (37/37). Seen in 60-04, 60-05, 60-07, 60-09 and 60-11 (the 58-02
  and 58-10 reviews and Phase 55 before them). No Phase 60 change touches Run Detail's `/live`.
- **Fix:** make them load-independent: a fake clock or a wait for the `run.final` frame instead of wall-clock timing
  (L-135, as `chat_fakes.until` did for the chat tests in 60-14 B3).

## 7. The reports server does not reuse its port after a stop (60-12 review observation)

- **What:** a `genesis serve` started right after a graceful stop failed twice with "could not open its reports port
  8870 ([Errno 48] Address already in use)". The ADR-085 reports server (app port + 100) seems not to set address
  reuse, so a restart within the socket's `TIME_WAIT` fails. Pre-existing; seen on the 60-12 acceptance instance.
- **To do:** reproduce (stop, then start at once), set `SO_REUSEADDR` on the reports listener (not `SO_REUSEPORT`, so
  two live servers still cannot share it), with a test that restarts on the same port.

## 8. The HTTP API answers any `Host` (60-12 review observation; ADR-026 hardening)

- **What:** `http://127.0.0.1.nip.io:8770` loaded the SPA and the API: only the chat socket checks `Host`
  (`genesis/api/chat_ws.py`, ADR-100), and it refused that origin, so the chat stayed empty there. A page on a
  rebinding DNS name could therefore reach the local API (DNS rebinding). Pre-existing; not a Phase 60 change.
- **To do:** a `Host` allow-list middleware for every HTTP route (the loopback names on the bound port, plus the
  `--i-understand-no-auth` bind's own address, ADR-026), sharing `chat_ws.allowed_hosts`, with a bypass and a positive
  corpus (L-088). The ADR-085 reports origin already checks `Host`.

## 9. The 60-02 spike harness predates the sub-agent target batch

- **What:** `scripts/spikes/60-02/lib.py` `Case.product` builds the single agent of 60-02, not 60-07's
  `project_agents` batch (the parent plus its `genesis-sub-<x>` target), so re-running the §2 sub-agent cases on a new
  kiro-cli would not probe the product's shape (60-07 decision 9, L-117). Detail and the re-probe steps:
  `specs/backlog/kiro-cli-3x-reverify.md` §2 item 2a.

## 10. Optional nits left open in reviews

- 60-08 round 3: n-R3-1 a repeated note line in `fork_session`; n-R3-2 no test pins the "in <app>" title form, and
  `get_hub_objects` / `get_shared_objects` read "Get … <app>"; n-R3-3 one fork-of-fork assert accepts both `fork` and
  `preamble`; n-R3-4 the refusal says "no reply yet" where the reply failed to store.
- 60-12 Not checked, still not run: the `model_unavailable` → Settings → Kiro variant on Resolve (unit-tested only),
  A11's Resolve bell link, rerun buttons clicked in a browser (the mechanism ran live through the API), the 4408
  slow-consumer path (unreachable on real data), and the `too_large` chip on a real turn (tests only).
- Found by the write-back's architecture review (code, not docs): module docstrings still say "ADR-100 draft" /
  "ADR-101 draft" (`genesis/chat/{turns,hub,subagents,mode_profile}.py`, `genesis/api/chat_ws.py`, the SDK's
  `__init__.py` / `agent_spec.py`, `tests/test_chat_subagents.py`), and `tests/test_chat_api.py` still calls itself
  "chat API + SSE"; the web never sends the contract's client `ping` frame (`live/socket.ts` sends only `watch`);
  `chatWireApi.generateTitle` (`POST …/title/generate`) has no caller in the web.
