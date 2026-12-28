# 60-10 — Web: message rendering, cards, the sub-agent panel and motion

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/render/` new, `web/src/features/chat/`,
> `web/src/styles/`, `web/src/shared/ui/` only for a generic part another page could use). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-09 (S8). **The approved 60-03
> mockup (`dev-mockups/d-chat.html`, revision 1, approved 2026-12-27) is the visual reference: match it**, including
> its icon and colour table, motion tokens and "how this differs from KiroCrew" list (60-03 As built). Two things it
> shows are not built: per-sub-agent credits (D14) and anything 60-02 showed the engine does not send (see §2).
> Implements D4 items 1–8 and 17.
> **Read first: 60-09's As built "For 60-10"** (genesis `22aa31c7`..`661c5feb`):
> - Render from `SessionView` (`live/reduce.ts`): `turn` and `settling` (`segments`, `thoughts`, `tools`, `files`,
>   `subagents`, `plan`, `ended`), `subagentCards` (latest frame per child), `messages[].meta`. Replace `LiveTurnBlock`
>   (`live/parts.tsx`) and the message pieces in `messages.tsx`, **keeping the row keys** (`m:<seq>`,
>   `turn:<turn_id>`) so the swap stays one change.
> - Smooth with `useSmoothStream(text, live)`, `live = !turn.ended`.
> - The end cards' text stays in line with `endAnnouncement` (`live/announce.ts`). **No row may be a live region of its
>   own** (the thread test counts them). With the Resolve restyle, fix review m6: Resolve's `ResultCard` and the
>   failed-proposal alert are announced once through the thread's polite region, not again when scrolled back into
>   view.
> - `cards.tsx` uses `border-warning/40`, `border-danger/40`, `border-warning/50`, which generate no CSS (L-123):
>   replace them with tokens.

## 1. Rules for every part

- Tokens only, page parts and shared controls only (ADR-097, ADR-093, ADR-027); no `bg-x/NN` on var() colours, use
  the `*-subtle` tokens (L-123); `lucide-react` icons (already a dependency); no `<Button asChild>` (L-069).
- Every part renders the same from a live frame, the snapshot's `partial` and a stored row: one model built by 60-09's
  store, one renderer (L-109). Old rows (no `meta`) render as today.
- Every interactive part has a keyboard path and a jest-axe test.

## 2. Parts (D4 items 1–8)

1. **Tool lines** (`ToolLine.tsx`): status icons as approved in 60-03 (lucide: running `loader-circle` spinning
   `text-primary`; done `circle-check` `text-success`; failed `circle-x` `text-danger` + "Failed"; denied `shield-x`
   `text-warning` + "Denied" in `warning-on-subtle`; cancelled `circle-dashed` `text-fg-subtle` + "Cancelled"; waiting
   for approval `lock-keyhole` `text-warning`), 28 px rows with the object in a mono chip, the server-built `title` and
   `target` (never rebuilt here, 60-08 §2), a hover tip with the tool id, an elapsed clock while running. A run of
   consecutive lines folds into **"N tool calls"** (`wrench` on a `surface-2` row with per-status counts and the first
   object names), expanded while the turn runs, collapsed after; a line expands to **Input / Output** loaded lazily
   from `GET …/tools/{id}` with a Formatted / Raw toggle for JSON and the truncation note (60-04 §2.2). Tool lines show
   on all three surfaces (today's `showTools={false}` goes).
2. **Thinking** (`ThinkingBlock.tsx`, replacing `ThinkingTimeline.tsx` in chat): collapsed by default; while thoughts
   stream, the collapsed row shows a one-line live tail (last ~200 characters, faded at the left); expanded body
   max ~360 px, follows its tail until the reader scrolls it, copy button; label "Thinking" while live, "Thought for
   N s" after.
3. **Abnormal-end cards** (`TurnEndCard.tsx`), one per `outcome` (60-04 §4.1):
   - `limit`: "This turn hit the <N-minute|N-hour> limit and was stopped. Work already written is still there;
     nothing was rolled back." (per `limit.kind`: the silence, tool-stall, failed-compaction or backstop wording) with
     **Continue** and **Change turn time limit** (60-11 §5); `cancel_ack: "unconfirmed"` adds "Kiro did not confirm the
     stop; wait until this chat is idle before continuing" and disables Continue until `status` shows idle. Both
     variants add "A tool that was already running may still complete its work." (60-02 §1.5: the engine answers
     `cancelled` at once while a started MCP call runs to its end).
   - `error`: the error's plain detail and code, **Continue** when the session is usable, the model-unavailable and
     sign-in cases pointing to Settings → Kiro. A failed `/clear` or `/compact` (`code: "command_failed"`, a command
     row, 60-05 decision 3) shows the error without Continue.
   - `interrupted`: "Genesis restarted while this turn was running." with **Resume** (= continue).
   - `stopped`: a quiet "Stopped" line (today's label, moved from the user bubble to the reply).
   - **Compaction** (`session.status`): a divider "Compacted the conversation (context N %)" / "Compaction failed".
   - **Gap marker** (60-09 §2) and **Continued** divider (60-05 §7).
4. **Plan** (`PlanChecklist.tsx`, only if 60-08 §2a passed, D15) — **NOT BUILT: 60-08 §2a FAILED** (2026-12-28; no
   `todo_list` tool on kiro-cli 2.37.1's v3 engine; `specs/backlog/phase-60-follow-ups.md` §1). Was: the latest `agent.plan` entries (from kiro-cli's
   `todo_list` tool) with pending / in-progress / done states as the approved mockup draws them (`list-checks` card,
   thin primary bar; steps circle / loader / circle-check), pinned above the composer while the turn runs and folded
   into the reply after. Read-only.
5. **File chips and diffs** (`FileChips.tsx`, `FileDiff.tsx`): a chip per `FileChange` (name, create/update);
   clicking opens the diff in the side panel (§3), computed with `diff` (jsdiff, D7 (4)) from `GET …/changes/{id}`,
   line view with added/removed tokens, "too large to diff" when 60-08 skipped it. Stage chats keep their existing
   document actions; `SessionOutputs` stays below the thread.
6. **Sub-agent card** (`SubagentCard.tsx`): placed on the parent's `invoke_sub_agent` tool line whose `tool_call_id`
   equals the record's `parent_tool_call_id` (60-07 As built "For 60-10"); the line's status mirrors the record
   (`denied` for a refusal). Live from `subagent.started|update|ended` (counts, `last_tool` for the running line);
   after a reload mid-turn from `turn.partial.subagents` (read each with `chatWireApi.subagent`); stored from
   `meta.subagents`. `bot` on a `primary-subtle` tile, agent name, a status Badge (Running with a
   spinner, Done with `circle-check`), tool count; **no credit figure** (D14: the turn footer's total includes it);
   click or Enter opens the side panel on it; a refused sub-agent shows the engine's reason.
6a. **From 60-08's As built "For 60-10":** use `ToolLine.title` / `target` as given (never build one); a
   `file.changed` frame carries one `change_id` per path per turn (re-sent on each write) and `meta.files` is the final
   list; an empty diff (a file written back to its first content) reads "no change"; a `too_large` change (not text,
   over 2 MiB, past the turn's budget, or removed by the end) has no text and says why; `kind: "html"` diffs are
   already visible text; `meta.rerun` (`via`, `error`) can show a small "Restarted from a summary" note when a rerun
   fell back to the preamble.
7. **Footer** (`TurnFooter.tsx`): duration, model (with today's `AnsweredBy` fallback note), credits
   (`CreditBadge`, real with provenance "metered", or "partial" on a turn that ended early, ADR-032; no "incl. N from
   sub-agents" line, D14), the copy menu (60-11 §2).
7a. **Working strip** (from the approved mockup): one strip above the composer while a turn runs: elapsed time, tool
   count, the current step, and the turn limit; it replaces today's "Thinking…" line.
8. **Markdown** (`MarkdownView` extended, no new markdown dependency): tables with a toolbar (copy as Markdown, copy
   as CSV); fenced code with `highlight.js` core loaded lazily with the languages of D7 (3), a header with the
   language and copy, wrap toggle; an incomplete trailing table is held back while streaming (KiroCrew
   `streamingTable.ts`); mermaid stays lazy (L-015).

## 3. The side panel (`ChatSidePanel.tsx`)

One right-hand panel per thread, opened by a sub-agent card, a file chip or "Show details" on a tool line; tabs
inside it only for what is open (a sub-agent, a diff, a tool's Input/Output). Sub-agent view: status, model, `input`,
`thoughts` (the §2.2 block), `text` (the child's own words, markdown, live), `tools`, and `output` (its result, or the
engine's refusal reason when `denied`) (from `subagent.*` frames and `GET
…/subagents/{child_id}`); no credit figure (D14). Esc closes it and returns focus to the opener (D10 (9)); focus moves into it on open; as in the
mockup it is a floating rounded sheet that pushes the thread aside, and it overlays the thread below 1100 px (the Phase
58 panel rule). Its open state is per session.

## 4. Motion (D4 item 17, D7 (1))

All in CSS, with the three spring curves the approved mockup defines as CSS `linear()` stops, copied into
`web/tailwind.config.ts` / the styles under the same names: `--spring-disclose` (stiffness 260, damping 26: 528 ms;
thinking, tool groups, details, plan), `--spring-panel` (400/40, critically damped: 461 ms; side panel, toast) and
`--spring-pop` (170/20: 626 ms; tool lines arriving, cards, the jump pill, queue cards, menus). Disclosures animate
`grid-template-rows` 0fr → 1fr; the word fade-in on the live tail (opacity + 2 px blur, 360 ms) and the blinking
caret on the streaming block only; tool spinner; the thinking icon's breathing; the working strip's sheen; the plan
tick; the quote-jump flash. Under `prefers-reduced-motion: reduce` every animation is off (the caret static, no
fades, instant disclosures), and `useSmoothStream` is immediate (60-09 §5). The motion's character follows the
mockup, not KiroCrew's.

## 5. Tests and gates

- Each part from fixtures (60-04 §7): live, snapshot and stored inputs give the same DOM; every `outcome` card; the
  unconfirmed-cancel variant disables Continue until idle; tool group fold/unfold; lazy Input/Output; diff of an HTML
  change shows no markup; table copy as CSV escapes commas and quotes; highlight.js loads only when a code block
  appears (a chunk check in the build output).
- jest-axe on every part; keyboard through tool lines, groups, cards and the side panel.
- **Real-browser probes** (L-090): each part against the mockup at 1024 / 1280 / 1440 px, light and dark, Indigo +
  two themes; reduced motion on and off; a screenshot set attached to the As built (synthetic content, L-129).
- Gates: web lint, typecheck, test, build; commit `web/static/` (L-089, L-030).

## As built

_(genesis-dev: base commit, parts, mockup deviations with reasons, probe screenshots, test counts, review verdict.)_

## Context manifest

```toml
areas    = ["chat", "web-shell"]
adrs     = ["ADR-027", "ADR-032", "ADR-055", "ADR-075", "ADR-093", "ADR-097"]
lessons  = ["L-007", "L-015", "L-030", "L-055", "L-069", "L-089", "L-090", "L-109", "L-123", "L-129"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/styles/**", "genesis/web/src/shared/ui/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md"]
upstream = ["60-03", "60-04", "60-07", "60-08", "60-09"]
```
