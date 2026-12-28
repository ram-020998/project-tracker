# Review 60-11 — base a887aa3d (genesis-review, 2026-12-30)

Reviewed: genesis `a887aa3d..4dcb16b3` on master (local, not pushed): `5016df06` (source, tests, fixture, probe, the
backend change) and `4dcb16b3` (web/static only). HEAD = `4dcb16b3`; `git status --short --untracked-files=all` empty.
Spec `60-11-web-composer-and-actions.md` (with its 60-08/60-09/60-10 "Read first" notes), the 60-04 §2.1 amendment,
mockup `dev-mockups/d-chat.html` rev 1 (through the author's probe screenshots in `evidence/60-11/`).

What this change does: the chat composer gains a staged quote chip, Steer | Queue during a turn with queue cards (edit,
drag to reorder, remove, waiting words), a staged Stop → Force stop, image drop/paste, `@` files and ↑/↓ recall. Messages
gain Quote/Copy (a selection toolbar too), a reply Copy menu (Markdown, rich text, `?m=` link) and the reruns (Edit,
Rewind, Regenerate, versions, Fork) gated on `session.actions`. The Chat panel gets search, pins, inline rename and
server row marks (`GET /chat/sessions` adds `running`, `outcome`, `unread`); Settings → Kiro gets the global turn limit,
the chat ⋯ menu and the limit card get the per-chat picker; the bell, the rail Chat dot and toasts show chat notices.

## Checklist

Gates (run by me in this checkout at `4dcb16b3`):
- [OK] web `npm run lint` — 0 errors, 20 warnings (the pre-existing count).
- [OK] web `npm run typecheck` — exit 0.
- [OK] web `npx vitest run` — 148 files, 2226 passed.
- [OK] stale bundle — `npx vite build --outDir /tmp/6011-static` then `diff -r /tmp/6011-static web/static`: identical.
- [OK] `ruff check genesis` — All checks passed.
- [OK] backend targeted — `pytest tests/test_chat_actions.py tests/test_phase53_api_contract.py tests/test_chat_custom_agent.py
  tests/test_chat_ws.py tests/test_chat_files.py tests/test_resolve.py tests/test_copilot_safety.py`: 139 passed.
- [not re-run] full backend pytest — the author's 3519 passed / 5 skipped; the backend diff is 31 lines in two files, all
  covered by the targeted run above.
- [N/A] playwright-appian, genesis-workflows, kiro-agent-sdk gates — no file in those trees changed (the probe is under
  `genesis/scripts/probes`, mapped to browser-testing by path only).

ADRs:
- [OK] ADR-027 / ADR-097 — shared parts and tokens only. The diff's `+` lines have no raw palette colour and no new
  `x-…/NN` opacity modifier; icons added through `shared/ui/icons.ts:36-37,61`; the new header uses `PageHeading`.
- [OK] ADR-093 — no native `<select>`, date input or `window.confirm/alert/prompt` in the diff; Settings uses `Select`
  (`ChatTurnSettings.tsx:31`); Rewind, Edit and Force stop use `ConfirmDialog`; lint is clean.
- [OK] ADR-028 — every call goes through `chatWireApi`/`chatApi`/`notificationsApi`; keys come from `qk`
  (`keys.ts:30-31,111-112,203-206`).
- [OK] ADR-031 / ADR-033 — every new mutation is the person's click (queue, pin, rename, reruns, limits). Acking a gate
  card's notification does not answer the run's gate (`ChatThread.tsx:177-180`). See m1 for when it acks.
- [OK] ADR-045 — the composer keeps the Kiro surface (model, `/` palette, images); a steer stays text only.
- [OK] ADR-032 / L-016 — `TurnFooter` still shows only the metered figure and its provenance; actions are appended as
  children (`TurnFooter.tsx:34`).
- [OK] ADR-055 — light/dark were probed at 1024/1280/1440 (`evidence/60-11/result.json`: 124 of 125 checks pass; the
  failing check is WebKit not launching).
- [OK] ADR-030 — the list reads through `chat.msgs.page` and `NotificationStore.unread_refs`; no SQL outside the stores.
- [OK] ADR-026 — no new network surface; the new fields are on an existing `/api` route.
- [N/A] every other ADR the checker listed (001–025, 029, 034–044, 046–054, 056–092, 094–096, 098, 099): the diff
  touches no workflow, engine, DB schema, registry, KB, test-execution, schedule, Hub, stage-lifecycle or nav code.
  The rail change only adds a badge to an existing item (ADR-098 unchanged).

Lessons:
- [OK] L-011 / L-109 — the new list fields come from the server and are never derived in the web. The fixture
  `chat/session-list.json` is recorded by `test_the_list_marks_a_running_turn_a_limit_end_and_an_unread_notice`, and
  `sessions.test.tsx` "the recorded list row has exactly the web type's keys" pins it against `ChatSessionListItem`.
  The turn-limit presets have one home (`limits.ts`), used by Settings and the picker.
- [OK] L-030 / L-089 — `web/static` is in its own commit `4dcb16b3`; a fresh build is identical.
- [OK] L-069 — no `Button asChild`; only Radix `PopoverTrigger/PopoverAnchor asChild` (`TurnLimit.tsx:69-70`), the
  pattern `NotificationBell.tsx:204` already uses.
- [OK, see m5] L-090 — geometry was probed at three widths in two themes, but on `/chat/<sid>` only.
- [OK] L-094 — `EndActions.onChangeLimit` has no remaining reference (`grep -rn onChangeLimit web/src`: only the
  doc comment). Every `settling` reader moved to the list (`rows.tsx:105`, `ChatSidePanel.tsx:92`, `live.test.ts`), and
  all four `Composer` hosts were updated (ChatThread, ResolveTab; the stage hosts go through ChatThread).
- [OK] L-137 — the list polls every 15 s (`CHAT_SESSIONS_POLL_MS`) and the chat notices poll on their own
  (`chat-notices.ts:13`). m4 covers the one lag.
- [OK] L-138 — `useSendMode` switches session during render (`store.ts:55-57`), not in an effect.
- [VIOLATION, see M2] L-139 — the rail dot and the toasts read "any unread chat notice" from the first page (50) of
  every unread notice.
- [OK] L-123 — no new opacity modifier (one pre-existing one is kept, n1).
- [OK] L-014 — jest-axe is used in actions (4), composer (4), limits (2), sessions (2) and chat-notices (1) tests.
- [OK] L-093 — the session list reads rows that are stored before the frames that announce them; `fromSnapshot` keeps
  a settling or dispatched entry only while the snapshot is older than its frame (`reduce.ts:131-137`).
- [OK] L-091 / L-097 / L-108 — the backend change only reads (no check-then-write).
- [OK] L-129 — the fixtures and the probe use synthetic `PRB` content.
- [N/A] every other lesson the checker listed: none touch the code paths in this diff (no SSE, no workflow, no MCP,
  no DB migration, no release, no process reaping).

The brief's ten decisions:
1. Server row marks: OK (L-109). The route is a sync `def` (it runs in a threadpool), and it does one indexed `page`
   read per session (`ix_chat_messages_session`).
2. `canChangeLimit`: OK, since 60-10's `onChangeLimit` had no caller.
3. Chat page header: OK. It adds the page's only `h1` (ChatPage has none) and is rendered only when `chrome="full"`.
4. Toast words: OK. The title is the server's, not rebuilt.
5. Ack policy: the policy is fine, but the gate card acks before the send is known to succeed (m1).
6. 409 shown as it comes: OK (`describeError`; test "shows a 409 turn_running and a 409 not_in_mode as they come").
7. Attachments only with Queue during a turn: OK. A steer is text only (53-02 W7).
8. Optimistic reorder, re-read on refusal: OK (`store.ts` `queueOrder` / `queueCall`).
9. Drag only, with pointer and keyboard sensors: OK. `orderAfterDrag` and the store call are unit-tested, and the real
   drag passes in the probe in Chromium and Firefox.
10. A whole-message quote keeps raw Markdown: OK as a choice (the excerpt is what the server's prompt line quotes).

The backend change is correct: `latest_outcome` skips `/compact` rows and reads an old row as `end_turn`. A rewind's
hidden rows are excluded by `page`'s `visible()`. `unread_sessions` parses `chat:<sid>:<turn>` refs with `rpartition`.
The frame order `_dispatch_queue` relies on is `turn.started` (inside `start_turn`) and then `queue.changed`
(`manager.py:1404-1413`). That is the order `reduce.ts:246-249` assumes when it takes the first queued item as the
dispatched one.

## Findings

### Blockers
None.

### Majors
- M1 **Editing a queued message silently joins its lines** (`compose/QueueCards.tsx:62`). What: the edit-in-place
  field is the shared `Input`, which renders `<input>` (`shared/ui/input.tsx:11`). Problem: an `<input type=text>` strips
  line breaks from its value (HTML value sanitization). A queued message typed with Shift+Enter, such as "Check A\nthen B",
  opens in the editor as "Check Athen B". Fixing one typo and pressing Save sends `PUT …/queue/<id>` with the merged
  text, which then becomes the next turn's prompt. No test covers a multi-line item. Fix: use the shared `Textarea`
  (Enter saves, Shift+Enter adds a line, Esc cancels), and add a composer test that edits a two-line queued item and
  asserts the PUT body keeps `\n`. If skipped: any multi-line queued message is changed the moment the person edits it.
- M2 **The rail Chat dot and the toasts can miss chat notices behind 50 other unread notices** (L-139;
  `notifications/chat-notices.ts:19-21`). What: `useChatNotices` reads `GET /notifications?unread=true&limit=50`, which
  is all sources, newest first (`runtime/notifications.py:77`), and filters `source === "chat"` in the browser. Problem:
  50 newer unread non-chat notices push the chat notice off the page. For example, a schedule that fails hourly over a
  weekend leaves 48+ `failed`/`missed` notices. A turn that ended before them then shows no rail dot, and a new chat
  notice that arrives after 50 others never toasts. This repeats L-139's "a reader built on a paged list inherits the
  page size". Fix: add a `source` filter to `GET /notifications` (`notifications.list(..., source=)`) and call it with
  `source=chat`. Add a backend test (51 newer non-chat unread, then the chat one is still returned) and a web test for
  the dot under the same seed. An option for the dot alone: derive it from `GET /chat/sessions` `unread`, which is uncapped,
  but the toasts still need the filtered list.

### Minors
- m1 **A gate card is acked and removed even when the answer was refused** (`ChatThread.tsx:177-180`). What:
  `onRespond` calls `void send(text)` and then `live.ackNotification` at once. Problem: a gate notification can arrive
  while the copilot is mid-turn. The send then gets `409 turn_running` (shown, with the text back in the composer), but
  the card is already filtered out of the view and acked on the server, so the gate's prompt and buttons are gone from
  the chat. Fix: `send` now returns a boolean, so use `void send(text).then((ok) => ok && live.ackNotification(sessionId,
  n.id))`, and add a test where the send is refused and the card stays.
- m2 **Copy link builds the URL from the current pathname** (`compose/jump.ts:58-61`). Problem: Resolve shows on
  `/runs/<id>` when the run's stored tab is "resolve" (`RunDetailPage.tsx:78`). A link copied there is `/runs/<id>?m=7`,
  and it opens whatever tab is stored when it is used. If that is Flow, `ResolveTab` never mounts and the link does not
  jump. Fix: on the Resolve host, build the link from `/runs/<id>/resolve`, for example by letting the host pass a base
  path through `ChatSessionContext`.
- m3 **The 500-character excerpt cap can split an emoji** (`compose/quote.ts:19-21`). What: `t.slice(0, 499)` counts
  UTF-16 units. Problem: a high surrogate at index 498 is kept without its pair and sent as a lone surrogate. Python's
  JSON accepts it, and writing that `str` to SQLite as UTF-8 then raises. The same count also differs from the server's
  `max_length`, which counts code points. Fix: `Array.from(t).slice(0, EXCERPT_MAX - 1).join("")` (and `Array.from(t).length`
  for the check), plus a test with an emoji at the cut.
- m4 **The open session's "running" mark lags up to 15 s** (`ChatThread.tsx:83`). What: the list is invalidated on
  `turn.ended` and `session.changed`, but not on `turn.started`. Fix: add `turn.started` to that condition.
- m5 **The composer was measured only on the Chat page** (L-090; `scripts/probes/phase60-11-composer.mjs:223`). The
  running composer reserves `pr-[21.5rem]` (344 px) for paperclip + Steer|Queue + send + Force stop. Resolve's thread sits
  beside a 280 px facts column, which is the case 60-10 review M1 found unmeasured. The stage chats share a toolbar with
  their own buttons. Fix: add `/runs/<id>/resolve` and one stage chat at 1024 px to the probe (or leave it to 60-12, see
  below).

### Nits
- n1 The composer root keeps `bg-surface-1/80` (`Composer.tsx`, the outer div). Per L-123 it generates no CSS. It is
  pre-existing (it was in a887aa3d), but this rewrite was the place to change it to a `*-subtle` or plain token.
- n2 Opening the chat clears its notice on the server (`GET …/sessions/{id}`), but nothing refetches
  `qk.notifications.chatUnread`, so the rail dot stays up to 15 s after the person opened the chat.
- n3 During the 250 ms debounce, "In messages" still lists the previous term's hits under the new title filter
  (`SessionList.tsx:110`: `needle` is the new text, `term` the old one).

## For 60-12 (live acceptance)
- Drag-drop and the queue drag in Safari: WebKit did not launch in the probe (Playwright 1.59.1 wants webkit-2272).
- The composer while running (split button, Stopping…, Force stop, queue cards) on Resolve and in a stage chat at
  1024 px, light and dark (m5).
- Copy as rich text pasted into a real editor (Docs/Slack), and a refused clipboard on an `http://` origin other than
  localhost.
- A real `soft_pending` lasting more than 10 s, then Force stop: the partial reply is kept and the session continues.
- The rail dot and a toast when a turn ends while the person is on another page and while the tab is hidden. Also
  check that the bell tile links (Chat page, stage page, Resolve) open the right place.
- Edit, Rewind, Regenerate and version switch against real Kiro: the composer gets the text and quote back, and the
  re-read shows the right rows.
- A multi-line queued message edited and sent (after the M1 fix).

## Not checked
- The live look in a real browser against the mockup beyond the author's screenshots (60-12 owns live acceptance).
- Safari/WebKit (not installed).
- Keyboard drag of a queue card in a real browser (dnd-kit's keyboard sensor). jsdom cannot drive it, and the probe drove
  only the pointer.
- The full backend pytest (not re-run; the author's run plus my 139 targeted tests).

## Verdict: NEEDS_CHANGES
Fix M1 (a Textarea for the queue edit, with a multi-line test) and M2 (a `source` filter for the chat notices, with a
test past the 50-row page). m1–m4 are small and worth folding in the same round. All gates are green.

---

## Round 2 — b8a6854a (fixes) + 605f8ddb (web/static), head 605f8ddb (genesis-review, 2026-12-30)

What this round changes: the round-1 fixes. The queue edit is a Textarea. `GET /notifications` takes `source=`,
filtered in SQL, and the chat notices read `source=chat`. A gate card is acked only after its answer is sent. Copy link
on Resolve builds `/runs/<id>/resolve` through a new `MessageLinkContext`. The excerpt cap counts code points. Four small
refresh/display fixes (m4, n1–n3) and the probe's Resolve scene (m5) complete it. 605f8ddb is the rebuilt bundle.

### Checklist (the lines the round-2 diff touches; round-1 answers stand for the rest)
- [OK] ADR-028 — `/api` stays central: `lib/api/notifications.ts:11` adds `source` to the query string through the
  typed client; no component builds a URL. `messageLink` builds a page link (SPA path), not an API path.
- [OK] ADR-030 / coding-standards §2 — the store keeps a DB-agnostic signature (`list(..., source=None)`), and the SQL
  stays in the repository (`runtime/notifications.py:72-89`).
- [OK] Security / trust boundary — `source` reaches SQL only as a bound parameter (`conds.append("source = ?")`,
  `args.append(source)`, `(*args, limit, offset)`); the f-string interpolates only the fixed condition strings. An
  unknown source returns `[]` (`test_a_source_filter…`: `notes.list(source="nothing") == []`). A 422 is not needed: the
  value only narrows a read, and the bell's `unread` total is unchanged. The route still caps `limit` at 200 and floors
  `offset` at 0 (`api/notifications.py:57`).
- [OK] L-026 — the filtered read still runs in `asyncio.to_thread(_read)`.
- [OK] L-139 — the chat notices no longer inherit another source's page: backend
  `test_a_source_filter_reads_one_sources_notices_past_a_page_of_newer_ones` asserts the old read misses the chat
  notice and the new one returns it; route test `test_the_route_takes_the_source_filter`; web
  `chat-notices.test.tsx` "shows past a page of 50 newer unread notices…" with an MSW handler that now applies
  `unread`/`source`/`limit` as the server does (L-083/L-011: the stub no longer hides the page size). Against the old
  client filter that test returns 50 schedule rows and no dot, so it fails on the bug.
- [OK] L-094 — callers of `notificationsApi.list`: only `notifications/chat-notices.ts:20` (now `source:"chat"`) and the
  bell list `notifications/hooks.ts:23` (`limit: 30`, all sources, never filtered by source on the client). Nothing else
  expected the client filter. Consumers of `qk.notifications.chatUnread` get `r.items`, which is already chat-only.
  `messageLink` has one caller (`MessageActions.tsx:157`), now passing the context base.
- [OK] `MessageLinkContext` default — `createContext<string | null>(null)` and `Transcript`'s `linkBase = null`
  default, so the Chat page and the stage chats (which do not pass `linkBase`) build from `window.location.pathname` as
  before. Only `ResolveTab.tsx:575` passes `/runs/${encodeURIComponent(runId)}/resolve`, a real route
  (`app/router.tsx:100`). Test: `resolve.test.tsx` "60-11 review m2…" asserts `${origin}/runs/${RUN}/resolve?m=2`.
- [OK] m1 — `send` (`live/hooks.ts:86-95`) returns `false` on any refusal and never rejects, so
  `void send(text).then(ok => ok && ack)` (`ChatThread.tsx:189`) has no unhandled rejection. `h.live` in the test is
  the same `chatLive()` the thread uses (`ChatThread.tsx:64`); the old code acks at once, so `expect(ack).not
  .toHaveBeenCalled()` fails on it.
- [OK] m3 — `quote.ts:18-20` counts and cuts with `Array.from`; `input.test.ts` covers the emoji at the cut (the old
  `slice(0, 499)` leaves a lone high surrogate, so `toBe(\`${"a".repeat(498)}😀…\`)` fails on it) and 500 emoji not cut.
- [OK] M1 — `QueueCards.tsx:58-66` uses the shared `Textarea`; Enter without Shift saves, Shift+Enter adds a line, Esc
  restores. composer.test.tsx "review M1…" asserts the PUT body `"PRB check A\nthen B\nand C"` (the author's mutation
  back to `Input` failed it). ADR-093: a shared/ui control, no native element.
- [OK] L-123 / ADR-097 — n1 drops the dead `bg-surface-1/80` and adds no colour; no new allow-list entry.
- [OK] n2 — `ChatThread.tsx:90-95` invalidates `chatUnread` and `unread` once `view.loaded` is true, per session. The
  server clears the session's notices before answering the snapshot (`api/chat.py:292-297`, awaited), so the re-read
  sees them cleared.
- [OK] n3 — `SessionList.tsx:111`: `q` is the box text, `term` the debounced term, so hits show only when they match.
- [OK] L-090 / m5 — the probe adds the Resolve scene at 1024/1280/1440 × light/dark, idle-running and Force stop
  (`scripts/probes/phase60-11-composer.mjs`). Evidence `result.json`: 161 checks, 160 ok, the one failure is "webkit:
  launches" (not installed). I looked at `composer-resolve-1024-light-force.png`: nothing spills, the buttons sit clear of
  the text, the facts column is intact. Stage chats left to 60-12, as agreed.
- [OK] L-129 — the evidence holds synthetic PRB/GSS/escalation-fixture content only.
- [OK] L-089 / L-030 / stale bundle — `npx vite build --outDir /tmp/6011r2-static` (exit 0) then
  `diff -r /tmp/6011r2-static web/static`: identical. `git show --name-only --format= 605f8ddb | grep -vc ^web/static/`
  = 0. `git status --short --untracked-files=all`: empty. b8a6854a and 605f8ddb are separate commits, the bundle after
  the source.
- [OK] L-136 — this is the review of the post-round-1 fixes.
- [N/A] ADR-012/021/089/090 and the runs-worker rules the check maps to `runtime/notifications.py`: the change is a
  read filter; no run, gate, worker or `/live` code changed (`git diff --name-only 4dcb16b3 605f8ddb -- genesis` lists
  only `api/notifications.py` and `runtime/notifications.py`).

### Gates (run by me at 605f8ddb)
- web `npm run typecheck`: exit 0. `npm run lint`: 0 errors, 20 warnings (the pre-existing count).
  `npx vitest run`: 148 files, 2230 passed.
- `ruff check genesis tests/test_notifications.py`: All checks passed.
- pytest, every test file that mentions notifications (incl. `test_notifications.py`): 479 passed.
  `tests/test_run_liveness.py` alone: 37 passed.
- Out-of-tree build vs `web/static`: identical (above).
- Full backend pytest: not re-run. I accept the author's 3520 passed / 1 failed / 5 skipped. The failure is
  `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync`, the load flake named in 60-09's As
  built, hit while the probe ran. The file passes alone (my run and the author's second run). 60-11's backend diff
  touches no Run Detail `/live` code.

### Findings
#### Blockers
None.
#### Majors
None.
#### Minors
- r2-m1 **m4 and n3 have no test** (`ChatThread.tsx:84`, `SessionList.tsx:111`). What: both are one-condition fixes.
  Problem: dropping `turn.started` again, or the `term === q` guard, fails no test. The cost is a running mark up to
  15 s late or the previous term's hits shown for 250 ms, so I do not hold the verdict on it. Fix (fold into 60-12 or
  the next touch): a ChatThread test that pushes `turn.started` and asserts one more `GET /chat/sessions`, and a
  SessionList test that types a second term inside the debounce and asserts no "In messages" rows until the new
  search answers.
#### Nits
- r2-n1 `api/notifications.py:19` adds `from typing import Optional` after a blank line inside the stdlib group, while
  the module (with `from __future__ import annotations`) could write `source: str | None = None` as
  `runtime/notifications.py` does. No behaviour change.
- r2-n2 `?source=` (empty) returns `[]` rather than every source, since FastAPI passes `""`. The client never sends it
  (`if (f.source)`), so this only matters for a hand-typed URL.

### For 60-12 (added)
- Resolve at 1024 with Force stop: the textarea shows about two lines and scrolls a three-line draft. That is normal
  textarea behaviour, but check it in a real browser against the mockup.
- The stage chats' running composer at 1024 (m5, not measured here). Safari/WebKit is still not installed.

### Not checked
- Full backend pytest (author's run accepted, see Gates).
- Safari/WebKit; keyboard drag of a queue card in a real browser; the live look beyond the screenshots (60-12).

### Verdict: SHIP
M1 and M2 are fixed with tests that fail on the old code; m1–m5 and n1–n3 are fixed as asked. No blockers or majors,
and every gate I ran is green. r2-m1 (two missing tests) and the nits are optional and can ride with 60-12.

## Round 3 — f613051e, head f613051e (genesis-review, 2026-12-30)

What this round changes: the round-2 optional items. Two web tests (r2-m1), `str | None` on the notifications route
(r2-n1), and an empty `?source=` treated as no filter (r2-n2). `git diff --name-only 605f8ddb f613051e` lists
`genesis/api/notifications.py`, `tests/test_notifications.py`, `web/src/features/chat/compose/actions.test.tsx` and
`web/src/features/chat/compose/sessions.test.tsx`. No web source file changed, so `web/static` needs no rebuild
(stale-bundle guard: N/A).

### Checklist
- [OK] r2-m1 (m4 test). The test is `actions.test.tsx` "the Chat panel's list refresh (review m4)". It spies on
  `qc.invalidateQueries`, pushes only a `turn.started` frame, and waits for exactly one more call keyed
  `qk.chat.sessions`. `ChatThread.tsx:84-85` is the only code path that frame reaches. The author's question was
  whether an asserted invalidation is good enough in place of "one more GET /chat/sessions". It is. The list query
  is `useQuery({ queryKey: qk.chat.sessions, … })` (`features/chat/hooks.ts:69`), the same key and not a prefix. The
  Chat page mounts that query, so TanStack's default `refetchType: "active"` turns the invalidation into a fetch. That
  step belongs to the library, and the other six `qk.chat.sessions` invalidations in `hooks.ts` already rely on it. The
  test pins the part 60-11 changed, the condition. Adding a list route to the fake chat server only to watch the
  library refetch would add stub surface for no extra coverage. The mutation reasoning holds: without `turn.started`
  the frame causes no `sessions` invalidation, so `before + 1` never arrives.
- [OK] r2-m1 (n3 test). The test is `sessions.test.tsx` "review n3: …". It uses a per-`q` MSW handler and types
  "vendor", then " scores", inside the 250 ms debounce, and asserts that no "In messages" group and no old hit are
  shown. It then waits for the new term's hit and checks that the last search is "vendor scores". Without
  `term.trim() === q.trim()` (`SessionList.tsx:111`), `search.data` still holds the "vendor" hits while `term` lags,
  so "PRB release checklist" renders and the `queryByRole(...)).toBeNull()` check fails. The test cannot pass by
  mistake: if a loaded CI machine let the debounce fire first, the new key has no data, `hits` is `[]`, and the null
  checks still pass. That case only weakens what the test catches. It cannot cause a flake, because the final
  `findByRole` waits for the new hit.
- [OK] r2-n1. `api/notifications.py:54` uses `source: str | None = None`. The `typing.Optional` import is removed. The
  docstring (lines 4-5) names `source` and says `unread` stays the total. FastAPI handles the PEP 604 annotation
  under `from __future__ import annotations` on 3.13. The route test exercises it, and ruff is clean.
- [OK] r2-n2. `source = source or None` (line 58) comes before the read, so `""` becomes no filter. The added
  assertion in `test_the_route_takes_the_source_filter` expects 50 items for `source=""`. The old code returned `[]`
  there, so the assertion fails on the bug. The value still reaches SQL only as a bound parameter (round-2 security
  line unchanged).
- [OK] Contract and stubs (L-011, L-083). The n3 handler returns the real `ChatSearchHit` shape (`session_id`, `seq`,
  `title`, `snippet`, `ts`).
- [N/A] Every other round-2 line. That code did not change.

### Gates (run by me at f613051e)
- `npx vitest run` on the two changed test files: 2 files, 25 passed. I did not re-run the full suite, because the
  delta changes no web source and the author reports 148 files and 2232 passed.
- `npm run typecheck`: exit 0. `npm run lint`: 0 errors, 20 warnings (the same count as round 2).
- `ruff check genesis tests/test_notifications.py`: All checks passed. `pytest tests/test_notifications.py`: 5 passed.
- `git status --short --untracked-files=all`: empty.

### Findings
None (no blockers, majors, minors or nits).

### Not checked
- I did not run the three mutations myself, because this agent cannot edit code. I accept the author's runs, and the
  reasoning above shows that each assertion fails on the old code.
- Full web vitest and full backend pytest (author's runs accepted). Live items stay with 60-12, as in round 2.

### Verdict: SHIP
All round-2 optional items are closed. The m4 and n3 fixes now have tests that fail on the old code. The invalidation
assertion is the right level for m4, and the nits are fixed with a regression assertion. Every gate I ran is green.
