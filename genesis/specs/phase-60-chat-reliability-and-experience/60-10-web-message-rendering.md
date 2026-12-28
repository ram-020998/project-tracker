# 60-10 — Web: message rendering, cards, the sub-agent panel and motion

> **Status:** **BUILT 2026-12-29** (genesis `8519ac29`..`a887aa3d`, local; base `661c5feb`; review SHIP at round 2,
> confirmed at round 3; As built below). SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/render/` new, `web/src/features/chat/`,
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

**BUILT 2026-12-29, review SHIP at round 2, confirmed at round 3** (`reviews/60-10-review.md`). No live acceptance here (60-12 owns it,
L-111): main and userb were not touched and nothing ran against a real kiro-cli; every screen below is from the jsdom
tests and the probe's mock server.

- **Base:** genesis `661c5feb` (master, v0.86.1 + 60-02/60-04..60-09, local).
- **Commits (genesis master, local, not pushed or tagged):** `8519ac29` (all source, tests, fixtures, the probe);
  `931ebedd` (`web/static` only, 95 files); `2015299f` (review round 1 fixes, source only); `0d870abc` (`web/static`
  only, 88 files; `git show --name-only` lists nothing outside `web/static`, and a rebuild afterwards left
  `git status --short --untracked-files=all` empty); `4cfd5e9c` (test only: the M1 pin); `4dd2563a` (review round 2
  fixes r2-m1, r2-n1, r2-n2: source and tests); `82766c56` (`web/static` only, 86 files; the rebuild afterwards left the
  tree clean); `a887aa3d` (test only: r3-n1, the reviewer's proposed test, with its mutation failing it; not
  re-reviewed, being the reviewer's own fix to a test).
- **Dependencies (D7 (3), (4); ADR-027):** `highlight.js` **11.12.0** and `diff` **9.0.0**, pinned exactly, installed
  from registry.npmjs.org (as 60-09's).
- **Contract change (60-04 §4.8 first, amended 2026-12-29):** `ToolLine.segment`, the reply segment the call comes
  before (the live `agent.tool_call` frame's own `segment`); null on a sub-agent's own lines and on lines stored before
  60-10. Set in `genesis/chat/turns.py` (`_new_line` / `_update_line` take `segment`; `_tool_call` / `_tool_update`
  pass `len(self.segments) - 1`), declared in `genesis/chat/wire.py` (`Field(default=None, ge=0)`, so old rows parse).
  Without it a stored reply could not put its tool groups between the same two texts as the live one (L-109). The
  reviewer accepted it as additive.

### Parts built (§2–§4)

New folder `web/src/features/chat/render/`:

| File | What |
|---|---|
| `model.ts` | One `ReplyModel` from `replyFromTurn` (live / snapshot / settling) or `replyFromMessage` (stored). `partsOf` interleaves lines by `segment`; an `invoke_sub_agent` line is its own part, so its card never sits inside a fold; an ended turn's still-open lines read done or cancelled as `turns.py` `_store` stores them (no icon change at the swap, L-138). Also `splitTitle`, `serverOf`, `elapsedText`, `NO_CONTINUE_CODES`, `SETTINGS_CODES`. |
| `Reply.tsx` | The one renderer for live, snapshot and stored replies. |
| `ToolLine.tsx` | §2.1: the 60-03 icons, a 28 px row, the server's title with its target in a mono chip, the server, an elapsed clock while running, the tool id as hover tip; "N tool calls" groups (open while newest in a live reply, folded after; the reader's toggle wins); lazy Input/Output with Formatted / Raw and the cut note; "Show details" opens it in the panel. |
| `ThinkingBlock.tsx` | §2.2: collapsed, one-line live tail, breathing `brain`, body ≤ 360 px that follows its tail, copy; "Thinking" / "Thoughts". |
| `TurnEndCard.tsx`, `endText.ts` | §2.3: limit (per `limit.kind`), the unconfirmed-cancel variant, error (code; no Continue for `command_failed` and the sign-in / kiro-cli / model codes, which link Settings → Kiro), interrupted with Resume, a quiet Stopped line; `Rule`, `CompactionLine`, `GapMarker`, `ContinuedDivider`, `RerunNote` (6a). The words live in `endText.ts`, read by the cards and by `live/announce.ts`. |
| `continue.ts` | Continue / Resume: one `POST …/continue` per session at a time (review m3). |
| `FileChips.tsx`, `FileDiff.tsx`, `diff.ts` | §2.5, 6a: chips per `FileChange`; jsdiff line diff in the panel (Changes / Before / After), "no change", `too_large` says why; render cost bounded (review m4, below). |
| `SubagentCard.tsx` | §2.6: on its `invoke_sub_agent` line; live frames, else the record; Badge per status; the refusal reason; no credit figure (D14). |
| `ChatSidePanel.tsx`, `panel.ts` | §3: one panel per thread, a zustand store per session, tabs (Radix `Tabs` with `TabsContent`) only when two or more are open; focus moves in only right after an open (`takeFocusDue`); Esc through the shell's `useEscape` stack, focus back to the opener. |
| `TurnFooter.tsx` | §2.7: duration, model with `AnsweredBy`, `CreditBadge` + the provenance chip. |
| `WorkingStrip.tsx` | §2.7a: above the composer while a turn runs (elapsed, tool count, current step, limit); not a live region. |
| `ChatMarkdown.tsx`, `markdown.ts`, `liveTail.ts` | §2.8: `MarkdownView` gained `components` and `rehypePlugins` props; tables through `DataTable` with Copy as Markdown / CSV; `holdBackTable` (after KiroCrew `streamingTable.ts`), `hideOpenMarkers`; the word-fade spans and caret (no spans under reduced motion). |
| `highlight.ts`, `hljs.ts` | highlight.js core + bash, json, python, sql, typescript, xml and a SAIL grammar of our own, in its own lazily imported chunk (L-015). |
| `hooks.ts`, `context.ts`, `copy.ts` | On-demand reads through `chatWireApi` (`qk.chat.toolIO|change|subagent`), the thread's session context, copy with a "Copy failed" state. |

Changed: `live/rows.tsx` and `live/Transcript.tsx` draw through `Reply` (row keys `m:<seq>` / `turn:<turn_id>`
kept); `Transcript` provides the session context, hosts the panel, pushes the rows aside only when its own section is
≥ 944 px wide (a `ResizeObserver`; review M1), hides the minimap while the panel is open, and takes an `announce` prop;
`ChatThread.tsx` and `ResolveTab.tsx` put the `WorkingStrip` above the composer (`Composer.tsx` untouched); 60-09
review m6: `ResultCard` takes `live={false}` in the transcript and a failed proposal is no `role=alert`, both said once
through the thread's polite region; `cards.tsx` opacity-modifier borders replaced with tokens (L-123);
`styles/index.css` the three springs as `linear()` custom properties, the chat motion classes, the hljs token colours
(the 60-03 `.tk-*` table) and a reduced-motion block; `tailwind.config.ts` names them; `shared/ui/icons.ts` adds
Brain, CodeXml, FileDiff, FilePen, LockKeyhole, OctagonX, ScissorsLineDashed, ShieldX, Unplug, WrapText;
`documents/renderers/fenced.ts` (new, shared block-vs-inline rule); `lib/query/keys.ts`; `types/chat.ts`
(`ToolLine.segment`); `live/reduce.ts` copies `f.segment`. Removed: `AssistantBlock`, `LiveAssistant`,
`LiveTurnBlock`, `stoppedUserSeqs` (callers: none left outside tests; `ThinkingTimeline` and `showTools` remain only in
run-detail).

### Tests

- **Web:** `render/render.test.tsx` 38 tests: live frames = snapshot partial and ended turn = stored row
  (innerHTML compared), segment placement, old rows, title split, group fold, lazy Input/Output, cut note, thinking,
  every end card and the shared words, stored card rows, diff (HTML no markup, no change, too_large, fold), sub-agent
  card live and stored, panel tabs with axe, table copy (CSV escapes commas and quotes), clipboard refusal, held-back
  table, lazy highlight + SAIL, open markers, live tail with and without reduced motion, footer, working strip; round 1:
  m1 through `useThreadRows`, m3 double click, m2 Esc stack order, m4 one text node; round 2: the M1 push/overlay pin
  (the section's width stubbed at 943 / 944 / 500 / 1120 px; geometry stays the probe's), r2-m1 the 2,000-row cap and
  its "N more lines" with a fold past the cap (2,252 lines in 2,209 rows; r3-n1), r2-n1 a live file growing past the
  compare limit while Changes is picked (waits for the 3 s refetch; explicit timeouts, L-135), and in
  `resolve.test.tsx` r2-n2 the accept announcement is exactly "Accepted". jest-axe on every part.
  `thread.test.tsx`, `steer.test.tsx`, `steering.test.ts`, `resolve.test.tsx` updated; fixtures `snapshot-partial`,
  `snapshot-cards`, `subagent-record`, `subagent.update` and `phase60-contract.test.ts` carry `segment`;
  `session-stopped.json` re-recorded with `GENESIS_WRITE_CONTRACT_FIXTURES=1` (review m5).
- **Backend:** `tests/test_chat_turns.py::test_a_tool_line_carries_the_segment_it_comes_before_live_partial_and_stored`.
- **Mutations, each failing its test and reverted:** the reducer dropping `segment`; the ended-turn status mapping
  removed; `role=alert` restored; word spans under reduced motion; backend `_tool_call` without `segment`; the continue
  guard; `canContinue` requiring idle; round 2: the push ignoring the thread width (`sectionW >= 0`, fails "thread
  943 px"), the diff without its row cap, the old Changes view rule, `linesPast` counting rows, the component counting
  rows again (r3-n1), and Resolve saying the full accept title.
- **Gates:** web `npm run lint` 0 errors (20 old warnings), `npm run typecheck` clean, `npm test` **142 files, 2171
  passed** at `a887aa3d` (2167 at `2015299f`, 2168 at `4cfd5e9c`); `npm run build` then `web/static` committed alone
  (above); highlight.js is its own chunk (`hljs-BBYfzvit.js`, 45.3 kB, `hljs-BAsWIFOq.js` before round 2), the only
  asset with `registerLanguage`. Backend `ruff check genesis` clean; full `pytest -q -p no:warnings` at `0d870abc`:
  **3518 passed, 5 skipped**, 0 failed (23 min 4 s; no backend file changed after `8519ac29`).

### Real-browser probes (L-090)

`scripts/probes/phase60-10-rendering.mjs` (Vite from `web/`, `/api` and the socket proxied to an in-process mock
serving 60-04-shaped synthetic PRB/GSS content; Chromium from the playwright-appian checkout). Run **r4**
(`/tmp/genesis-probes/phase60-10-r4`, on the 2015299f source): **300 checks, all passed**. Coverage: 1024 / 1280 / 1440
× light / dark × Indigo / Ocean / Ember for the finished reply, sub-agents, end cards, the diff panel and contrast; a
running turn with reduced motion on and off; Resolve at 1100 / 1280 / 1440 in both themes. Numbers:
- Tool lines 28 px at every width; no sideways page scroll; Tailwind resolved in every run; 0 live regions in the rows.
- Chat page with the panel open: the section 952 / 960 / 1120 px at 1024 / 1280 / 1440 (≥ 944, so it pushes): the
  column 472 / 480 / 640 px beside the 440 px sheet.
- Resolve (review M1): the thread 500 / 680 / 840 px at 1100 / 1280 / 1440, so the panel overlays and the rows keep
  468 / 648 / 768 px (`pr` 16 px). r3 (282 checks, the pre-fix run) did not open Resolve; the reviewer's arithmetic put
  the rows there at about 4 px at 1100 px before the fix.

Screenshots looked at, not only the checks; a curated set (synthetic content only, L-129) is in
`evidence/60-10/` with `result.json`: `finished-1280-light-indigo`, `finished-1440-dark-ocean`,
`finished-1024-light-ember`, `subagents-1440-light-indigo`, `panel-1440-dark-ocean`, `panel-1280-light-indigo`,
`panel-resolve-1100-light`, `panel-resolve-1280-dark`, `ends-1280-light-ember`, `ends-1024-dark-indigo`,
`running-tools-1280-light-indigo-motion`, `running-text-1280-light-indigo-reduced`.

### Review

- **Round 1 (`8519ac29` + `931ebedd`): NEEDS_CHANGES.** M1 the panel's push rule read the viewport, not the thread, and
  squeezed Resolve's transcript to a sliver; m1 the unconfirmed-cancel disabled Continue was unreachable from the
  thread (its test used a host input that never occurs); m2 a document Esc listener instead of the shell's Esc stack;
  m3 Continue could be sent twice; m4 Before/After drew every line of a 2 MiB file; m5 a hand-edited recorded fixture;
  n1 tab triggers without `TabsContent`; n2 the elapsed-clock map grew; n3 an accept's announcement guessed the run's
  next state. All fixed in `2015299f` (+ `0d870abc`).
- **Round 2 (`2015299f`, `0d870abc`, `4cfd5e9c`): SHIP.** Every round-1 finding fixed with a test (n2 without one, a
  nit); the reviewer's out-of-tree build matched `web/static`. Open: r2-m1 the 2,000-row cap untested and its "more
  lines" counted rows; r2-n1 a picked Changes view over a text grown past the compare limit read "The file is empty.";
  r2-n2 the n3 fix unpinned. All fixed in `4dd2563a` (+ `82766c56`).
- **Round 3 (`4dd2563a`, `82766c56`): SHIP.** The three fixed with tests (the reviewer re-ran the r2-n1 mutation);
  the out-of-tree build of `82766c56` matched `web/static` (96 assets). r3-n1 (nit): the component's use of
  `linesPast` was unpinned; fixed in `a887aa3d` with the test the reviewer proposed.

### Decisions / deviations

No ADR deviation (ADR-027/093/097: tokens, shared controls and page parts only; the ADR-093 lint guard and the
ADR-097 page guard green with no new allow-list entry). Mockup deviations, each with its reason:
1. **"Thoughts", not "Thought for N s":** no thought timing is stored, so a stored row and an ended live one would
   disagree.
2. **No time in the reply head:** the footer carries the duration; the head stays the mark and name.
3. **File chips without +N / −N:** the counts need the change's before/after, read only when the diff opens; a chip
   per change would be one read each.
4. **No model in the sub-agent panel:** the record has none (60-04 §4.7).
5. **"Change turn time limit"** shows only when a host passes `onChangeLimit` (60-11 §5 wires it).
6. **Continue / Resume only on the newest reply**, shown disabled until the chat is idle (review m1: the button appears
   once nothing is live in the view or on its way, and stays disabled with "Wait until this chat is idle" while the
   server's `status` says running).
7. **Compaction during a turn is a transient row** (`session.status`, not stored); a stored `/compact` / `/clear` row
   draws the same line.
8. **Footer duration:** `turn.ended.duration_ms` live, `usage.turn_duration_ms` stored.
9. **The minimap hides while the panel is open** (the pushed column reaches the panel; the rail would sit on it).
10. **The panel pushes the rows only when the thread is ≥ 944 px** (its 440 px sheet and gaps, 464 px, beside a
    480 px column, the Chat page at 1280 px); a narrower thread (Resolve beside its 280 px facts column, a stage chat in
    a narrow window) gets the panel over it. §3's "overlays below 1100 px" read the window; the thread's own width is
    what decides whether the rows stay readable (review M1).
11. **The jump pill's spring is on an inner element:** its transform would undo the outer one's centring.
12. **`CreditBadge`'s "*"** for a partial figure stays beside the provenance chip (the shared badge's own mark).
13. **Not built:** the plan checklist (§2.4, D15: 60-08 §2a failed) and the sub-agent credit line (D14).
14. **"Stopped" moved from the user bubble to the reply** (§2.3); `stoppedUserSeqs` removed.

### Lesson candidates

- (a) A recorded contract fixture whose drift check compares keys only does not prove a hand-typed value for a new
  field: re-record it with its producer (`GENESIS_WRITE_CONTRACT_FIXTURES=1`) rather than edit it (review m5; L-011 /
  L-083 corollary).
- (b) A streaming renderer that splits the newest words into spans breaks `getByText` on the live text: match the
  deepest element whose whole text is the string (`textOf` in `src/test/chat-live.ts`).
- (c) A layout rule for a component hosted on surfaces of different widths must read the component's own box (a
  `ResizeObserver`), not a viewport breakpoint; and the probe must open every host surface (M1: Resolve was never
  measured; L-090 Phase 51 corollary).

### Code-map changes

- `web/src/features/chat/render/` (new): the files in the table above, plus `render.test.tsx`.
- `scripts/probes/phase60-10-rendering.mjs` (new).
- `web/src/features/documents/renderers/fenced.ts` (new); `MarkdownView` takes `components` and `rehypePlugins`.
- `live/Transcript.tsx` hosts `ChatSidePanel` and `ChatSessionContext`, and takes `announce`; `live/parts.tsx` keeps
  only the status line (`LiveTurnBlock` gone); `messages.tsx` loses `AssistantBlock` / `LiveAssistant`.
- `genesis/chat/wire.py` `ToolLine.segment`; `genesis/chat/turns.py` sets it.
- `ResolveTab.tsx`: `ResultCard` takes `live`; `resultOf` split out.

### For 60-11 (composer and actions)

- Wire `onChangeLimit` into `EndActions` (rows build it; the limit card shows the button only when it is given), and
  the footer's copy menu (§2 of 60-11; `TurnFooter` has no menu yet).
- `Composer.tsx` is untouched; the `WorkingStrip` sits above it in `ChatThread` and `ResolveTab`.
- The queue UI (`SessionView.queue`) is still unrendered; 60-09's notes stand (keep a queued text on screen until its
  row is read; `settling` holds one turn).
- `chatLive().ackNotification` still has no caller (60-09 review n2).
- Continue goes through `render/continue.ts` (`useContinuing`); a composer-side Continue should use the same guard.

### For 60-12 (acceptance)

- Live: every end card from a real turn (a limit with an unconfirmed stop, an error, an interrupted turn after a
  restart), a sub-agent card and panel, a stage chat's file chip and diff, tool lines with real Appian titles.
- Re-run `scripts/probes/phase60-10-rendering.mjs` (and 60-09's) on the fleet build, including Resolve and a stage
  chat.

### For genesis-docs

- The architecture docs (`docs/architecture/modules/web-app.md`, `chat-and-skills.md`) still describe the pre-60-10
  message pieces; add `render/` and `ToolLine.segment`.

## Context manifest

```toml
areas    = ["chat", "web-shell"]
adrs     = ["ADR-027", "ADR-032", "ADR-055", "ADR-075", "ADR-093", "ADR-097"]
lessons  = ["L-007", "L-015", "L-030", "L-055", "L-069", "L-089", "L-090", "L-109", "L-123", "L-129"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/styles/**", "genesis/web/src/shared/ui/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md"]
upstream = ["60-03", "60-04", "60-07", "60-08", "60-09"]
```
