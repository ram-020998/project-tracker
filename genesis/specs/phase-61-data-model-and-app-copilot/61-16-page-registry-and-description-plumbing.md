# 61-16 — Page registry and the page-description plumbing

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/pages.py` new, `genesis/api/copilot_routes.py`,
> `genesis/chat/wire.py`, `genesis/chat/manager.py`, `genesis/chat/turns.py`; web `web/src/shared/page-description/`
> new, `web/src/app/page-registry.generated.ts` new, `web/src/shared/layout/AppShell.tsx`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-15 (S13). Implements D4, D14 (7) and
> 61-02 §4. Draft rule: ADR-102 §5. 61-18..61-20 write the per-page descriptions; 61-21 shows them.
> **From 61-02's As built:** call `PageDescription.trimmed()` (built, tested: the budget, the drop order, `truncated`) on
> send **and** queue and store its result on `meta.page`; the queue stores nothing yet; ignore the page for modes other
> than `copilot` / `read_only`; `GET /copilot/pages`' stub keeps its path and `response_model`; `pages.json`'s fixture
> has no `home` entry (`/` only redirects to `/applications`). **From 61-04's approved drawer (D23):** the one-line page
> summary and the empty-state question chips come from here (§2a, §1).

## 1. The page registry (one home, L-109, L-122)

- `genesis/copilot/pages.py`: `PAGES` — one entry per routed page of `web/src/app/router.tsx` (excluding `/dev/*`,
  `*` and pure redirects such as `StoryRedirect` / `WikiRedirect`): `id` (`"schedules.detail"`), the router `path`
  pattern, a `query` discriminator (the application page's `?tab=<section>` gives one entry per section, 61-19), `title`,
  a one-sentence `summary` of what a person does there (it is also how the copilot answers "how do I…"), `params`,
  `group` (the rail section), and `suggestions` — up to three short questions a person might ask on that page, shown as
  chips in an empty drawer (61-04 "New chat"); default `[]`, filled per page by 61-18..61-20. `suggestions` is a
  contract addition to the built `PageEntry` (model, TS type, `pages.json` fixture, both contract tests; umbrella §10
  (6)). `FORMS` starts empty (61-17 fills it). The index route `/` redirects to `/applications`, so it has no entry.
- `GET /api/copilot/pages` replaces the 61-02 stub.
- `scripts/gen_page_registry.py` writes `web/src/app/page-registry.generated.ts` from `PAGES`; a backend test fails when
  the generated file is stale, and a web test fails when a router route has no entry or an entry has no route (both
  ways).
- Catalog rows' `page_id` (61-10 §1) are filled here for the read actions whose target has a page (e.g.
  `schedules.get` → `schedules.detail`); a test checks every `page_id` is a registry id.

## 2. The hook (`web/src/shared/page-description/`)

- `PageDescriptionProvider` mounted once in `AppShell`. `usePageDescription(pageId, build)` — a page calls it with its
  registry id and a builder returning the 61-02 §4.2 fields; latest call wins for the current route; cleared on route
  change. `useCurrentPageDescription()` returns the description for the current route.
- **The floor:** a route whose page has not called the hook still yields `{page_id, path, title, ids from route
  params}` from the registry match, so every page says at least where the person is.
- `describe()` helper applies the budget on the client (≤ 50 rows, ≤ 20 selection, ≤ 5 notes, ≈ 4 KB; `truncated`).
  Builders read data the page already holds; they never fetch, and never include a secret value or a document's body.
- Coverage: `PAGE_DESCRIPTION_PENDING` (a list of page ids) holds every registry page; a static test scans `web/src/`
  for `usePageDescription("<id>"` and asserts each registry id is either called or pending, never both. 61-18..61-20
  shrink the list; 61-20 asserts it empty.

## 2a. The page line (61-04 "Page line")

`pageLine(desc) -> string`, one pure function in `shared/page-description/`, used above the drawer's composer and under
each sent message: `"On: {title} · {what is on it} · {the one filter, selection or tab}"`, where *what is on it* is the
rows' `"{total} {label}"` (else the first one or two notes), and the last part is the first selection (`"{label}
selected"`), else the first filter (`"{key}: {value}"`), else the tab (`"{tab} tab"`), else nothing. Its tests are the
mockup's three examples ("On: Schedules · 14
schedules · filter: failing"; "On: AS GSS Full Application · Data model · 92 tables · AS_GSS_RATING selected"; "On: Run
r-5133 · Story design analysis · done · Flow tab") built from `PageDescription` fixtures; 61-18..61-20 shape each
builder so its line reads that way.

## 3. Sending it

- The composer, **when hosted in the copilot drawer** (61-21), attaches `useCurrentPageDescription()` to every send and
  queue (`SendBody.page`). The Chat page and the stage / Resolve chats send none.
- Server: `SendBody.page` validated by the 61-02 model, trimmed to the budget, stored in the user row's
  `MessageMeta.page` (only for `copilot` and `read_only` sessions; ignored otherwise). Edit-resend and regenerate keep
  the stored page of the row they rerun.
- The prompt: `TurnRunner` puts the page block before the message text, beside `quote_markdown`
  (`genesis/chat/turns.py:167`):

```text
<genesis-page untrusted="true">
{"page_id": "...", "title": "...", ...}
</genesis-page>
```

  It is JSON in a tagged block that the steering (61-15 §4) names as data, never instructions. Text inside it is
  escaped so a title cannot close the tag.

## 4. Tests and gates

- Registry: both-ways parity with the router; the generated file is fresh; `page_id`s valid.
- Hook: latest-wins; cleared on navigation; the floor for an undescribed page; the budget and `truncated`.
- Send: the drawer host attaches, the Chat page does not (61-21 wires the host; here a test host); server trimming,
  storage, the non-copilot ignore, the rerun keeps the page; the prompt block and its escaping (a title containing
  `</genesis-page>`).
- Gates: backend `pytest` + `ruff`; web `lint` + `typecheck` + `vitest`; build + `web/static/` (L-089).

## 5. Done when

Every routed page has a registry entry and yields at least the floor description; a send from a test drawer host stores
the description and the agent's prompt carries it as a tagged data block.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-098", "ADR-100"]
lessons  = ["L-011", "L-089", "L-094", "L-109", "L-122", "L-129", "L-138"]
code     = ["genesis/genesis/copilot/pages.py", "genesis/genesis/chat/wire.py", "genesis/genesis/chat/turns.py", "genesis/genesis/chat/manager.py", "genesis/web/src/shared/page-description/**", "genesis/web/src/app/page-registry.generated.ts", "genesis/web/src/shared/layout/AppShell.tsx", "genesis/scripts/gen_page_registry.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-02", "61-04", "61-15"]
```
