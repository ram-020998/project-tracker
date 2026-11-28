# 56-04 — Small fixes: Agents tab, delete protection, Runs column, apwt CLI, HTML preview

> **Status:** BUILT 2026-11-26 (genesis `86230dec`, `03e9e8d6`, `1712050c`, `3280a6da`; review SHIP). SPEC-DRAFTED 2026-11-25; D27 folded in 2026-11-26 and reworked by D33 (§0 reads a `skills` declaration
> in `META`/`workflow.yaml`; the library side is 56-11). Repo: genesis (`web/`; `genesis/api/skills.py`,
> `genesis/dist/system_items.py` and `packages/genesis-core` for §0). Parent: `specs/phase-56-ui-modernisation.md`. Built
> by **genesis-dev** after 56-05 (built, SHIP), which adds the API fields this sub-spec reads, and after 56-03, which
> adds the shared controls it uses. Read 56-05's As built first.

## 0. Skill protection narrowed (D27, D33; genesis side)

56-05 as built protects every library skill. Narrow the rule using the workflow's own declaration (D33). Don't import
`graph.py` (ADR-012) and don't parse it.
- **Contract (genesis-core, additive; `CORE_MAJOR` stays 1):**
  - `META` and `workflow.yaml` gain an optional `skills: [skill ids]`, the workflow-level union of its agent nodes'
    `kiro_node(skills=[...])`.
  - The META↔yaml parity lint accepts it.
  - `kiro_node` records its skills on the node function (for example `_genesis_skills`, like `_genesis_mcp`), so a lint
    can compare the declaration with the compiled graph (the 55-10 `required_mcp` pattern; the dev names it with
    file:line).
  - Ship the comparison as a reusable check that genesis-workflows CI calls in 56-11.
- **Reader:** in `genesis/dist/system_items.py`, add `system_skill_requirements()`. It reads each **installed**
  workflow's `skills` from the data the app already loads (`workflow.yaml` / the loader's meta; L-109: one declaration,
  one reader). It returns `{skill_id: [workflow ids]}` plus the set of installed workflows that have **no** `skills`
  key ("unknown").
- **Rule:**
  - A skill item (`GET /skills`) is `system: true` when `source == "library"` and either some installed workflow
    declares it (`required_by` = those ids) or some installed workflow is unknown (`required_by` = [], and a new
    `protected_reason: "declared" | "unknown_workflows"` with `unknown_workflows: [ids]`).
  - `DELETE /skills/{id}` (`api/skills.py:187`) answers 409 `system_item` for a system skill. The message names the
    declaring workflows ("Used by story-implementation; uninstall it first"), or the unknown ones ("Update these
    workflows so Genesis can tell which skills they use: …").
  - Every other library skill, and every authored skill, deletes as before 56-05.
- **Tests:**
  - Both directions: uninstalling the last declaring workflow frees the skill, and installing one protects it.
  - An installed workflow without the key protects every library skill.
  - A workflow with `skills: []` protects nothing.
  - The declaration-vs-graph check passes on a fixture workflow and fails on a mismatched one, with a positive and a
    negative case (L-088).
- Until 56-11's library release is installed, today's installed workflows (v0.28.0) have no key. So every library skill
  stays protected on a real install, which is 56-05's behaviour. That is expected; 56-09 checks the narrowed rule with
  56-11's workflows.
- Update the 56-05 contract table row and the golden skill fixture (L-011). `adr-drafts.md` ADR-091 already carries
  the narrowed clause; check it matches what you build.
- Gates: pytest + ruff for genesis and genesis-core.

## 1. Catalog → Agents tab (F3)

`web/src/features/catalog/agents/AgentsTab.tsx:243-269`:
- Remove the description paragraph.
- Use one filter row that always renders, the same shape as Skills (`skills/SkillsTab.tsx:54-66`): `SearchInput`, then
  the All / Installed / Available `SegmentedControl`, then **New agent**. New agent stays disabled until `usePickable()`
  has data, as today.
- Filter semantics:
  - Installed = agents with `source` `custom`, and later installed `library` ones.
  - Available = `library` agents not installed. Today that is always empty, so it shows the empty state "No library
    agents yet".
  - All = both.
- Match the card grid to Skills/Workflows (`1/2/3` columns). Today it is `md:grid-cols-2 2xl:grid-cols-3`.
- The Delete button on a card shows only when `source !== "library"` (D5).

## 2. Delete protection in the UI (D5)

Hide Delete or Uninstall wherever the API marks an item as system (56-05 §1). Every site, in one list (L-094):

| Entity | Site | Hide when |
|---|---|---|
| Workflow | `catalog/WorkflowCard.tsx:85` (+ the dialog at `WorkflowsTab.tsx:122-142`) | `system === true` |
| Skill | `catalog/skills/SkillCard.tsx:88` (+ `SkillsTab.tsx:111`) | `system === true` (D27: a library skill an installed workflow declares) |
| MCP server | `settings/components/mcp/McpDetail.tsx:94` | not `tier === "custom"` (today's rule; keep it) |
| CLI | `settings/components/cli/CliDetail.tsx:32-41` | not `tier === "custom"` (covers `built-in`, D6) |
| Agent | `catalog/agents/AgentsTab.tsx:63` | `source === "library"` |

- A system item shows a small "System" badge with a tooltip: "Genesis needs this; it can't be removed." For a skill,
  the tooltip names the workflows in `required_by`, or, when `protected_reason` is `unknown_workflows`, says which
  installed workflows need an update before Genesis can tell (D33).
- If a delete still answers 409 `system_item` (for example, from a stale tab), show the server's message in a toast and
  refresh the list.
- The dev also checks for any other delete or uninstall entry point, such as a row menu or the ⌘K palette, and lists
  them in As built.

## 3. Runs grid (F4)

- Remove the Current node column from `runs/components/RunsTable.tsx`: the header at `:40` and the cell at `:68`.
- Set the remaining column widths from a real-browser probe at 1280 / 1440 / 1920 px (L-090), and record the numbers.
- Nothing else reads `cursor` for this table. Check that, and leave `RunRecord.cursor` in the type, because other
  views use it.

## 4. apwt as a built-in CLI (D6)

- `settings/components/cli/CliTab.tsx:46`: delete `<TestingRuntimeCard />`. Delete `TestingRuntimeCard.tsx` if
  nothing else imports it.
- The `apwt` entry arrives in the CLI list from 56-05 §2 with tier `built-in`. Show it in the merged list with a
  "Built-in" badge. Until this lands, Settings → CLI shows `apwt` twice, as the new card and the old runtime card, with
  a "curated" label (56-05 As built). Check both are fixed: one entry, labelled Built-in.
- `CliDetail.tsx`: for `apwt`, render the body of `testing/setup/RuntimeStatus.tsx`. That is the Ready / Needs
  attention badge, rows for Node, npm, git, Chromium (installed + revision) and the vendored apwt version, the problem
  list, and Install/Reinstall Chromium, all from `GET /config/testing/runtime`. Reuse the component; don't copy it
  (L-109).
- Instead of the "Curated CLI … via merge request" note, `apwt` says "Bundled with Genesis (version X)". It has no
  Edit and no Delete.
- Testing → Setup is unchanged.

## 5. HTML preview (D7)

- `features/documents/DocumentPreview.tsx`: a new `html` case renders `<iframe srcDoc={content} sandbox=""
  title={name}>`. The empty `sandbox` blocks scripts, forms, popups and same-origin access, the same rule as
  `workbench/StoryWorkspacePage.tsx:524`.
  - The frame uses the theme's surface colour behind the document, takes the full panel width, and has a sensible
    height: fill the viewer, with the document scrolling inside it.
  - When the preview is truncated (`truncated: true`, the 256 KB preview cap), show a notice with a link to open the
    full file through the existing download or open route, instead of rendering half a document.
- `run-detail/components/docs/DocumentViewer.tsx:203`: Raw keeps `CodeBlock` with `language="html"`. Rendered uses
  the new case.
- This covers chat session outputs (`chat/SessionOutputs.tsx:23`) through the same component. Check that the Documents
  library preview is not affected: it shows converted Markdown (`library/documentView.ts`).

## 6. Tests and gates

- Agents tab: renders the filter row with no agents, and Available shows the empty state.
- One test per row of the §2 table, proving Delete is hidden for a system item and shown for a user one, using the
  56-05 fixtures (L-011).
- RunsTable: there is no Current node header.
- CliTab: the `apwt` entry exists and its detail shows the runtime rows and the Chromium button.
- DocumentPreview: `html` renders an iframe with `sandbox=""` and no `allow-scripts`, and a truncated preview shows the
  notice.
- jest-axe on the changed views (L-014).
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).

## As built

**Status:** built 2026-11-26 by genesis-dev; review **SHIP** (no blockers or majors; m1 done here; n2, n3 fixed in
`1712050c`; n1 left as noted). Repo `genesis` only; genesis-workflows unchanged (its `skills` keys are 56-11). No
migration. No ADR deviation. Live acceptance is 56-09's.

### Commits (genesis `master`, local only; not pushed or tagged; base `6c1715d7`)

| sha | what |
|---|---|
| `86230dec` | feat(56-04): §0–§5 source, tests, fixtures, `scripts/probes/runs-widths.mjs` (no `web/static`) |
| `03e9e8d6` | build(56-04): `web/static` rebuilt (69 files) |
| `1712050c` | fix(56-04): review n2 (the skill tooltip uses the 409's own sentences, tested against the recorded refusal), n3 |
| `3280a6da` | build(56-04): `web/static` rebuilt for the fix (68 files) |

Each bundle commit was checked with `git show --stat <sha> -- web/static` in its own call. A fresh build, then a
separate `git status --short --untracked-files=all`, was empty after each (L-089). The reviewer's out-of-tree build of
`03e9e8d6` was identical to `web/static`.

### §0 Skill protection (D27, D33)

- **Marker:** genesis-core `kiro_node` sets `_genesis_skills` on its node function
  (`packages/genesis-core/genesis_core/nodes/agent.py:600-603`, after `_genesis_mcp`): the declared tuple, `()` with no
  skills, `None` for a per-run callable. Additive; `CORE_MAJOR` stays 1.
- **One reader (L-109):** `genesis/dist/system_items.py` `parse_declared_skills(meta) -> (ids | None, errors)` (ids
  checked against `skills.model.NAME_RE`, no duplicates). `None` = the key is absent or unusable, which counts as
  "unknown" (fail closed).
- **Requirements:** `system_skill_requirements(installed) -> SkillRequirements(required_by, unknown)`, fed by
  `Loader.installed()` (the lockfile plus each `workflow.yaml`), read per request so it follows installs. It never
  imports or parses `graph.py` (ADR-012). `SkillRequirements.protection(id, source)` gives the four item fields;
  `refusal_detail` the 409 text:
  - declared: "'gam' can't be deleted. Used by uses-gam; uninstall it first."
  - unknown: "'other' can't be deleted. Update these workflows so Genesis can tell which skills they use: legacy."
  - both sentences when both apply (deleting needs both).
- **Lints** (`genesis/lint/contract.py`):
  - `check_skills_key` runs inside `check_meta_yaml_parity`. It flags a malformed value on either side and a META-only
    key. An absent key passes, so today's library still validates (the reviewer ran `validate_library`: 19 passed).
  - `check_declared_skills(compiled, meta)` (exported from `genesis.lint`) is the reusable check for 56-11's CI. The key
    is required, and the declaration must equal the union of the compiled agent nodes' static `_genesis_skills`; per-run
    nodes are skipped. It names the missing skill with its nodes, and an extra declared skill.
- **API** (`genesis/api/skills.py`, loader passed from `api/app.py`): `GET /skills` and `POST /skills` items gain
  `system`, `required_by`, `protected_reason` (`"declared" | "unknown_workflows" | null`) and `unknown_workflows`.
  `DELETE /skills/{id}` answers 409 `system_item` with `refusal_detail`. Authored skills always delete.
- **Scaffolder** (`cli/create_workflow.py`): META and `workflow.yaml` declare `skills: []` (a new workflow passes the
  56-11 check).
- The 56-05 contract table row is updated, with the new `GET`/`POST /skills` row. The fixtures are
  `skills/skills.json` (re-recorded), `skills/skills-protected.json` (every element compared) and
  `skills/skill-system-item.json`. The ADR-091 skill clause and the ADR-069 amendment in `adr-drafts.md` match what is
  built (reviewer confirmed).
- **On a real install today** every library skill stays protected: the v0.28.0 workflows have no key, so they are
  unknown. That is expected; 56-09 checks the narrowed rule with 56-11's workflows.

### §1–§2 Delete protection and the Agents tab

Every removal entry point (L-094), from a grep of every caller of the five delete clients:

| Entity | Site | Hidden when | Stale 409 |
|---|---|---|---|
| Workflow | `catalog/components/WorkflowCard.tsx` (+ the `WorkflowsTab` dialog) | `system` | toast + refresh (`catalog/hooks.ts` `useLibraryMutation`) |
| Workflow | **`catalog/WorkflowDetail.tsx`** (not in the spec table; its Remove button and dialog) | `system` | the same hook; the dialog closes |
| Skill | `catalog/skills/SkillCard.tsx` (+ the `SkillsTab` dialog) | `system` | `skills/hooks.ts` `useRemoveSkill` |
| MCP server | `settings/components/mcp/McpDetail.tsx` | not `custom` (unchanged) | `settings/hooks.ts` `useDeleteMcpServer` |
| CLI | `settings/components/cli/CliDetail.tsx` | not `custom` (covers `built-in`) | `useDeleteCli` |
| Agent | `catalog/agents/AgentsTab.tsx` `AgentCard` | `source === "library"` | `AgentsTab` `remove` |

- No other entry points: the ⌘K palette (`shared/layout/CommandPalette.tsx`) only navigates and toggles the theme;
  there are no row menus with Delete for these entities; the chat control MCP has no removal tool (56-05).
- **System badge** (`shared/ui/system-badge.tsx` `SystemBadge`): a focusable trigger with a tooltip, plus the same
  reason as screen-reader text. The default reason is "Genesis needs this; it can't be removed." For a skill, the
  reason comes from `catalog/skills/protection.ts` `skillSystemReason`, in the 409's own sentences.
- **Refusal handling:** `lib/api/catalog.ts` `systemItemRefusalOf(e)` returns the 409 `system_item` body or null. Each
  hook toasts `detail` and invalidates its list. The confirm dialogs close on settle.
- Workflow install, update and remove also invalidate `qk.skills.installed`, since protection follows installs.
- **Agents tab (F3):**
  - The description paragraph is gone.
  - One filter row always shows: `SearchInput`, the All/Installed/Available `SegmentedControl`, and New agent (disabled
    until `usePickable` has data).
  - Installed and All are the `/custom-agents` rows. Available shows "No library agents yet", since no library agents
    exist.
  - The grid is `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`.

### §3 Runs grid (F4, L-090)

- The Current node header and cell are gone. `cursor` is read nowhere else in the Runs page; `RunRecord.cursor` stays.
- **Probe:** `node scripts/probes/runs-widths.mjs`. It runs Vite from `web/` with a mock `/api` serving 8 runs in the
  `run-scheduled.json` record shape, with library ids, schedule names and every pill status. It checks that Tailwind
  resolves. It measures each column, the line boxes per text node (a break inside a word or id), cell spill, page and
  table side-scroll, and truncated badges.
- **Unsized (before):** at 1280 the table side-scrolled. "Approval needed", the run id (`r-` / `0a1b2c`) and "about 10
  hours ago" broke over two lines.
- **Fix** (`runs/components/RunsTable.tsx`):
  - Every column but Workflow is `w-px` and `whitespace-nowrap`, so it takes exactly its content's width.
  - The workflow name never breaks. A space before the version lets the version move under the name.
  - The Scheduled badge sits on its own line in a `w-0 min-w-full` box, so it never sizes the column.
    `schedules/ScheduledBadge.tsx` now truncates a long name with an ellipsis (`max-w-full`, `title` = the full text);
    Run Detail uses the same badge, unchanged in look.
- **Final numbers** (px; identical in light and dark; no side-scroll, no break, no spill; evidence
  `specs/phase-56-ui-modernisation/evidence/56-04/`, `result.json` + 6 PNGs, stub data only):

| width | table | Status | Workflow | Run | Started | Duration | Actions | badges cut |
|---|---|---|---|---|---|---|---|---|
| 1280 | 982 | 169 | 271 | 108 | 166 | 91 | 178 | 2 ("Nightly technical des…", "Memory consolidatio…") |
| 1440 | 1142 | 169 | 431 | 108 | 166 | 91 | 178 | 0 |
| 1920 | 1350 | 169 | 639 | 108 | 166 | 91 | 178 | 0 |

### §4 apwt (D6)

- `<TestingRuntimeCard />` is removed from `CliTab` and the file deleted. Its two tests in `testing/setup.test.tsx` now
  render `CliTab` on `apwt`.
- `settings/hooks.ts` `useCliResources` takes `tier` from the card (`c.tier ?? "curated"`), so `apwt` shows once,
  labelled BUILT-IN, in the list. `CliResource.tier` and `ResourceManager`'s tier type gain `"built-in"`.
- For `apwt`, `CliDetail` shows:
  - the title "Playwright Appian" and the System badge;
  - "Bundled with Genesis (version 0.3.1)." from `card.version`;
  - the shared `RuntimeStatus` (Ready / Needs attention, the rows, problems, Install/Reinstall Chromium);
  - no Edit and no Delete.
- A curated CLI keeps its merge-request note and the generic overview. Testing → Setup is unchanged.

### §5 HTML preview (D7)

- `documents/DocumentPreview.tsx` gains an `html` case: `<iframe title={name} srcDoc sandbox="">` with
  `bg-surface-1`, full width, and `h-[60vh]`, or filling a flex parent with `fill`.
- A truncated document renders a `role="note"` saying it is larger than the preview limit, with "Download the full
  file" pointing at the caller's `fullHref`, instead of half a document.
- `run-detail/components/docs/DocumentViewer.tsx`:
  - Rendered HTML is a full-width, full-height flex column; the document scrolls inside the frame. Its own truncation
    banner is skipped there (the preview's notice replaces it), and Load full stays in the header.
  - Raw keeps `CodeBlock` with `language="html"`.
  - The kind label is "HTML".
- `chat/SessionOutputs.tsx` passes the chat download route. The Documents library does not use `DocumentPreview`
  (unaffected).

### Tests

- **Backend:**
  - New `tests/test_skill_protection.py` (6). It runs through the real `/library/install`, `/library/{id}`,
    `/skills/install` and `/skills/{id}` with a `LocalSource` library and covers:
    - installing a declaring workflow protects the skill, and uninstalling it frees the skill;
    - the skill stays protected until the last declaring workflow is uninstalled;
    - `skills: []` protects nothing;
    - an unknown workflow protects every library skill but not an authored one, and the `POST /skills` fields match
      the list (L-039);
    - the reader, including bad values, is fail-closed;
    - the parity lint's errors are the parser's.
  - `tests/test_lint.py`: the declared-skills check positive and negative (L-088), parity accepting or refusing the
    key, and the scaffolded workflow passing.
  - `tests/test_skills_api.py`: a library skill with no workflow installed deletes as before 56-05; the item keys.
  - genesis-core: `test_kiro_node_records_its_static_skills_for_the_declared_skills_lint`.
- **Web:**
  - `agents.test.tsx`: the filter row with no agents, the Available empty state and the grid classes, library vs
    custom Delete with the System badge, and a stale 409.
  - `catalog.test.tsx`: the system workflow card and detail with no Remove (the 56-05 `catalog.json`), and a stale 409
    (`system-item.json`).
  - `skills.test.tsx`: system skills (`skills-protected.json`) with no Remove, the tooltip equal to the recorded 409's
    sentence, and a stale 409.
  - `settings.test.tsx`: the curated MCP System badge vs custom, and a CLI stale 409.
  - `setup.test.tsx`: `apwt` once as Built-in, Bundled with Genesis, no Edit/Delete, the runtime rows and Chromium
    button with jest-axe, the problems and the install job, and a curated CLI.
  - `runs.test.tsx`: the headers without Current node, plus the `w-px` pins.
  - `documents.test.tsx`: the html iframe `sandbox=""` with no `allow-*`, the truncated notice and link, and the viewer's
    Rendered/Raw and Load full.
  - Contract tests in `phase53-contract.test.ts` and `phase56-contract.test.ts` (the skill fields and the skill 409
    through the client).
  - jest-axe on every changed view (`iframes: false` where a frame is rendered, since jsdom cannot host axe inside a
    frame).
- **Gates** at `86230dec` (the reviewer reran them; the fix commit's tests were rerun): backend pytest **2458 passed,
  3 skipped**; `ruff check genesis` clean; genesis-core **174 passed**, ruff clean; web lint 0 errors / 20 warnings
  (baseline); typecheck clean; vitest **92 files, 1134 passed**; build plus clean status.

### Review

`reviews/56-04-review.md`: **SHIP**.
- m1 (record the probe numbers and the entry points) is done in this As built.
- n2 is fixed in `1712050c`: the tooltip now uses the server's sentences, with a test against the recorded 409.
- n3 is fixed (a blank line).
- n1 is left: `GET /skills/{id}` carries no protection fields, and no UI reads it. Merge `protection()` into
  `manifest` when a detail view first uses it.

### Decisions and deviations

No ADR deviation.
1. **WorkflowDetail** also had a Remove button. It is covered like the card; the spec table missed it (L-094).
2. **MCP/CLI System badge:** curated and built-in items show the System badge beside their tier badge in the detail
   header, so §2's "a system item shows a System badge" holds for every entity. The list rows keep only the tier label.
3. **Confirm dialogs close on settle** (any error, not only a 409). The error is toasted, and a 409 refreshes the list.
4. **The Scheduled badge moved to its own line** in the Runs table and truncates long schedule names (the full name is
   its tooltip). An inline badge sized the Workflow column and made the table scroll sideways at 1280 (the probe).
5. **A truncated HTML preview** links to the existing download route (attachment). Neither route has an "open in a new
   tab" view; Load full in Run Detail fetches the full content and then renders the frame.
6. **The parity lint accepts a missing key; `check_declared_skills` requires it.** Today's library keeps passing until
   56-11 adds the keys and calls the check.

### Lesson candidates

1. **A percentage `max-width` does not limit a table cell's intrinsic width.** An inline-flex badge with `max-w-full`
   still set the Workflow column's min-content, so the table scrolled sideways. A `w-0 min-w-full` box (no intrinsic
   width, then the cell's width) keeps content from sizing a column. Two adjacent spans with no whitespace between
   them are one unbreakable run: add a space where a break is allowed (L-090).
2. **A Range's line count must be per text node.** One Range over a cell merged the copy button's box with both lines
   of a broken id and read "1 line". Count the line boxes of each text node.
3. **jsdom cannot run axe inside an `<iframe>`** ("Respondable target must be a frame"). Use `axe(el, { iframes: false })`
   and assert the frame's `title` directly.

### Code-map changes

- `genesis/dist/system_items.py`: `SKILLS_KEY`, `parse_declared_skills`, `SkillRequirements`,
  `system_skill_requirements`.
- `genesis/lint/contract.py`: `check_skills_key`, `check_declared_skills` (exported from `genesis.lint`; for 56-11's CI).
- `packages/genesis-core/genesis_core/nodes/agent.py`: `kiro_node` sets `_genesis_skills`.
- `web/src/shared/ui/system-badge.tsx`: `SystemBadge`, `SYSTEM_ITEM_REASON`.
- `web/src/features/catalog/skills/protection.ts`: `skillSystemReason`.
- `web/src/lib/api/catalog.ts`: `systemItemRefusalOf`.
- `web/src/features/settings/components/cli/TestingRuntimeCard.tsx`: deleted (the `apwt` detail in `CliDetail` replaces
  it).
- `scripts/probes/runs-widths.mjs`: the Runs table width probe.
- Backlog: `GET /skills/{id}` protection fields (review n1).

## Context manifest

```toml
areas    = ["web-shell", "config-secrets"]
adrs     = ["ADR-006", "ADR-012", "ADR-019", "ADR-027", "ADR-055", "ADR-069"]
lessons  = ["L-011", "L-012", "L-014", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/dist/system_items.py", "genesis/packages/genesis-core/genesis_core/nodes/agent.py", "genesis/genesis/lint/**", "genesis/web/src/features/catalog/**", "genesis/web/src/features/runs/components/RunsTable.tsx", "genesis/web/src/features/settings/components/cli/**", "genesis/web/src/features/documents/DocumentPreview.tsx"]
upstream = ["56-03", "56-05"]
```
