# Review 58-05 — base 3031fe74 (genesis-review, 2026-12-03)

Commits reviewed: `38dccd5f` (source, 34 files) and `0babf857` (web/static only, 89 files). HEAD = `0babf857`; tree clean.

What this change does: Home becomes `<Page layout="home">` with a brand hero (env + date pill, D16 greeting, run/health
line and chips, the decorative constellation), a composer that hands off to a new Chat session through a new
first-message entry in `ChatPage`, the "needs you" strip and a Radix drawer, and a new applications section (All · Needs
attention · Pinned, filter, grid/list, six then Show all, the new `AppCard` with pin / Board / Ask / Sync), pins in
localStorage and a first-run checklist. One health rule (`appHealth`) is added to `app-signals.ts`; the Add application
dialog gets one store-based opener; `Select` options gain icons; `MenuButton` and `DrawerContent.overlayClassName` are new.

## Checklist

`genesis-ctx check --since 3031fe74 --repo genesis` mapped the change to areas browser-testing, chat, features-stages,
release-ci, security, web-shell. The diff is web-only (plus one probe script); no backend, DB, workflow, ACP or release
file changed.

### ADRs
- [OK] ADR-027 / ADR-055 — existing stack and tokens. Hero colours are new tokens (`tokens.css` `--hero-*`, tailwind
  `hero.*`), not raw palette; no new dependency (`git diff --stat` shows no package.json change).
- [OK] ADR-028 / L-010 — no URL or `/api` in components: Home reads `runsApi.runCounts`, `useNeedsYou`, `useShellStatus`,
  `useCollabIdentity`, `useBoards`, `useApplications`; Chat create/send go through `useCreateSession` and the thread's send.
- [OK] ADR-031 / ADR-033 / ADR-045 — Home never calls the chat API. Chat creates the session and sends through its own
  path (`ChatPage.tsx` effect → `useCreateSession`, `registerSend`). The drawer only links: `NeedsYouStrip.tsx` renders
  `<Link to={it.link}>`, and no gate is answered from Home (test "the drawer lists every item … never answering a gate").
- [OK] ADR-034 / D25 — a skill is inserted as `/<id> …`. Backend `chat/manager.py:456 _engine_text` turns a leading
  `/<installed skill id>` into `skill_prompt`, so the skill command staying first in `aboutApp` is correct (interpretation 3).
- [OK] ADR-049 — Home stays the applications landing; At a glance leaves Home per D5.
- [OK] ADR-093 — app picker = shared `Select` (`HomeComposer.tsx`), Skill = Radix `DropdownMenu` (`MenuButton`). No
  native `<select>`/confirm (grep clean). The ESLint guard passes (`npm run lint`: 0 errors).
- [OK] ADR-026 / ADR-003 / ADR-008 / ADR-013 / ADR-007 — no surface or auth change.
- [N/A] ADR-001, 002, 004, 005, 010, 011, 019, 020, 021, 029, 030, 032, 035, 037, 041–044, 046, 047, 050, 051, 053,
  056–069, 071–092, 094 — no engine, ACP, registry, DB, stage, workflow, Hub, test-execution, report-server, schedule,
  memory or release code in the diff.

### Lessons
- [OK] L-011 / L-083 — tests use the recorded 58-02 fixtures. `home-units.test.ts` "reads the recorded 58-02 items as
  they are"; `appHealth` is checked over 110 real status combinations.
- [OK] L-014 — jest-axe is used through the global matcher (6 `toHaveNoViolations` in `home.test.tsx`, 1 in
  `menus-58-05.test.tsx`); no new ambient types.
- [OK] L-015 — no heavy library added.
- [OK] L-069 — no `<Button asChild>`. `DrawerTrigger asChild` and `DropdownMenu.Trigger asChild` are Radix's own, and the
  links use `buttonVariants`.
- [OK] L-089 — the bundle commit is separate. My out-of-tree `npx vite build --outDir /tmp/58-05-static` then
  `diff -r … web/static` printed IDENTICAL.
- [OK] L-090 — I re-ran the probe myself (`node scripts/probes/phase58-05-home.mjs --out /tmp/genesis-probes/58-05-review`,
  exit 0, "no problems"). Worst values match the author's: pill 5.59, h1 5.42, line 4.73, chips 5.18, env dot 4.63. I
  looked at the 1024 light 10-app and 1440 Ember dark first-run screenshots: no overflow, composer over the hero, 2
  columns at 1024.
- [OK] L-101 — the probe imports Playwright from `$GENESIS_PLAYWRIGHT` or the sibling checkout. No bare `npx`.
- [OK] L-109 — one health rule. `appHealth` derives danger from `needsAttention` (test "its danger rank is exactly
  needsAttention"), and the regression words come from `regressionLabel`.
- [OK] L-123 — no opacity modifier on a var() token in any new file (grep). Tints use `*-subtle` / `*-on-subtle`, and
  the hero alphas live inside the tokens.
- [OK] L-094 — callers of the changed signatures were checked:
  - `needsAttention` is widened to a Pick and has the same callers.
  - `registerSend` is widened with optional images; the other callers (`StageArtifactWorkspace.tsx:235`,
    `StoryDesignWorkspace.tsx:77`) still type-check.
  - `RowMenu` keys now fall back to `id ?? label`, which is unchanged for existing callers.
  - `AppShell` now opens the dialog through the store, and `shell.test.tsx` resets that store.
- [N/A] L-001, 007, 012, 016–018, 024, 025, 027, 030, 034, 041–048, 051, 055–058, 061–064, 068, 071–076, 081, 082, 084–088,
  091–093, 095, 096, 098–100, 103–105, 107, 110–119, 125, 128–131 — areas mapped by path but nothing in the diff touches
  them (no backend, SSE, ACP, CI, release, DB, Hub or test-execution code).

### Gates (run by me at HEAD 0babf857, source = 38dccd5f)
- [OK] `npm run lint` — 0 errors, 20 warnings (the base count).
- [OK] `npm run typecheck` — clean.
- [OK] `npx vitest run` — 121 files, 1670 passed.
- [OK] build — `vite build` succeeded, and its output is identical to the committed `web/static`.
- [N/A] the backend pytest / ruff, genesis-workflows and playwright-appian gates — no file in those areas changed.

## Findings

### Blockers
none

### Majors
- M1 **Home's sync state never refreshes: a card stays "Syncing…" (Sync disabled), or stays "Healthy" after you click
  Sync** (`ApplicationsPage.tsx:119`, `hooks.ts:15` and `:115-126`, `AppCard.tsx` `syncing`).
  - What: Home renders `sync_running` and `last_sync` (health, the Sync button's disabled state, the "Needs attention"
    count) from `useApplications()`. That query has no `refetchInterval`, the client sets `refetchOnWindowFocus: false`
    and `staleTime: 30_000`, and `useSyncApplication.onSuccess` invalidates only `qk.applications.syncStatus(uuid)`.
    Nothing else invalidates `qk.applications.all`; grep finds only add and remove.
  - Problem case (a): open Home while a scheduled sync runs. The card reads "Syncing…" with Sync disabled. When the sync
    ends, or fails, the card keeps "Syncing…" until you leave Home and come back. Meanwhile the needs-you strip on the
    same page (polled every 15 s) already lists "Sync failed".
  - Problem case (b): click Sync on a Healthy card. The POST returns, `isPending` goes false, the button re-enables and
    the card still says "Healthy". A second click gets the backend's 409 ("one export at a time",
    `api/applications.py:72-77`), which shows as an error toast.
  - Interpretation 10 ("disabled while `sync_running`") only holds for the state at load time. No test covers either
    case: the only sync test, "a syncing app's Sync waits", mounts with `sync_running: true` already set.
  - Fix: in `useSyncApplication.onSuccess`, also call `invalidateQueries({ queryKey: qk.applications.all })`. On Home,
    poll the list while something moves: `useApplications({ refetchInterval: (q) =>
    q.state.data?.some((a) => a.sync_running) ? HOME_POLL_MS : false })`, or plain `HOME_POLL_MS` like needs-you. Add a
    test for each case: after Sync, the list is re-fetched and shows Syncing…; a running app turns Healthy or Sync failed
    on the next poll.
  - If skipped: Home's new health and Sync action show a wrong state in the most common flow, the one right after
    pressing Sync.

### Minors
- m1 **A typed leading "/" that is not a skill is split by the app line** (`first-message.ts` `aboutApp`).
  - What: with an app picked, any text matching `^/\S+` keeps its first word first.
  - Problem case: the user picks "Permit Applications" and types `/api/cases returns 500, why?`. The message becomes
    `/api/cases About the application Permit Applications (uuid …):\n\nreturns 500, why?`. The backend's `_no_slash`
    sends it as `User: /api/cases About the application …`, so the user's sentence is cut in two by the context line.
  - Fix: keep the command first only when it is an installed skill id. Pass the skill ids from `useInstalledSkills` to
    `aboutApp`, as the backend's `SkillStore.exists` does. Otherwise prefix normally. Add a unit case.
- m2 **Copy UUID left Home with no replacement** (`AppCard.tsx`, the removed `CopyUuid`).
  - What: D10 says "every view, filter and action today's page has is kept". The 56-06 card had a Copy UUID action, with
    the UUID shown in its tooltip.
  - Problem: no copy-UUID control is left anywhere in the app UI. Grep finds only an `h1 title` on the app page and the
    list link's `title`. The spec's card list (D20 (4)) omits it, so the spec and D10 disagree.
  - Fix: put the existing `CopyUuid` button back in the list view's name cell, or confirm with the user that it is
    dropped.
- m3 **A newly added app reads "Never synced" (warning, counted in Needs attention) while its first sync runs**
  (`app-signals.ts` `appHealth` order).
  - Problem case: adding an app starts its first sync (L-040). With `last_sync == null` and `sync_running == true`, rule
    4 wins over rule 5, so the app you just added shows a warning and raises the "Needs attention" count.
  - This follows the spec's order literally, so it is the spec's call. I recommend checking `sync_running` before
    `last_sync == null`, after confirming with the user. That is a one-line swap plus one row in `expected()`.
- m4 **A slow session create can pull the user off a session they opened meanwhile** (`ChatPage.tsx` effect, `.then`).
  - Problem case: you arrive at `/chat` with a first message, and the create is slow. Before it resolves you click a
    session in the Chat panel, which takes you to `/chat/A`. When the create resolves, `navigate("/chat/<new>", {
    replace: true })` replaces `/chat/A` and sends there.
  - Fix: before navigating in `.then`, check that the router is still on the entry that started the create (for
    example, compare a ref of the current `location.key` with `startedFor.current`). If it is not, only hold the
    message, or drop it with a toast.

### Nits
- n1 `NeedsYouStrip.tsx`: `NEEDS_YOU_KIND[it.kind]` has no fallback, so a kind added later on the backend makes
  `k.tone` throw and Home crashes. A default entry would keep the strip working.
- n2 `ApplicationsPage.tsx:120` calls `useQuery` inline for the run counts. Coding standards §3 put this in a hook; a
  `useRunCounts(interval)` in the runs feature would also serve 58-07.
- n3 `first-message.ts` `pending` keeps an entry if the thread never mounts (for example, you navigate away between
  create and mount). This is harmless at this size.

## Interpretations (the brief's 1–12)
1. Agree. `appHealth` / `sortApps` / `compactCount` / `ATTENTION_RANK` are as described, and `needsAttention` is unchanged.
   "Needs attention" = rank ≤ 1 matches the mockup. See m3 for one consequence.
2. Agree. Radix gives the focus trap, Esc and focus return, which is better than `useEscape`. `overlayClassName` is tested.
3. Agree, verified against `_engine_text`. See m1 for the non-skill slash case.
4. Agree. The four first-message tests (StrictMode, reload, Back, malformed state, failed create) pass. I did not repeat
   the guard-removed negative control, because I am read-only on code. See m4.
5. Acceptable, and it matches the mockup. D14's "plus a chip" could also be read as a fifth chip, so the user may want to
   confirm.
6. Agree: D10 adopts the mockup's layout. Note that sm:2 / xl:3 reverses the user's own 56-02 "always 3" choice; say so
   in As built. The list view fits 1024 px (probe and screenshot `list-1024-*`).
7. Agree. The `themes.test.ts` negative control fails at /85 and passes at /90.
8. Agree. The 1440 first-run screenshot wraps cleanly.
9. Agree. One dialog and one opener (`useAddAppDialog`). The `framed` EmptyState is present.
10. The behaviour is what was described, but see M1: the disabled state is not kept live.
11. Agree. `features/overview/AtAGlance.test.tsx` holds the moved rail tests, and Home asserts it is absent.
12. Agree. Both 58-05 allow-list entries are removed, and the page guard passes in the suite.

## Not checked
- The live look on the fleet (main :8760 / userb :8761) against a real `GET /applications` while a real sync runs. The
  probe uses recorded fixtures.
- Very large image attachments carried in history state (browser structured-clone limits). This was not probed, and
  Chat's own composer has the same lack of a size bound.
- The author's guard-removed negative control for the first-message entry (I am read-only on code).

## Verdict: NEEDS_CHANGES
Fix M1: invalidate `qk.applications.all` when a sync starts, poll Home's applications list while any app syncs, and add
tests for both cases. m1–m4 should be fixed or explicitly accepted by the user in the same round.

---

# Round 2 — `64cb1ea2` (fixes) + `98152429` (web/static), genesis-review, 2026-12-14

HEAD = `98152429`; tree clean. `git show --name-only 98152429` lists only `web/static/**`. `64cb1ea2` touches 11 files
under `web/src` (7 source, 4 test). There is still no backend, DB, workflow or release file in the change.

## Gates (run by me at HEAD 98152429)
- [OK] `npm run typecheck`: clean.
- [OK] `npm run lint`: 0 errors, 20 warnings (the base count).
- [OK] `npx vitest run`: 121 files, 1675 passed. That is 1670 + 5 new: M1 ×2, m2, m4, n1. The m1 cases were added inside
  an existing unit test.
- [OK] build / L-089: I ran `npx vite build --outDir /tmp/58-05-r2-static`, then `diff -r … web/static`, which printed
  IDENTICAL.
- [OK] probe / L-090: `node scripts/probes/phase58-05-home.mjs --out /tmp/genesis-probes/58-05-review-r2` exited 0 with
  "no problems". The worst values are unchanged: pill 5.59, h1 5.42, line 4.73, chips 5.18, env dot 4.63. I looked at
  `list-1024-indigo-light.png`: the table fits 1024 with no horizontal overflow (see n4).

## Round 1 findings, re-checked
- M1, **fixed.**
  - `hooks.ts`: `useApplications(refetchInterval = false)`. Home passes `HOME_POLL_MS` (`ApplicationsPage.tsx`).
    `useSyncApplication.onSuccess` now also invalidates `qk.applications.all` with `exact: true`.
  - `exact: true` is right. `all` is `["applications"]` and prefixes detail, objects and bundles (`keys.ts:108-113`), so
    a non-exact invalidate would re-fetch every open app query.
  - The re-read after Sync does see the running state. `POST …/sync` starts a `sync-application` run before it returns,
    and `sync_running` is derived from the newest non-terminal run (`services/application_sync.py:44-60`, read by
    `api/applications.py:89`). So the refetch returns `sync_running: true`, with no race against a DB flag.
  - Other `useApplications()` callers keep the default `false`. TanStack uses the shortest interval among a key's
    observers, so only Home drives the poll. The poll stops in a background tab (the TanStack default).
  - Tests: "review M1: Sync re-reads the list…" covers case (b): `reads` grows, then Syncing… shows with the button
    disabled. "review M1: Home polls the list…" covers case (a): fake timers advance 15 s, then Sync failed shows with
    the button enabled.
  - The author reports the negative control for both tests. I did not repeat it, because I am read-only on code.
- m1, **fixed.**
  - `aboutApp(text, app, skillIds)` keeps `/<id>` first only when `skillIds.includes(id)`. HomeComposer passes
    `useInstalledSkills()` ids.
  - The unit cases cover `/api/cases…` with `["gam"]` and `/gam` with no skill list.
  - While the skills query loads, the list is `[]`, so a typed `/gam` is prefixed. That fallback is safe: the Skill
    menu, the only inserter, lists the same loaded data.
- m2, **fixed.** `CopyUuid` is in the list view's name cell, with `stopPropagation`, an aria-label, the UUID in a
  tooltip, and success and error toasts. Test "review m2". See n4 for its wrap at 1024.
- m3, **not changed. The user decides.** The code follows the spec's rule order literally. My recommendation stands:
  check `sync_running` before `last_sync == null`. This is not a blocker on this sub-spec, because it is the spec's
  call.
- m4, **fixed.**
  - `liveKey` follows `location.key` and is set to null on unmount. `/chat` and `/chat/:sessionId` are separate route
    elements (`router.tsx:95-96`), so both cases occur, and both make the check fail correctly.
  - The success path navigates only if the user is still on the starting entry. Otherwise it holds the message and
    shows a toast. The failure path drops the state only if the user is still on that entry.
  - Under StrictMode, the `liveKey` effect's cleanup and re-run restore the key, and the second `claimEntry` returns
    false.
  - Test "review m4…": `holdCreate` delays the create, and the user opens `/chat/c-other`. After release, the user stays
    on `/chat/c-other`, `sent` is `[]`, and Back to `/chat` makes no second create.
- n1, **fixed.** `kindOf` falls back to a warning `OTHER` entry, and the item keeps its own action link. Test "Needs you,
  a kind this build does not know".
- n2, **fixed.** `useRunCounts(interval)` is in `features/runs/hooks.ts`. Home's inline `useQuery` and its
  `runsApi`/`qk` imports are gone.
- n3, accepted as is. n4 below is in the same area.

## New findings (round 2)

### Blockers / Majors
none

### Minors
none

### Nits
- n4 **At 1024 the Copy UUID button wraps onto its own line under a long name** (`AppCard.tsx` `AppList`, the name
  cell's `span`).
  - In `list-1024-indigo-light.png`, "Customer Complaints" puts the copy icon alone on the second line. "Vendor
    Onboarding" puts it there beside the release badge.
  - Nothing overflows and the probe passes, but the rows grow and the icon looks detached from its name.
  - Optional fix: `whitespace-nowrap` on the name + copy pair, or keep the button on the name's line and let only the
    badge wrap.
- n5 **The m4 toast's promise is untested and does not survive a reload** (`ChatPage.tsx` `.then`, `first-message.ts`
  `pending`/`claimed`).
  - "Your question is waiting in a new chat" is true only while the SPA lives. `pending` and `claimed` are module
    state.
  - After a reload, the held message is gone, and an empty "New chat" session is left behind. If the user then goes
    Back to the old `/chat` entry, which still has the state, a fresh `claimed` set lets it create a second session and
    send the question there.
  - No case in the test opens the waiting session (`/chat/c-1`) and asserts that "slow" is sent.
  - This is rare (a slow create, then move away, then reload) and does no harm. The question is sent at most once.
    Optional: add the open-it-later assertion to the m4 test.

## Not checked (round 2)
- The negative controls for M1, m4 and the others (I am read-only on code). The author reports them failing with each
  fix reverted.
- Live behaviour on the fleet against a real sync. The probe and tests use recorded fixtures.
- m3, the chip count (4 vs 5) and sm:2 / xl:3 vs 56-02's always-3 are the user's decisions. The author is putting them
  to the user and recording them in As built.

## Verdict (round 2): **SHIP**
M1, m1, m2 and m4 are fixed with regression tests that exercise the problem cases from round 1. n1 and n2 are fixed.
Every gate is green and the committed bundle matches a fresh build. m3 is the spec's rule order and goes to the user,
as agreed. n4 and n5 are optional.
