# 56-04 — Small fixes: Agents tab, delete protection, Runs column, apwt CLI, HTML preview

> **Status:** SPEC-DRAFTED 2026-11-25; D27 folded in 2026-11-26 (§0, a small backend change). Repo: genesis (`web/`, and
> `genesis/api/skills.py` + `genesis/dist/system_items.py` for §0). Parent: `specs/phase-56-ui-modernisation.md`. Built
> by **genesis-dev** after 56-05 (built, SHIP), which adds the API fields this sub-spec reads, and after 56-03, which
> adds the shared controls it uses. Read 56-05's As built first.

## 0. Skill protection narrowed (D27, backend)

56-05 as built protects every library skill. Narrow the rule:
- In `genesis/dist/system_items.py`, add `system_skill_requirements() -> dict[skill_id, list[workflow_id]]`. It is
  built from the **installed** workflows' declared agent-node skills (`kiro_node(skills=[...])`, ADR-069), read from
  the same source the run-time provisioning uses, not a copied list (L-109). The dev names that source with file:line.
- Skill items (`GET /skills`) gain `system: bool` and `required_by: [workflow ids]`.
  `system = source == "library" and required_by != []`.
- `DELETE /skills/{id}` (`api/skills.py:187`) answers 409 `system_item` only for a system skill. The message names
  the requiring workflows ("Used by story-design-analysis, technical-design-analysis; uninstall them first"). Every
  other library skill, and every authored skill, deletes as before 56-05.
- The rule follows installs: uninstalling the last workflow that declares a skill makes that skill deletable, and
  installing one makes it protected. Test both directions.
- Update the 56-05 contract table row and the golden skill fixture (L-011). `adr-drafts.md` ADR-091 already carries
  the narrowed clause; check it matches what you build.
- Gates: pytest + ruff.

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
  the tooltip names the workflows in `required_by`.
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

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["web-shell", "config-secrets"]
adrs     = ["ADR-006", "ADR-027", "ADR-055", "ADR-069"]
lessons  = ["L-011", "L-012", "L-014", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/dist/system_items.py", "genesis/web/src/features/catalog/**", "genesis/web/src/features/runs/components/RunsTable.tsx", "genesis/web/src/features/settings/components/cli/**", "genesis/web/src/features/documents/DocumentPreview.tsx"]
upstream = ["56-03", "56-05"]
```
