# 03. The plugin platform

Sources: `.kiro/steering/plugins.md`, `plugin-loading-and-gate.md`, `core-stays-small.md`,
`plugin-context.md` (Notifications, scheduler hooks), `plugin-ids-and-references.md` (referenced); code
`app/plugins/`, `app/sdk/` (`sdk.json`, `schemas/`, `python/dd_sdk/context.py`, `docs/`), example
components `bucket-action/copy-link`, `item-action/dismiss`, `source-type/jira`.

## The one-sentence version

Everything beyond a small core is a component of one of 23 types, grouped into ootb, community, project
or local plugins; a component reaches core only through `ctx`, under a namespaced id, and one fail-closed
gate stops it acting in any project that has not turned its plugin on.

## The rule behind it: core stays tiny

Core keeps only the mechanisms: projects, buckets, the page slot, people, settings, the item model,
notifications, the storage contract, upgrades, the action registry and the UI kit. It names no plugin.

`core-stays-small.md` makes it checkable: **a closed list of kinds in core is a bug.** A tuple, frozenset,
enum, dict or `if/elif` chain in `app/server` or `app/ui/src` that names kinds, modes, buttons, assignees
or outcomes must become a component type that core reads from the registry.

- **When to add a type:** when the thing has more than one plausible value, or someone may reasonably want
  another. "If in doubt, ask whether a person or a project would ever want to add a value without a core
  change; if yes, it is a type."
- **When not to:** a value with one meaning for the whole product, or one core must interpret to stay
  correct.
- **Every type ships its first components out of the box**, even if there is only one; the contract is the
  value.
- **Worked examples** of lists moved out of core:

| Core had | Became type | Components |
|---|---|---|
| `WHO_KINDS` in `rundown.py` | `plan-assignee` | person, role, agent, bucket, expression |
| `OUTCOME_KINDS` | `plan-outcome` | action, decision |
| starting a sub-agent in `agent_items.py` and `server.py` | the `start` of a `plan-assignee` | agent |
| Add item, Replan buttons in `Plan.tsx` | `plan-item` list and `plan-button` | replan |
| `TABS` array, `TabId`, an `if` chain | `bucket-tab` | plan, design, judge, context, session |

- **The size of a type:** one folder per value, the schema `app/sdk/schemas/types/<type>.schema.json`,
  conformance `app/sdk/conformance/types/<type>.py`, a scaffold, a fake (golden example) in
  `app/sdk/fakes/<type>/fake-<type>/`, the ootb components, and a generated doc `app/sdk/docs/<type>.md`.

## Plugin versus component

- A **plugin** is a bundle: a folder with its own `manifest.json` (`name`, `title`, `description`, `icon`,
  `sdk`; schema `plugin.schema.json`). A person adds, removes and sees a plugin as a whole.
- A **component** is one `<type>/<name>` folder of a plugin with its own `manifest.json` and code. **A
  component is one singular thing**: one page, one action, one source type, one automation with one
  schedule. Work that is two things is two components. The host loads, gates and identifies each
  component.

## The four kinds of plugin

| Kind | Folder | On for | Shipped |
|---|---|---|---|
| `ootb` | `app/plugins/ootb/<type>/<name>/` (one plugin, manifest `app/plugins/ootb/manifest.json`) | every project, always | 159 components |
| `community` | `app/plugins/community/<plugin>/<type>/<name>/` | a project that adds it in Setup > Plugins, and/or a person who installs it in User Settings > Plugins, per the manifest's `allowed-install-types` (`project` default, `user`, or both) | 16 plugins, 45 components |
| `project` | `app/plugins/project/<project-id>/<plugin>/<type>/<name>/` | its own project only, always on, never offered elsewhere | 7 plugins in 3 projects |
| `local` | `$APP_HOME/data/plugins/<type>/<name>/` | the person, in every project; not in git | yours |

- **Community plugins shipped:** appian-dev, automated-triager-worker, contributions, e2e-results,
  focus-mode (user only), mobile-mode (user only), notepad, openapi-viewer, pixel-office, repo-docs,
  run-tea, sidekick, team-bookmarks, tech-debt, test-eval-report, true-coverage.
- **Project plugins shipped:** `decision-desk`: add-user, dynamodb, usage; `doc-center`:
  appian-compatibility, athena, pipeline-fixer; `synapse`: sites-credentials.
- **References point one way:** core, then `ootb`, then a community, project or local plugin. A component
  references its own plugin and `ootb`, never another community or project plugin.
- **Approval follows the path** (`code-owners.md`, doc 11): community or project changes need a
  Developer; `ootb` and core need a Maintainer or Owner.
- **Isolation is best effort.** A component runs in the server's process and in the page. An exception is
  caught and shown as an error card; lint and review enforce that it reaches core only through the SDK.
  There is no sandbox.

## The 23 component types

A type exists when `app/sdk/schemas/types/<type>.schema.json` exists. Grouped by what they extend, with
the `ootb` components that ship:

| Area | Type | ootb components |
|---|---|---|
| Getting work in | `source-type` | appian-links, confluence, figma, github, gitlab-project, gmail, google-calendar, google-chat, google-drive, home-api-feature-card, home-api-use-case, home-use-cases, jira, lucid, use-case-intake |
| | `connection` | acli, appian-home, glab, gws, sops, web |
| | `storage` | (backends for the team store) |
| Buckets | `bucket-type` | default |
| | `bucket-status` | surfaced (Backlog), doing, completed, paused, abandoned |
| | `bucket-action` | abandon, add-context, complete, copy-link, demo-this, design, find-links, handoff, link-copy, link-reference, link-refresh, link-remove, pause, people, prove, reopen, resume, review, start, update-design, update-notes |
| | `bucket-tab` | plan, design, judge, context, session |
| Plans | `plan-item` | complete, demo-this, judge, prove, review (plus design, update-design) |
| | `plan-assignee` | person, role, agent, bucket, expression |
| | `plan-outcome` | action, decision |
| | `plan-button` | replan (and older add-item, add-other, add-review, add-step folders) |
| Items and sessions | `item-action` | add-label, dismiss, flip, mark-done, restore, start-session |
| | `session-action` | archive, compact, load, move-to-bucket, mute, open, pin, reload, reopen, request, share, start, summarize |
| | `misc-action` | feedback, search |
| Pages and settings | `page` | adhoc, backlog, bucket, completed, home-page, inbox, project-stats, right-now, setup-shell, user-settings, work |
| | `widget` | buckets-by-status, calendar, chats, credits-by-person, decisions, emails, jira-mentions, merge-requests, mr-history, mr-proof-gap, my-buckets, project-cards, proof-funnel, scheduled-pipelines, waiting-sessions, work-by-type |
| | `setup-tab` | automations, bundles (Plugins), logs, pages, plan (Work Plan), roster, runs, settings, skills, sources |
| | `user-setting` | about-this-desktop, about-this-touch, auto-compact, bucket-list-links, help-with-agent-items, mine-named-items, notification-color, notification-pulse, only-mine-team-sources, refresh-work-hours, row-actions, search-shortcut, time-sensitive-color, time-sensitive-pulse, update-channel |
| Agents and runtime | `agent` | worker, decision-desk, customizer, helper, conductor, bucket-conductor (and teammate) |
| | `automation` | architecture-review, auto-spawn, chat-tags, competitive-analysis |
| | `shim` | glab (a wrapper installed on the PATH) |
| | `hook` | (scripts run after a work agent's tool call) |
| | `library` | ci-artifacts, frame-page, gitlab-common, google-workspace, served-program |

### Types with instances

A type schema with `"x-instances": true` is code plus any number of configured **instances** (JSON data
checked by the manifest's `instance` schema). Only three: `source-type` (one configured source),
`automation` (one configured job), `widget` (one card on a layout). The type counts as installed with no
instance, so a screen asks whether a project has an instance. Every other type is one per plugin: two that
differ only by configuration are two plugins. An instance is never code.

## Anatomy of a component

### The manifest (`manifest.schema.json`, `additionalProperties: false`)

| Key | Meaning |
|---|---|
| `name`, `type` | equal to the folder and its parent; `^[a-z][a-z0-9-]{1,39}$` |
| `title`, `description` | display name; one plain sentence, at most 240 characters, never empty |
| `sdk` | targeted SDK version, within `min_sdk..sdk` of `app/sdk/sdk.json` (`{"sdk": 1, "min_sdk": 1}`) |
| `formerly` | an older id (ootb or local) |
| `tier` | optional, derived from the folder (`ootb` or `contributed`) |
| `requires` | `["<type>/<name>", "ootb:<type>/<name>"]` |
| `capabilities` | what it uses of the host: `storage:project`, `storage:user`, `storage:attrs`, `sessions`, `schedule`, `projects`, `actions:<id>`, `route:<name>`, `connection:<id>`, `cli:<tool>`, `net:<id>`, `files`, ... |
| `entry` | `{"py": "plugin.py", "ui": "ui/index.tsx", "build": "build.sh"}`; the type says which halves are required |
| `settings` | `{"project": <schema>, "user": <schema>}`, validated, defaults filled |
| `attributes` | schema of what it adds to a bucket, stored at `attrs.<id>` |
| `instance` | schema of one instance (types with instances only) |
| `notifications` | `[{id, label, time_sensitive, mobile, page}]` it may raise |
| `refresh` | `[{key, path, poll, persist}]`: its reads and how the browser may cache them |
| `tools` | MCP tools it offers, listed as `<id>__<name>` |
| `tour`, `spec` | ootb tour steps; everything specific to the type |

Schemas use a subset of JSON Schema (`host/schema.py`), also checked with the real `jsonschema` in CI.

### The halves

- **Python:** `plugin.py` with `register(ctx)`. For example a source type calls
  `ctx.slots.register("source-type", ctx.id, SourceTypeSpec(...))`.
- **UI:** `ui/index.tsx`, built on `@dd/sdk`, default-exporting the type's `define...()` (for example
  `definePage`, `definePlanItem`).
- **Optional:** `tests/`, `instructions/*.md` (the prompt a session-opening button sends; doc 7), a
  `README.md` (the plugin's own facts) and `steering/*.md` (a long topic only this plugin owns, with a
  stub in `.kiro/steering/`).

### Two real examples

- **The smallest:** `bucket-action/copy-link` is a manifest plus `ui/index.tsx` with no Python:

  ```json
  { "name": "copy-link", "type": "bucket-action", "title": "Copy Link",
    "description": "Copies the address of a bucket.", "sdk": 1, "capabilities": [],
    "entry": {"ui": "ui/index.tsx"},
    "spec": { "label": "Copy Link", "icon": "copyLink", "whilePaused": true,
              "tip": "Copy the address of this bucket.", "placements": {"page-work.card": 10} } }
  ```
- **A larger one:** `source-type/jira` requires `connection/acli`, declares `connection:connection-acli` and
  `files`, has an `instance` schema (`project`, optional `jql`), and its `plugin.py` runs
  `acli jira workitem search`, caches per-issue views on disk through `ctx.files`, and backs off after
  failed searches (doc 4).

### What `ctx` gives a component (`dd_sdk.PluginContext`)

Identity: `id`, `plugin`, `type`, `name`, `title`, `formerly`, `sdk_version`, `log`, `spec`.
APIs: `actions`, `reads`, `routes`, `tools`, `slots`, `storage` (docs, records, files per project or
person, bucket attributes), `settings`, `notifications`, `schedule`, `status`, `board`, `secrets`,
`credits`, `widgets`, `files`, `sessions`, `projects`, `onboarding`, `analytics`, `cli`, `processes`,
`connections`, `buckets`, `sources`, `automations`, `skills`, `attention`, `claims`, `instructions`,
`chats`, `user_settings`. Using a capability the manifest does not declare is recorded as `undeclared`.

### Namespaces

A component passes short names; the host adds the prefix. A name that already carries it, or a bad
character, is refused.

| What | Full name |
|---|---|
| action | `<id>.<action>`, handled at the internal route `/api/plugin-action/<id>.<action>` |
| read route | `/api/plugin/<id>/<route>` |
| MCP tool | `<id>__<name>` (max 64 characters) |
| document | `DOC#<id>.<name>` in the table, or `data/plugin-data/<id>/<name>.json` |
| bucket attribute | `attrs.<id>` |
| notification | `<id>.<notification>` |
| settings | `<id>.settings` |

## Loading (`app/server/host/loader.py`)

1. **Roots:** `app/plugins/ootb`, each community plugin, each project plugin (`<project-id>` must be a
   project id), then the person's `paths.plugins()`. `DECISION_DESK_PLUGIN_ROOTS` replaces them (tests set
   it to `app/sdk/fakes`).
2. **Discover:** a community or project root's own manifest first, then each `<type>/<name>/manifest.json`.
   An invalid manifest is rejected with every reason; a plugin whose name is taken is rejected whole; an
   ootb component wins over a local one with the same id.
3. **Resolve:** topological order over `requires`. A component fails on a missing, refused (another
   community plugin), cyclic or failed requirement.
4. **Load:** import the Python as `dd_plugins.<type>.<name>` (or `dd_plugins.community.<plugin>...`) and call
   `register(ctx)`. An exception fails that component only; what it registered is removed; the server
   starts anyway. The failure shows in `GET /api/plugins` and as an error card.
5. **Reload:** shipped plugins are read again only by a restart. Local components can be reloaded live with
   **Setup > Plugins > Reload Local Plugins** (`POST /api/plugin-reload`).

## Enabled state and the gate

### Where on/off is kept

- A project's choice: `plugins.enabled[<plugin name>]` (an `{at, by}` entry) in the project document.
  Personal's is in its local document.
- A person's user install: `plugins.user[<plugin name>]` in Personal's local document, never shared.
- A local component's on/off: Personal's document, so it is on in every project.
- `GET /api/plugins[?project=]` answers `plugins` (one row per component: id, plugin, type, status, error,
  enabled, requires, capabilities, undeclared, manifest) and `bundles` (one row per plugin: kind, added,
  user_added, enabled, install_types, source_url). The UI polls it every 5 seconds; the rows hold nothing
  that changes on every call. Usage counts per capability are a separate read (`/api/plugin-usage`).
- `POST /api/plugin-enable` and `/api/plugin-disable` take `{plugin, project}` (project install),
  `{plugin, install: "user"}` (user install) or `{id, project}` (ootb or local component). A project
  plugin cannot be enabled or disabled; it is always on for its project.
- **Disabling hides a plugin and keeps its data.**

For example, on this machine the GSS project has only `ootb` added; `mobile-mode` is on because
ramaswamy.u installed it as a user install.

### The gate (`app/server/host/gate.py`)

**A component acts only where it is on.** `ootb` and local components and core's own actions are never
gated. For a community or project component, `host/gate.py` is the one place that decides, and every way a
component can act asks it at one choke point:

| What | Choke point | A project without the plugin gets |
|---|---|---|
| read route | `Runtime.mount` wraps each route | 403 `plugin_not_enabled` |
| frame page files | `plugins_api.static_file` | 403 |
| page alerts | `plugins_api.page_alerts` | left out |
| action (click, tool call, automation) | `actions.perform` (`PLUGIN_GATE`), before the action's check | 403; nothing runs |
| MCP tool | the same pipeline, after `prepare` | `{ok: false, code: "plugin_not_enabled"}` |
| scheduler hook `leader=True` | `runtime._scopes` | the project is skipped before its lease is asked |
| scheduler hook `leader=False` | `gate.enabled_anywhere` | not run unless some project lets it act |
| `hook` script | `GET /api/hook-gate` | not run |
| automation run | `automations.tick` | not run |
| agent | `host/agents.agent_for` | not offered |
| source type sync and friends | `PluginSource._off` | no items, no error line |

- **A call that names no project is refused** (unless the person installed the plugin for themselves).
  Session environments carry no project, so tools take `scope`/`project` as an argument.
- **Fails closed:** a project list or document that cannot be read refuses the call with a message. A slug
  that is not Personal or a known project is refused before any lookup, so a client cannot make the server
  read an arbitrary document.
- **Opt-out:** `project_scoped=False` on an action or read, for things that belong to a person and not a
  project (Add User's onboarding reads, the Office's own look).

## Conformance, fakes and tests

- **Conformance** (`pytest app/sdk/conformance [--plugin ...]`) holds every component to its type: valid
  manifest, one-line description, schemas in the subset with valid defaults, entries exist, `register`
  runs twice and registers the same, tools and refresh paths match what was registered, actions are ones
  the registry accepts, every read/action/hook touches only declared capabilities, `requires` resolve, and
  no import outside the standard library, `dd_sdk`, relative imports and `requires`.
- **A component's tests live in its folder**, so the changed paths pick the tests. Three kinds:
  `tests/test_*.py` on `dd_sdk.testing.FakeContext` (cannot import core), `*.test.mjs` beside UI files,
  and `tests/host/test_*.py` against the real server (only when `FakeContext` cannot do it).
- **Core tests** use throwaway components or `app/sdk/fakes`, never `app/plugins`; a lint rule refuses a
  core test that names an ootb component unless it is listed with a reason in
  `scripts/ci/test-naming-baseline.json`.
- **Fakes are fixtures, never shipped:** `app/sdk/fakes/<type>/fake-<type>/`,
  `app/sdk/community-fakes/` (`fake-community`, `coffee-tea-prices`), `app/sdk/project-fakes/`.
- **Scaffold:** `python3 scripts/plugin.py new [--community <plugin>] <type>/<name>` makes a component
  that passes as made. `python3 scripts/plugin.py docs` regenerates `app/sdk/docs/*.md`.
- **The contributor guide** is `app/sdk/contributing.md`: which kind to pick, how to lay out and test a
  plugin, and how it is reviewed and merged.
