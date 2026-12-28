# Review 60-10 — base 661c5feb (genesis-review, 2026-12-29)

Reviewed: genesis `661c5feb..931ebedd` (8519ac29 source/tests/fixtures/probe, 931ebedd web/static only), both shas
resolve on master. Spec `60-10-web-message-rendering.md`, mockup `dev-mockups/d-chat.html` rev 1, 60-09 As built
"For 60-10".

What this change does: every assistant reply (live frames, the snapshot's partial, a stored row) is drawn by one
component (`render/Reply.tsx`) from one model (`render/model.ts`): tool lines and "N tool calls" groups with the 60-03
icon table and lazy Input/Output, a thinking block, end cards per `outcome`, file chips with jsdiff diffs, sub-agent
cards, a footer with metered credits, chat Markdown (lazy highlight.js, table copy, held-back tables, live word tail),
a per-session side panel and a working strip, all with the mockup's three springs and a reduced-motion block. The
backend adds `ToolLine.segment` so a tool line sits between the same two texts live, in the partial and stored.

## Checklist

Gates (run by me in this checkout):
- [OK] web `npm run lint` — 0 errors, 20 warnings (pre-existing count, as claimed).
- [OK] web `npm run typecheck` — exit 0.
- [OK] web `npx vitest run` — 142 files, 2163 passed.
- [OK] stale bundle — `npx vite build --outDir /tmp/6010-static` then `diff -r /tmp/6010-static web/static`: identical.
  `hljs-DtVkgjfN.js` is its own chunk and is the only asset containing `registerLanguage` (main `index-*.js` has none).
- [OK] `ruff check genesis` — All checks passed.
- [OK] backend targeted: `pytest tests/test_chat_turns.py tests/test_phase53_api_contract.py` — 43 passed.
- [see Not checked] full backend pytest — started; result appended below if it finished before this report was
  returned.
- [N/A] genesis-workflows / playwright-appian / kiro-agent-sdk gates — no file in those trees changed (the probe
  script is under `genesis/scripts/probes`; the checker maps it to browser-testing by path only).

ADRs:
- [OK] ADR-027 / ADR-097 — tokens and shared parts only; `git diff … -- web/src | grep '^+'` finds no raw palette
  colour and no `x-…/NN` opacity modifier; Badge, Button, SegmentedControl, Tabs, DataTable, MenuButton, Kbd from
  `shared/ui`; icons added through `shared/ui/icons.ts`.
- [OK] ADR-093 — no native `<select>`, date input or `window.confirm/alert/prompt` in the diff; lint clean.
- [OK] ADR-055 — light-first tokens; the probe's 282 checks cover light/dark × Indigo/Ocean/Ember.
- [OK] ADR-028 — reads go through `chatWireApi.toolIO|change|subagent|continueTurn` (`render/hooks.ts`,
  `live/rows.tsx:48`); query keys from `qk.chat.*` (`lib/query/keys.ts:195-198`).
- [OK] ADR-032 / L-016 — `TurnFooter.tsx` shows `CreditBadge` with the server's `provenance` (metered/partial), falls
  back to "unavailable" only when credits are null; no estimate, no per-sub-agent figure (D14).
- [OK] ADR-031/033 — nothing new mutates except Continue (`POST …/continue`, the person's click).
- [OK] ADR-075 — N/A in effect: no spec HTML is written; chat Markdown only.
- [N/A] every other ADR the checker listed (001–026, 029, 030, 034–099 not named above): the diff touches no
  workflow, engine, DB, registry, KB, test-execution, schedule, Hub or shell-nav code. The only backend change is an
  additive optional wire field (`wire.py:189`, `Field(default=None, ge=0)`), so old stored rows still parse.

Lessons:
- [OK] L-015 — highlight.js behind `import("./hljs")` (`render/highlight.ts:18`), own chunk (bundle check above);
  mermaid stays `MermaidView` (`ChatMarkdown.tsx` `code`).
- [OK] L-030 / L-089 — `web/static` committed in its own commit 931ebedd; fresh rebuild identical.
- [OK] L-069 — no `asChild` in the diff.
- [VIOLATION, see M1] L-090 — geometry probed at 1024/1280/1440 on the Chat page only; the push rule also applies on
  Resolve (a 280 px side column) and was never measured there.
- [OK] L-109 / L-011 — one model, one renderer; tests "the live frames and the snapshot's partial draw the same
  reply" and "the ended turn and its stored row draw the same reply" compare innerHTML; the contract test
  (`phase60-contract.test.ts:99`) and backend
  `test_a_tool_line_carries_the_segment_it_comes_before_live_partial_and_stored` pin `segment` live, partial and stored.
- [OK] L-123 — `cards.tsx` opacity borders replaced with `border-l-4 border-border border-l-<tone>` / `border-warning`.
- [OK] L-129 — probe and fixtures use synthetic PRB/GSS content; screenshots only under `/tmp/genesis-probes/`.
- [OK] L-055 — code blocks over 100 000 chars stay plain (`HIGHLIGHT_MAX`); diff folds long unchanged runs. See m4 for
  the Before/After views.
- [OK] L-007 — Markdown reuses `MarkdownView` (extended with `components`/`rehypePlugins`); no new Markdown dep.
- [OK] L-138 — ended live lines map running→done/cancelled as `turns.py _store` does (`model.ts:96-99`); the swap
  test asserts the icon.
- [OK] L-014 — jest-axe used as before; axe on tool groups, Input/Output, thinking, end cards, diff panel,
  sub-agent card, tables.
- [OK] L-094 — callers of the removed `LiveTurnBlock`, `AssistantBlock`, `LiveAssistant`, `stoppedUserSeqs`: grep
  finds none left outside tests; `ThinkingTimeline` / `showTools` remain only in run-detail (not chat).
- [N/A] the remaining lessons the checker listed (L-001…L-140 outside the above): no ACP, SSE, DB, workflow, CI or
  release code changed.

60-09 hand-offs:
- [OK] row keys `m:<seq>` / `turn:<turn_id>` kept (`live/rows.tsx:98,128`).
- [OK] `useSmoothStream(text, live)` on the newest text only (`Reply.tsx:27`).
- [OK] end-card words shared with `endAnnouncement` (`render/endText.ts`, `live/announce.ts:37,42`).
- [OK] no row is a live region (`grep role="status"|role="alert"|aria-live` in `render/` and `rows.tsx`: test files
  only); review m6 fixed — `ResultCard live={false}` in the transcript, failed-proposal `role=alert` gone, both said
  once through `Transcript`'s `announce` prop.

## Findings

### Blockers
None.

### Majors
- M1 **The side panel's push rule reads the viewport, not the thread, and squeezes Resolve's transcript to a sliver**
  (`live/Transcript.tsx:194` `panelOpen && "min-[1100px]:pr-[464px]"`). What: from a 1100 px viewport the scroll
  container always gets 464 px right padding. Problem: on Run Detail → Resolve the transcript is the left cell of
  `grid-cols-[minmax(0,1fr)_280px]` (`ResolveTab.tsx:554`), and Run Detail is not a canvas route, so the Runs context
  panel (248 px) is inline. At a 1100 px window the thread is 1100 − 72 − 248 − 280 = 500 px; after 464 px padding and
  `px-4` the rows get ~4 px. At 1280 px they get ~184 px (the Chat page at 1280 measured 480 px:
  `result.json` `panel@1280-light-indigo.column.w`). The probe only loads `/chat/<id>` (probe line 273), so L-090's
  real-browser geometry check never saw this surface. Fix: decide push vs overlay from the transcript section's own
  width (a `ResizeObserver` on the `<section>` Transcript already renders; push only when it is ≥ 464 px + the rows'
  minimum, e.g. ≥ 1000 px; otherwise overlay), and add a Resolve case at 1100 and 1280 to the probe. If skipped:
  opening a tool's details or a diff in Resolve on a normal laptop window makes the conversation unreadable until
  the panel is closed.

### Minors
- m1 **The unconfirmed-cancel "Continue disabled until idle" state is unreachable from the thread, and its test uses
  a host input that never occurs** (`live/rows.tsx:61-66`, `TurnEndCard.tsx:72-79`). What: the host passes
  `canContinue = quiet && newest` where `quiet` already requires `!view.running`, and `idle = !view.running`. So
  whenever `idle` is false, `canContinue` is false too and `ContinueButton` returns null; the disabled button with
  "Wait until this chat is idle" and the "Kiro is still busy…" line (`TurnEndCard.tsx:75-77`) never render. The test
  "limit, not confirmed … Continue disabled until the chat is idle" (`render.test.tsx:253`) drives `TurnEndCard`
  with `{canContinue: true, idle: false}`, a pair `useThreadRows` never builds. The spec (§2.3, §5) and the mockup
  ask for the disabled state. Fix: compute `canContinue` from "newest, no live turn, nothing on its way" without the
  running check, keep `idle = !view.running` to disable it, and test it through `useThreadRows` with a `status` line
  `running: true` after an unconfirmed end.
- m2 **The side panel adds its own document Esc listener instead of the shell's Esc stack**
  (`ChatSidePanel.tsx:150-162`). What: a `document` `keydown` handler closes the panel. Problem: 58-04 §7
  (`shared/layout/escape-stack.ts:2-8`) requires every hand-made overlay to register with `useEscape` so one Esc
  closes only the overlay opened last. Below 1100 px the chat panel is such an overlay; with it open, opening the
  narrow-width context panel overlay (⌘\ or a rail item) and pressing Esc closes the chat panel underneath (the
  document listener runs before the stack's `window` listener and calls `preventDefault`) and moves focus to its
  opener behind the context overlay, which stays open. Fix: replace the effect with `useEscape(open, close)`; Radix
  menus and dialogs already `preventDefault` first, so the `closest(...)` check can go too (deletes ~12 lines).
- m3 **`EndActions.continuing` is never set, so Continue can be sent twice** (`TurnEndCard.tsx:61`, `rows.tsx:47-49`).
  What: `continueTurn` fires `POST …/continue` and the button stays enabled until `turn.started` arrives. A double
  click (or Enter twice) sends two requests; the second fails and shows a thread error. Fix: track the in-flight
  request per session (e.g. a `useMutation` or a flag in the live store) and pass it as `continuing`, or remove the
  unused option.
- m4 **Diff Before/After draw every line of a file up to 2 MiB** (`FileDiff.tsx:44-45`, `:69-87`). What: "Changes"
  folds unchanged runs, but "Before"/"After" map every line to a flex `div`, and `diffLines` runs on the main thread
  over the whole text. A 2 MiB generated JSON/HTML text (~40 000 lines) gives ~40 000 rows in the panel, the L-055
  freeze. Fix: cap the Before/After views (first N lines + "N more lines"), or render them as one `<pre>` text node.
- m5 **A recorded contract fixture was hand-edited** (`web/src/test/fixtures/chat/session-stopped.json`). What:
  `segment: 0` was typed into a file `contract_fixtures.record` writes from a real response. The shape check only
  compares keys, so the hand value is not proved. The value is right for that recording (both calls come before any
  text, `turns.py:621,636`), so the risk is small. Fix: regenerate with `GENESIS_WRITE_CONTRACT_FIXTURES=1` and commit
  the result, as the module docstring says.

### Nits
- n1 The side panel's tab strip uses `TabsTrigger` with no `TabsContent`, so each trigger's Radix `aria-controls`
  points at an id that does not exist; the two-tab test (`render.test.tsx:424`) runs no axe. Add `axe` to that test
  (and drop `aria-controls` or render the body inside `TabsContent` if it fails).
- n2 `firstSeen` in `ToolLine.tsx:48` grows for every running call the tab ever sees; delete an entry when its line
  stops running.
- n3 The Resolve result announcement is built from the run `status` at click time
  (`ResolveTab.tsx:457`), so an accept that ends the run is said as "the run continues" while the card later reads
  "the run is Done".

Deviations the author will record (checked, accepted as reasoned): "Thoughts" without seconds; no time in the reply
head; chips without +N/−N; no model in the sub-agent panel; "Change turn time limit" only when a host passes
`onChangeLimit` (60-11); Continue/Resume on the newest reply; compaction as a transient row; footer duration from
`turn.ended` / `usage.turn_duration_ms`; minimap hidden while the panel is open; `stoppedUserSeqs` removed. The
`ToolLine.segment` contract change is additive, tested live/partial/stored, and the 60-04 §4.8 amendment must be
committed in project-tracker with the As built.

## Not checked
- The full backend pytest run did not finish within this review session (slow workspace `tsc` tests); I ran ruff and
  the two touched test files (43 passed). The author reports 3517 passed after the fixture fix; re-run before the
  release commit.
- The live look on the fleet (main/userb were not touched, as asked) and a real Kiro turn with sub-agents, limits
  and file changes; only the probe's mock server and the jsdom tests exercise them.
- Resolve and the stage chats in a real browser (M1 is from arithmetic over the layout classes, not a measurement).
- That the server's `status` ever reports `running: true` after an unconfirmed end (m1 holds either way: the
  disabled state cannot render).

## Verdict: NEEDS_CHANGES

Fix M1 (push only when the transcript itself is wide enough, plus a Resolve probe case). m1–m5 should be fixed in the
same pass; m1 is a spec item (§2.3/§5) whose test currently proves a state the app cannot reach.

---

# Round 2 — `931ebedd..4cfd5e9c` (genesis-review, 2026-12-29)

Reviewed: `2015299f` (round-1 fixes, source only), `0d870abc` (`web/static` only: `git diff --name-only 2015299f
0d870abc | grep -v '^web/static/'` prints nothing; 88 files), `4cfd5e9c` (one new test in `render.test.tsx`). All
resolve on master; HEAD = `4cfd5e9c`, tree clean. Source diff read in full (`git diff 931ebedd 4cfd5e9c -- . ':!web/static'`,
11 files, +332/−84), plus the call sites it touches (`escape-stack.ts`, `Button` `loading`, `reduce.ts` `running`,
`diff.ts`, `resultOf`, `ToolBody`). `genesis-ctx check --since 931ebedd` maps it to chat, web-runs (ResolveTab) and
browser-testing (the probe, by path); no new ADR or lesson rule beyond round 1's checklist.

## Gates (run by me at `4cfd5e9c`)
- [OK] `npm run lint` — 0 errors, 20 warnings (the old count).
- [OK] `npm run typecheck` — exit 0.
- [OK] `npx vitest run` — 142 files, **2168 passed** (`/tmp/6010r2-vitest.log`); `render.test.tsx` has 36 `it(`.
- [OK] stale bundle — `npx vite build --outDir /tmp/6010r2-static` then `diff -r /tmp/6010r2-static web/static`:
  **identical**. `hljs-BAsWIFOq.js` (45.30 kB) is the only asset with `registerLanguage`; `git status` empty after.
- [OK] `ruff check genesis` — All checks passed.
- [OK] backend targeted — `pytest tests/test_phase53_api_contract.py tests/test_chat_turns.py`: 43 passed (the first
  reads the re-recorded `session-stopped.json`). No file under `genesis/`, `tests/` or `packages/` changed since
  `8519ac29` (`git diff --name-only 8519ac29 HEAD -- genesis tests packages` is empty), so the author's full run at
  `0d870abc` (3518 passed, 5 skipped) stands for the backend; I did not repeat the 23-minute run.
- [OK] probe r4 — `/tmp/genesis-probes/phase60-10-r4/result.json` (written 15:46:19): 300 checks, 300 ok. Chat page
  section 952 / 960 / 1120 px at 1024 / 1280 / 1440, `push=true`, `pr 464px`, column 472 / 480 / 640 px; Resolve
  section 500 / 680 / 840 px at 1100 / 1280 / 1440, `push` unset, `pr 16px`, column 468 / 648 / 768 px.
  `panel-resolve-1100-light.png` looked at: the diff sheet overlays the thread beside the facts column, no squeeze.

## Round-1 findings

- **M1 — FIXED.** `live/Transcript.tsx:38` `PUSH_MIN_PX = 944`; `:195-204` a `useLayoutEffect` reads the `<section>`'s
  own width and a `ResizeObserver` follows it; `:205` `push = panelOpen && sectionW >= PUSH_MIN_PX`; the `pr-[464px]`
  and the jump pill's offset use `push`. The padding sits on the inner scroll div, so pushing does not change the
  observed section width (no feedback loop). Pinned by `render.test.tsx:639` (943 / 944 / 500 / 1120 px; the
  author's `sectionW >= 0` mutation fails it at 943) and measured by the probe on Resolve (above). The Chat page
  now pushes at 1024 px as well (section 952 px); that departs from §3's "overlays below 1100 px" and is recorded as
  deviation 10 with its reason. Accepted.
- **m1 — FIXED.** `live/rows.tsx:60` `quiet` no longer requires `!view.running`; `:63` `idle: !view?.running` still
  disables; `TurnEndCard.tsx:64-68` disables Continue with "Wait until this chat is idle" whenever not idle. Tested
  through the host: `render.test.tsx:584` builds rows with `useThreadRows` and `running: true` / `false`. Side effect
  checked: the only way to get `running` with no live turn in the view is a `status` frame (`reduce.ts:137` sets it
  from `snap.turn` otherwise), so other end cards now show a disabled Continue / Resume for that moment instead of
  none. Harmless and consistent with deviation 6.
- **m2 — FIXED.** `ChatSidePanel.tsx:154` `useEscape(open, close)`; the document listener is gone. Radix layers
  `preventDefault` in the capture phase before the stack's window listener (`escape-stack.ts:18`), and the
  composer/SessionList Esc handlers already `preventDefault`. Tested: `render.test.tsx:620` (a later overlay closes
  first, then the panel).
- **m3 — FIXED.** `render/continue.ts:14-24` one request per session (guard + `finally`), `rows.tsx:51` passes it as
  `continuing`; `Button` disables while `loading` (`shared/ui/button.tsx:43`). Tested: `render.test.tsx:595` (double
  click → one POST, disabled in flight; two direct calls → one).
- **m4 — FIXED.** `FileDiff.tsx:67` Before/After are one `<pre>` text node; `:34` no diff above
  `DIFF_MAX_CHARS = 400 000` (the view falls back to After, "Changes" hidden); `:45` at most 2 000 change rows.
  Tested: `render.test.tsx:673` (one text node; an over-limit text is shown, not diffed). See r2-m1 for the row cap.
- **m5 — FIXED.** `session-stopped.json` re-recorded: new `gen`, ids and timestamps, event `seq` 1..4 (was 2..5, the
  old file was recorded by older code), `segment: 0` now from the producer. The contract test passes on it.
- **n1 — FIXED.** `ChatSidePanel.tsx:186` a `TabsContent` per tab (only the active one draws its body); test
  `render.test.tsx:438` checks every `aria-controls` target exists and runs axe on two tabs.
- **n2 — FIXED.** `ToolLine.tsx:52` deletes the entry once the line stops running. The panel's `ToolBody` does not
  use `useElapsed` (`ChatSidePanel.tsx:96`), so no second copy restarts a clock. No test (nit-level; acceptable).
- **n3 — FIXED.** `ResolveTab.tsx:457-459` an accept / fix-and-accept says "Accepted" / "Fixed and accepted" without
  the run state (titles at `resultOf`, `:248-250`). See r2-n2 for the test.

No regression found in the touched code; the old tests (`thread`, `steer`, `resolve`, `chat`) pass unchanged.

## New findings (round 2)

### Blockers
None.

### Majors
None.

### Minors
- r2-m1 **The 2 000-row cap has no test and its "more lines" count is rows** (`FileDiff.tsx:45`, `:95-97`). What:
  `rows.slice(0, ROWS_MAX)` and "`rows.length - ROWS_MAX` more lines not shown here". Problem: deleting the `slice`
  fails no test (no test names `data-diff-row="more"`), so the L-055 bound for a 400 000-character all-changed file
  (~200 000 rows) is unpinned; and `rows` holds `fold` rows ("N unchanged lines"), so the hidden count undercounts
  lines when a fold falls past the cap. Fix: count hidden lines as rows past the cap, with a fold row adding its N
  (or say "more rows"), and add one test with > 2 000 changed lines asserting 2 000 `listitem`s plus the more-row.
  If skipped: a later edit can drop the cap unseen.

### Nits
- r2-n1 A reader who clicked "Changes" keeps `picked = "changes"` (`FileDiff.tsx:35-36`); if a live file then grows
  past `DIFF_MAX_CHARS`, `compared` turns false, `rows` is `[]`, and the panel says "The file is empty." under a
  control with no Changes option. Fix: `const view = picked === "changes" && !compared ? "after" : picked ?? …`.
- r2-n2 The n3 fix has no pin: `resolve.test.tsx:213` asserts `toHaveTextContent("Accepted")`, a substring the old
  "Accepted · the run continues" also matches. Assert the whole status text.

## As built check
Checked against the code and evidence: commits and their file scopes, the 944 px rule and its measured numbers (match
`result.json`), `continue.ts`, the m4 limits (400 000 chars, 2 000 rows), the `useEscape` and `TabsContent` notes,
the hljs chunk name and size (45.3 kB), the curated evidence files (all 12 PNGs + `result.json` present in
`evidence/60-10/`, synthetic content), deviation 10, lesson candidate (c). All accurate. Not verified by me: the
listed mutations other than M1's (claimed, not re-run; I may not edit code).

## Not checked
- The full backend pytest (unchanged backend since `8519ac29`; author's run at `0d870abc` cited above).
- The mutations listed in the As built (I cannot edit code).
- A real browser on the fleet and a stage chat host at narrow widths (the probe covers Chat and Resolve only);
  60-12 owns live acceptance.

## Verdict: SHIP

Every round-1 finding is fixed with a test (n2 excepted, a nit), all gates are green, and the bundle is fresh. r2-m1
and the two nits can go in a follow-up or the next 60-1x commit.

## Round 3 (delta `4cfd5e9c..82766c56`)

Commits: `4dd2563a` (4 source/test files: `diff.ts`, `FileDiff.tsx`, `render.test.tsx`, `resolve.test.tsx`) and
`82766c56` (86 files, all under `web/static/`). No backend or `packages/` file changed since `8519ac29` (`git diff
--name-only 8519ac29..82766c56 -- genesis packages` is empty).

### Round-2 findings
- r2-m1 **fixed.** `diff.ts:34-35` gives a fold row `count`; `linesPast` (`diff.ts:43-45`) sums rows past the cap with
  a fold adding its N; `FileDiff.tsx:98` uses it. The cap is pinned: "r2-m1: a diff of more than 2,000 rows…" asserts
  2 000 rows and "500 more lines". The fold count is pinned at unit level ("jsdiff rows fold…", `linesPast` = 9).
- r2-n1 **fixed.** `FileDiff.tsx:37` maps a picked "changes" to "after" when `!compared`. I re-ran the mutation in an
  out-of-tree copy: with the old rule the r2-n1 test fails (1 failed / 37 passed); it has a 6 s waitFor and a 10 s
  test timeout (L-135).
- r2-n2 **fixed.** `resolve.test.tsx` "a confirmed accept is said without the run's next state" asserts the
  announcer text equals "Accepted" exactly.

### New findings (round 3)
- r3-n1 (nit) The component wiring of `linesPast` is unpinned. In an out-of-tree copy I reverted `FileDiff.tsx:98` to
  `{rows.length - ROWS_MAX}`; all 38 `render.test.tsx` tests still pass, because the r2-m1 render test has no fold
  past the cap (2 500 added lines from an empty file give 500 either way). The unit test covers `linesPast` itself, so
  the risk is small. Fix: give the r2-m1 render test a before/after with a long unchanged run after row 2 000 (e.g.
  2 100 changed lines, then 50 unchanged, then one change) and assert the more-row counts the fold's lines.

### Gates (run by me at `82766c56`)
- `npm run lint`: 0 errors, 20 warnings (the existing ones). `npm run typecheck`: clean.
- `vitest run`: 142 files, 2171 passed.
- Stale-bundle guard: `git archive 82766c56 web` into `/tmp`, `npm run build` there (exit 0), `diff -r` of the fresh
  `static/` against the committed `web/static/`: identical, 96 assets. `hljs-BBYfzvit.js` is 45 302 bytes and is
  still the only asset containing `registerLanguage`. The repo's `git status --short --untracked-files=all` is empty.

### Not checked
- Backend pytest (no backend change). The n3 and fold-count mutations the author listed (not re-run; r2-n1's was).
- Live acceptance (60-12).

### Verdict: SHIP

All three round-2 findings are fixed with tests, the gates are green and the committed bundle equals a fresh build.
r3-n1 is a nit for a later commit.
