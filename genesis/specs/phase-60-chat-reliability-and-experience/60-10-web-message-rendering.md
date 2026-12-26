# 60-10 — Web: message rendering, cards, the sub-agent panel and motion

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/render/` new, `web/src/features/chat/`,
> `web/src/styles/`, `web/src/shared/ui/` only for a generic part another page could use). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-09 (S8). **The approved 60-03
> mockup (`dev-mockups/d-chat.html`, the revision named in 60-03's As built) is the visual reference: match it.**
> Implements D4 items 1–8 and 17.

## 1. Rules for every part

- Tokens only, page parts and shared controls only (ADR-097, ADR-093, ADR-027); no `bg-x/NN` on var() colours, use
  the `*-subtle` tokens (L-123); `lucide-react` icons (already a dependency); no `<Button asChild>` (L-069).
- Every part renders the same from a live frame, the snapshot's `partial` and a stored row: one model built by 60-09's
  store, one renderer (L-109). Old rows (no `meta`) render as today.
- Every interactive part has a keyboard path and a jest-axe test.

## 2. Parts (D4 items 1–8)

1. **Tool lines** (`ToolLine.tsx`): status icon (running spinner; done, failed, denied, cancelled as the mockup's icon
   set), the server-built `title` and `target` (never rebuilt here, 60-08 §2), a hover tip with the tool id, an
   elapsed clock while running. A run of consecutive lines folds into **"N tool calls"** (expanded while the turn
   runs, collapsed after); a line expands to **Input / Output** loaded lazily from `GET …/tools/{id}` with a
   Formatted / Raw toggle for JSON and the truncation note (60-04 §2.2). Tool lines show on all three surfaces
   (today's `showTools={false}` goes).
2. **Thinking** (`ThinkingBlock.tsx`, replacing `ThinkingTimeline.tsx` in chat): collapsed by default; while thoughts
   stream, the collapsed row shows a one-line live tail (last ~200 characters, faded at the left); expanded body
   max ~360 px, follows its tail until the reader scrolls it, copy button; label "Thinking" while live, "Thought for
   N s" after.
3. **Abnormal-end cards** (`TurnEndCard.tsx`), one per `outcome` (60-04 §4.1):
   - `limit`: "This turn hit the <N-minute|N-hour> limit and was stopped. Work already written is still there;
     nothing was rolled back." (per `limit.kind`: the silence, tool-stall, failed-compaction or backstop wording) with
     **Continue** and **Change turn time limit** (60-11 §5); `cancel_ack: "unconfirmed"` adds "Kiro did not confirm the
     stop; wait until this chat is idle before continuing" and disables Continue until `status` shows idle.
   - `error`: the error's plain detail and code, **Continue** when the session is usable, the model-unavailable and
     sign-in cases pointing to Settings → Kiro.
   - `interrupted`: "Genesis restarted while this turn was running." with **Resume** (= continue).
   - `stopped`: a quiet "Stopped" line (today's label, moved from the user bubble to the reply).
   - **Compaction** (`session.status`): a divider "Compacted the conversation (context N %)" / "Compaction failed".
   - **Gap marker** (60-09 §2) and **Continued** divider (60-05 §7).
4. **Plan** (`PlanChecklist.tsx`): the latest `agent.plan` entries with pending / in-progress / done states, pinned
   above the composer while the turn runs and folded into the reply after.
5. **File chips and diffs** (`FileChips.tsx`, `FileDiff.tsx`): a chip per `FileChange` (name, create/update);
   clicking opens the diff in the side panel (§3), computed with `diff` (jsdiff, D7 (4)) from `GET …/changes/{id}`,
   line view with added/removed tokens, "too large to diff" when 60-08 skipped it. Stage chats keep their existing
   document actions; `SessionOutputs` stays below the thread.
6. **Sub-agent card** (`SubagentCard.tsx`, only if 60-07 was built): agent name, state icon, tool count, credits;
   click or Enter opens the side panel on it; a refused sub-agent shows its reason.
7. **Footer** (`TurnFooter.tsx`): duration, model (with today's `AnsweredBy` fallback note), credits
   (`CreditBadge`, real with provenance, ADR-032), the copy menu (60-11 §2).
8. **Markdown** (`MarkdownView` extended, no new markdown dependency): tables with a toolbar (copy as Markdown, copy
   as CSV); fenced code with `highlight.js` core loaded lazily with the languages of D7 (3), a header with the
   language and copy, wrap toggle; an incomplete trailing table is held back while streaming (KiroCrew
   `streamingTable.ts`); mermaid stays lazy (L-015).

## 3. The side panel (`ChatSidePanel.tsx`)

One right-hand panel per thread, opened by a sub-agent card, a file chip or "Show details" on a tool line; tabs
inside it only for what is open (a sub-agent, a diff, a tool's Input/Output). Sub-agent view: status, model, input,
thinking (the §2.2 block), output (markdown, live), tool lines, credits (from `subagent.*` frames and `GET
…/subagents/{child_id}`). Esc closes it and returns focus to the opener (D10 (9)); focus moves into it on open; it
overlays the thread below 1100 px (the Phase 58 panel rule). Its open state is per session.

## 4. Motion (D4 item 17, D7 (1))

All in CSS (`web/src/styles/chat-motion.css` or the Tailwind config), spring curves as CSS `linear()` stops sampled
from a spring (60-01 §6): disclosure open/close (thinking, tool groups, details) on `grid-template-rows` 0fr → 1fr;
the side panel slide; the live-tail fade and blinking caret on the streaming block only; tool spinner; the plan tick;
a soft entry for new tool lines. Under `prefers-reduced-motion: reduce` every animation is off (the caret static, no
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
