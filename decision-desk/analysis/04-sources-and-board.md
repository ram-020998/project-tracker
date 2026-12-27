# 04. Sources and the board: aggregation

Sources: `.kiro/steering/sources.md`, `connection-plugins.md`, `inbox.md` (via the Inbox plugin's
steering); code `app/server/planner/model.py` (`Item`), `server.py` (`_board_item_json`,
`build_board_json`), `app/plugins/ootb/source-type/jira/` (manifest and `plugin.py`),
`app/server/planner/work_hours.py` (installed build only).

## The one-sentence version

Each project lists source instances in its document; every 30 seconds your machine runs the ones that are
due through your own CLI logins, maps their results into one item shape, dedups and stamps them by project,
and caches the result as the board, which the Inbox, the widgets and the buckets read through one display
pipeline filtered by your local per-item state.

## The rule behind it

**A source type fetches and maps; it never decides what an item means for a bucket and never reads another
source type.** Linking items across sources (a Jira ticket with its MR) is the buckets' job: shared keys
make a suggestion; a person or a `desk-bucket:<id>` marker adds a member (doc 5). A type that reached into
another would make the board depend on which types are installed.

## Four layers

```
connection (glab / acli / gws / appian-home / web / sops)   ← the person's own login on each system
   ▲ used by
source type (jira, gitlab-project, gmail, google-chat …)     ← plugin code: fetch + map
   ▲ configured as
source instance (in the project document's `sources`)       ← "Jira project ADCS", "repo X"
   ▲ collected into
board (in-memory cache, planner/board_cache.py)  ──► Inbox, widgets, buckets
```

## 1. Connections: how DD reaches a system

A **connection** is a way of reaching an outside system that holds the person's data: the program a
`connection` component runs, who the person is on it, the settings a person or project gave it, and how it
is doing. **Each system has one connection plugin**, so it is configured once, and every call is guarded,
logged and shown in one place.

| Connection | Reaches |
|---|---|
| `connection-glab` | GitLab, through `glab` |
| `connection-acli` | Jira, through `acli` |
| `connection-gws` | Gmail, Calendar, Chat, Drive, through `gws` |
| `connection-appian-home` | Appian Home APIs |
| `connection-web` | plain HTTP |
| `connection-sops` | sops-encrypted secrets |
| `appian-dev-connection-appian-dev` | the appian-dev CLI (community plugin) |

- **The person's own login, not a service account.** The account comes from the tool's own login first
  (`glab api user`, the People API, `acli jira auth status`), cached an hour (a failed lookup a minute),
  then from settings, then a placeholder.
- A component that uses a connection lists `connection/<name>` in `requires`, declares
  `connection:<id>`, and calls `ctx.connections.get("<id>", scope)`. `scope` is the project whose settings
  apply (a project can override per call).
- Every outbound call reports to `planner/services.py`, which feeds the header's **status control** (red
  when a service fails). `tests/test_services.py` fails on a source type that names no connection or
  service.
- Per-person API keys for connections are stored locally in `settings/credentials/connection-keys.json`
  (User Settings > Connections).

## 2. Source types

Every source type is a `source-type` component. `planner/sources/base.py` holds the `SourceType` contract;
`planner/sources/registry.py` lists them (ordered by `(order, key)`); `planner/sources/plugin_source.py`
(`PluginSource`) wraps a plugin so a function that raises becomes an error line for its instance, never a
blank board.

**Type keys:** `appian_links`, `confluence`, `custom` (plugin home-use-cases), `figma`, `gcal`
(google-calendar), `github`, `gitlab_project`, `gmail`, `google_drive`, `home_feature_card`,
`home_use_case`, `jira`, `kirocrew` (google-chat), `lucid`, `tech_debt` (community tech-debt), `use_case`
(use-case-intake).

### The manifest says almost everything

Jira's, abridged:

```json
{ "name": "jira", "type": "source-type", "requires": ["connection/acli"],
  "capabilities": ["connection:connection-acli", "files"],
  "instance": { "properties": { "project": {"type": "string", "description": "Jira project key, e.g. ADCS."},
                                "jql": {"type": "string", "x-field": {"type": "textarea"}} } },
  "spec": { "key": "jira", "source": "jira", "connection": "connection-acli",
            "account": {"label": "Jira account", "shape": "name@company.com"},
            "kinds": { "jira": { "label": "Jira", "ends_as": "done", "names_bucket": true,
                                 "work": "instructions/work-jira-ticket.md" } },
            "housekeeping": { "complete": { "steps": [ "Jira ticket: transition it to Done (see work-jira-ticket). Then confirm from Jira itself that the ticket now reads Done — not from what a command printed." ] } } } }
```

| Spec key | Meaning |
|---|---|
| `key` | the type key stored on instances and items; never changes |
| `source` | the brand an item carries (`gitlab`) |
| `kinds` | item kinds, each with `facet` (which Inbox chip counts it), `ends_as` (`done` or `addressed`), `work` (the instructions file Start Session runs), optional `inbox: false`, `resurface`, `due_days`, `names_bucket` |
| `housekeeping.complete.steps` | the ordered lines for finishing one of its items; Complete collects them across a bucket's driving members (doc 8) |
| `connection` or `service` | how it reaches its system |
| `account` | what the person's account looks like there (so one person is one chip) |
| `secret_fields`, `shared_secret_fields` | instance fields kept with the project's `source_secrets` |
| `load: incremental` | load one instance at a time (no shipped type uses it) |
| `picker`, `refresh_secs`, `blurb`, `icon`, `color`, `svg`, `chip`, `chip_order` | the Sources page and the brand look |
| `lane` | a type that fills a board lane of its own (`calendar`) |

### The Python side (`SourceTypeSpec`)

- **`sync(instance, errors)`** returns `SourceItem` dicts (`id`, `kind`, `url`, `title`, ..., `meta`).
  `to_item` makes core's `Item` with `meta` as the payload. The item's `id` is also its **sig**, the key
  dismissals use.
- **`sync_one` / `gather_item`**: one item on its own, for a link's Refresh button. Every type has it; a
  type that can ask for one item cheaply overrides it (GitLab, Jira).
- **Optional hooks:** `credited` (Done credit), `resolve_states` (open, closed, gone, for items that dropped
  off), `seed_lines` (Start Session context), `label`, `instance_title`, `from_row`, `people(item)` (owner
  first), `assignees(item)`, `slot_name`, `block_tag`, `board_lines`, `sig_of`, `dismiss_label`,
  `dismissal_context`, `spawn_children` (a parent pipeline's Start Session opens one session per child),
  `secret_of`/`secret_save`, `default_instances` (what a project with no sources starts with: Gmail inbox,
  chat DMs and rooms, primary calendar, use-case intake), `rsvp`, `insert_event`, `find_slot`,
  `match_url(url)` (the links it owns; first match wins), `ref_of(member)`.
- **The link watch:** `link_watch` (dotted paths whose values are a member's token, such as `meta.status`,
  `mr.state`, `mr.ci`, `pipeline.status`) and `link_what(old, new)` (one word: what moved).
  `planner/link_watch.py` reads the members of the buckets the person conducts on a timer and appends a
  `changed` entry to the bucket's change log; the conductor is told in its next `activity` message (doc 7).
- **The UI half** (`ui/link.ts`, `ui/index.tsx`): which links are its, how a link reads as a chip, its
  color, brand mark and card parts. Every type that owns links declares `spec.color` (light and dark).

### Example: how the Jira plugin collects

- `acli jira workitem search` returns only some fields (`issuetype,key,assignee,priority,status,summary,
  description`) and pages through every open item, no row limit.
- The parent, links and update time come from `view`, one call per issue, and Jira rate-limits accounts, so:
  - a view is kept `VIEW_TTL_S`, and reused until `VIEW_KEEP_S` old when it cannot be refreshed;
  - a pass fetches at most `MAX_VIEWS_PER_PASS` views, so a cold start spreads calls over several refreshes;
  - after a failed search, the instance is left alone for `BACKOFF_FIRST_S`, doubling per failure up to
    `BACKOFF_MAX_S`; a query Jira rejects answers at once and does not back off.
- The views and backoff live in the plugin's own `state.json` through `ctx.files`, so a restart does not
  spend the calls again.
- Search timeout comes from the `connection-acli` settings, bounded 10 to 600 seconds (default 60).
- An item's id is `jira:<KEY>`.

## 3. Source instances

- An **instance** is one configured copy of a type (two `gitlab_project` instances for two repositories),
  stored flat in the project document's `sources`: `{id, type, enabled, label, ...fields}`. Instance ids
  appear inside item ids.
- Configured on the **Sources** page (Setup > Sources). The page re-reads every 5 seconds, so a change a
  session posts appears live.
- Per-instance knobs: `refresh_secs` (clamped 60 s to 7 days), `due_days` (default due date),
  `auto_spawn` (open sessions automatically, doc 9), `complete_steps` (overrides the type's and team's),
  `repo` and `dir`.
- A **community** source type collects only for projects that enabled its plugin, a **project** one only
  for its own project (the gate, doc 3).
- Your machine collects only the projects **you are on** (doc 2).
- A source type this version does not have shows as a "missing" card that can only be deleted.

## 4. Collecting (`app/server/planner/engine/collect.py`)

- One pass runs every enabled instance by iterating the registry. There is no `if kind == ...` branch.
- **Dedup:** items from instances of the same type are deduplicated by `(type, item_sig)`; the first
  instance wins and later labels merge in.
- **Stamping:** each item gets its `instance_id` and `scope`, so it lands in the right project and errors go
  to the right source card. A source's error line becomes a `SourceError` tied to its instance id.
- **Deadlines:** each instance has `INSTANCE_TIMEOUT_S` (90 s), shorter than the pass's
  `REFRESH_TIMEOUT_S`, so one slow source fails alone ("gather did not finish in 90s") and the others land.
- **Calendar lane:** a type with `spec.lane` (Google Calendar) is gathered as its own lane, in parallel. A
  calendar that fails or times out keeps the lane's previous events.
- Helpers live in `planner/engine/shell.py` (`run`, `loads_paginated`, `gitlab_env`, `WORKERS`) and
  `library/google-workspace`; the rule is not to fetch per item what a list call already returns.

## 5. The refresh schedule

- `server.py`'s background loop (`_scheduler_loop`) wakes every `SCHED_TICK_SECS` (30 s) and refreshes the
  instances whose `refresh_secs` has elapsed (`run_partial_refresh`). With none set, the type's
  `default_refresh_secs` applies (never below 60 s).
- A full refresh also runs in the background when the cached board is older than `CACHE_TTL_SECS`
  (15 minutes).
- Both go through one `_pull` and land on the board only through `planner/board_cache.py`. `BoardCache` is
  the one owner of the board: one lock; a writer publishes a new snapshot; a reader shares it and never
  edits it. A full pass replays the single-item splices that landed while it ran.
- **No burst on wake:** each instance is due by its own clock, so an app that was off overnight refreshes
  each instance on the next tick that finds it due.
- **Working hours (version difference):**
  - On `main`, `sources.md` says "No clock time holds anything back": nothing reads the time of day.
  - In the installed **2026.12.21** build, `planner/work_hours.py` gates a `PULL` to Monday to Friday 07:00
    to 20:00 local time **unless the person turned off** the `refresh_work_hours_only` user setting
    (`user-setting/refresh-work-hours`). That module is gone on `main`.
- **Auto-spawn** (`automation/auto-spawn`) runs after a refresh, on the machine that leads the project, only
  for instances with `auto_spawn: true`. It opens at most `MAX_PER_PASS` (3, env
  `PLANNER_AUTO_SPAWN_MAX`) sessions per instance per pass, never twice for the same item (a compare-and-set
  claim in the `auto_spawned` ledger before the session opens, given back if it does not).

## 6. The item

`planner/model.py`, `Item`, one shape for every source:

| Field | Meaning |
|---|---|
| `id` | also the sig: `jira:ADCS-123`, `mr:<iid>`, `wi:<project>#<n>` |
| `source`, `kind` | the brand and the item kind |
| `title`, `subtitle`, `url`, `created`, `status` | as the source gives them |
| `parent_id`, `is_parent` | pipeline parents and children |
| `lane_hint`, `due`, `badges`, `labels`, `actions` | display and per-item actions |
| `payload` | source-private; not a stable contract |
| `instance_id`, `scope` | stamped by the engine, never by a source |

**An item holds no status of its own and no proof.** Those live on buckets (doc 5).

**Known limit (in the docs):** an MR's sig is `mr:<iid>` without its project, so two repositories with the
same iid collide.

## 7. The board and how it is read

- The **board** is the cached result of collecting: a snapshot in memory, never a store. A restart
  re-collects it. The browser keeps an IndexedDB copy only to paint faster (doc 10).
- **`GET /api/board`** (`build_board_json`) runs one display pipeline: cached board, remove what you
  dismissed (`filter_dismissed`), hide children of hidden parents, apply your due-date overrides. Then it
  stamps each item with:
  - `sig`, `scope`, `facet`, `source_inst`
  - `due`, `due_label`, `due_class`, `due_bucket`
  - resolved label chips (`labels`), `assignees`
  - `started` and `scheduled` marks
  - `payload` (small, no secrets) and `payload_links`, `ci_dot`, `hidden_failures`
- The Inbox and every widget read only this answer, so they cannot disagree.
- **Your per-item state is local** (`data/item-state/`): dismissed, restored, pruned, started, scheduled,
  linked sessions, label and due overrides, auto-spawn claims, dismissed errors. Every item action names the
  item by its `sig`, never a row id.
- **Resurfacing:** a dismissed chat thread comes back when a newer message arrives
  (`spec.kinds.<kind>.resurface`); a dismissed parent pipeline comes back after a day
  (`dismiss_ttl_secs`), its children with it.

## Accounts: one person, one chip

Every source type holds an account mapping for the same person:

1. A type declares its account in `spec.account` (`label`, `shape`, and `connection_key` when its
   connection reports who is logged in). `lint_plugins.py` fails a shipped type without it.
2. Core resolves every author, assignee and person through the person's record (`accounts.person_key`),
   never by comparing raw names. So one real person is one chip in every source, in the Mine filter and in
   a bucket's people.
3. No steering, instruction, seed or agent text names a specific login (`test_no_hardcoded_logins.py`).
