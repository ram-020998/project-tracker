# 61-23 — Review, hardening and live acceptance

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis. Parent: `specs/phase-61-data-model-and-app-copilot.md`. Run by
> **genesis-review** (read-only on code; writes `specs/phase-61-data-model-and-app-copilot/reviews/61-23-review.md`)
> after 61-02..61-26 are BUILT. Findings go to a fix sub-spec (61-27) if needed, then a scoped re-review. **Ask before
> any Appian write, any deletion on a fleet instance, and any push.** Visual references: 61-03 **revision 2** and 61-04
> **revision 4 (Floating)**; their As builts hold every measure and string.

## 1. Code review

1. `genesis-ctx check --since <61-02 base> --repo genesis`; answer every line OK / VIOLATION / N/A with file and line.
   Record each sub-spec's base from its As built.
2. Gates on a clean tree: backend `pytest` + `ruff` (genesis, parser, kiro-agent-sdk); web `npm run lint && npm run
   typecheck && npm test`; `npm run build`, then `git show --stat <sha> -- web/static` after the build settled (L-089).
   The genesis-workflows `sync-application` tests against this genesis (unchanged repo, D13).
3. **One CI run of the candidate before the release commit** (L-112), including the clean-install job.
4. Hardening checks:
   - **The KB is unchanged (D7):** 61-05's golden test exists and passes; no diff under `kb_objects` /
     `kb_dependencies` writers or `_TYPE_SPECIFIC_FIELDS`; `KB_FORMAT_VERSION` 1; `blob.py`, `publish_kb`,
     `hydrate_from_blob` untouched (D16).
   - **No expression stored (ADR-037):** the SAIL-marker scan over real facts.
   - **Catalog:** the coverage test asserts an empty `PENDING`; read the report (61-10 §5) row by row for every `edit`,
     `confirm`, `never` and `dedicated` row against 61-10 §3 — especially self-widening routes (copilot config, chat
     mode, permission answers, allowlists, custom agents, Resolve proposals), secret writes, chat sends, the board-move
     and Implementation rows (ADR-068), Finalize (ADR-060), test executions (ADR-082).
   - **Executor:** the check order of 61-14 §3; one-shot confirmations bound to the argument hash; the path-parameter
     corpora (L-128, L-088); dispatch through the app's own routes; the 64 KB cap; a refused `never` action never
     dispatches even when the permission handler allows the tool call (L-131).
   - **Trust:** one `CONFIRM_TOOLS` home (L-109); `run_action` never auto-approved; read-only, stage and Resolve
     profiles unchanged; the sub-agent target holds no confirm tool (ADR-101); the 61-15 probe verdicts.
   - **Page descriptions:** no secret, body, message or memory text in any builder (the forbidden-keys test); the prompt
     block escapes its content; `PAGE_DESCRIPTION_PENDING` empty; the registry parity both ways (L-122).
   - **Every consumer kept (L-094):** the Chat page copilot's launch dialog, gate card, terminal card and supervised-runs
     strip still work; stage chats and Resolve unchanged.
   - **Tokens, controls, page parts:** ADR-093 and ADR-097 guards green with no new allow-list entry; no opacity
     modifier on a `var()` colour (L-123); the Data model page omits its breadcrumb and description **only** through the
     shared page header's option (D17), and no other page lost its breadcrumb.
   - **Contract additions after 61-02** (umbrella §10 (6)): each has its model, type, fixture and both-sides test; old
     payloads still parse; refusals are `{detail, code}` everywhere.
   - **Evidence:** fixtures, probe outputs and screenshots synthetic or redacted (L-129).

## 2. Live acceptance (on a separate acceptance instance; the user confirms the visual items)

### 2.0 Environment (as 60-12 §2.0)

A detached worktree of the candidate; its own non-editable venv from `scripts/install-packages.sh`; a copy of **main**'s
state (it tracks the GSS app) at `~/.genesis-accept/61/state` — files by `rsync`, `genesis.db` and `memory.db` by
SQLite online backup only (L-125), secrets never printed; start on `:8770` / reports `:8870` with
`GENESIS_INSTANCE_NAME=accept-61`; first start runs m0035 and m0036 (record v34 → v36, `integrity_check`, row counts).
A second instance from **userb**'s state on `:8771` / `:8871` for A4. The dev environment must be reachable for A2–A3
(if it is down, record those rows Not run, L-111). Teardown after the verdict: stop both, delete
`~/.genesis-accept/61/`, remove the worktree; record it. Nothing in the fleet is changed or restarted.

### 2.1 Rows

| # | Check | Pass |
|---|---|---|
| A1 | Migrations on the copies | v36, integrity ok, FK check empty, counts unchanged |
| A2 | Data model tab on GSS → "Build data model" (a full refresh from Appian) | `ready`; counts match 61-07's As built within the app's changes since; the user spot-checks five tables in Appian Designer, one with all three representations |
| A3 | Change one record type in dev, run an incremental sync | still `ready`; the change shows; nothing removed |
| A4 | On the userb copy after a Hub pull | `not_built` or "KB changed since" with the Build button (D16) |
| A5 | Every item of 61-03's As built "What it shows" (rev 2) on GSS, including the four zoom levels, the drawer, details, focus, find path and the states | the user confirms it matches the approved mockup |
| A5a | Lines between groups (D21): "Always" on, then hover, in each grouping × display, both data sizes | 61-25's checks: 0 lines through a box or label, 0 shared segments; the user confirms none crosses a box |
| A5b | Tick four tables → Show only these; Export PDF of the overview (landscape, on screen), the whole view (portrait), a focus and the picked tables (D20) | each PDF is one page with the title line and end marks and no app chrome |
| A6 | 61-08 §4 probe on GSS and the synthetic model, 1280 / 1440 / 1920, Light / Dark | p95 ≤ 33 ms at 1440; layout ≤ 3 s; numbers recorded |
| A7 | Keyboard-only path through list, panel, focus, find path | complete without the canvas |
| A8 | The user reads the catalog report's `confirm` and `never` lists | the user approves or names changes (D14 (1)) |
| A9 | Drawer on Schedules, an application's Data model, a run, a story, Settings: "what is this page showing?", "which of these is failing?" | answered without explanation, matching the page |
| A10 | An edit (rename a test schedule made for A10): Allow once; then Allow for this chat and a second edit with no card; New chat → card again | as stated; audit rows `once`, `chat`, `grant` |
| A11 | A confirm action on an acceptance-made item (delete the test schedule): card with no chat option; a Deny; a 600 s timeout (or a shortened wait in a test build, recorded) | denied rows audited; nothing deleted on Deny |
| A12 | Ask to set a secret, to switch off the copilot, to update Genesis | refused in plain words; a Fill-in card for the secret |
| A13 | An Open card and a Fill-in card for each of the six forms | the page or the pre-filled form opens; no secret pre-filled |
| A14 | The Implementation lane start on a test story: card only, then **Deny** | the card shows the rollback link (ADR-068); nothing written to Appian |
| A15 | The dedicated tools: start a run with the launch dialog, relay a gate answer, cancel | as before Phase 61 |
| A16 | Kill-switch off | the drawer opens read-only with its banner; no cards |
| A17 | 11 quick edits in one minute (scripted, on test items) | the 11th → `rate_limited`, explained |
| A18 | A long turn, navigate across three pages, close the drawer | the turn finishes; the running then done mark; no toast or bell entry for the drawer's session; the reply is there on reopen |
| A18a | A card waits; reload the page, then open the session on the Chat page in a second tab (D24) | the waiting card shows in both and can be answered from either; the other updates |
| A19 | Drawer widths 1024 / 1280 / 1440 / 1920 × Light / Dark, and a frame just under and over 1200 px | overlay below 1200, docked from 1200; the page ≥ 480 px; the bell clear; follow holds while streaming; the user confirms the Floating look |
| A20 | One turn each on the Chat page, a stage chat and Resolve | unchanged behaviour |

## 3. Verdict

SHIP when every row passes or is recorded Not run with its reason and the user accepts that (L-111); otherwise
NEEDS_CHANGES with numbered findings for 61-27.

## As built

_Not run yet._

## Context manifest

```toml
areas    = []
adrs     = ["ADR-037", "ADR-068", "ADR-082"]
lessons  = ["L-088", "L-089", "L-090", "L-094", "L-109", "L-110", "L-111", "L-112", "L-122", "L-123", "L-125", "L-128", "L-129", "L-131", "L-143"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-12-review-and-acceptance.md"]
upstream = ["61-13", "61-15", "61-17", "61-20", "61-22", "61-25", "61-26"]
```
