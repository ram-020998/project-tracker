# 02. Storage and identity

Sources: `.kiro/steering/storage-model.md`, `data-and-storage.md`, `teams-and-config.md`,
`s3-and-aws-access.md`, `storage-plugins.md` (referenced); code `app/server/planner/paths.py`,
`project_files.py` (`my_login`, `join_team`), `principal.py`; the DD README (**Joining a team**); the local
app home.

## The one-sentence version

Team data is versioned JSON in one DynamoDB table partitioned by project and reached only through an API
key traded for one-hour credentials; files go to one S3 bucket that nothing can delete from; everything
personal stays in a local folder whose paths only one module knows.

## The rules behind it

- **Every fact has exactly one home**, chosen by one question: who needs it? Never two sources of truth
  unless one is a cache. A cache must be derived from the home, safe to delete, rebuilt from the home,
  never edited except to refresh, and never read as truth while the home is reachable. A snapshot "so it
  still reads after the source is gone", a copy to make a query easier, or one relation recorded on both
  ends is **not** a cache.
- **Nothing about the app's logic or runtime lives only in memory.** The app restarts after every merge,
  upgrade, crash and reboot. The test for any new dict, counter or timestamp: "would the app behave
  differently after a restart if it were gone?" If yes, store it. Only UI-local state (a collapsed pane,
  the last tab) may live only in the browser.
- **The privacy rule.** What a person dismisses, starts, labels or lays out is local, never in the table,
  because the table has no per-person access control: any teammate with a key can read every partition the
  role allows. Enforced: no code names a `USER#` partition, the test suite's table refuses any partition
  outside `TEAM#` (`fakes.NoPersonalRowsTable`), and `test_no_person_rows.py` fails on code that names one.
- **A move carries its data.** Any change of where something is stored ships an upgrade script (doc 11)
  and a test that an old-layout app home comes out with its data.

## The three homes

| Home | Holds | Test |
|---|---|---|
| **App-local**: the app home folder | Everything about one person or one machine: settings, per-item board state, Personal, runtime state, caches, logs, credentials | "If I were the only user, would I still have it?" |
| **The team's store**: DynamoDB table `decision-desk` (or a storage plugin) | Only what several teammates read or write at run time: project documents, buckets, plans, leases, credits ledgers | "Does another person's screen change when I change this?" |
| **S3**: bucket `decision-desk-kiro` | Files with no other home: proof files, shared session exports, plugin files | Same as the team store, for files |

Not DD's at all: chat transcripts (Kiro Crew's `~/.kiro/crew/sessions/*.jsonl`; DD keeps only session
keys), chat drafts (the host chat keeps them), the installed app code (`~/.kiro/crew/apps/decision-desk`).
Proof that already lives elsewhere (a pipeline, an MR review) is an `https` link and is never copied.

## Projects, teams and scope

- A **team** exists because its **project document** exists; its id is the document's slug.
- A **project** is a team, or Personal, as the page navigates it. Work, Inbox, Pages and Setup each belong
  to one project, named in the address (`/p/<project>/...`).
- A **scope** is the project's key in code and in addresses: a team's slug (`doc-center`, `gss`) or
  `personal`. Every bucket has one. A call that needs a project and names none is refused ("A project is
  required."); nothing guesses one.
- **Which projects exist:** every project document in the store, every local extra project in
  `data/personal/`, plus Personal. Everyone sees every team in Browse teams (private teams excepted).
  On this machine the store lists 17 teams (appian-platform, appian-dev, synapse "Ask Appian",
  case-management, concurrent-dev-flow, contract-writing-foundations, doc-center, enablement-ops, gam-poc,
  gam-suite, gcw-capabilities, **gss** (ramaswamy.u is a member), old-plugins, procuresight, solutions-framework,
  solutions-os, swift).
- **New project:** the **+** in Setup's menu opens a session (instructions `new-squad-project`) that creates
  it with `team-add`, its creator on the roster.

### The project document (`DOC#project` in `TEAM#<slug>`)

A project's whole configuration is **one document in the store, never a file, a branch or a checkout**
(the old `config` git branch is deleted). Keys:

| Key | Holds |
|---|---|
| `kind`, `slug`, `name` | `squad` or `personal`, the id, the display name |
| `sources` | the source instances in order (doc 4); an instance may carry `complete_steps`, `repo`, `dir` |
| `color`, `icon` | the project look (one hex colour; a lucide icon name) |
| `members` | the roster: `[{login, role?, expertise?}]`; `login` is the GitLab login |
| `member_roles` | the team's role names; absent means the seven in `app/default-member-roles.json`: Developer, QE, PM, Squad Coach, Product Owner, UX Designer, Agent |
| `user_specific` | `true` for a project that lives only on one machine (no roster) |
| `private` | `true` hides the team from everyone off its roster |
| `agent_helpers` | `true` lets other roster machines take offered agent items (doc 7) |
| `complete_steps` | per-source-type completion steps (doc 8) |
| `credits_red_above` | the credits red line (default 1000) |
| `page_order`, `page_groups` | header tab order and dropdown groups, the whole team's |
| `plan_use` | `shipped` forces the shipped plan even when the project has its own template (doc 6) |
| `plugins.enabled[<plugin>]`, `settings.<component id>` | community plugins the project added, and each component's project settings |
| `disabled` | `true` turns the project off without deleting it |

- **A repository is a source, not a setting.** A project's repos are its `gitlab_project` source
  instances. The **clone path** is per machine, so it is not in the document but in
  `settings/project-dirs.json` keyed `<slug>:<repo>`.
- **Saving sources** (`POST /api/sources`) takes exactly `{"sources": [...]}` and replaces the whole list;
  any other body is refused (a misnamed key once emptied every project's sources).
- **Personal's document** lives in the local store (`data/local-store/personal/docs/project.json`), holds
  the person's own sources, and is never shared.

### Membership and identity

- **Who you are:** `project_files.my_login()` returns your GitLab login from `glab`. When `glab` cannot
  answer (VPN off, 403) the OS login (`store.USER_ID`) stands in.
- **You are on a team** when your login is on its roster, or the team is user-specific. Membership decides
  three things:
  1. **Visibility:** the page shows only teams you are on.
  2. **Sources:** your machine collects only the projects you are on (`config_io.load_source_config`).
  3. **Leadership:** only a member can lead the project's automations (doc 9).
- **Join and Leave** (Browse teams, `team-join` / `team-leave`) edit the roster. A joined login has no role,
  so the person's default role applies.
- **Private teams** are listed only to their roster; nobody joins one themselves; the last member cannot
  leave. **Private is visibility plus one check** (a person off the roster opens no session on its
  buckets), **not storage access control**: the rows are still readable by anyone with a key.
- **Who sent a request** comes from the gateway's signed principal (doc 1). A tool call or tick names
  nobody, so the person is taken from the row the work is on.
- **The `people` document** (`TEAM#_desk`, `people`) keeps one display name and default role per login,
  written only by the Add User page. A roster never copies them.
- **Accounts:** one real person has a different name in each system. Each source type declares what its
  account looks like (`spec.account`), and core maps every author or assignee to one person record
  (`accounts.person_key`), so one person is one chip everywhere (doc 4).
- **Roster news:** each machine compares the rosters of its person's teams every 60 seconds and raises a
  local "X joined Y" notification.

## The shared table

- **Where:** one DynamoDB table, `DECISION_DESK_TABLE` (default `decision-desk`), region
  `DECISION_DESK_AWS_REGION` (default `us-east-1`), account `564112989632`.
- **Partition key:** always `TEAM#<project slug>`, from `store.project_owner(scope)` and nowhere else.
  Cross-project data lives in `TEAM#_desk`: the `projects` list, the `people` document, and the
  `user_settings` a person chose to share.
- **Sort keys in a project's partition:**

| Sort key | Holds |
|---|---|
| `BUCKET#<id>` | a bucket's whole record as JSON (`bucket`), with `updated` and a `version` (the compare-and-swap counter; every write bumps it) |
| `BPART#<id>#<field>#<tag>#<nnnn>` | overflow of the plan, design and rundown log of a bucket over 250,000 characters; pointer in `attrs["bucket-parts"]`; callers never see it. Starts unlike `BUCKET#` on purpose, so older servers do not read it as a bucket |
| `CHANGES#<bucket id>` | the bucket's change log: newest 50 entries (`n`, `at`, `by`, `via`, `on`, `kind`, `seen`) plus the link watch state. Derived inside the bucket's own compare-and-swap write |
| `MARK#buckets` | a counter every bucket write bumps, so a read can tell nothing moved without listing every row |
| `DOC#<name>` | the project's documents: `project`, `source_secrets`, `session_credits`, `project_skills`, `chat_tagged`, `automation_instances`, `automation_runs`, and plugins' own (`DOC#<component id>.<name>`) |
| `LEASE#<name>` | leases: `leader` (doc 9), helper item leases (doc 7), upgrade script heartbeats |
| `LEASECFG#leader` | the project's leader setting (automatic or chosen login) |
| `PLANTEMPLATE#<id>` | the project's own plan templates (doc 6) |
| `USECASE#<id>` | use-case intake rows |
| `ROW#<key>` | a storage component's contract rows |

- **Every stored or sent JSON has a type** reachable from `app/ui/src/types.ts` (hand-written, changed in
  the same commit as the Python). `tests/test_ui_contract.py` calls the main GET routes and fails when a
  body lacks a required key or carries an undeclared one.
- **Error replies** are one shape, `{ok: false, error, code}`, with a real status (400, 404, 409, 500;
  never 502 to 504, which the UI reads as "backend starting" or "slow").
- **Which store:** `settings/storage.json` says `dynamodb` (the default when absent), `local`, or a storage
  plugin's id. On this machine the file is absent, so DynamoDB is used.

## Files: one S3 bucket, three prefixes

`DECISION_DESK_PROOF_BUCKET` (default `decision-desk-kiro`; empty turns files off):

| Prefix | Holds | Key |
|---|---|---|
| `proof/buckets/` | proof files | `proof/buckets/bucket-<id>/<filename>` |
| `sessions/` | shared session exports (doc 7) | `sessions/<scope>/<bucket id>/<person>.kcsession.json.gz` |
| `proof/files/` | a project's plugin files (DynamoDB storage backend) | `proof/files/<project>/<name>` |

- A bucket keeps the **S3 key**, never a presigned URL (which expires in an hour). Readers turn the key
  into the app's proxy, `GET /api/proof-file?key=` (byte ranges served).
- **Nothing is granted `DeleteObject`**, so nothing in the app deletes a proof file or a session export.
  The docs warn a transcript can hold pasted secrets; such an export is deleted by hand.

## How a machine reaches AWS: the credential broker

Teammates have no AWS access. `db.session()` is the only place the server builds AWS credentials, in this
order:

1. **DynamoDB Local** when `DECISION_DESK_DYNAMODB_ENDPOINT` is set (development).
2. **The credential broker** (`infra/broker/`, a Lambda behind a Function URL). The machine's `ddk_` API
   key (`settings/credentials/api_key`, mode 0600) is traded for **1-hour credentials** on
   `DecisionDeskClientRole`, renewed by botocore. The broker URL is built in (`broker.DEFAULT_URL`);
   `DECISION_DESK_BROKER_URL` or a saved `broker_url` override it. Every call carries `X-DD-Version`, which
   the broker records as `lastVersion` on the key's row.
3. **Nothing** when there is no key: `BrokerError` (`broker.NO_KEY`), shown in the header. There is no
   AWS-profile fallback (a fallback once let a server start on a profile and stay on it).

The key and URL are re-read on every call, so saving a new key with `scripts/set-api-key.sh` takes effect
on the next request with no restart. A failure to get credentials is never cached.

**The client role** (`infra/broker/template.yaml`):

- DynamoDB: get, batch get, query, put, update, delete, batch write, condition check, **only where
  `dynamodb:LeadingKeys` is `TEAM#*`**.
- S3: get and put on `proof/*` and `sessions/*`, list only those prefixes; put-only on `analytics/*`
  (daily usage events). No delete.
- **Known limit, stated in the docs:** the role is scoped to `TEAM#*`, not to one team, so any key holder
  can read every project's partition. Do not store a secret there that a project's members should not
  share.

**The analytics role** (`DecisionDeskAnalyticsRole`) runs Athena over usage events and reads CloudWatch
`GetMetricData` and `DescribeTable` for the DynamoDB usage card. A key gets it only when its user is on the
`decision-desk` project's roster (or the key is flagged) and the request carries `X-DD-Role: analytics`.
Noted in the docs: `GetMetricData` takes no resource, so it can read every CloudWatch metric of the account
and region, though no item, object or log.

**Key administration** (an admin with the `decision-desk-admin` profile):

```
AWS_PROFILE=<admin> python3 infra/broker/keys.py issue <login> [--days 365]
AWS_PROFILE=<admin> python3 infra/broker/keys.py list [--json]
AWS_PROFILE=<admin> python3 infra/broker/keys.py revoke <login | key-id>
```

Only the key's SHA-256 is stored, so a lost key is replaced, not recovered. A revoked key stops working
within an hour. The **Add user** page of the `decision-desk` project (shown only to onboarders,
`onboarding.ONBOARDERS`) makes the person a Developer on GitLab, issues a key, and emails it with a prompt
to paste into a Kiro Crew session that installs DD. Deploying the broker: `AWS_PROFILE=<admin>
infra/broker/deploy.sh` (CloudFormation stack `decision-desk-credential-broker`).

## The local app home

One folder, `~/.local/state/decision-desk/` by default (`$DECISION_DESK_HOME` overrides; Windows uses
`%LOCALAPPDATA%\decision-desk`), one subfolder per kind of lifetime, so "reset my settings", "back up my
data" and "clear the cache" are each one folder:

| Folder | Kind | Holds |
|---|---|---|
| `settings/` | chosen by the person, back it up | `project-dirs.json`, `identity.json`, `user-settings.json`, `home-layout.json`, `labels.json`, `storage.json`, `credentials/` (`api_key`, `broker_url`, `connection-keys.json`) |
| `data/` | made by the app for the person, keep it | `adhoc-sessions.json`, `chat-tag-sessions.json`, `mutes.json`, `scheduler-memory.json`, `pending-buckets.json`, `session-reloads.json`, `caller-notifications.json`, `acknowledged-notifications.json`, `item-state/` (dismissed, started, scheduled, linked sessions, label and due overrides, auto-spawn claims, dismissed errors), `personal/` (Personal's buckets, change log, credits), `local-store/` (the local storage backend), `plugins/` (your local plugins), `plugin-data/`, `plugin-files/`, `usage/` |
| `state/` | rebuildable runtime facts | `backend_url`, upgrade status and locks and log, `previous-install/`, `source/` (the installed release), `incoming/`, `repo_root` (clone installs only), `path`, `upgrades.json` (upgrade ledger), `backups/` |
| `cache/` | delete any time | `ask_verdicts.json`, `office-build/`, `plugins/<id>/ui.js` |
| `logs/` | diagnostics | `server.log` and `.1` |

- **One resolver:** `planner/paths.py` is the only module that knows a path (`paths.settings(...)`,
  `paths.data(...)`, `paths.state(...)`); a test fails on any other module that joins a path onto the
  home. `python planner/paths.py layout` prints the folders.
- **Local documents** (`planner/local_docs.py`) are `{"version": n, "value": ...}` files written with an
  in-process lock plus a cross-process file lock, a version check and an atomic replace (temp file, fsync,
  rename; files 0600, folders 0700). A damaged file is kept as `<name>.bad`. `paths.DOCS` maps each local
  document name to its file; any other name goes to the table.
- **Your settings are never wiped** (`settings/user-settings.json`, `planner/doc_safety.py`):
  - a write that removes more than 2 keys, empties the document or makes it a non-object is refused;
  - a rolling backup is kept in `state/backups/user-settings/` (at most one a minute, newest 20);
  - a missing or damaged file is restored from the newest backup at the next read;
  - `python3 -m planner.doc_safety list | restore [<copy>] | reset` from `app/server`.
- **Older layouts move once** (`paths.relocate_legacy` at every start); a move empties the old place so the
  fact keeps one home.

## What is stored where (summary)

| Concept | Home |
|---|---|
| Project config, roster, sources | team store, `DOC#project` |
| Buckets, members, status, proof entries, rundown log, plan, context, conductor | team store, `BUCKET#` rows (Personal: local file) |
| Who changed what on a bucket | team store, `CHANGES#` row |
| Proof files, shared session exports | S3 |
| Which session is yours on a bucket | local, `data/adhoc-sessions.json` (a session key only means something on its owner's gateway) |
| What you did to each item (dismissed, labels, due) | local, `data/item-state/` |
| Mutes, notification acknowledgements, scheduler memory | local |
| Credentials, connection keys | local, `settings/credentials/` |
| Plan templates | team store, `PLANTEMPLATE#` rows |
| Credits ledger | team store, `DOC#session_credits` (Personal: local) |
