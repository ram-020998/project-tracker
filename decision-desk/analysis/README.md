# Decision Desk: analysis

A complete written walk-through of **Decision Desk** (DD), the Kiro Crew app at
`git@gitlab.appian-stratus.com:michael.chirlin/decision-desk.git`, built up one layer at a time, from
the foundation to the release process, and ending with a worked example of how a real GSS bucket runs.

The goal of this set: a reader who has never opened the DD repo can understand what every part does,
how the parts connect, where each fact lives in the code, and where DD is strict versus flexible.

## How to read it

Read in order. Each document builds on the ones before it.

| # | Document | What it covers |
|---|---|---|
| 0 | [00-overview.md](00-overview.md) | What DD is, the three moves, the vocabulary, the principles, what is not built |
| 1 | [01-host-app.md](01-host-app.md) | DD as a Kiro Crew app: manifest, sidecar backend, UI bundle, MCP tools server, agents, signed principal |
| 2 | [02-storage-and-identity.md](02-storage-and-identity.md) | The three homes of data, the DynamoDB layout, the credential broker, the local app home, projects and identity |
| 3 | [03-plugin-platform.md](03-plugin-platform.md) | Plugins and components, the four kinds, the 23 component types, `ctx`, loading, the gate, conformance |
| 4 | [04-sources-and-board.md](04-sources-and-board.md) | Connections, source types, instances, the collector, the refresh schedule, items and the board |
| 5 | [05-buckets.md](05-buckets.md) | The bucket record, members, how buckets are made, status, rundown, context, the conductor, concurrent edits |
| 6 | [06-plans.md](06-plans.md) | Plan items, states, the three enforced rules, assignees, outcomes and decisions, templates, buttons, bucket groups |
| 7 | [07-sessions-and-agents.md](07-sessions-and-agents.md) | The gateway client, instructions files, the agents, the conductor's pass and wakes, agent items, helper machines, sharing, credits |
| 8 | [08-proof-judge-complete.md](08-proof-judge-complete.md) | The proof model, Prove, Review, the Judge tab, Demo This, Complete |
| 9 | [09-automations-and-attention.md](09-automations-and-attention.md) | The scheduler tick, the leader lease, automations, nudges, beats, needs, count circles, notifications, mute, monitors, Focus |
| 10 | [10-pages.md](10-pages.md) | Every page: shell, Home, Right Now, Inbox, Work and the open bucket, Backlog, Completed, Stats, Setup, Ad-Hoc, Mobile Mode, Office, search, right-click, tutorial |
| 11 | [11-release-upgrade-ci.md](11-release-upgrade-ci.md) | Versions and channels, install, upgrade and Sync, upgrade scripts, CI, code owners, how the repo documents itself |
| 12 | [12-gss-bucket-execution.md](12-gss-bucket-execution.md) | Worked example: the GSS project's plan template and a live epic and branch run, step by step |

## Where the facts come from

All of this was read on 2026-12-27.

| Source | What it is |
|---|---|
| `glab` reads of the DD GitLab project (project id 15113), branch `main` | The README, every `.kiro/steering/*.md` file quoted here, project metadata (3,809 commits, 90 open issues, last merge !1951 on 2026-12-24) |
| The installed copy at `~/.local/state/decision-desk/state/source` | The code: `app/app.json`, `app/server/**`, `app/plugins/**`, `app/sdk/**`. Version **2026.12.21** (installed 2026-12-23) |
| Kiro Crew's own docs, `~/repo/KiroCrew/docs/app-kit/manifest-reference.md` | How Kiro Crew runs an app's backend, MCP servers and agents |
| The local DD backend (`http://127.0.0.1:9103`, read-only GETs) | The GSS project's plan template, its buckets and their plans (doc 12) |
| `glab` reads of `somasundaram.d/sos-suite` (project 15332) | The SOS Suite app that drives the GSS plan (doc 12) |

### Installed version versus `main`

Most text comes from `main`'s steering, and most code from the installed 2026.12.21 copy. Where the two
differ and it matters, the document says so. The one difference found that changes behaviour:

- **Work hours.** The installed 2026.12.21 build has `app/server/planner/work_hours.py`, a gate that
  holds messages to conductors, sub-agent starts, automatic session opens and (by a user setting) source
  pulls to Monday to Friday, 07:00 to 20:00 local time (`PLANNER_WORK_START_HOUR`, `PLANNER_WORK_END_HOUR`,
  `PLANNER_WORK_DAYS`). On `main` that file no longer exists (404) and the steering says "no clock time
  holds anything back". The next upgrade removes the gate. See doc 4 and doc 9.

### What could not be verified

- **SOS Suite's link to DD.** The GSS plan hands most steps to SOS Suite. The SOS Suite build that writes
  into DD is not on GitLab (the `sos-suite` repo stops at 0.15.0 on 2026-12-14; the GSS template and
  buckets date from 2026-12-26). Doc 12 says which parts are read from DD and which are inferred.
- **Live behaviour.** Nothing here was exercised by clicking. Behaviour is what the code and the steering
  say.

## Conventions in these documents

- "DD" is Decision Desk. "Kiro Crew" is the host (gateway plus dashboard).
- Code paths are relative to the DD repo root (`app/server/...`, `app/plugins/...`) unless they start with
  `~` or `/`.
- DD's own words are used as DD uses them (bucket, member, item, plan item, outcome, rundown, conductor,
  proof, yes-click). DD treats a synonym as a defect (`naming.md`), so these documents do too.
- Numbers (limits, intervals, timeouts) are quoted from the code or steering; each names its constant
  where one exists, so it can be checked.
