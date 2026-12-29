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
