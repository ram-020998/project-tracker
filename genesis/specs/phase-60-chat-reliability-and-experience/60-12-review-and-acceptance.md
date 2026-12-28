# 60-12 — Review, hardening and live acceptance

> **Status:** SPEC-DRAFTED 2026-12-26; **run 2026-12-28: NEEDS_CHANGES** (`reviews/60-12-review.md`); fixes in 60-14 (D17),
> then a scoped re-review (60-14 §3). Repo: genesis. Parent: `specs/phase-60-chat-reliability-and-experience.md`.
> Run by **genesis-review** (read-only on code; writes `specs/phase-60-chat-reliability-and-experience/reviews/60-12-review.md`)
> after 60-04..60-11 are BUILT (60-07 BUILT or DEFERRED). Findings go to a fix sub-spec (60-14) if needed, then a
> scoped re-review.

## 1. Code review

1. `genesis-ctx check --since 892cccb4 --repo genesis` (the base 60-02 recorded; the phase diff also holds the
   readiness-probe test fix `4138c7f7`, `0f60ded1`); answer every line OK / VIOLATION / N/A with file and line.
   Per-sub-spec bases: 60-02 `892cccb4`, 60-04 `49f34d3e`, 60-05 `6dc29729`, 60-06 `d22671c7`, 60-07 `fdb91cc7`,
   60-08 `64706c97`, 60-09 `e6923f6d`, 60-10 `661c5feb`, 60-11 `a887aa3d`; the candidate head is `f613051e`.
2. Gates on a clean tree: backend `pytest` + `ruff` (genesis and kiro-agent-sdk); web `npm run lint && npm run
   typecheck && npm test`; `npm run build`, then `git show --stat <sha> -- web/static` after the build settled (L-089).
3. **One CI run of the candidate before the release commit** (L-112), including the clean-install job (the new
   `websockets` dependency, L-098).
4. Hardening checks:
   - **WebSocket security (ADR-100 draft, D3 (6)):** the negative corpus (foreign, `null`, missing `Origin`; non-loopback
     `Host`; wrong port) refused before accept, through a real uvicorn; the positive corpus accepted; the dev origin
     only with `GENESIS_DEV_WEB_ORIGIN` (L-088).
   - **No viewer cancels a turn:** search for any remaining path from a socket or HTTP disconnect to `session/cancel`.
   - **Store before announce** for `turn.ended` and the interrupted rows (L-093); restart recovery skips a live peer's
     turns (L-097).
   - **Limits:** the chat passes 720 s tool stall and keeps 600 s silence (D13); workflow nodes keep the SDK defaults
     (D2 "chat only"); `GENESIS_CHAT_TURN_TIMEOUT` only warns; the permission wait no longer reads the turn limit.
   - **One home (L-109):** tool titles only in `tool_titles.py`; `session.actions` only from `mode_profile.py`;
     `CHAT_FRAME_TYPES` equals the web union both ways (L-122).
   - **Sub-agents (if built):** the negative controls refused; credits counted once; ADR-101 draft matches the code.
   - **Paths (L-128):** every id joined to a path (tools, changes, sub-agents, files) is checked.
   - **Every consumer kept (L-094):** each behaviour in 60-09's §0 list is reachable.
   - **Tokens, controls, page parts:** ADR-093 ESLint guard and ADR-097 page guard green with no new allow-list entry.
   - **Secrets and memories:** fixtures and screenshots synthetic or redacted (L-129); no `/tmp` forensic copies in
     any commit.

## 2. Live acceptance (on a separate acceptance instance, D16; the user confirms the visual items)

### 2.0 The acceptance environment (D16)

Built by genesis-review before any row; nothing in the fleet (main :8760, userb :8761, demo-v1 :8762) or the dev
checkout's `.venv` is changed or restarted.

1. **Source:** a detached worktree of the candidate: `git -C <genesis> worktree add ~/.genesis-accept/60/src
   f613051e` (or the head after any fix sub-spec; record the sha).
2. **Venv:** `python3.13 -m venv ~/.genesis-accept/60/venv`, then from the worktree `GENESIS_STATE_DIR=~/.genesis-accept/60/state
   scripts/install-packages.sh --python ~/.genesis-accept/60/venv/bin/python` (non-editable, the release's install
   path). Record `uvicorn.__version__` (must be ≥ 0.52.1) and `websockets.__version__`.
3. **State:** a copy of demo-v1's state folder (`~/.genesis-fleet/instances/demo-v1/state`, where the 60-01 cut turns
   happened) into `~/.genesis-accept/60/state`: every file except the SQLite stores, logs and pid files by `rsync`;
   `genesis.db` and `memory.db` by SQLite's online backup only (L-125), never a file copy. Secret files keep their
   permissions and are never printed. Check demo-v1 has no active run first (L-061).
4. **Start:** `GENESIS_STATE_DIR=~/.genesis-accept/60/state GENESIS_ARTIFACTS_DIR=~/.genesis-accept/60/artifacts
   GENESIS_INSTANCE_NAME=accept-60 ~/.genesis-accept/60/venv/bin/genesis serve --host 127.0.0.1 --port 8770
   --reports-port 8870`. The first start runs m0034 on the copy (record v33 → v34, `integrity_check`, row counts).
5. **A17** (two instances) uses a second instance the same way: a copy of userb's state at port 8771 / 8871, the
   same venv.
6. **Teardown after the verdict:** stop both, delete `~/.genesis-accept/60/` (it holds real conversations, L-129),
   remove the worktree (`git worktree remove`). Record it.

Rows that say "the fleet" below run on this instance. A3 restarts this instance only.

| # | Check | Pass when |
|---|---|---|
| A0 | Appian Dev MCP tool stall (60-02 §1.2 Not run) | Before A1: once the dev environment resolves, re-run 60-02's `probe.py` with a Dev MCP case (`get_object_code` on a large object, a read-only package export) and record each call's duration. Every legal call ends well under 720 s; else the chat tool-stall value is raised before release (60-05 §2) |
| A1 | The reported bug | A Technical Design or Feature Breakdown stage chat turn that runs **past 5 minutes** (a whole-document revision with many tool calls) finishes without being cut; its reply is complete |
| A2 | Reload mid-turn | During A1, reload the page, switch to another page and back, and close/reopen the tab: the partial reply reappears and keeps streaming each time; the turn is not cancelled |
| A3 | App restart mid-turn | Restart the instance during a turn (only on a test session, never with another run active, L-061): the reply shows the interrupted card with the text so far; Resume continues |
| A4 | Limits | Set a session limit of 5 min and run a long turn: the limit card with Continue and Change turn time limit; Continue resumes; the log line exists; the setting in Settings → General → Kiro round-trips |
| A5 | Abnormal ends | Stop; Force stop after a stuck cancel (or a simulated one); an error end (e.g. an unavailable model); each card and its action |
| A6 | Tool lines | Titles name the file or Appian object on real stage and Chat page turns; groups fold; Input/Output loads; a KB-confirmed UUID shows its name (the Appian Dev MCP titles need the dev environment, like A0) |
| A7 | Thinking, files | The live tail; file chips (an empty diff reads "no change", a `too_large` change has no text) and an HTML diff without markup on a stage chat. (No plan checklist: 60-08 §2a FAILED, D15) |
| A8 | Sub-agents | A stage chat delegates research to a sub-agent; card and side panel show input, thinking, output and tools, with no per-sub-agent credit figure (D14); the child's text does not appear in the parent's reply; a refused target shows its reason |
| A8a | Sub-agent shapes only the fake engine covered (60-07 As built "For 60-12"; each with a negative control) | (1) From a spec-style mode, whose target carries `skill://` resources: the child runs and can list a managed skill. (2) From a chat reopened after an app restart (`session/load` re-sends the batch): the target is still allowed. (3) From copilot: the child runs and no confirm card appears for it. (4) The deny-only rule: asked once for `general-task-execution`, it is refused by the rule. (5) A sub-agent running past 720 s that keeps sending frames is not cut as a stalled tool (60-07 decision 1) |
| A9 | Quote, copy, queue | Quote a selection and a whole reply; copy as Markdown and rich text; queue two messages during a turn, reorder one, both send after the turn |
| A10 | Reruns per surface | On the Chat page: edit-and-resend, regenerate with versions, rewind, fork; in a stage chat and in Resolve none of them is offered |
| A10a | Rerun cases from 60-08's As built (each with its negative control) | (1) Rewind a fact away and ask for it: unknown. (2) Regenerate twice, switch to version 0, then rewind (the fork at the restored id). (3) Fork from a reply; the original is unchanged. (4) A stage chat offers no rerun, and an HTML document's diff shows no `data-cid`. (5) A turn finishing while its chat is not open adds a bell notice with the chat's title. (6) A fork of a fork (the engine's message ids are kept; unprobed). A forced fork or load failure falls back to the preamble and `meta.rerun` records it |
| A11 | Sessions and notifications | Search, pin, auto-title on the Chat page; a turn finishing in another chat gives a bell entry and a toast with a working link (Chat page, stage, Resolve) |
| A12 | Resolve | A real escalation: the Genesis-authored first turn streams over the socket; proposals and Confirm/Dismiss unchanged |
| A13 | Width probe (L-090) | 1024, 1280, 1440 px, light and dark, Indigo + two themes: thread, side panel overlay below 1100 px, composer with chips and queue cards, minimap; no clipped controls |
| A14 | Reduced motion and screen reader | With reduced motion on, no animation and immediate streaming; VoiceOver hears a finished reply once and each end card, nothing per chunk |
| A15 | Browsers | Chrome, Firefox, Safari: socket reconnect after sleeping the laptop; drag-drop; the side panel focus return |
| A16 | Look | Side by side with the approved mockup revision; the user confirms it reads as Genesis, not KiroCrew |
| A17 | Both instances | main and userb each keep their own sockets and sessions; a tab of one never receives the other's frames |
| A18 | Live transport (60-09 As built "For 60-12") | Two tabs on one session both stream the same turn and end identically; after a laptop sleep mid-turn the thread catches up (visibility and silence re-reads); Force stop on a real stuck cancel. The 4408 path is not reachable on real data (632 KB maximum session) and is covered by tests only: record it as such. Re-run `scripts/probes/phase60-09-transcript.mjs` at 1024 / 1280 / 1440 px in light and dark after 60-10/60-11 restyled the rows |
| A19 | Rendering on real turns (60-10 As built "For 60-12") | Every end card from a real turn: a limit with an unconfirmed stop, an error, an interrupted turn after a restart; a sub-agent card and its panel; a stage chat's file chip and diff; tool lines with real Appian titles. Re-run `scripts/probes/phase60-10-rendering.mjs` and 60-09's probe on the fleet build, **including a stage chat** (60-10's probe covered only the Chat page and Resolve). Judge each against the approved mockup and 60-10's 14 recorded deviations |
| A20 | Composer and actions (60-11 As built "For 60-12" and its review's lists, rounds 1–2) | **Safari / WebKit** (not installed for 60-11's probe): drag-drop of an image and the queue-card drag, plus a keyboard drag of a queue card in a real browser. A stage chat's running composer (split button, Stopping…, Force stop, queue cards) at 1024 px, light and dark. Resolve at 1024 px with Force stop: the two-line textarea against the mockup. Copy as rich text pasted into a real editor; a refused clipboard on a non-localhost `http://` origin shows its error. A real `soft_pending` over 10 s then Force stop: the partial reply kept, the session continues. The rail Chat dot and a toast when a turn ends while elsewhere or with the tab hidden; the bell links open the Chat page, the stage page and Resolve. Edit, Rewind, Regenerate and a version switch against real Kiro; a multi-line queued message edited and sent |

Screenshots are redacted of real conversations and memories before commit (L-129). A row not run is reported as "Not
run", never as passed (L-110, L-111).

## Context manifest

```toml
areas    = ["chat", "web-shell"]
adrs     = ["ADR-026", "ADR-028", "ADR-031", "ADR-032", "ADR-086", "ADR-093", "ADR-097"]
lessons  = ["L-061", "L-088", "L-089", "L-090", "L-093", "L-094", "L-097", "L-098", "L-109", "L-110", "L-111", "L-112", "L-122", "L-125", "L-128", "L-129"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["60-04", "60-05", "60-06", "60-07", "60-08", "60-09", "60-10", "60-11"]
```
