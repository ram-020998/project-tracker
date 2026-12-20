# Review 58-17 — base v0.86.1 (6ab0b51c) (genesis-review, 2026-12-20)

Commits reviewed: genesis `8d3a1bbd` (source, probe) and `7f9e8a30` (web/static only). `89116cd9` is docs/architecture and
outside 58-17.

What this change does: the page, not DocumentsTab, now decides when the output document opens by itself. It passes
`autoOpenOutput`, which is true only while Documents is the shown tab, in that tab's first view, with nothing selected.
Leaving a document's URL sets the stored tab to Flow. A `/runs/:id/node/:nodeId` link no longer seeds Documents. Together
these stop the v0.86.1 bounce: a Documents panel that is still mounted for one render after Flow is shown can no longer
re-open the output.

The cause is fixed, not only the symptom. The panel that re-opened the output is now told "no" in the same render that
shows Flow (`RunDetailPage.tsx:108-110`, `DocumentsTab.tsx:358-360`). I proved this in a real browser: v0.86.1 fails
6/6 probe paths and 7f9e8a30 passes 6/6. The once-only part of the rule brings a new defect (B1), and no test covers
the once-only rule (M1).

## Checklist
`genesis-ctx check --since v0.86.1 --repo genesis` lists 126 files because the docs commit `89116cd9` is in range. Only
these files are 58-17's: `web/src/features/run-detail/{RunDetailPage.tsx, components/docs/DocumentsTab.tsx,
documents.test.tsx, resolve.test.tsx}`, `scripts/probes/phase58-17-run-tabs.mjs` and `web/static/**`. The check routes
many lines to areas the diff does not touch (browser-testing, security, release-ci chains). Those lines are N/A unless
stated otherwise.

- [OK] ADR-090 — the graph renders only from the snapshot. `RunDetailPage.tsx:136` `snapshotNodeStates(topology, snap.data)`,
  `:171` `RunGraph … snapshot={snap.data}`, and the list and inspector take the same `states`. `hooks.ts` is not in the
  diff (`git diff v0.86.1..7f9e8a30 --stat`).
- [OK] ADR-027/055/097/093 — no new controls, colours or primitives. The diff changes only state logic and one prop.
- [OK] ADR-028 / L-010 — no fetch and no URL is added outside `lib/api`. The probe calls `/api` from Node, not from the SPA.
- [OK] ADR-089 — the Resolve tab still only proposes. `onOpenDoc={openDoc}` (`:272`) is navigation only.
- [OK] ADR-008/009/025/026/032/035/066, L-003/005/006/007/008/011/015/016/018/034/059/060/066/067/069 — N/A or
  untouched. The diff changes no SSE, events, credits, topology, graph layout, contract types or `Button asChild`. Credits
  code at `:145-160` is unchanged.
- [N/A] ADR-011/019/021/029/031/033/034/045/046/047/049/061–099 (browser-testing, security and release chains), L-013/022/
  025/027/044/045/051/061/081 — no backend, workflow, registry, CLI or release file changed.
- [OK] ADR-080 / L-056/057 — no version or pin change. Release is 58-17 §4's job.
- [OK] L-030 — the change touches `web/**`, so the frontend job runs.
- [OK] L-089 — static is committed on its own (`git show --stat 7f9e8a30`: 87 files, web/static only). My fresh
  `npx vite build --outDir /tmp/58-17-review-static-1` is `diff -r`-IDENTICAL to `web/static`. index.html → `index-5scdxDci.js`,
  which is what :8793 serves.
- [OK] L-094 — every way to a document goes through the one `openDoc` (`:72`): Inspector `:182/:200` → `HitlBar`
  (`Inspector.tsx:65`) and `panels.tsx:88`. ResolveTab `:272` → `FileChip`, and DocumentsTab `onSelect`. The only other
  `<DocumentsTab>` is the page's own (`:265`). The mockups use `DocumentsTabMock`. The required prop forces every
  caller to decide, and tsc passes.
- [OK] L-110 — I re-ran fail-without-fix at the recorded base in my own clean clone (`/tmp/58-17-review-scratch`, `git
  clone --shared`, whole tree at 7f9e8a30, sources swapped from git). Results are listed under "Mutations".
- [OK] L-138 — the seed, the leave-a-document rule and the auto-open state are all set during render. None of them uses
  an effect.
- [OK] Gates at 7f9e8a30, run by me: `npm run lint` gave 0 errors / 20 warnings (the base), `npm run typecheck` was clean,
  `npx vitest run` gave 137 files / **2001 passed**, and the build is fresh (above).

### Mutations (mine, `-t "58-17"` or the whole run-detail folder, one run each)
| Variant | Result |
|---|---|
| fix as committed | 8/8 pass |
| v0.86.1 RunDetailPage + DocumentsTab (`git checkout 6ab0b51c --`) | 7 fail (6 paths + documents.test), the live test passes |
| `autoOpenOutput={true}` | Flow tab, Open in step, crumb, both Backs fail (5) |
| without the leave-a-document `setTab("flow")` | crumb + Back-after-output fail (2). The rest of resolve.test passes |
| seed without `!nodeId` | node-link fails (1) |
| `autoOpenOutput = shownTab === "documents" && !selectedDoc` (the three-state "once" machine removed) | **all 165 run-detail tests pass** → M1 |

### Real-browser probe (1280×900, light, Chromium via playwright-appian's playwright)
- After: `node scripts/probes/phase58-17-run-tabs.mjs --base http://127.0.0.1:8793 --run r-4f9f634911b9 --out
  /tmp/58-17-review-probe-after`. **6/6 PASS** (flow-tab, open-in-step, breadcrumb, back-after-output,
  back-after-picked-document, node-link). Every sample from +100 ms to +3000 ms shows the wanted URL with `[Flow]`, and
  Tailwind resolves. :8793 serves `index-5scdxDci.js` = 7f9e8a30.
- Before: my own server (`/tmp/58-17-review-serve.sh`, port 8795/8895) ran on a `.backup` copy of the probe state
  (`/tmp/58-17-review-state`, `/tmp/58-17-review-arts`) from the clone at 6ab0b51c (serves `index-Dg1IkTc1.js`).
  **6/6 FAIL**. Every path is still on `/runs/r-4f9f634911b9/docs/draft.html [Documents8]` at +3000 ms
  (`/tmp/58-17-review-probe-before/result.json`). The probe fails at v0.86.1 and passes with the fix, as 58-17 §3 asks.
  I stopped this server afterwards. :8792, :8793 and the fleet were not touched.
- Probe quality: it samples the URL and the run's own tablist (it picks the tablist that contains "Flow", so the
  Graph/List switches are ignored), a fresh context per path, and screenshots per path. The pass rule is strict (one
  selected tab, Flow, at every sample). It records `navigations`, but the pass rule does not read them (n2). It has no
  path for going back to Documents (B1).

## Findings

### Blockers
- B1 **Going back to Documents on a finished run says "No output" while the output is listed** (`RunDetailPage.tsx:107-110`,
  shown by `DocumentsTab.tsx:390-393`).
  - What the code does: after the first view, `outputAutoOpen` is "spent", so a later visit to Documents opens nothing.
    The viewer then falls through to the empty text for a finished run: "No output — Pick a file on the left. The Flow
    tab shows how the run ended."
  - The case, reproduced in a real browser on :8793 (7f9e8a30) with `/tmp/58-17-review-docs-revisit.mjs`, screenshot
    `/tmp/58-17-review-revisit/documents-second-visit.png`: open `/runs/r-4f9f634911b9`. It lands on `docs/draft.html`.
    Click Flow, then click Documents. The URL is `/runs/r-4f9f634911b9`, the rail lists "OUTPUT Pinned — Draft document
    draft.html", and the viewer says **No output**. This is the most common round trip on a finished run, and the page
    states something false about it. At v0.86.0 the second visit re-opened the output.
  - Fix, one of these, recorded in As built:
    - (a) Keep "once" (the spec's wording and the probe's back-after-picked-document path). Make the empty text depend on
      `outputPath`: when an output exists and nothing is selected, show "Pick a file on the left" and not "No output".
      Add a page test for Flow → Documents showing no "No output".
    - (b) Drop the three-state machine and use `autoOpenOutput = shownTab === "documents" && !selectedDoc`. This deletes
      code. I built and served this variant (:8795, `index-CszIb_Ry.js`). The second visit re-opens the output, and
      flow-tab, open-in-step, breadcrumb, back-after-output and node-link PASS in the probe. back-after-picked-document
      then lands on `/docs/draft.html`, because Back returns to the re-opened output. That is correct history behaviour,
      not a bounce, but the probe's expectation would have to change. The 165 run-detail tests pass unchanged.
    I lean to (b): it is less code and matches 55-09's "selected on first view" for every view. It is the user's call
    against 58-17 §2's "once".
  - If skipped: every finished run tells the user "No output" on the second visit to Documents.

### Majors
- M1 **The "once" rule has no test that fails when it breaks** (`RunDetailPage.tsx:107-110`). Replacing the whole
  `unseen → armed → spent` machine with `shownTab === "documents" && !selectedDoc` leaves all 165 run-detail tests green
  (mutation above). Only the real-browser probe's back-after-picked-document path notices it. 58-17 §2 makes "once,
  never re-triggered" a requirement, and B1 sits in exactly this untested branch. Fix: with (a), add the page test from
  B1 plus "a pick in the first view spends it". With (b), delete the machine, and the requirement goes with it.

### Minors
- m1 **58-16's decision 4 / R3-n1 is now stale, and the changed crumb is not tested from a Resolve chip.** The change
  itself is right under D37/D39. 58-17 §2 says "leaving it shows Flow and stays there", one rule is simpler than two,
  and `setTab("documents")` in ResolveTab's callback was dead (I checked: with `tab === "resolve"` stored, `/runs/:id`
  shows Flow by `:101` anyway). But no test covers a Resolve chip → document → crumb (→ Flow) or → Back (→ `/resolve`
  stays Resolve). By reading, Back to `/resolve` works: the leave rule queues `setTab("flow")`, and the next render's
  `onResolveRoute` check resets it to "resolve" before commit, while `shownTab` is "resolve" in every pass. Fix: one
  watchTabs test for the chip → crumb path, and an As built note that 58-16 decision 4 is superseded.

### Nits
- n1 Item 4 of the brief: the auto-open still pushes, so Back from a finished run's landing goes to `/runs/:id` (Flow)
  before it leaves the page. That is now coherent, and `replace` would remove the extra history step. Optional, and out
  of scope.
- n2 The probe records `navigations` but its pass rule ignores them. A bounce that went out and came back within 100 ms
  would pass. Cheap fix: also require no `/docs/` entry in `navigations` after the action, except where the path itself
  opens a document.

## Not checked
- A live run's auto-open in a real browser. Only the jsdom test "a live run still opens its output…" covers it, because
  the seeded state has no long-running run.
- The Resolve-chip document paths (m1) in a real browser. The seeded state has no escalation run.
- The dark theme and other widths. The change has no visual element apart from B1's text.
- The fleet. It was not touched, as the brief asks.

## Verdict: NEEDS_CHANGES
Fix B1 with (a) or (b), and cover the chosen rule with a test that fails without it (M1). Then re-run the probe, adjusted
for the chosen rule and with a "Documents again" path added.

---

# Round 2 — genesis `fe02ee73` (source, probe) + `892cccb4` (web/static only) (genesis-review, 2026-12-20)

Diff reviewed: `git diff 7f9e8a30..892cccb4 -- web/src scripts` (5 files, +120/−12). `892cccb4` is 86 files, all
`web/static/**`. I worked in my own clone `/tmp/58-17-review-r2` (`git clone --shared`, whole tree at 892cccb4).

What changed: the auto-open's three-state rule is now spent only when the Documents tab is left (the "spent on a
selection" clause is gone). DocumentsTab's empty viewer on a finished run says "No file open / Pick a file on the left to
open it." when the run has an output, and keeps "No output" for a run without one (`DocumentsTab.tsx:393-396`). New
tests cover B1/M1 and m1, and the probe gains the n2 rule and a `documents-again` path.

Removing the selection clause is safe, and I checked why by reading the code. Within the first view, a selection can only
clear when the URL drops its document. The leave-a-document rule (`RunDetailPage.tsx:94-97`) then sets the stored tab to
Flow whenever it is not already Flow, so `shownTab` becomes Flow and the rule is spent in that render (`:108`). No path
clears the selection while Documents stays shown. A deep link to `/docs/<x>` now arms instead of spending, but
`autoOpenOutput` also requires `!selectedDoc` (`:109`), so nothing opens.

## Round-1 findings
- B1 — **fixed** with option (a). The fix keeps 58-17 §2's "once" and removes the false text. Real browser at 892cccb4:
  Flow, then Documents, stays on `/runs/r-4f9f634911b9` with `[Documents8]` at every sample. "No file open" is shown 1
  time and "No output" 0 times, with the output listed as Pinned
  (`/tmp/58-17-review-probe-after-r2/documents-again.png`).
- M1 — **fixed**. Mutations below: with the once machine removed, the B1/M1 page test fails. With the empty text not
  depending on `outputPath`, both B1 tests fail.
- m1 — **fixed** (tests). My mutation (leave rule off + ResolveTab's old `setTab("documents")` callback) fails the m1
  crumb test together with round 0's crumb and Back-after-output tests. The m1 test pins the chip → crumb path. Round 0's
  tests pin the leave rule on its own (with only the leave rule removed: crumb + Back-after-output fail). Together that is
  enough: each rule has a test that fails without it. Doing so leaves one open item: the As built must mark 58-16 decision 4 superseded, as
  the author says it will.
- n1 — declined, with a reason. I accept that: it is out of scope for a patch, and the Back history is coherent (Back from
  the landing output shows Flow, probe `back-after-output` PASS).
- n2 — **fixed**. The pass rule now rejects any navigation to the output's URL after the action
  (`phase58-17-run-tabs.mjs` `!rec.after_action.includes(docUrl)`). Probe result at v0.86.1:
  `after the action: /runs/… -> /runs/…/docs/draft.html` on every bouncing path.

## Checklist (round-1 delta only; round 0's lines still hold, as nothing else changed)
- [OK] L-138 — the arming and spending are still set during render. The text choice is plain render logic. No effect was
  added. The only effect is the auto-open itself (`DocumentsTab.tsx:358-360`), unchanged since round 0.
- [OK] L-094 — `<DocumentsTab>` has the same callers (the page's own `:265`; mockups use `DocumentsTabMock`). The new
  text reads `outputPath`, which already existed (`:354`).
- [OK] ADR-027/093/097 — the new empty text reuses the existing `font-medium text-fg` pattern of the line it sits beside.
  No new control or colour.
- [OK] L-089 — `git show --stat 892cccb4` gives 86 files, all `web/static/**`. My fresh `npx vite build --outDir
  /tmp/58-17-review-r2-static` is `diff -r` IDENTICAL to `web/static`. index.html → `index-WBs9-Z75.js`.
- [OK] L-110 — every fail-without below was run by me, in my clone, at 892cccb4 with only the named source swapped.
- [OK] L-111 — I ran the real-browser probe myself (below). Live acceptance on the fleet is still not done (Not checked).
- [OK] Gates at 892cccb4, run by me: `npm run typecheck` clean. `npm run lint`: 0 errors / 20 warnings (the base set,
  none in run-detail). `npx vitest run`: 137 files / **2006 passed**. Build fresh (above).

### Mutations (mine, the run-detail folder unless noted, one run each)
| Variant | Result |
|---|---|
| 892cccb4 as committed (`-t "58-17\|No output\|review"`) | 30/30 pass |
| round-0 `RunDetailPage.tsx` + `DocumentsTab.tsx` (`git checkout 7f9e8a30 --`), new tests | 2 fail: documents.test B1, page B1/M1 |
| `autoOpenOutput = shownTab === "documents" && !selectedDoc` (once machine removed) | 1 fail: page B1/M1 (169 pass) |
| empty text ignores `outputPath` (`: false ?`) | 2 fail: documents.test B1, page B1/M1 |
| leave rule off + ResolveTab `onOpenDoc={(p) => { setTab("documents"); openDoc(p); }}` | 3 fail: crumb, Back after output, m1 crumb |

### Real-browser probe (1280×900, light, Chromium; my own server on a `.backup` copy of the probe state)
Server: `/tmp/58-17-review-serve.sh` with state `/tmp/58-17-review-state` and arts `/tmp/58-17-review-arts`. Run
r-4f9f634911b9. One server at a time on :8795/:8895 or :8796/:8896. All of them are stopped now. I did not touch
:8792/:8892 (pid 60976), :8790 or the fleet.
- **892cccb4** (`/tmp/58-17-review-r2`, serves `index-WBs9-Z75.js`): **7/7 PASS**
  (`/tmp/58-17-review-probe-after-r2.txt`, `/tmp/58-17-review-probe-after-r2/`). Every sample from +100 ms to +3000 ms
  is on the wanted URL with the wanted tab. No path navigates back to `docs/draft.html` after its action.
- **v0.86.1** (`/tmp/58-17-review-scratch` at 6ab0b51c, `index-Dg1IkTc1.js`): **7/7 FAIL**
  (`/tmp/58-17-review-probe-before-r2.txt`). Every path is on `/docs/draft.html [Documents8]` at +3000 ms.
- **7f9e8a30** (round 0, `index-5scdxDci.js`): 6 PASS, and **documents-again FAILS** on the text alone. The text counts
  are `{"No output":1,"No file open":0}`, URL `/runs/r-4f9f634911b9` (`/tmp/58-17-review-probe-r0-r2.txt`). So the new
  path catches B1 in a real browser, apart from the bounce.

## Findings (round 2)
No blockers, majors, minors or nits. One observation, not a finding: on a finished run's first view, the empty viewer
(now "No file open", before this change "No output") can be drawn for one commit before the auto-open effect navigates.
That behaviour has existed since 55-09 and is not new here. The probe's samples start at +100 ms, so they cannot see it.

## Not checked (round 2)
- A live run's auto-open, and the Resolve-chip paths, in a real browser. The seeded state has no live or escalated run,
  so only the jsdom tests cover them.
- Dark theme and other widths for the new empty text.
- The fleet (not touched, as the brief asks), so live acceptance of 58-17 is still open (L-111).
- The As built's note that 58-16 decision 4 is superseded, and its record of B1 option (a). They are not written yet. The
  docs agent must check both.

## Verdict (round 2): SHIP
