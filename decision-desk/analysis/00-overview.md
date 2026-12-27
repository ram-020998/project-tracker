# 00. Overview: what Decision Desk is

Sources: the DD `README.md`, `.kiro/steering/product.md`, `.kiro/steering/principles.md`,
GitLab project metadata.

## In one paragraph

Decision Desk is a **Kiro Crew app** that puts a team's work from many systems (Jira, GitLab, Google
Chat, Gmail, Calendar, Drive, Confluence, Figma, test environments) onto one surface, lets an agent start
a session on any piece of it, and ends every piece of work with **proof by asset**: a person looks at the
smallest piece of evidence that convinces them (a 15-second clip, a green pipeline, a revert check) and
says yes. Work is grouped into **buckets**; each bucket has a **plan** that says who must do what next;
one person's agent session, the **conductor**, keeps the bucket's plan, rundown and context current and
runs the actual work as sub-agents. Team data lives in a shared DynamoDB table reached through
short-lived credentials; everything personal stays in a local folder.

## Who builds it and how big it is

| Fact | Value |
|---|---|
| Repo | `michael.chirlin/decision-desk` (GitLab project 15113), private, default branch `main` |
| Description | "Kiro Crew app: team work aggregation, agent dispatch, proof-by-asset" |
| Created | 2026-11-04 |
| Commits | 3,809 (at 2026-12-27) |
| Open work items | 90 |
| Recent committer | Dan Tobias (most merges in late December 2026) |
| Merge rules | pipeline must pass, merge trains, squash always, delete branch on merge |
| Installed here | 2026.12.21 at `~/.local/state/decision-desk/`, installed 2026-12-23 |

## The idea: three moves

`product.md` frames the product as three moves, each removing one kind of friction. "A source earns its
place by how far up the three moves it climbs."

1. **Aggregation** removes the friction *between* the work. One surface pulls from every source and
   copies nothing into a second system of record. It must be shaped to the team: each project has its own
   sources.
2. **Agents** remove the friction *in* the work. An item that can be worked carries a button that opens a
   Kiro Crew session already pointed at it.
3. **Proof by asset** removes the friction in *trusting* the work. An agent can write code but cannot make a
   person believe it, so every bucket is proven with the smallest asset that makes a person certain. The
   person's yes-click is completion, and the bucket's session then does the housekeeping in each source
   (merge the MR, transition the Jira ticket, close the issue). `product.md`: "This move is the reason the
   product exists."

The premise behind all three: "When an agent writes code in a minute, the scarce thing is a person's
attention to confirm it."

## Vocabulary

DD uses each word for one thing only; a synonym is a defect (`naming.md`, enforced by a guard test).

### Work and proof

| Term | Meaning |
|---|---|
| **Item** | What a source produces and the board carries (`BoardItem`): an MR, a Jira ticket, a chat thread, a calendar event. An item holds **no status and no proof**. |
| **Board** | The collected items, as data (`reads.board()`). Never the name of a page. |
| **Member** | What a bucket holds: a snapshot of an item (`id`, `title`, `source`, `url`, `subtitle`) that stays readable after the item leaves its source. **Driving** (Prove and Complete act on it) or **reference** (kept for context). |
| **Bucket** | A group of members with the status and proof of the work. |
| **Rundown** | One sentence saying where a bucket's work stands now, with every change kept in history. Not the status, not the description. |
| **Verb**, **progress** | Written with the rundown: an "-ing" word (Designing, Testing) and a 0 to 100 number. Shown as a blue pill and a purple shade; never a status. |
| **Plan**, **plan item** | The list of what must happen for a bucket. Each item says who must do it, whether it is ready and what it produced (its **outcome**). Not done until it has an outcome. A fluid list, not a dependency graph. |
| **Decision** | A plan item whose outcome is a person's answer to options. |
| **Context** | A bucket's large free text for everything an agent or a returning person needs. |
| **Conductor** | The one person whose session keeps a bucket's rundown, plan and context current. It does not do the plan's work. |
| **Bucket group**, **parent**, **child** | A plan item whose who is another bucket. Read from the plans, stored nowhere. |
| **Link** | A member as the Links section of the Context tab draws it. |
| **Work item** | GitLab's word for an issue. DD's own plans and open questions live in its work items. Never what a source produces. |
| **Proof type** | Point-in-time (worked when captured; goes stale) or longevity (tested in code in the same MR, shown by a **revert check**). |
| **Content type** | Picture, video, text or runnable command. |
| **Demoable**, **Demo This** | A bucket with reproduce commands; Demo This runs them and opens the result. |
| **Yes-click** | A person looking at proof and saying yes. On a bucket, the answer to the plan's Judge the proof decision; the Complete click completes. No item-level accept. |
| **Bucket status** | Backlog, In progress, Completed, plus Paused and Abandoned as stamps. "Cooking" and "Awaiting orders" are session activity, not status. |
| **Sub-agent** | A Kiro Crew session a session starts for one task (`spawn_run`). |
| **Helper machine** | A teammate's (or service login's) machine that takes an offered agent plan item and runs it. |

### Where things are

| Term | Meaning |
|---|---|
| **Home**, **Ad-Hoc** | Pages across projects. **Mobile Mode** too (a plugin a person installs). |
| **Project**, **team**, **scope** | A team is a project document; a project is a team or Personal as the page shows it; a scope is the project's key in code and URLs (`doc-center`, `personal`). |
| Project pages | Right Now, Work, Inbox, Backlog, Completed, Stats, custom pages, Setup; a bucket's Plan, Design, Judge and Context tabs. |
| **Setup** | A left menu: User Settings, then the project's Settings, Work Plan, Sources, Roster, Pages, Plugins, Automations, Skills, Runs, Logs. |

### Plugins

| Term | Meaning |
|---|---|
| **Plugin** | A bundle: a folder with its own `manifest.json` that holds components. Added and removed as a whole. |
| **Component** | One `<type>/<name>` folder of a plugin: one page, one action, one source type, one automation with one schedule. |
| **Instance** | One configured copy of a component of a type with instances (`source-type`, `automation`, `widget`). |
| **Kind** (of plugin) | `ootb` (always on), `community` (a project adds it, or a person installs it), `project` (one project only), `local` (yours). |
| **Id** | `<plugin>-<type>-<name>` (community/project) or `<type>-<name>` (ootb/local). |

### Configuration, automation, release

| Term | Meaning |
|---|---|
| **Project skill** | Plain text a team keeps about how it works, chosen for a session by its triggers. Not a Kiro Crew skill. |
| **Automation** | A job a project runs on a schedule: a component plus instances. |
| **Upgrade** | Installing a newer release. The only word for it ("update" means other things). |
| **Release**, **version bump** | The version is the GMT date in `app/VERSION`, published as `v<version>`, beside the `rolling` beta release. |

## The principles that shape everything

From `principles.md`; each says where DD is flexible, where prescriptive, and why.

- **A person keeps the goal.** Flexible about who does the work; prescriptive that a person looks at
  proof and says yes. Enforced for completion only.
- **Done is a person's word.** Completed is recorded only after a person's Complete click (or the plan's
  final item being ready or done).
- **Human attention is the scarce resource.** Proof is the smallest convincing asset; a page prints no
  helper text.
- **The UI shows forward steps, and chat does the rest.** A page offers only controls that do one thing to
  the item in front of the person. Anything that needs picking among many items, choosing a set, or
  ordering steps belongs in chat with the conductor. Example: merging two buckets is said to a conductor;
  a Merge button was declined (#400), and a Fork button was removed.
- **Text names the signed-in person, never a login.** Enforced by `test_no_hardcoded_logins.py`.
- **The core is small, and everything else is a plugin.** A closed list of kinds in core is a bug
  (`core-stays-small.md`, doc 3).
- **One source of truth.** Every fact has one home; a second copy is allowed only as a true cache
  (`storage-model.md`, doc 2).
- **Nothing lives only in memory.** The app restarts after every merge; anything that would change
  behaviour after a restart is stored.
- **No roll-ups on bucket status.** A status is only what a click or the bucket's session recorded.
- **Looking is free.** A GET writes nothing; every new route states its table-call budget.
- **One mechanism per job.** Search first, extend the one that exists, merge two into one.
- **Proof and review belong to the session.** The evidence a person judges is never written by the
  person judging it.

## What is not built (as `product.md` states it)

Do not describe these as existing:

- **A role lens** (different views of the same work for developer, QE, PM, Squad Coach).
- **Inferred links** ("suggested link, confirm?"). Only suggested buckets exist.
- **A proof bar.** Nothing says what proof a bucket owes; a team cannot write a definition of done.
- **Enforced longevity proof.** Nothing stops an MR without test evidence from being merged.
- **Running reproduce commands unasked.** Only Demo This runs them, in a session the person started.
- **Reports** (delivery funnel, bottleneck map, proof as changelog). Stats draws widgets; no report exists.
- **Live shared team sessions.** A session can be shared and loaded as a copy; it is not live for the team.
- **A reader of the roster's `role` and `expertise`.** They are stored; nothing reads them for routing.

## What it is made of

- A standard-library Python server (`app/server/server.py`, about 6,600 lines, plus `app/server/routes/`
  and `app/server/planner/`), using only the `boto3` that Kiro Crew bundles.
- A Vite + React UI (`app/ui`).
- Everything outside core is a component of a plugin under `app/plugins`.
- The working rules are in `.kiro/steering/`, about 110 files, one per topic, indexed in `product.md`.

## The map of the rest of this analysis

```
            ┌───────────────────────────── 01 host: Kiro Crew runs DD ─────────────────────────────┐
            │  browser page ──► server.py (loopback) ◄── MCP tools ◄── agent sessions (07)          │
            └───────────────────────────────────────────────────────────────────────────────────────┘
   02 storage: DynamoDB (team) + S3 (files) + app home (personal)     03 plugins: everything else is a component
   04 sources ──► board ──► 05 buckets ──► 06 plans ──► 07 sessions/agents ──► 08 proof, Judge, Complete
                                              ▲
                     09 tick, automations, nudges, attention (needs, beats, counts)
   10 pages draw all of it          11 how it ships          12 a real GSS run end to end
```
