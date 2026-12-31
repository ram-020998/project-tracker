# 61-18 — Page descriptions: the shell pages

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (web page components named below). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-16 (S15). Implements D4 for the
> pages outside an application. Uses 61-16's `usePageDescription`; read its As built (final hook API, registry ids).

## 1. Rules for every builder

- Only data the page already holds (no new fetch); the visible list in the page's current order; ids as strings.
- `ids` = the route params plus the record shown; `tab`, `filters` = what the URL or the page's controls hold;
  `selection` = what the person selected (checked rows, an open item); `rows` = the visible list (label + total);
  `notes` = up to five short facts a person sees at a glance ("2 runs need you", "this schedule is paused").
- Never a secret value, a token, a document's body, a chat message's text or a memory's text (L-129); names and ids only.
- Builders are pure functions next to each page (`<page>.description.ts`) with a unit test from fixture data.

## 2. Pages (remove each from `PAGE_DESCRIPTION_PENDING`)

| Page (component) | Registry id | Describes |
|---|---|---|
| Boards (`WorkbenchPage`, `workbench`, `workbench/:appUuid`) | `boards`, `boards.app` | the board, lanes with counts, visible cards (story id + title), filters |
| Chat (`ChatPage`) | `chat`, `chat.session` | the session id, mode and title only (never the messages) |
| Runs (`RunsPage`) | `runs` | filters, visible runs (id, workflow, status), the metrics strip's counts |
| Run detail (`RunDetailPage`, incl. `…/resolve`, `…/node/:nodeId`, `…/docs/:docName`) | `runs.detail` | run id, workflow, status, the open tab, the selected node or document, a pending gate's kind |
| Schedules (`SchedulesPage`) | `schedules` | filters, visible schedules (id, name, kind, next run, paused, system) |
| New / edit schedule (`ScheduleWizardPage`) | `schedules.new`, `schedules.edit` | the wizard step and the chosen target kind (no field values beyond name) |
| Schedule detail (`ScheduleDetailPage`) | `schedules.detail` | id, name, target, cadence, state, the last runs shown |
| Catalog (`CatalogPage`, `catalog`, `catalog/skills`, `catalog/agents`) | `catalog`, `catalog.skills`, `catalog.agents` | the tab, filters, visible items (id, name, version, system flag) |
| Workflow detail / launch (`WorkflowDetail`, `LaunchForm`) | `catalog.workflow`, `catalog.launch` | workflow id, version, installed state; the launch form's workflow (no input values) |
| Documents (`LibraryPage`, `DocumentDetailPage`) | `documents`, `documents.detail` | filters, visible documents (id, title, source); the open document's id, title, linked apps |
| Memory (`MemoryWorkspace`) | `memory` | the scope and filters, visible memory ids and titles (never their text) |
| Settings (`SettingsPage`, `settings`, `settings/:tab`, `settings/:tab/:id`) | `settings`, `settings.tab`, `settings.item` | the tab and item id, the item's name; for secrets only key names and "set / not set" |

If the registry (61-16) split or merged an id differently, follow the registry and note it in the As built. The index
route `/` only redirects to `/applications` (61-02 As built), so it has no description; the Applications page is 61-19's.

**Also per page (61-04, D23):** shape each builder so `pageLine()` (61-16 §2a) reads like the mockup's examples, and
fill the page's registry `suggestions` (up to three short questions, e.g. Schedules: "Which schedules failed last
night?", "Pause the nightly sync", "What runs next?").

## 3. Tests and gates

One builder test per page (budget respected, no secret or body fields — a test asserts the forbidden keys are absent
from every builder's output over fixtures); the 61-16 coverage test with the shrunk pending list. Gates: web gates;
build + `web/static/` (L-089).

## 4. Done when

Every page above calls `usePageDescription` with a tested builder and is off the pending list.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-098"]
lessons  = ["L-089", "L-094", "L-129", "L-137", "L-138"]
code     = ["genesis/web/src/shared/page-description/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-16-page-registry-and-description-plumbing.md"]
upstream = ["61-16"]
```
