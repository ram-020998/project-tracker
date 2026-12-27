# 12. Worked example: how a GSS bucket is executed

Sources, all read 2026-12-27 with read-only GETs against the local DD backend (`http://127.0.0.1:9103`):

- `GET /api/plan-templates?scope=gss`: the GSS project's plan template.
- `GET /api/buckets?scope=gss&fields=...`: the project's 20 buckets.
- `GET /api/bucket-plan?scope=gss&id=0fa6173ac9` (the epic) and `...&id=12c6b64f46` (the branch).
- `GET /api/plugins?project=gss`: which plugins GSS has on.
- `glab` reads of `somasundaram.d/sos-suite` (GitLab project 15332): its `app.json`, README and commits.

Timestamps below are this machine's local time.

## The evidence boundary

The GSS plan hands almost every step to **SOS Suite**, a separate Kiro Crew app by somasundaram.d. The part of
SOS Suite that writes into DD is **not in any code available here**:

- `somasundaram.d/sos-suite` on GitLab stops at **0.15.0** (last commit 2026-12-14, "Add SOS Suite 0.15.0:
  guided tour, Home and header, pipeline commit and push"); its `app.json` and README do not mention DD
  buckets (the README mentions DD only for reading gateway slot state the way DD does, and for finding React
  in the DD install).
- The GSS template was last saved **2026-12-26 09:39 GMT** and both live buckets date from 2026-12-26.
- The "SOS Suite tab" the template refers to is not a plugin GSS has on here (GSS has only `ootb`, plus
  ramaswamy.u's own user install of `mobile-mode`). It may be a **local** plugin on somasundaram.d's machine, which by
  design is invisible to others (doc 3).
- The SOS app installed on this machine (`~/.kiro/crew/apps/sos-dev`, "SOS Dev" 0.30.3) is an older, different
  app (a read-mostly branch cockpit).

So in this document: **what DD does is read from DD's code and steering** (docs 5 to 9); **what SOS Suite does
is inferred** from the plan items' text and the outcomes it wrote. Every write on the two live buckets is
stamped `somasundaram.d`.

## SOS Suite in one paragraph (from its own README and manifest)

"A team workspace for delivering Appian features from idea to shipped": PO and UX rooms shape a feature
(Spec, Story Board, HTML and SAIL mockups); the **Dev room** builds it with per-branch agent chats on
appian-dev branches; the **Verification** room runs workflows over the work; **Automation** holds those
workflows; a **Needs you** tile shows what waits for the person. It has its own MCP servers (`suite`,
`workflows`, `runs`, `jira`) and agents (`suite-master`, `suite-workflow`, `suite-run`, `suite-jira`), and
reads the Kiro Crew gateway's slot state to tell when a branch agent stopped. It runs on macOS and Linux.

## The GSS template

| Field | Value |
|---|---|
| Name | **GSS plan** |
| Id | `default` (`PLANTEMPLATE#default` in `TEAM#gss`) |
| Default | yes |
| Saved by | somasundaram.d, 2026-12-26 09:39 GMT |
| Items | 10 |
| `uses` | `project`: **it replaces the shipped Exemplar plan whole** for every new GSS bucket (doc 6) |

### The ten items, as stored

Every item except the last is a **decision put to the role `owner`** (the bucket's owners: everyone who had a
session on it, its conductor and the people added by hand). Every person item's context ends with the same
sentence: *"Nothing in DD runs this step and the conductor does nothing for it: it is the person's, and SOS
Suite makes it ready when it is their turn."* Each context starts with a shape tag.

| # | Title | Tag | Who | Starts | Options | Context (beyond the shared sentence) |
|---|---|---|---|---|---|---|
| 1 | Say what the work is | `[Always]` | role owner | **ready** | The work is named in the bucket / I will name it | Ready from the start. Give a Jira key, or several, in the chat, or rename the bucket with them. SOS Suite then reads the tickets and shapes this plan by itself: an epic, or two or more tickets, gets Plan and Build; one ticket gets one branch. |
| 2 | Plan the feature | `[Epic]` | role owner | not_ready | The plan is confirmed / Hold the plan | Ready when the work is known. Plan the feature with the planning agent in the Plan step below, then press Confirm this plan there. SOS Suite then finishes this step. **Pressing an answer here does not confirm the plan.** |
| 3 | Confirm the feature is ready to complete | `[Epic]` | role owner | not_ready | Complete it / Send it back | Needs every branch bucket to be Completed. Make it ready when they are. |
| 4 | Start work | `[Branch]` | role owner | not_ready | Start the branch agent / Hold | Ready when the branch's bucket is made. Press Start work in the SOS Suite tab. |
| 5 | Say go to the design | `[Branch]` | role owner | not_ready | Go / Change the design: \<what\> | Needs Start work. Ready when the branch agent has posted its design and stopped. Your answer is sent to the agent. |
| 6 | Is the build complete? | `[Branch]` | role owner | not_ready | The build is complete / More work is needed | Needs Say go to the design. Ready when the agent says the build is finished. |
| 7 | Review the changed objects | `[Branch]` | role owner | not_ready | All objects are fine / Send it back: \<which object and what\> | Needs Is the build complete. Read the changed objects in the Build step of the SOS Suite tab. A send-back goes to the branch agent. |
| 8 | Merge in appian-dev web | `[Branch]` | role owner | not_ready | I merged it in appian-dev web / Send it back: \<what is wrong\> | Needs the review. The person merges in appian-dev web. **The agent never merges and never runs appian-dev merge.** |
| 9 | Confirm the branch is ready to complete | `[Branch]` | role owner | not_ready | Complete it / Send it back | Needs the merge. Make it ready when the merge is confirmed. |
| 10 | Complete the bucket | `[Always]` | agent `conductor`, type `complete` | not_ready | (action) | Needs the step before it (Confirm the feature is ready to complete in an epic, Confirm the branch is ready to complete in a branch). Make it ready when that is done, then complete the bucket. |

### The template's chart (Mermaid, as stored)

```mermaid
flowchart TD
  what["👤 Say what the work is"] --> plan
  what --> make
  plan["👤 Plan the feature (Epic)"] --> waves["Waves are made in SOS Suite (Epic)"]
  waves --> featureReady["👤 Confirm the feature is ready to complete (Epic)"]
  make["👤 Make the branch (One ticket)"] --> start
  start["👤 Start work (Branch)"] --> go["👤 Say go to the design"]
  go -.->|"Change the design"| go
  go --> built["👤 Is the build complete?"]
  built --> review["👤 Review the changed objects"]
  review -.->|"Send it back"| built
  review --> merge["👤 Merge in appian-dev web"]
  merge -.->|"Send it back"| built
  merge --> branchReady["👤 Confirm the branch is ready to complete"]
  featureReady --> complete["🧭 Complete the bucket"]
  branchReady --> complete
  classDef human fill:#b45309,stroke:#78350f,color:#fff
  classDef conductor fill:#0f766e,stroke:#134e4a,color:#fff
  class what,plan,featureReady,make,start,go,built,review,merge,branchReady human
  class complete conductor
```

## How GSS differs from the shipped Exemplar plan

| | Exemplar (shipped) | GSS plan |
|---|---|---|
| Agent items | Gather context, Design (conductor), Build (`dd-worker`), Review, Prove (sub-agents) | **none** |
| Person items | Confirm design, Judge the proof, Confirm ready to complete | 9 owner decisions covering every step |
| Who does the work | DD sub-agents started by the conductor | **SOS Suite's branch agent**, outside DD |
| Who moves the plan | the conductor | **SOS Suite**, writing into DD's plan from the person's machine |
| Proof by asset | Prove and Judge the proof | **none**: no Prove, no Judge item, no longevity |
| Review | a read-only Review sub-agent | a person reviewing changed objects in SOS Suite |
| Merge | Complete merges driving MRs | **a person merges in appian-dev web**; the agent never merges |
| Shapes | one | two, Epic and Branch, chosen after step 1 |

In GSS, **DD is the tracker and the "needs you" layer**; SOS Suite does the work and drives the plan.

## The two shapes

After step 1, SOS Suite **shapes** the plan by dropping the items of the other shape, appending to each dropped
item's context: "Dropped: SOS Suite shaped this plan for GAMS-13131. This step is not part of it." (in a branch
bucket: "This bucket is one branch").

```
Epic bucket (an epic, or 2+ tickets)              Branch bucket (one branch / one ticket)
1  Say what the work is        [Always] 👤        1  (dropped)
2  Plan the feature            [Epic]   👤        4  Start work                 👤
+  Make wave N                 (added)  👤        5  Say go to the design       👤 ⟲ Change the design
+  Branch X in its own bucket  (added) → child ─► 6  Is the build complete?     👤 ⟲ More work
3  Confirm the feature is ready [Epic]  👤        7  Review the changed objects 👤 ⟲ Send it back → 6
10 Complete the bucket         🧭                 8  Merge in appian-dev web    👤 ⟲ Send it back → 6
                                                  9  Confirm the branch is ready 👤
                                                  10 Complete the bucket        🧭
```

Two kinds of item are **added at run time** by SOS Suite, not in the template:

- **Make wave N**: an owner decision per planned wave.
- **Branch X in its own bucket**: an item with `who: {kind: bucket, ref: <branch bucket id>}`, which makes
  the branch bucket the epic's **child** (doc 6, bucket groups).

## The live run: GAMS-13131 (2026-12-26)

The GSS project has 20 buckets; 17 are Abandoned (earlier trials of the same feature, all conducted by
somasundaram.d), one is Paused (`7ed0838352`, "GAMS-13146: Fix notice after changes requested", conducted by
ramaswamy.u, 19 plan items, verb "Blocked"), and two are In progress: the pair below.

### The epic bucket `0fa6173ac9`

"GAMS-13131 GSS 3.5: Vendor Notices - Send to Vendor Management". Member: the Jira epic GAMS-13131
(`https://appian-eng.atlassian.net/browse/GAMS-13131`). Conductor: somasundaram.d since 15:25. Child:
`12c6b64f46` via item `681de403`. Context: empty.

| Time | Item (id) | What happened |
|---|---|---|
| 15:25 | bucket made | the 10 template items copied (all `created_by` somasundaram.d) |
| 15:25 | 4 to 9 (`ee139489`, `315dfaa6`, `e798de75`, `1305b06c`, `f95c9e6b`, `e50e7cd7`) | dropped: "SOS Suite shaped this plan for GAMS-13131" |
| 15:26 | rundown | "Epic read from Jira; waiting for the feature plan to be made in the SOS Suite Plan step." (verb Planning, progress 3) |
| 15:27 | 1. Say what the work is (`471ee9f4`) | done: "GAMS-13131: 9 tickets of work. Plan and Build." |
| 15:33 | 2. Plan the feature (`8eb9fa06`) | done: "The plan is confirmed: 1 branch in 1 wave." |
| 15:33 | + Make wave 1 (`7205852c`) | added: "Branch A. The wave is made, but the branch agent is not started. Press Start work on the branch in the Build step of the SOS Suite tab. SOS Suite finishes this step when every branch of the wave has its agent, and makes the next wave's step ready." |
| 15:34 | + Branch A in its own bucket (`7393727a`) | added, who = bucket `12c6b64f46`; later dropped: "SOS Suite names the branch bucket here when its work is started." |
| 16:14 | + Branch A in its own bucket (`681de403`) | added again, **in_progress**: "Branch A (Confirm before send and View Notice) of wave 1 has its own bucket. Tickets: GAMS-13151." The branch is now the epic's child |
| 16:14 | Make wave 1 | done: "Wave 1 is made and started: branches A." |
| now | 3. Confirm the feature is ready to complete (`f7a001a3`) | not_ready, waiting for every branch bucket to be Completed |
| now | 10. Complete the bucket (`4921540f`) | not_ready |

`plan_stalled` is empty: the in-progress bucket item counts as moving.

### The branch bucket `12c6b64f46`

"GAMS-13131 A Confirm before send and View Notice" (ticket GAMS-13151). Parent: `0fa6173ac9` via item
`681de403`. Conductor: somasundaram.d. **Members: none. Rundown: none. Context: empty.**

| Time | Item | Outcome recorded (`done_by` somasundaram.d) |
|---|---|---|
| 15:34 | bucket made | 10 template items; 1 to 3 dropped ("This bucket is one branch") |
| 16:14 | 4. Start work | "The branch agent was started." |
| 19:01 | 5. Say go to the design | "Go confirm dialog only" |
| 20:11 | 6. Is the build complete? | "The build is complete." Its context had been rewritten on the way: "The review sent back 1 of 1 objects: AS_GSS_FM_sendNotice. The agent is fixing them. Answer when it has stopped." |
| 20:36 | 7. Review the changed objects | "All objects are fine: 1 looked at." (context: "You reopened the review. Look at the changed objects again, and say Fine or enter comments.") |
| 21:14 | 8. Merge in appian-dev web | "Merged: all 1 changed objects are on eng-test-fed-aq-dev2. Found by itself." |
| 21:14 | 9. Confirm the branch is ready to complete | made **ready**; its answer verb is `options`, so DD shows it as a need with two buttons |
| next | 10. Complete the bucket | not_ready |

**SOS Suite writes outcomes through DD's plan routes.** Several outcomes ("1 looked at", "Found by itself")
are not among the item's options, and every write carries somasundaram.d's login, so they come from his
machine's DD backend (most likely `plan_answer` with text, or `plan_update` with `outcome` and `state`).

## Each step: what the person does, what SOS Suite does, what DD does

DD's part is the same for every person step, so it is stated once here:

- **Need:** a `ready` owner decision is a **need** for each of the bucket's owners (doc 9): a count circle on
  the bucket, the Work tab and the project; a decision card on the Plan tab with the options and a Custom
  response box; a row in Home's "Needs your attention"; a Mobile Mode card.
- **Answer:** pressing an option (or Custom response) calls `plan_answer`: the item becomes `done` with the
  answer as outcome; the first answer wins (409 for a second); the conductor is woken with
  `decision-answered`. In GSS the item's context tells the conductor to do nothing about it.
- **Guards** (doc 6): every person item has two options, so "a person's item must be a decision" holds; SOS
  Suite readies the next item before finishing the current one, so "never stalled" holds (only one item is
  `ready` at a time in the branch bucket).

### 1. Say what the work is `[Always]`

- **Person:** gives one or more Jira keys in the chat, or renames the bucket with them.
- **SOS Suite:** reads the tickets, picks the shape (epic or 2+ tickets: Plan and Build; one ticket: one
  branch), drops the other shape's items, writes the outcome ("9 tickets of work. Plan and Build.").
- **DD:** the only item that starts `ready`, so the new plan is not stalled.

### 2. Plan the feature `[Epic]`

- **Person:** plans with SOS Suite's planning agent in its Plan step, then presses **Confirm this plan**
  there.
- **SOS Suite:** writes the outcome ("1 branch in 1 wave") and adds a **Make wave N** item per wave.
- **DD:** "Pressing an answer here does not confirm the plan." An answer pressed in DD records `done` in DD
  and tells SOS Suite nothing.

### + Make wave N (added)

- **Person:** presses **Start work** on each branch of the wave in SOS Suite's Build step.
- **SOS Suite:** creates one DD **branch bucket** per branch (same template, shaped as a branch), and adds a
  "Branch X in its own bucket" item naming it; finishes the wave item once every branch has its agent and
  readies the next wave's item.
- **DD:** the bucket item is a **bucket group** (doc 6). While it is `in_progress` the branch is the epic's
  child: drawn under it with an **Automated** chip on Work and Right Now; the epic's conductor gets
  `child-moved` when the child's rundown, status or plan counts change. **Nothing rolls up**: the epic's item
  is done only when the child is Completed, and the epic's conductor never completes the child.

### 4. Start work `[Branch]`

- **Person:** presses Start work in the SOS Suite tab.
- **SOS Suite:** starts its **branch agent** in an appian-dev branch. This is **not** a DD sub-agent: no
  `dd-worker`, no `spawn_run`, no DD credits ledger entry for it.

### 5. Say go to the design `[Branch]`

- **Person:** reads the design the agent posted; answers **Go** or **Change the design: \<what\>**.
- **SOS Suite:** readies this when the agent posted its design and stopped; sends the answer to the agent.
  "Change the design" loops back to this step.

### 6. Is the build complete? `[Branch]`

- **Person:** answers **The build is complete** or **More work is needed**.
- **SOS Suite:** readies this when the agent says it is finished. A send-back from review or merge rewrites
  this item's context (what was sent back) and returns the work here.

### 7. Review the changed objects `[Branch]`

- **Person:** reads each changed Appian object in SOS Suite's Build step; answers **All objects are fine** or
  **Send it back: \<which object and what\>**.
- **SOS Suite:** sends a send-back to the branch agent. In this run `AS_GSS_FM_sendNotice` was sent back once
  and the review was reopened.
- **DD:** this person review replaces Exemplar's Review sub-agent; nothing is written to the bucket's Review
  section.

### 8. Merge in appian-dev web `[Branch]`

- **Person:** merges in appian-dev web; answers **I merged it in appian-dev web** or **Send it back: \<what
  is wrong\>**. The agent never merges.
- **SOS Suite:** detected the merge itself and checked every changed object is on `eng-test-fed-aq-dev2`
  ("Found by itself").

### 9. Confirm the branch is ready to complete `[Branch]`

- **Person:** answers **Complete it** or **Send it back**. This is where the run stands.
- **DD:** an ordinary decision. Answering it in DD is the intended path here, because the next step is the
  conductor's.

### 3. Confirm the feature is ready to complete `[Epic]`

- **Person:** answers once every branch bucket is Completed.
- **SOS Suite:** readies it at that point.

### 10. Complete the bucket `[Always]`, conductor

- **Conductor:** readies it once step 9 (branch) or step 3 (epic) is done, then completes the bucket.
- **DD:** the Complete flow of doc 8: read live state, close each **driving** member with its source's
  completion steps, confirm each, call `bucket_complete`. When the branch is Completed, the epic's conductor
  is told (`child-moved`) and marks its "Branch A" item done; the epic then waits on step 3.

## How DD's own machinery behaves in a GSS bucket

- **The conductor still exists.** Each bucket has `conducted_by` somasundaram.d. If his conductor session is
  open, it is woken by `decision-answered`, the `activity` message and the hourly bump, and runs the full
  `conduct-bucket` pass, whose instructions say "keep the whole expected flow in the plan" and allow
  rewriting `not_ready` items. **Only the prose in each GSS item's context keeps it from interfering**; no code
  stops it.
- **There is no evidence a conductor session ran on the branch bucket**: no rundown, no context, and a child
  bucket opens no session by itself (doc 7). The epic has one rundown entry (15:26).
- **The stall guard, answer rules and needs** all work as designed, because SOS Suite writes through the same
  plan routes.
- **Bucket groups** give the epic-to-branch tree and the `child-moved` / `parent-moved` messages for free.

## Gaps and risks

1. **DD and SOS Suite can drift.** For steps 2 and 4 to 8 a DD answer records `done` in DD but tells SOS Suite
   nothing ("Pressing an answer here does not confirm the plan"). The DD decision card for those steps is a
   notification the person should not answer in DD. DD has no way to mark an item "answered elsewhere".
2. **No proof by asset.** GSS buckets never get Prove, Judge or longevity proof; the Judge tab stays empty;
   `has_proof` stays false; the `proof-funnel` and `mr-proof-gap` widgets count nothing for GSS. This skips
   the move `product.md` calls the reason DD exists. (SOS Suite's own Verification room may cover some of
   this outside DD.)
3. **The branch bucket has no member.** GAMS-13151 is named only in the parent item's context. Complete closes
   **driving members**, so with none it has no Jira ticket to transition; the Jira step would be skipped unless
   SOS Suite or the conductor adds the ticket as a member first. Right Now shows "No rundown yet".
4. **The last step needs a conductor session.** A ready "Complete the bucket" item with no open conductor
   session is flagged `no-conductor-session` and is not the person's need (doc 6), so it can sit unnoticed.
   Someone has to open the bucket's chat or press **Complete** (which opens the session and finishes the item).
5. **Merge is outside DD.** Complete's driving-member procedures (merge the MR) do not apply; the merge is a
   person's step in appian-dev web.
6. **Reproducibility.** Anyone else on GSS using this template without that SOS Suite build gets a plan in
   which every step waits forever on "SOS Suite makes it ready". The SOS Suite side is not on GitLab.
7. **Trial debris.** 17 Abandoned buckets for the same feature sit in GSS's Completed page (Abandoned group).

## What would close the evidence gap

- The SOS Suite build that writes to DD (a branch or a local install on somasundaram.d's machine), to read how
  it calls DD (which routes, which login, how it detects "the agent has stopped" and "merged").
- Whether the "SOS Suite tab" is a local DD plugin on his machine.
