# 61-20 — Page descriptions: feature, story and testing pages — and an empty pending list

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/{features,workbench,testing,…}/**`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-19 (S17). Implements D4 for the
> remaining pages. Same builder rules as 61-18 §1.

## 1. Pages (remove each from `PAGE_DESCRIPTION_PENDING`)

| Page (component, route) | Describes |
|---|---|
| Feature (`FeaturePage`: `…/features/:featureId`, `/stories`, `/tests`) | feature id + name, the tab, each stage's state, visible stories or tests (id, title, status) |
| Stage workspace (`StageWorkspacePage`, `…/features/:featureId/:stage`) | the stage, its state, the open document's name, the stage chat's session id (never its messages) |
| Story workspace (`StoryWorkspacePage`, `…/stories/:storyId`) | `GNS_` id, title, lane, board, design / implementation state, linked spec clauses (ids) |
| Story design chat (`StoryDesignChatPage`) | story id, the session id |
| Test case / scenario (`TestCasePage`, `TestScenarioPage`) | id (`TC-` / `TS-`), title, target screen, linked stories, state (active / retired / needs review) |
| Library item (`LibraryItemPage` action / setup), case script (`CaseScriptPage`) | key, name, kind, used-by count |
| Execution (`ExecutionPage`) | key, status, cases with status counts, the open case |
| Capture review (`CaptureReviewPage`) | capture id, state, proposed screens / transitions counts |
| Flow map (`FlowMapPage`) | the selected screen / state, filters |
| Object wiki page (`ObjectWikiPage`, `…/wiki/:objectUuid`) | object uuid, name, type, entry count |

Then `PAGE_DESCRIPTION_PENDING` must be empty and the 61-16 coverage test gains the empty assertion (the list stays as
an empty constant for later phases). Shape each builder for `pageLine()` (61-16 §2a; the mockup's run example reads "On:
Run r-5133 · Story design analysis · done · Flow tab") and fill each page's registry `suggestions`, as 61-18 does.

## 2. Tests and gates

One builder test per page; the forbidden-keys test; the coverage test with the empty assertion. Gates: web gates;
build + `web/static/` (L-089).

## 3. Done when

Every registry page publishes a tested description; nothing is pending; the As built lists any page that could only
describe its route (with the reason) — there should be none.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-071", "ADR-072"]
lessons  = ["L-089", "L-094", "L-129", "L-138"]
code     = ["genesis/web/src/shared/page-description/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-18-page-descriptions-shell-pages.md"]
upstream = ["61-19"]
```
