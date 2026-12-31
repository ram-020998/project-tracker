# 61-24 — Release and onboarding

> **Status:** SPEC-DRAFTED 2026-12-31. Repos: genesis, project-tracker. Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Run by **genesis-release** (asks before every tag and push), then
> **genesis-docs** for the write-back. Starts after 61-23 = SHIP with its live acceptance done, or an explicit user
> decision to release first (then said plainly in the release notes, README row and state, L-111). One release (D13).

## 1. Release

1. **Version:** the next genesis minor after v0.87.0 (v0.88.0 unless Phase 59 released first; check the latest tag).
   App + `packages/` genesis-core, kiro-agent-sdk, parser at one shared version (ADR-080); `CORE_MAJOR` stays 1;
   `KB_FORMAT_VERSION` stays 1; the parser's new `DATA_MODEL_VERSION` is 1.
2. **Migrations m0035 + m0036** (DB v36): run on online-backup copies of main's, userb's and demo-v1's stores first
   (L-125); record before / after `current_version` and row counts of `kb_objects`, `chat_sessions`,
   `copilot_actions`.
3. **Dependencies:** none expected; any added by a sub-spec is pinned exactly and named in the changelog.
4. `npm run build`, commit `web/static/` separately; `git show --stat <sha> -- web/static` after the build settled
   (L-089); the release commit holds every changed file (L-056) and touches `web/**` (L-030).
5. **One CI run of the candidate before the release commit** (L-112): `release/v0.88.0-candidate` at the 61-23 (or fix
   sub-spec) head; then tag and push on the user's go-ahead; CI green (packages, genesis, frontend, clean-install).
   Delete the candidate branch after the tag (asked first).
6. genesis-workflows, playwright-appian and genesis-hub-site are not released (D13, D16); no pin moves (L-057: check
   that nothing pins the parser or the app for these changes).
7. Never read CI variables through the API (L-100).
8. **Release notes** (plain words): a Data model tab under Summary — one box per database table however many CDTs and
   record types point at it, grouped three ways, zoom to see keys and columns, search, hover, focus, find path, lines
   between groups routed around the tables, picked tables as a view, and **Export PDF** of whatever view is on screen;
   each app needs one full refresh ("Build data model") before its first data model, and a machine whose KB comes from
   the Hub builds its own (not shared yet). The copilot opens on every page (rail button or ⌘J), knows the page you are on,
   and can do what you can in Genesis: reads freely, asks before edits (with "allow for this chat"), always asks before
   deletes, irreversible actions and Appian writes, and never sets secrets, signs in or out, updates Genesis or changes
   its own settings; it can open pages and pre-fill forms for you to check; a waiting card survives a reload. Name any
   dependency 61-25 added with the user's yes. Name every 61-23 row not run (L-111).

## 2. Deploy

Never restart an instance while a run or a chat turn is active (L-061). `gsm provision`, `gsm restart --all` (main,
userb, demo-v1); on main, open the Data model tab of the GSS app (Build if needed) and one drawer turn; on each
instance check the drawer opens and a read action runs.

## 3. Docs write-back (genesis-docs)

- File **ADR-102** (amends ADR-031, ADR-033) and **ADR-103** from `adr-drafts.md` with `genesis-ctx add adr`,
  reconciled with the As builts; amendment links on ADR-031 and ADR-033.
- **ADR-097 note (D17):** record the one-page exception — the Data model page omits the breadcrumb and description
  through the shared page header's option — as an amendment note on ADR-097 (3), reviewed with `genesis-ctx index
  --reviewed ADR-097` if its one-liner changes.
- Lessons from the As builts, including the candidates already recorded: 61-02's three (check a quoted "existing" shape
  against its code; a frame-key change needs the bundle rebuilt in the same series; an in-app URL check refuses `\` and
  control characters), 61-03's two (canvas cost can be hit testing; print keeps hidden layout and hides marker defs),
  61-04's one (translucent surfaces: measure against every backdrop; extends L-123).
- `context/areas.toml`: route `genesis/genesis/copilot/**` (chat, security), `genesis/genesis/kb/data_model*.py`
  (kb-sync), `genesis_appian_parser/data_model/**` (parser), `web/src/features/copilot/**` and
  `web/src/shared/page-description/**` (chat, web-shell), `web/src/features/applications/data-model/**` (web-shell).
- Code map: the parser's `data_model/`, `kb/data_model_store.py`, `kb/data_model.py`, m0035, m0036, `copilot/`
  (`catalog.py`, `catalog_rows/`, `pending.py`, `executor.py`, `confirmations.py`, `pages.py`), `api/copilot_routes.py`,
  the web `data-model/`, `copilot/` and `page-description/` folders, `page-registry.generated.ts`.
- `progress/phase-61-data-model-and-app-copilot.md`; `specs/backlog/phase-61-follow-ups.md` with: Hub sharing of the
  data model (D16, the 61-01 §2.5 options); saved named views and the other export formats — PNG / SVG, DBML, Mermaid
  (D9, D20); removing the breadcrumb from other pages (D17); revoking a chat grant;
  more Fill-in forms; anything the As builts deferred.
- Architecture docs (genesis `docs/architecture`): the copilot's catalog and trust, the page description, the data-model
  store beside the KB.
- `context/state/current.md`, the changelog, the README phase row, tracker §6; `genesis-ctx lint` green.

## As built

_Not run yet._

## Context manifest

```toml
areas    = ["release-ci", "distribution", "db"]
adrs     = ["ADR-019", "ADR-046", "ADR-077", "ADR-080"]
lessons  = ["L-030", "L-056", "L-057", "L-061", "L-089", "L-099", "L-100", "L-111", "L-112", "L-125"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-13-release-and-onboarding.md"]
upstream = ["61-23"]
```
