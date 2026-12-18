# Phase 58 — UI revamp: the rail and context panel, colour themes, consistent pages (progress)

> **Status:** 🚢 SHIPPED 2026-12-16 in the combined genesis **v0.86.0** release (with Phase 57), then **v0.86.1**
> (2026-12-17) added 58-14/58-15/58-16. No migration (DB v33 from Phase 57). ADR-097 (amends ADR-055, ADR-093) and
> ADR-098 (amends ADR-049) Accepted; ADR-099 (temporary, amends ADR-082) Accepted. Spec set:
> `specs/phase-58-ui-revamp.md` + `58-01..58-16`. **Live acceptance partly open (L-111).** Current state is
> `context/state/current.md`; decisions are `58-01-findings.md` (D1–D37); ADR texts are `reference/decision-log.md`.

## 1. What shipped

Phase 56 modernised Home, the Application page and Memory one page at a time; the user then designed and approved a new
frame for the whole app (mockup B rev 5, "Rail + context panel"). Phase 58 built it, with every page — drawn in the
mockup or not — made consistent.

- **The shell (ADR-098, 58-04).** A 72 px rail (Home · Boards · Chat · Runs · Schedules · Knowledge · Catalog, with
  Settings, the light/dark toggle and the account avatar pinned) and a 248 px context panel that lists what a section
  holds, with section trees for an opened application and Settings. Search from the rail / ⌘K / "/", a corner bell with
  a popover. The top bar, the sidebar's board sub-links and the update banner are gone; below 1100 px the panel
  overlays. Every existing URL keeps working; only Settings tree pages and Quality children get new paths.
- **Colour themes + consistent pages (ADR-097, 58-03).** Light · Dark · System and seven colour themes (Indigo
  default, Appian, Ocean, Forest, Plum, Ember, Graphite) in Settings → Appearance, each a brand + rail pair in
  `styles/themes.ts`; everything derives with `color-mix`; both choices persist in localStorage and apply before first
  paint; every theme × mode meets WCAG AA. Components use tokens only (no palette hex/rgb/hsl/Tailwind palette classes).
  Every page builds from one set of page parts (page header, section box, table head/row, filter chips, empty state,
  health/result marker, badge), enforced by a `page-guard` test the way the ADR-093 ESLint guard enforces controls.
- **Home, sections and new reads (58-05/58-06/58-07/58-11/58-02).** A hero + Chat composer that opens a Chat session, a
  "needs you" strip (`GET /needs-you`), applications with pins and filters; the application workspace as a section tree
  with a switcher, ⋯ menu and badges; the run metrics ("At a glance") moved from Home to the Runs page (`GET
  /runs/counts`); Boards, Chat, Knowledge (Documents + Memory) and the Settings section tree. Additive read-only API
  fields (`sync_running`, `quality`, feature stage statuses, boards `attention`) each with one reader shared by list
  and detail, proven by a parity test.
- **v0.86.1 follow-ups.** 58-14: the temporary **QA-on-Dev-host override** (ADR-099) — a per-instance
  `allow_qa_on_dev_host` flag set only by `genesis env qa-on-dev-host`, default off, Dev host only, with a warning row.
  58-15: the **instance banner** — `gsm` passes `GENESIS_INSTANCE_NAME`, a 24 px grey strip shows the instance name and
  the tab title is prefixed. 58-16: the **Run Detail render-derived tab** — the shown tab follows the URL from the
  first frame (no wrong-frame flash), and the Inspector document links now open the Documents tab.

## 2. Sub-phase build log (local genesis commits; full lists in `specs/phase-58-ui-revamp.md` §7)

| Sub | Content | Review |
|---|---|---|
| 58-01 | Findings, decisions D1–D20 | — |
| 58-02 | `GET /needs-you`, `GET /runs/counts`, the app/features/boards fields; parity fixtures | SHIP (round 2) |
| 58-03 | Colour themes, Light/Dark/System, the page parts, the consistency guard | SHIP (round 2) |
| 58-04 | Rail, context panel, search, corner bell, responsive overlay | SHIP (round 2) |
| 58-05 | Home (hero, composer, needs-you strip, applications; D22–D24) | SHIP (round 2) |
| 58-06 | Application workspace (app panel tree, switcher, ⋯, badges; D25) | SHIP |
| 58-07 | Runs (+ metrics strip), Schedules, Catalog | SHIP (round 2) |
| 58-11 | Boards, Chat, Knowledge (split from 58-07 for the pack budget; D26) | SHIP (round 2) |
| 58-08 | Settings tree (Appearance, Kiro, Storage, Chat copilot, Updates, MCP, CLI, GitLab, Environments, Collaboration; D27) | SHIP (round 2) |
| 58-09 | Review + live acceptance of both phases | round 1 → 58-12 fixes → round 4 SHIP |
| 58-12 | Fix pass (D29–D31): B1 bell over Send, M1 dark active-row contrast, M2 Runs status × workflow, m1–m4 | SHIP (round 4) |
| 58-13 | The Hub site in the Phase 58 design (genesis-hub-site; D28) — built by genesis-appian-dev, not released | SHIP (round 2) |
| 58-14 | The temporary QA-on-Dev-host override (ADR-099; D33/D34/D36) | SHIP (round 2) |
| 58-15 | The instance banner (`GENESIS_INSTANCE_NAME`; D35) | SHIP (round 2) |
| 58-16 | Post-release Run Detail tab fixes (D37) | SHIP (round 3, `reviews/58-10-post-release-review.md`) |

## 3. Release

- **v0.86.0** (combined with Phase 57, 58-10, 2026-12-16): no Phase 58 migration, no new web dependency; the built
  `web/static` committed (L-089/L-030). Two commits — `19f22eb7` (a test fix) and `e540dd2e` (a Run Detail render fix) —
  were made by the release agent to get CI green and **shipped without a genesis-review pass**; the post-release review
  then found M1, m1 and m2, all fixed in 58-16. Pipelines master #7866007 / tag #7866870 green.
- **v0.86.1** (58-14/15/16, 2026-12-17): app + three packages at 0.86.1, no migration (DB v33); genesis-workflows and
  playwright-appian unchanged (L-057 checked). Candidate #7882475, master #7883710, tag **#7884660 green** (all six
  jobs; the As run recorded it as "green on the user's word" because the agent had not yet seen it finish — confirmed
  green at write-back). genesis-fleet `cca1cea` pushed to origin/master; the remote default branch is `main`, which
  does not contain it.
- **Deploy:** the fleet is main + userb only (**demo is gone**). The QA-on-Dev-host override is off on every instance.
  `gsm provision --force` reset the three Phase-57 workflows' lock refs to `local` (same versions). The full Sync per
  application did not run (dev environment down).

## 4. Lessons

Filed to the digest: **L-134** (the shell guard must inspect an interpreter writing a repo file from inline code —
`python -c`/heredoc, `node -e` — like `sed -i`; D32, L-088 — fixed this write-back, see §6); **L-136** (a fix made at
release time to get CI green still needs a review — `e540dd2e`/`19f22eb7` shipped unreviewed, the post-release review
found three bugs); **L-137** (a live or derived status that moves to a new page must take its refresh with it — M1
recurred across 58-05/06/07); **L-138** (derive a URL- or data-decided value during render, not in an effect — the
e540dd2e wrong-frame class, caught with a MutationObserver); **L-139** (a "newest per key" reader on a paged list
inherits the page size; read it in one SQL window); **L-140** (a CLI that writes a store the server also writes needs a
cross-process file lock on every writer; extends L-019). Other candidates (L-094 side-effecting reads, L-123
contrast-on-surface, L-117 hit-test-not-paint, Radix focus-return) were recurrences recorded in the As builts.

## 5. ADRs, code map, areas

- **ADRs filed:** ADR-097 (colour themes and consistent pages; amends ADR-055, ADR-093), ADR-098 (the rail and context
  panel navigation; amends ADR-049 — the draft's "genesis v0.87.0" corrected to v0.86.0, D21/m9), ADR-099 (QA may share
  the Dev host behind a per-instance override, temporary; amends ADR-082). The ADR-049/055/093/082 one-liners were
  refreshed.
- **Code map:** a Phase 58 block in `bible/03` (the new shell, `styles/themes.ts` + the theme store, the page parts and
  guard, `GET /needs-you` + `GET /runs/counts` + the new fields, the settings tree + UpdateCheck + useDevMcpMismatch,
  58-14's override, 58-15's banner, 58-16's render-derived tab) + a `tags/codemap.toml` entry; a pointer to
  genesis-hub-site's own docs for the 58-13 shell.
- **Areas:** `features/needs-you/**` → **web-shell**; `services/needs_you.py` → **api**; the removed
  `features/overview/**` glob dropped from web-shell.

## 6. Agent system

The genesis shell guard (`agent-system/hooks/shell-guard.sh`) refused `sed -i` on a repo file but let a Python heredoc
and `python -c` write repo files, because an interpreter running inline code was not inspected (D32, 58-12). Fixed:
`check_interpreter_write` now treats an interpreter given inline code (`python`/`node` `-c`/`-e`, or an attached
heredoc/here-string — not a piped stdin the guard cannot see) as a potential write, scans the code for a filesystem
write, checks its literal path against the write roots and refuses an unresolvable write. Added a bypass corpus and a
positive corpus to `tests/test_shell_guard.py` (L-088); the agent-system suite is **478 passed**; `update.sh` ran.

**L0 budget raised 24,000 → 30,000** (`agent-system/tools/genesis_ctx/config.py` `L0_BUDGET`, at the user's
instruction, 2026-12-17). Phase 56's write-back had left L0 at the 24K ceiling and flagged that the sanctioned
compressions (merge superseded ADR lines; group lessons by area) no longer had headroom; filing this write-back's five
required ADRs, seven lessons and the expanded current-state pushed L0 to ~25,657, and the two sanctioned compressions
could not reclaim it. The superseded ADR-044/ADR-062 one-liners were still collapsed. L0 is now ~25,657 / 30,000.

## 7. Open / not run

- **Live acceptance partly open (L-111):** nobody opened 58-16's Run Detail tabs, the instance banner or the tab title
  in a real browser on the fleet, nor the three redesigned pages; A15 rows 2–7 and the full Sync per application are
  still open from v0.86.0.
- **The Hub site (58-13)** is built (review SHIP) but not uploaded to Appian (D28).
- Backlog: `specs/backlog/phase-58-follow-ups.md` (58-09 m5–m8 + nits, round-4 nits, 58-13 n6, the test_run_liveness
  timing flakes + the readiness-probe hang, removing the override once a separate QA env exists, the 58-15 n3/n4 nits,
  the `gsm provision --force` lock-ref reset, the genesis-fleet master→main question, deleting the candidate branches,
  uploading the Hub ZIP).

## 8. Architecture docs

Updated in `genesis/docs/architecture/` (the only copy; committed locally in the genesis repo, `89116cd9`, not
pushed): **web-app.md** rewritten for the rail + context panel, the section trees, colour themes + the page-part guard
(ADR-097/098), the render-derived Run Detail tab and the instance banner; **configuration-and-secrets.md** the
QA-on-Dev-host override (ADR-099), the `GENESIS_INSTANCE_NAME` setting and the Dev MCP + SAIL CLI at 26.9.35;
**api.md** `GET /needs-you`, `GET /runs/counts`, the `qa-on-dev-host` read and the `instance` field on shell-status;
**runs-and-workers.md** the count and newest-per-key reads (L-139); **chat-and-skills.md** the Home-composer
first-message entry; **06** (module map + binding decisions), **09** (the fleet is main + userb, demo gone; Dev MCP
26.9.35; the override + banner) and **10** (ADR-097/098/099 in plain words + amended-by on ADR-049/055/082/093, and the
"where code and record differ" notes). **Describes/Last reviewed** moved to v0.86.1 / 2026-12-17 on every document. Done
by one `genesis-dev` sub-agent per document (plus a header sweep over the unchanged docs), each grounded in the code.
