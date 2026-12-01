# Phase 56 — ADR drafts

> **Status:** CONFIRMED 2026-11-26 (D24, at the 56-02 review); updated 2026-11-28 for D43/D44 and the 56-09 review's n3.
> genesis-dev keeps them in line with what is built (56-12). genesis-docs files them at 56-10 with
> `genesis-ctx add adr`.

## ADR-091 — System items cannot be deleted

- **Status:** proposed (Phase 56).
- **Areas:** config-secrets, distribution, workflows-library, web-shell, security.
- **Rule (one line):** System items (curated MCP/CLI, built-in CLIs, skills an installed workflow declares,
  platform-launched workflows, library agents) cannot be deleted or replaced: the UI offers neither and the backend
  refuses with 409, reading one list in code.
- **Context:** Before Phase 56 only the web hid Delete, and only for curated MCP/CLI (by `tier`). The backend accepted
  every delete. Uninstalling `sync-application` or `memory-consolidation` silently broke a system schedule (56-01 §2.6).
  The 56-09 review also found that saving a skill over a protected one (`replace: true`) turned it into a deletable
  local skill (M1).
- **Decision:** (D5) "System" has one definition per entity:
  - **MCP/CLI:** `tier == "curated"` (a curated name with no custom entry), or `built-in` (`apwt`, synthesized; its
    name is reserved, so a custom CLI named `apwt` answers 409 `name_reserved`).
  - **Skill:** **any skill whose id an installed workflow declares** in its `META`/`workflow.yaml` `skills`, whether
    the copy is from the library or saved locally (D27, D33, D43). Also every library skill while any installed
    workflow has no `skills` key (unknown, so fail-closed). Such a skill can be neither deleted nor replaced. It is
    exposed as `system: true` with `required_by: [workflow ids]` and `protected_reason`. The 409 message names those
    workflows, and calls them system workflows when they can't be uninstalled. Such a skill may be overwritten only
    with **library content**: by **Restore library version** (D44, after a confirm), or by the Catalog's Install or
    Update. The skill never goes missing. Uploading local content over it is refused (D47). Other skills stay the
    user's.
  - **Workflow:** on the platform list (`genesis/dist/system_items.py` `system_workflow_ids()`: system-schedule
    targets, `agent-prompt`, every workflow a feature stage or Workbench lane launches, and the Testing and Business Map
    workflows the platform starts; a source-scan test fails when a launch is missing), exposed as `system: true`.
  - **Agent:** `source == "library"`.
  
  Every delete route answers 409 `{detail, code: "system_item"}` for a system item. Library workflows not on the list
  stay uninstallable (ADR-006). Deleting a custom override of a curated MCP/CLI name stays allowed (it reverts to
  curated).
- **Relates to:** ADR-006, ADR-029, ADR-034, ADR-087 (system schedules are already editable but not deletable).

## ADR-027 amendment — Genesis-owned controls only

- **Amends:** ADR-027.
- **Rule (one line):** Use only Genesis controls from `shared/ui` — never a native `<select>`, date/time `<input>` or
  `window.confirm/alert/prompt`; an ESLint guard enforces it outside `shared/ui` and the `/dev` mockups.
- **Context:** Native controls look different in each browser and from the rest of the app. Ten remained at the end of
  Phase 55, plus two `window.confirm` calls (56-01 §2.4).
- **Decision:** (D3, D4, F2) The controls are `Select`, `DatePicker` (`react-day-picker` 10.0.2, pinned),
  `TimePicker`, `ConfirmDialog` and `SegmentedControl` (the one filter style, D8). The guard lives in the web ESLint
  config and exempts `src/shared/ui/**` and `src/dev/**`. It matches input types case-insensitively. Known gaps (D31):
  it cannot see `type={CONST}` or `React.createElement("select")`, so a text search covers those at review.

## ADR-069 amendment — Workflows declare their skills statically

- **Amends:** ADR-069.
- **Rule (one line):** A workflow lists its agent nodes' skills in `META.skills` and `workflow.yaml` `skills` (sorted,
  no duplicates, `[]` if none); CI fails if the list differs from the compiled `kiro_node(skills=…)`; the app reads only
  the declaration, never `graph.py`.
- **Context:** D27 needs the app to know which skills an installed workflow uses. The only declaration was the
  `kiro_node` argument inside `graph.py`, which the app may not import (ADR-012) (56-04 build question).
- **Decision:** (D33, D37)
  - The key is required on every library workflow, sorted and without duplicates. `genesis.lint.check_declared_skills`
    enforces this for both `genesis test-workflow` and library CI.
  - A missing key means "unknown", and while such a workflow is installed every library skill stays protected.
  - User-picked, per-run skills (`agent-prompt`) are declared as `[]`.
  - genesis-core records `kiro_node` skills on the node for the comparison. The change is additive, and `CORE_MAJOR`
    stays 1.
