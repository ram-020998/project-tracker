# 56-09 — Review, hardening and live acceptance

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis. Parent: `specs/phase-56-ui-modernisation.md`. Run by
> **genesis-review** (read-only on code) after 56-02..56-08 are BUILT. The report goes in
> `specs/phase-56-ui-modernisation/reviews/56-09-review.md` with SHIP / NEEDS_CHANGES. genesis-dev fixes findings
> before the release, and each fix gets a regression test. The release waits for §3 (L-111).

## 1. Independent review

Give file:line evidence for each point, plus `genesis-ctx check --since <phase base>`.

1. **Delete protection (D5):** every delete or uninstall route refuses each system item with 409 `system_item`. No other
   removal path exists (bulk, ⌘K, chat). `system_workflow_ids()` reads its sources and holds no copied list (L-109).
   The UI hides Delete at every row of 56-04 §2.
2. **Agent HTML (D7):** the new `html` preview is `sandbox=""` with no `allow-scripts`. Every raw-file route for an
   agent-authored document has CSP `script-src 'none'` and `nosniff` (the 54-10 9b rule).
3. **No native controls:** the ESLint guards exist and fail on their negative fixtures (L-088). A search of
   `web/src` (outside `shared/ui` and `dev`) finds no `<select`, native date/time `<input>`, `window.confirm`, `alert(`
   or `prompt(`. It also checks the two cases the guards can't see (D31): `type={<constant>}` on an `input`, and
   `createElement("select")`. `CategoryChips` is gone.
3b. **Post-review fixes not re-reviewed:** 56-03's (m1 TimePicker Alt+ArrowDown state reset, m2 the template-literal
   date guard, m3 the re-pick test) and 56-07's (the extra Tab stop between the two tab rows). Review them here.
4. **Contracts (56-05):** fixtures come from real responses (L-011). `GET /applications` signals are computed in a fixed
   number of queries, and the single get matches the list (L-039). Memory paging defaults keep old callers working.
5. **Web rules:** tokens only, no `bg-*/NN` on var colours (L-123), no `Button asChild` (L-069), jest-axe on every new
   or changed view (L-014), `react-day-picker` pinned exactly, and lazy mockup chunks (L-015).
6. **Deep links (D9):** every old `?tab=` id and in-app link resolves.
7. **Memory privacy (L-129):** no real memory text in fixtures, screenshots or the review report.
8. **ADR drafts** match what was built (`adr-drafts.md`).

## 2. Gates

- genesis: `pytest`, `ruff`
- genesis-workflows (56-11): `ci/validate_library.py` (including the `skills` check) and `pytest`, against the genesis
  release candidate
- web: `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/`
- one CI run, or a run in the CI image, before the release commit (L-112)

## 3. Live acceptance

Use the release candidate on its own port against a copy of the user's Genesis home, made with SQLite's online backup
(L-125). The fleet is not restarted.

| # | Check | Pass |
|---|---|---|
| A1 | **Mockup sign-off carried through:** Home (direction A, D16), the nav (mark-panel footer, collapsed to the info icon, D18), the Application page (direction B, D19) and Memory (graph A, D20) match the approved mockups at genesis `94ed1174` and the 56-02 screenshots, apart from the three probe-driven changes in D38 (dark hero "a" at 12 %, "need attention" with a warning triangle, auto-refresh chip at the rail's bottom), which the user confirms here | user confirms |
| A2 | **Home with real data:** the user's real applications (and a copy with 10) show the D12/D16 signals, matching each app's own pages, 3 per row; the range control's Today / 7 Days / 30 Days / All each change the KPIs and the sparkline, matching a hand count of runs in that window (D25); no full "Runs over time" chart (D17) | as stated |
| A3 | **Nav:** health dot correct with Dev reachable, with Dev unreachable (stop network or point at a bad URL on the copy) and with no dev env; update pill and Kiro status; collapse persists over reload | as stated |
| A4 | **Application page:** every section reachable by mouse and by keyboard (one Tab stop per row); old links from Features, Stories, Wiki, Testing, the breadcrumbs and the ⌘K palette land on the right section. The user confirms D40's choices: the UUID only in the name's tooltip (not visible or copyable on the page), and a group's last-used section shared across applications | as stated |
| A5 | **Memory:** the graph on the real store settles (note the first-paint pause; D41 measured 227 ms at 300 stub entities); legend filter; focus; dots below 130 % zoom; list sort (including Type and Scope from the server), paging and dates; the list keeps its state when the inspector opens and closes; delete and re-scope through Genesis dialogs; "As of" via the picker. The user confirms D41's choices: the inspector only while a memory is open, and at 1280 px with it open the list scrolling sideways (Updated behind the scroll) | as stated (screenshots redacted, L-129) |
| A6 | **Pickers:** Schedules once-date, end-date and times, and Memory "As of", by mouse and by keyboard only, with min dates enforced; saved values are the same as before (compare the stored schedule); the DatePicker and TimePicker popovers in both themes; a screen-reader pass (VoiceOver) on the calendar grid and the time lists (56-03 could not verify either) | as stated |
| A7 | **Selects:** all 7 replaced sites work, the chat model change applies to the next turn, and the launch form's environment and enum values reach the run | as stated |
| A8 | **Delete protection:** for each entity type a system item shows no Delete and a direct API call answers 409; a user item deletes. For skills (D27, D33), with 56-11's workflows installed: a library skill an installed workflow declares answers 409 naming the workflow; after that workflow is uninstalled, the skill deletes; a library skill nobody declares deletes. With one v0.28.0 workflow (no `skills` key) installed, every library skill is protected and the message names it. **56-11's workflows are local only** (genesis-workflows `b4990ba`, not pushed, since its pins name the untagged v0.85.0): install them on the copy from the local checkout if the installer supports a local source. Otherwise run the narrowed half after the releases, and say so in the release notes (L-111) | as stated |
| A9 | **apwt CLI:** listed as Built-in; detail shows runtime rows; Install/Reinstall Chromium works; no separate card; Testing → Setup unchanged | as stated |
| A10 | **HTML preview:** a real run's `.html` document renders in Run Detail → Documents and in a chat session's outputs; Raw shows source; no script runs (a test file with a `<script>` that would change the title) | as stated |
| A11 | **Filters:** Feature Activity and every former `CategoryChips` page use `SegmentedControl` | as stated |
| A12 | **Width and theme probe (L-090):** Home, Application page (all sections' headers), Memory list and graph, Runs grid, Catalog → Agents, Settings → CLI at 1280 / 1440 / 1920 px, light and dark, in a real browser | no overflow or clipping |
| A13 | **Tokens (D23):** `--primary-subtle` renders on the active nav row, `Badge tone="primary"` and the application page's active tab in both themes (previously no CSS, L-123); glyphs on `grad-brand` meet 3:1 in dark; the 4.45:1 `text-primary` on `grad-brand-soft` pairing carries no body text on Home or the nav | as stated |

## As built

_(genesis-review / genesis-dev fill in: review rounds, fixes with commits, live rows with evidence.)_

## Context manifest

```toml
areas    = ["web-shell", "api"]
adrs     = ["ADR-006", "ADR-027", "ADR-055"]
lessons  = ["L-011", "L-014", "L-015", "L-039", "L-069", "L-088", "L-089", "L-090", "L-094", "L-109", "L-110", "L-111", "L-112", "L-123", "L-125", "L-129"]
docs     = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
upstream = ["56-02", "56-03", "56-04", "56-05", "56-06", "56-07", "56-08", "56-11"]
```
