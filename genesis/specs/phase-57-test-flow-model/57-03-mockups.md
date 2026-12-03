# 57-03 — Mockups: Flow map and the test pages (gate)

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: genesis (`web/src/dev/phase-57/**`, lazy route `/dev/phase-57`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-02 passes. **Gate:** the user reviews the
> mockups; the verdict is recorded as new decisions in 57-01 §5 and folded into 57-06 and 57-11 before they are built
> (as Phase 56's 56-02).

## 1. Purpose

D14 asks for "a very good looking graph" and a professional workflow-orchestration feel. The Flow map is a new
abstraction, so the user must see it before it is built. Mockups use stub data only (no real QA values) and the
existing tokens and shared controls (ADR-055, ADR-093); they live under `/dev` and never ship as a product route.

## 2. What to mock (stub data from feature 6's Evaluation flow, 57-01 §2.5)

1. **Flow map, two directions** for the user to pick:
   - **A — layered canvas:** left-to-right ELK layout, states as cards grouped inside their screen (a screen is a
     container; its states are rows or chips), transitions as labelled edges, branches and joins visible, minimap,
     zoom, search, a group breadcrumb (application → site/page or record type → screen).
   - **B — overview + focus:** an application map of collapsed groups (by site page / record type) with counts; picking
     a group opens its screens and states; the rest dims.
   Both show: per state the attached and regression-marked case counts; lifecycle (proposed, accepted, verified,
   stale, broken, deprecated) by a small badge, never by colour alone; route-verified states (D5) marked as such;
   validation issues (D23) as a warning badge.
2. **State inspector** (side panel): screen fingerprint (place, overlay, landmarks) in plain words; state assertions;
   attached cases; in/out transitions with role; provenance (capture, time, proposer); lifecycle; actions *Record from
   here*, *Merge with…*, *Split*.
3. **Execution overlay**, one control with: none · a scenario's planned route(s) · regression coverage (covered /
   uncovered transitions and states) · the last run's outcomes (Passed, Failed, Blocked, Unverified, Stale, Skipped —
   each with an icon and a label, not colour alone).
4. **Scenario page plan panel:** the planned data instances with their routes as a compact strip, the request cost
   ("this run creates 3 requests"), unbound cases ("needs a recording of *Edit Summary form*" + Record from the nearest
   state), legacy cases, fixtures with their validation status.
5. **Case page:** binding (state, or unbound, or legacy), declared effect, route values, the *Regression* toggle with its
   eligibility line ("Rides along at *Create Evaluation form · filled*" / "Needs its own data — not eligible").
6. **Regression page:** the walk (routes as strips), coverage numbers (states %, transitions %), ride-along cases, and
   the legacy regression suite beside it.
7. **Capture proposal review:** screen and state proposals beside action proposals, with the program's flags
   ("matches existing screen *Evaluation summary*", "fingerprint differs from the reused screen").
8. **Recorder toolbar:** the floating toolbar in the recorded window (collapsed, expanded with the name field, a mark
   confirmation), drawn as it will look in apwt (57-04).

Both themes; widths 1280 / 1440 / 1920.

## 3. Review gate

The user walks the mockups. The dev records the verdict (direction A or B, changes) and the screenshots in
`evidence/57-03/`. Width and theme screenshots from a real browser (L-090).

## 4. As built

**Status:** built, gates green, review **SHIP** (re-run 1); **the user's verdict is recorded** (2026-12-03, below). The
gate passes once genesis-spec folds the proposed decisions into 57-01 §5, 57-06 and 57-11; until then neither starts
from these mockups.

### Commits (genesis, local, not pushed or tagged; base `44e48eee`)

| commit | what |
|---|---|
| `7b7a8684` | the mockups (`web/src/dev/phase-57/**`), the lazy route, 15 icons, the run-graph helper exports, the probe |
| `14968a03` | web/static rebuilt (75 files; new lazy chunks `Phase57Mockups-*.js` 83 KB and `flow-canvas-*.js` 24 KB) |
| `75dc66ef` | review round 1 fixes (m1–m6, n1–n4) and taller state cards |
| `5ae1b59a` | web/static rebuilt after round 1 (74 files) |

Each bundle commit was checked in its own call with `git show --stat <sha> -- web/static`; then a fresh
`npm run build` and, in a later call, `git status --short --untracked-files=all` was empty (L-089).

### Route and files

- Route **`/dev/phase-57`** (`web/src/app/router.tsx`), lazy like `/dev/phase-56`. Inside it, the Flow map
  (`flow-canvas.tsx` + `flow-layout.ts`) is a second `React.lazy` chunk.
- `web/src/dev/phase-57/` (new, the folder this sub-spec names, not `dev/mockups/phaseNN/`): `Phase57Mockups.tsx`
  (page, jump list, theme button), `options.ts`, `model.ts` (mock shapes + pure folds: lifecycle/outcome/effect/issue
  metadata, coverage, eligibility, data-instance packing, the visible graph for A/B, shortest plannable route),
  `fixtures.ts` (the stub), `overlay.ts` (the overlay looks), `flow-layout.ts` (elkjs), `flow-canvas.tsx` (React Flow),
  `inspector.tsx`, `scenario-plan.tsx`, `case-page.tsx`, `regression.tsx`, `capture-review.tsx`,
  `recorder-toolbar.tsx`, `badge-key.tsx`, `badges.tsx`, `frame.tsx` (reuses the phase54 `MockSection`/`MockFrame` and
  the phase56 `Picker`; adds the shared `RouteStrip`), `phase57.test.tsx`.
- Product files touched (no behaviour change): `features/run-detail/graph/layout.ts` now exports `detectBackEdges`
  and holds `roundedPath`/`midpoint` (moved from `ElkEdge.tsx`, which imports them), so the Flow map reuses the run
  graph's back-edge DFS and edge drawing; `shared/ui/icons.ts` adds ArrowRight, Circle, Fingerprint, Keyboard,
  ListTree, Locate, Merge, Minimize2, MousePointerClick, Network, Route, Scissors, Target, Undo2, Video (lucide-react
  0.451.0, each checked). No new dependency, no API, DB, token or backend change.
- `scripts/probes/phase57-mockups.mjs` (new): the L-090 probe.

### What each surface shows

1. **Flow map A (layered canvas).** elkjs `layered` left→right with the hierarchy kept (`INCLUDE_CHILDREN`): group
   (site page or record type, dashed container) → screen (card with name, lifecycle, issue badges and the fingerprint
   in one line) → workflow states (cards with name, lifecycle, route-verified, issues, case count and regression
   count, "Start · <role>"). Transitions are orthogonal edges with ELK-placed labels (ELK reserves the label space, so
   no label sits on a card); back-edges pre-reversed with the run graph's `detectBackEdges` (L-067); a role change is
   a dashed "new session" edge (D22); unplanned transitions (proposed, stale, broken, deprecated) are dotted with
   their lifecycle badge. It opens at the left of the flow on the first role's start group at zoom 0.8 (13 px names
   read about 10 px), not fit-everything (L-034); level of detail: ≥ 0.7 full badges and labels, 0.45–0.7 icons only
   (labels kept for route steps, outcomes and B's counts), < 0.45 names only in 24–36 px type, with the overlay's
   outcome or coverage icon in place of the lifecycle icon. Breadcrumb (application › group › screen › state), search
   (jumps to a state), minimap, zoom controls; clicking a state docks the inspector on the right. A "Large
   application" toggle (102 states, 126 transitions, branchy, with loops) judges clutter.
2. **Flow map B (overview + focus).** One card per group (screens, states, cases, regression, lifecycle mix with
   icons and words, problem count, "N inside") and merged edges labelled by count; click a group and it is laid out in
   place while the others stay as dimmed cards; the view opens at 0.7 with the leading neighbour card at the left edge;
   "Application overview" goes back; search opens the group that holds a match.
3. **State inspector.** Header (group, screen · state, `(screen, key)`, lifecycle, route-verified, start role, last
   run outcome, counts); issues with their full text (problems in warning, notes in info); screen fingerprint in words
   (where, dialog on top, landmarks, screen lifecycle, KB objects); state assertions or the route-verified sentence;
   cases here with Regression and effect; transitions in/out with role, "New session", "Needs route values" and
   lifecycle; provenance (capture, time, QA, proposer, source action, KB sync); Record from here, Merge with… (a
   popover of same-screen states) and Split, each "creates a proposal". Four frames: accepted + route-verified;
   verified with an assertion and the QA-only tab note; proposed + "needs a person to confirm"; stale.
4. **Execution overlay.** One `SegmentedControl` on the map: None · Scenario route (a `Select` of the 7 scenarios;
   numbered steps on the route edges, "Step n" and "N cases run here" on states, the rest dimmed) · Regression
   coverage (Covered / Not covered / Not planned badges and solid / dashed / dotted lines) · Last run (Passed, Failed,
   Blocked, Unverified, Stale, Skipped, each an icon + word on the edge label and the state card, its own line pattern
   (Passed solid, Failed `10 3`, Blocked `6 4`, Unverified `3 3`, Stale `2 4`, Skipped `1 5`, not in this run `4 8`),
   the cause in the inspector). Entering Scenario route brings the route into view. The legend changes with the mode.
   All six outcomes occur in the stub run.
5. **Scenario plan panel.** For TS-000003, -005, -006, -001: "N data instances · this run creates M requests" (M =
   instances whose route passes a creating transition), each instance's values, fixtures and route as a wrapping
   strip with "N cases here"; unbound ("needs a recording of Edit Summary form" + Record from Evaluation summary ·
   Viewed); not plannable (TC-000008 bound to a proposed state); legacy (TC-000030); the fixture table with Found ·
   validated / Not found · its cases will be Blocked; a warning when a mutating case runs on a fixture.
6. **Case page.** Five frames: bound read-only eligible ("Rides along at Create Evaluation form · Filled"), bound
   with route values (not eligible), effect unknown (pick an effect with the shared `Select` and the line and switch
   change), unbound, legacy. Binding card with the route strip, Effect and data card (route values over the recorded
   defaults), Regression switch with its eligibility line.
7. **Regression page.** Coverage meters (states 10/11 = 91 %, transitions 12/13 = 92 %, computed by `coverage()`),
   routes and ride-along counts, the four walk routes as strips with **per-route step** outcomes (after a Failed or
   Blocked step every later step is Blocked; after an Unverified one nothing reads Passed), Not covered (with the
   conditional-transition reason) and Not planned lists, the marked cases with where they ride along and their
   result, and the legacy Phase 51 suite in a side card.
8. **Capture proposal review.** Screens and states beside actions; each card: kind, the agent's New / Reuse ·
   <name>, Marked by you, route-verified, details, then "Check" / "Program flag" / "Note" rows. Flags: matches existing
   screen Evaluation summary; fingerprint differs from the reused screen; **ambiguous record type** on Solicitation
   summary (tabs {summary, documents}, in both types' sets; a second landmark `Select`); **tab seen on QA but not in the
   KB** ("audit" on Evaluation summary, as on the map); no assertion tells "After save" from "Viewed". Accept
   stays off until the flag is resolved (a resolve button or a landmark); Accept all is off while flags are open.
9. **Recorder toolbar.** On a grey stand-in page with the stub "Create Evaluation" dialog: collapsed pill (Recording ·
   Mark state ⌥⇧M), expanded (screen read, name field, Mark / Cancel), the confirmation with Undo, and "still
   settling" with Mark off (D27). The buttons work.
10. **Badge key.** Every lifecycle, outcome, issue and effect badge with its words.

### Tests

- `src/dev/phase-57/phase57.test.tsx` (21): the route smoke render (h1, jump list of 10, all 10 headings); every
  lifecycle/outcome/issue/effect has a word and lifecycles/outcomes an icon (six distinct outcome icons); the stub
  carries both D30 flags, every lifecycle and every outcome; coverage 10/11 and 12/13; every eligibility reason;
  routes pass the action their values set from the Requester's start; packing and request cost of TS-000001/3/5/6;
  the visible graph for A and B (merged edges + "inside" counts cover all 18 transitions); the overlay looks per mode;
  a distinct line pattern per outcome; walk-route steps after Failed/Blocked are Blocked and after Unverified never
  Passed; TC-000021 crosses the Reviewer hand-off; the D30 card shows only the ambiguous tabs;
  the ELK layout (left→right order, the Cancel back-edge drawn from its own source, a reserved label per edge, no
  overlapping cards); direction A renders all 15 state cards and opens the inspector and search (jest-axe on the
  rendered map); direction B opens on 5 cards and lays out g-eval's 6 states on click (jest-axe); the inspector, plan,
  case page (the effect change), regression, capture review (resolve enables Accept), recorder (expand, name, mark,
  confirmation; Mark off while settling) and badge key, each with jest-axe per frame and on the whole render
  (`landmark-unique` off, the Phase 54 rule).
- Gates at `75dc66ef` (web/): `npm run lint` 0 errors / 20 warnings (the baseline; none in new files),
  `npm run typecheck` clean, `npm test` **95 files, 1277 passed** (1256 at v0.85.0). The reviewer's runs agree.

### Screenshots (real browser, L-090)

`node scripts/probes/phase57-mockups.mjs --out <dir>` starts Vite from `web/` (cwd `web/`), checks that the frames'
`border-dashed` resolves, waits for every map's layout, and shoots each section at 1280 / 1440 / 1920 px in light and
dark; the variants and portals at 1440 in both themes. On every map it checks the opening zoom against the 0.55
floor, state/group card overlaps, edges whose path passes through a card that is not its end (sampled every 6 px
along the SVG path), edge labels drawn over cards, a route step in view on `overlay-route*` and a dimmed neighbour
card in view on `flow-b-focus*`; elsewhere page sideways scroll, frame overflow and wrapped badges/buttons; it counts
page and console errors and exits 1 on any issue. Final run (at `75dc66ef`'s source): **86 entries, all clean; 0 page
or console errors**. Layout time in Chromium: 130–190 ms
for the slice, 210–270 ms for the 102-state stub.

Folder `specs/phase-57-test-flow-model/evidence/57-03/` (about 14 MB, JPEG q72, plus `result.json`, `probe.log`). Names are
`<name>-<width>-<theme>.jpg`:

| surface | names |
|---|---|
| 1 Flow map A | `flow-a`; at 1440: `flow-a-large`, `flow-a-zoomed-out`, `flow-a-large-zoomed-out` (the far level of detail), `flow-a-search`, `flow-a-search-picked` |
| 2 Flow map B | `flow-b`; at 1440: `flow-b-focus`, `flow-b-large`, `flow-b-large-focus` |
| 3 Inspector | `inspector`; at 1440: `portal-merge` |
| 4 Overlay | `overlay` (Last run, the failed state selected); at 1440: `overlay-route`, `overlay-coverage`, `overlay-none`, `portal-scenario-select` |
| 5 Scenario plan | `scenario-plan` |
| 6 Case page | `case-page` |
| 7 Regression | `regression` |
| 8 Capture review | `capture-review` |
| 9 Recorder toolbar | `recorder` |
| 10 Badge key | `badge-key` |

Earlier probe runs found, and the source fixed: edges inside groups hidden under the opaque screen cards (edges now
sit above containers); edge labels on top of cards (ELK now places them); group and screen headers cut off (ELK
minimum sizes from the header text); the map opening on an empty middle at 0.55 (now the flow's start at 0.72); B's
overview clipped at both ends (the side panel now appears only when a state is selected, merged edges are labelled by
count); route strips cut off in a sideways scroller (they wrap); the planner routing value cases through the
Reviewer's start (routes now pass the action their values set); the large stub being one straight line (now
branchy).

### What could not be mocked, and why

- **The toolbar's real look in apwt.** It lives in a closed shadow root styled through the CSSOM (D28), outside
  Genesis's tokens and themes. The mockup draws the layout and states with Genesis tokens; the colours are 57-04's.
- **React Flow's own keyboard model** (tabbing through nodes, arrow-key panning) is React Flow's default and was not
  designed or checked; the mockup's keyboard path is search + breadcrumb + the inspector.
- **Large-graph performance.** Only a 102-state stub (210–270 ms layout). A real application with several hundred
  states is not measured; 57-11 should probe one.
- **The lazy chunk does not separate elkjs and React Flow.** Both are already in the main bundle because
  `RunDetailPage` (and so `RunGraph`) is imported eagerly by the router (pre-existing). The mockup's own code is lazy
  (83 KB + 24 KB); 57-11 can lazy-load the run graph and the Flow map to move both libraries out (L-015).
- **Conditional coverage** (D18) and **impact selection** (D26) are not drawn; they are deferred.
- **Merge, Split, Record from here, Apply, Run** are inert buttons: their flows belong to 57-07/57-08.

### Decisions / deviations

No ADR deviation. Choices the spec did not fix, each for the user to confirm:
1. **Same form reached from two places = two screens.** D4's place is required, so "Create Evaluation form" opened
   from the Evaluations page and from a solicitation's summary are two screens (TC-000008's second route). The capture
   review's "fingerprint differs" flag would fire if an agent proposed reuse.
2. **Request cost counts instances that create data** (a route through a transition marked `creates`), not all data
   instances; fixture instances create none. The panel shows both numbers.
3. **Overview edges in B are counts**, never one action's name.
4. **The inspector docks at 360 px** beside the map and appears only when a state is selected.
5. **Stub ids are invented** (GNS_000901/902, TE-000030/31, capture 3–12); case titles are placeholders shaped like
   feature 6's; no QA value, person or record title appears.

### Open design questions for the user (at the walk-through)

1. **Direction A or B** — or a hybrid: B's overview as the landing, opening a group into A's canvas.
2. Is the opening view right (the flow's start at a readable zoom, not the whole map)? Are the level-of-detail steps
   (labels from 0.7, names only below 0.45) right?
3. Should edge labels show at every zoom, or only when zoomed in (today) and for route steps and outcomes?
4. Same form from two places: two screens (as drawn), or one screen with two arrival routes?
5. A mutating case on a shared fixture (TC-000029): warn only (as drawn), forbid, or require its own fixture?
6. Capture review: keep Accept off until a flag is resolved, or allow an explicit "accept anyway"?
7. Last run overlay: only the latest regression walk (as drawn), or any execution picked from a list?
8. Regression routes repeat their shared prefix: keep full strips, or collapse the shared part?
9. Recorder toolbar: bottom-right pill, ⌥⇧M; any change to its states or wording? Its palette (Genesis-like or
   neutral in apwt)?
10. Badge colours and words: Accepted (primary), Proposed (info, dashed card), Route-verified (dashed neutral). Any
    you want changed?
11. The route overlay with a state selected fits at the 0.55 floor (the inspector takes a third of the width): close
    the inspector when the route overlay opens, or keep it?
12. The cards' secondary text (fingerprint line, case counts) is 10 px, about 8 px at the opening zoom: bigger, or
    leave it to the inspector?

### Review

`specs/phase-57-test-flow-model/reviews/57-03-review.md`.
- **Round 1: SHIP** with minors: m1 small text at the opening zoom; m2 B's focus hid the dimmed neighbours; m3 the
  route overlay's evidence showed no route; m4 walk strips took outcomes per state, so R2 read Passed after Blocked
  (against D17); m5 the D30 card listed a QA-only tab that would have resolved the type; m6 at the far level outcomes
  were told by colour, and two pairs shared a dash. Nits n1 `PopoverTrigger` on `<Button>`; n2 the Reviewer case on the
  Requester's route; n3 the exclusion wording; n4 the probe's portal entries unmeasured and errors not counted.
- All fixed in `75dc66ef` / `5ae1b59a`, each with a test or a probe check where one applies.
- **Re-run 1: SHIP.** New nit n5 (the route fit stops at the 0.55 floor while the inspector is open, so TS-000001's later
  steps are a pan away) is left as open question 11. No ADR deviation (the reviewer agrees).
- Reviewer follow-up for genesis-spec (L-015): 57-11's manifest should make the product Flow map page and
  `RunDetailPage` lazy, so elkjs and @xyflow/react leave the main chunk.

### The user's verdict (proposed decisions for genesis-spec to fold into 57-01 §5, 57-06 and 57-11)

The user answered the twelve open questions on 2026-12-03. The mockup was not changed after the verdict: the one
change asked for (P1) and the new run picker (P7) are for 57-11 to build.

| # | question | the user's answer | proposed decision | fold into |
|---|---|---|---|---|
| P1 | Direction A or B | **A mix**: B's overview as the landing page, opening a group into A's canvas | The Flow map lands on B's application overview (one card per group with counts, merged edges labelled by count). Opening a group shows that group in A's layered canvas (group › screen › state containers, labelled edges, breadcrumb, search, minimap, inspector). The other groups stay around the open one as B's dimmed cards with merged, count-labelled edges, so the way in and out stays visible; it opens at zoom 0.7 with the leading neighbour card at the left edge (as `flow-b-focus` draws it). Clicking a dimmed card opens that group; "Application overview" returns to the landing (confirmed 2026-12-03: "I'll go with your recommendation"). | 57-01 §5, 57-11 |
| P2 | Opening view and level of detail | **Yes**, as drawn | Never fit-everything: A opens at the flow's start at zoom 0.8; the levels of detail are full badges and labels at ≥ 0.7, icons only at 0.45–0.7, names only below 0.45, with the overlay's outcome or coverage icon at the far level (L-034). | 57-11 |
| P3 | Edge labels at every zoom? | **Keep the drawn behaviour** (confirmed 2026-12-03: "I'll go with your recommendations") | Edge labels show from zoom 0.7; below it, only route steps, outcomes and B's counts keep a label; ELK reserves each label's space. | 57-11 |
| P4 | Same form reached from two places | **Two screens** | Place stays a required fingerprint signal (D4): a form opened from two places is two screens, each with its own states and routes; the capture review's "fingerprint differs" flag stands. | 57-01 §5 (D4 note), 57-07, 57-11 |
| P5 | A mutating case on a shared fixture | **Warn** | The scenario plan warns when a mutating case runs on a fixture ("may no longer match its expected conditions"); it does not forbid it and does not require a dedicated fixture. The before-every-run fixture check (D20) still applies. | 57-01 §5 (D20 note), 57-06, 57-08, 57-11 |
| P6 | Capture review: Accept with an open flag | **Accept off until the flag is resolved** | A proposal with an open program flag cannot be accepted; Accept all is off while any flag is open. Each flag kind offers its resolution (reuse instead, update the stored fingerprint, a second landmark, distinct or merge). | 57-01 §5, 57-06, 57-07, 57-11 |
| P7 | Last run overlay: which run | **Any run picked from a list** (a change from the drawing) | The "Last run" overlay gets a run picker listing the application's executions (regression walks and scenario runs), the newest selected by default; the outcomes shown are those of the picked run, per route step. 57-06 needs an endpoint (or a field on an existing one) that lists an application's runs with per-step outcomes. | 57-01 §5, 57-06, 57-11 |
| P8 | Regression routes repeat their shared start | **Keep the full strips** | Each walk route is drawn as its full strip from the role's start state, with its own per-step outcomes. | 57-11 |
| P9 | Recorder toolbar (position, ⌥⇧M, wording, palette) | **Fine** | As drawn: a bottom-right pill (Recording · Mark state ⌥⇧M), expanded with the screen read and the name field, a confirmation with Undo, Mark off while the screen is settling. 57-04 picks the colours for the apwt shadow root and keeps them neutral against Appian. | 57-04 |
| P10 | Badge colours and words | **OK** | As drawn (the badge key, surface 10). | 57-11 |
| P11 | Route overlay with the inspector open | **Fine** | Keep it: the inspector stays open when the route overlay opens, and the route fit stops at the 0.55 floor (review n5 closed as accepted). | 57-11 |
| P12 | Cards' small text (fingerprint line, case counts) | **Leave it to the inspector** | The secondary card text stays at its size; the inspector is where the fingerprint and the cases are read. | 57-11 |

Also for genesis-spec (from the build and the review, not questions the user answered): 57-11 lazy-loads the product
Flow map page and `RunDetailPage` so elkjs and @xyflow/react leave the main chunk (L-015); 57-11 probes a real
application's graph for layout time; the result model carries outcomes per route step (review m4).

### For the spec agent (findings for downstream sub-specs)

- 57-11 (L-015): elkjs and @xyflow/react are in the main chunk only because `router.tsx` imports `RunDetailPage`
  eagerly; make the product Flow map page and `RunDetailPage` lazy so both libraries leave it.
- 57-11: probe a real application's graph (several hundred states) for layout time; the stub's 102 states take
  210–270 ms in Chromium.
- 57-06 / 57-08: the regression page needs outcomes **per route step**, not per state (review m4): a state reached on
  two routes can be Passed on one and Blocked on the other. The result model should carry them that way.
- 57-07: the capture review's "Accept off until a flag is resolved" needs a resolution per flag kind (reuse instead,
  update the stored fingerprint, a second landmark, distinct or merge); the mockup lists them.

### Lesson candidates

1. React Flow draws an edge between two child nodes below their parent containers when the parents are opaque cards
   (a nested-container graph showed only the edges that left a group); give such edges an explicit `zIndex` above
   the containers. A DOM count of edges proves nothing; look at the screenshot.
2. With elkjs, give edges `labels` with their measured size and use ELK's label positions: midpoint labels on short
   orthogonal edges land on the neighbouring cards, and a geometry check of label boxes against card boxes catches it.
3. elkjs 0.9.3 ignores `elk.json.edgeCoords`/`shapeCoords`: child positions are relative to the parent and each
   edge's sections to its `container`; add the container's absolute offset yourself.

### Code-map changes

- `web/src/dev/phase-57/` + the lazy `/dev/phase-57` route: the Phase 57 mockups (Flow map A/B on React Flow +
  elkjs with nested containers, inspector, overlay, plan, case, regression, capture review, recorder toolbar).
- `web/src/features/run-detail/graph/layout.ts`: exports `detectBackEdges`, `roundedPath`, `midpoint` (the last two
  moved from `ElkEdge.tsx`).
- `web/src/shared/ui/icons.ts`: the 15 icons above.
- `scripts/probes/phase57-mockups.mjs`: screenshots and map geometry (zoom floor, overlaps, edges and labels over
  cards).

## Context manifest

```toml
areas    = ["web-shell", "browser-testing"]
adrs     = ["ADR-027", "ADR-055", "ADR-093"]
lessons  = ["L-015", "L-034", "L-067", "L-069", "L-090", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/dev/**"]
upstream = ["57-02"]
```
