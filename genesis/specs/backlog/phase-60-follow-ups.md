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
