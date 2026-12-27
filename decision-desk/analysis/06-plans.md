# 06. Plans

Sources: `.kiro/steering/buckets.md` (Plan item states, A plan is never stalled, A ready item nobody
runs, Complete the bucket is an ordinary item, A person's item can always be answered), `plan-templates.md`,
`plan-assignee-plugins.md`, `plan-outcome-plugins.md`, `plan-item-plugins.md`, `plan-button-plugins.md`,
`app/plugins/ootb/plan-outcome/decision/steering/decisions.md`,
`app/plugins/ootb/plan-assignee/bucket/steering/bucket-groups.md`; code
`app/server/planner/shipped_plan.json`, `rundown.py`, `runner.py` (by reference).

## The one-sentence version

A plan is a list of items the conductor owns, each naming who acts, its state and its outcome, with
dependencies written in prose rather than stored; on every write the code enforces that an item needs an
outcome to be done, that a plan always has something moving, and that anything put to a person is a
decision with real next-step options; everything else, including when the bucket is complete, is left to
the plan and to a person's answer.

## What a plan is

- The list of what must happen for a bucket's work, stored as `plan` on the bucket row (`PLAN_MAX` 200
  items, dropped ones included).
- The founding rule (`plan-templates.md`): **"the plan decides who does what and when something is done,
  and nothing else in the code does."** A rule the app kept beside the plan would be a second way to decide
  the same thing, and the conductor could not then change the plan freely.
- **A fluid list, not a dependency graph.** No dependency is stored. **An item says in its `context` what it
  waits on**; the order is display only; the conductor keeps `not_ready` items in rough order and changes
  them freely. The plan chart (Mermaid) draws the shape for people and is never checked against the items.
- **Asking a teammate for one bounded thing is adding a ready item that names them**: its title is the goal,
  it is a decision whose options are what the teammate may report, and their choice or words are the
  outcome. DD has no "ask" noun, comment or reply thread; real discussion happens in Jira, GitLab or chat,
  and its result is linked as the outcome.

## The plan item

| Field | Meaning | Limit |
|---|---|---|
| `id` | 8 hex | |
| `title` | the goal | 200 |
| `type` | `task` (default) or a `plan-item` component name: `review`, `prove`, `judge`, `complete`, `demo-this`, `design`, `update-design`; plugins add `run-tea`, `sidekick` | |
| `who` | `{kind, ref}`; `kind` is a `plan-assignee` component | |
| `state` | `not_ready` (default), `ready`, `in_progress`, `done`, `dropped`, `proposed` | |
| `tab` | the one extra bucket tab the item also lives on (`judge`, `design`); only items put to a person list on a tab | |
| `context` | what it needs, waits on, why it exists; **required on every new item** (`rundown.NO_CONTEXT`); the app reads none of it | 2,000 |
| `outcome_kind` | a `plan-outcome` component: `action` (default) or `decision` | |
| `outcome` | the result, or the person's answer | 5,000 |
| `options` | a decision's choices | 10 of 200 |
| `completion_rule` | free text; no code reads it | |
| `anywhere` | offered to helper machines (doc 7) | |
| stamps | `created_by`, `created_at`, `updated_at`, `done_by`, `done_at` | |
| app-owned | `session`, `started_at`, `attempts`, `claimed_by`, `delivery` (for answers) | |

- `plan_update` with `before: <item id>` moves an item without stamping it.
- A dropped item stays in the plan with its reason added to the context.

## States and moves

`rundown.TRANSITIONS` is the one table; any other move is refused with the states the item may take.

| From | May become | Typical move |
|---|---|---|
| `not_ready` | `ready`, `in_progress`, `done`, `dropped` | what it waited on is true; its MR merged before it was readied; no longer applies |
| `ready` | `not_ready`, `in_progress`, `done`, `dropped` | a precondition broke; it was started; a person answered it; no longer applies |
| `in_progress` | `not_ready`, `ready`, `done`, `dropped` | agent-failed reset; a retry; confirmed done with outcome |
| `proposed` | `ready`, `not_ready`, `in_progress`, `done`, `dropped` | a session placed an item a button or message added |
| `done` | `ready` | reopened, **only with a changed `context` in the same update** saying why |
| `dropped` | `ready` | brought back, **only with a changed `context`** |

- **Coming back needs its reason**, so an item never turns back silently. Reopening clears `done_by`,
  `done_at` and `delivery`; the outcome stays until it is done again.
- **`proposed`** ("added by Dana, waiting to be placed") is added by a button or a person
  (`rundown.add_item(..., proposed=True)`), never written by a session, and nothing moves to it. It is open
  (Complete is refused while one exists) and counts as moving, but it is not `ready`, so nothing starts it.
  The presser's session or the conductor places it. The page draws it first, under Proposed.

## The rules the code enforces on every plan write

`rundown.apply` runs every plan route, tool and page action (`plan-add`, `plan-update`, `plan-drop`). A
refused write is undone and answered with a 400 whose error begins `Refused, nothing changed:` and names
the fix.

### 1. An item is not done until it has an outcome

`done` with no outcome is refused. Nothing else decides when an item may be done: no type, no outcome kind.

### 2. A plan is never stalled

- Open items (`not_ready`, `ready`, `in_progress`, `proposed`) must include one that is **moving**: an
  `in_progress` item, a `proposed` one, or a `ready` one someone holds (a person's or role's ready item
  waits on them and rings them; a ready agent item is started on the next tick while the bucket is in
  progress and its conductor's session is open).
- All-`not_ready` open items are **stalled**: nothing runs and nobody is asked, yet the bucket looks alive.
  An empty plan, or one whose items are all done or dropped, is an ended plan, not stalled.
- **A write that turns a moving plan into a stalled one is refused**, naming the two fixes: set the next
  item `ready` first, or add a `ready` item for whoever acts next. So the first item is added `ready`, and
  the moving item is finished after the next is readied.
- **A plan already stalled takes any write**, so it can be repaired in steps.
- **The app's own moves are not refused**, only flagged (a person's answer, a Complete click, a sub-agent
  out of tries, a template applied): a person's click must land.
- The flag `plan_stalled` (a sentence) rides on the bucket read and `plan_read`. The conductor is nudged;
  the Work page draws no warning box, since a plan is often briefly stalled between an answer and the
  conductor readying the next item.
- Paused, Completed and Abandoned buckets are never flagged.

### 3. A person's item can always be answered

- An item put to a person (a kind of who with `attention`: person, role, expression) that is not done or
  dropped must be a **decision with at least two options** (`OPTIONS_MIN`), each a concrete next action in
  the person's voice ("Merge it and start the next merge request", "I will check it locally, then ask you to
  merge").
- The person presses one, or writes their own words with **Custom response**, and the conductor acts on the
  choice without asking again.
- **There is no Finish button for a person.** A bare Finish told the conductor only "Finished by <login>",
  leaving it to guess whether that meant merged, rejected or changes wanted.
- A write that leaves such an item without two distinct options (one option, two differing only in case, or
  an `action`) is refused: `Refused, nothing changed: Plan item <id> is put to a person`. A stored one can
  still be repaired, and `plan-finish`, `plan-take` and `plan-note` still take it.
- The flag `plan_unanswerable` (item id to sentence) rides on the reads. `plan_answers` gives each item one
  answer verb (`options` or `none`) and whether a person may `take` it.

### Flagged, not refused: a ready item nobody runs

- A `ready` item for no person (agent, conductor, bucket) should be picked up in a moment. One that stays
  ready is a stall even with other open items.
- **One function decides who holds a ready item and why nobody does: `planner/runner.py`
  `runner_of(item, bucket, ctx)`** returning `Runner(kind, ok, why_not)`. `kind` is `person`, `sub-agent`,
  `conductor`, `child-bucket`, `helper` or `none`. `why_not` is one of `bucket-paused`, `bucket-closed`,
  `bucket-not-doing`, `bucket-archived`, `bucket-left`, `no-conductor-session`, `conductor-blocked`,
  `tries-used`, `ref-not-run-by-app`, `child-not-held`.
- The stall flag, the write guard, the `ready` detail of the `activity` nudge, the claim that starts agent
  items, the orange beat's "stuck" line and the tick's status gate all ask it; `tests/test_runner.py` checks
  they agree on random buckets.
- An item is **unrun** after `runner.READY_IDLE_S`. Rules per case:
  - Completed, Abandoned, Paused: not flagged; the status says why.
  - Backlog (`bucket-not-doing`): no agent item is started and no reminder sent, but it is flagged so the
    person sees why. **An in-progress bucket runs the automation** (Dan's call, recorded in bucket
    2bac550c79).
  - No open conductor session, or one stopped on an approval or question: named, but not the person's need.
  - An agent ref that is neither a registered agent nor `conductor` (`TEA`, a typo): flagged and nudged.

## Who: the five kinds of assignee (`plan-assignee`)

An item stores `who: {kind, ref}`; `kind` is the component's name. Core asks the registry only: does the
kind exist, does a login name someone on the bucket, does the app start it (`start`), is it this person's
(`why`), does it hand work to another bucket (`nests`), who takes it (`taken_as`).

| Kind | `ref` names | `attention` (can be put to a person) | Started by the app | Notes |
|---|---|---|---|---|
| `person` | a login | yes | no | a write is refused when the ref names no one on the bucket or roster, with suggestions: `'ann' names no one on this bucket: a person's ref is a login. Did you mean ann.lee?` (#443) |
| `role` | a role on the project's roster | yes | no | anyone holding the role answers or takes it; `owner` means the bucket's owners, else anyone; a role nobody holds is the owner's |
| `expression` | a lookup that names a person when read | yes | no | |
| `agent` | `conductor` (runs in the conductor's own session) or a registered agent (`dd-worker` default, `dd-appian-dev`, `dd-tea`, ...) | no | yes (`start`: `max_attempts`, `idle_s`, a `Starter`) | an empty ref means the default agent (doc 7) |
| `bucket` | another bucket's id | no | no | `nests`: makes a bucket group (below) |

- A kind's spec also has `pick` (how a ref is chosen: logins, roles, list, agents, buckets, expression),
  `default_plan`, `taken_as` (a role's item becomes the taker's `person` item on `plan-take`), and `row`
  (how it reads).
- **A read never refuses.** An item whose kind's plugin is gone stays in the plan, is nobody's and is never
  started, and comes back when the plugin does.

## Outcomes: action and decision (`plan-outcome`)

| Outcome | `entry` | Filled in by | When recorded, the conductor is told |
|---|---|---|---|
| `action` (default) | `finish` | an agent's result (`plan_update` with `outcome`) | `agent-finished` (doc 7) |
| `decision` | `choose` | a person's answer to options | `decision-answered` |

### Answering a decision (`plan_answer`, `POST /api/plan-answer`)

- Body: `{scope, id, item, option?, text?, files?}`.
- **What it writes:** `outcome` = the option (matched as written, else ignoring case and spacing), or the
  option plus a blank line plus the person's words (Custom response), or the words alone; `state` = `done`;
  `done_by`, `done_at` (the server's login, never the request's). `who` is left as it was.
- **Who may answer:** whoever the item's kind says (`plan_assignees.why`): a `person` item only that login
  (`not_yours`, 403); a `role` item anyone holding the role on the project; `owner` the bucket's owners.
  Only a `ready` or `in_progress` item.
- **First answer wins:** a compare-and-swap on the fresh row; a second answer gets 409 `already_answered`
  naming who answered and what.
- **The conductor is told once:** the item is stamped `delivery: pending`; `deliver_answer` steers a
  `conduct-refresh` message (Reason `decision-answered`, naming item, answerer and option) into the
  conductor's session at once if the answerer is the conductor and the session is not stopped on an
  approval or question; otherwise the scheduler tick on the conductor's machine delivers it, reopening a
  closed session. Then `delivery: told`.
- **The app maps no option to an act.** The item's context tells the conductor what each option means.
- `GET /api/decisions` (served by the Decisions widget) and `DecisionCard` / `useDecisions` draw them.

## Templates: the plan a new bucket starts with

### The shipped plan, "Exemplar" (`app/server/planner/shipped_plan.json`)

| # | Item | Type | Who | Outcome | Starts | Options |
|---|---|---|---|---|---|---|
| 1 | Gather context | task | agent `conductor` | action | **ready** | |
| 2 | Design | task | agent `conductor` | action | not_ready | (posts each open question as its own ready decision for the owner, on the Design tab) |
| 3 | Confirm design | task | role `owner` | decision | not_ready | Build it as designed / Change the design |
| 4 | Build | task | agent `dd-worker` | action | not_ready | |
| 5 | Review | `review` | agent (type default) | action | not_ready | |
| 6 | Prove | `prove` | agent (type default) | action | not_ready | |
| 7 | Judge the proof | `judge` | role `owner`, tab `judge` | decision | not_ready | Confirm proof / Request changes / Ask for more proof / Show me the demo |
| 8 | Confirm the bucket is ready to complete | task | role `owner` | decision | not_ready | Complete it / Send it back |
| 9 | Complete the bucket | `complete` | agent `conductor` | action | not_ready | |

- **Order, in the contexts and the chart:** Review and Prove run in parallel after Build; Judge waits on
  Prove only; item 8 waits on Judge and Review; Complete waits on item 8.
- **Back-edges** (dotted in the chart, with the decision's words): Confirm design to Design ("Change the
  design"), Judge to Build ("Request changes") and to Prove ("Ask for more proof").
- **Chart marks:** each node starts with 👤 (person or role), 🧭 (conductor) or 🤖 (other agent) and has the
  matching class; `test_plan_templates.py` fails when an edge or mark goes missing.
- **Open questions are formal tracked work**: Design posts one ready decision per question; there is no
  open-questions field.

### A project's own templates

- One row per template, `PLANTEMPLATE#<id>` in the project's partition: `{name, default, items, mermaid,
  updated_at, updated_by}`. Today a project has at most one, written as `default`.
- **A project with its own default template gets nothing from the shipped plan**: the template replaces it
  whole. `plan_use: shipped` in the project document switches back. `plan_templates.uses(scope)` answers
  `project` or `shipped`.
- **People do not edit templates or write Mermaid.** Setup > Work Plan shows the chart and items, a switch
  between shipped and the project's own, and a button that asks the Setup chat (instructions
  `create-plan.md`) to write one through the tool `plan-template-save`.
- A template entry is `{title, type, who, context, tab, outcome_kind, state, completion_rule, options}`.
  Applying a template (`apply_templates`) is an app move, so it is never refused by the stall guard.
- Example: the GSS project's own template (doc 12).

### "Complete the bucket" is an ordinary item

- The app does nothing special with it: it is not added, kept last, guarded or reopened. The conductor
  drops, rewrites, reorders and readies it like any item, `ready` once everything it waits on is done.
- It is never claimed by a `dd-worker`; it runs in the conductor's own session.
- **The Complete click is a plan write**: it finishes the open Complete item (or adds one finished), because
  the person's click is their word and no status holds it. Reopen changes nothing in the plan.
- Closing checks nothing in the plan (`buckets.complete_from`), so the conductor checks first: it adds what
  is missing (a decision or a Prove glossed over) before the Complete item and closes only when nothing is
  missing.

## Buttons on the plan

- **Add item** (on the Work page) lists the `plan-item` types plus a free-text box. A typed item is added
  `proposed`. The free text is stored on the row as an `item_request` (`rundown.add_request`) and sent to the
  presser's own session under Reason `item-requested`; the conductor turns it into an item (instructions
  `place-new-item.md`).
- **`plan-button` components** are pressed through one route, `POST /api/plan-button {scope, id, button,
  text?, item?}`, in one of two modes:
  - `update`: a plan change declared as data (`spec.update.add`), made by the server with **no model**.
  - `chat`: a message to the **presser's own session** on the bucket with their words and the one
    instructions file to follow.
- **Replan** (`plan-button/replan`) sends `conduct-bucket.md`, the conductor's full pass (doc 7). The
  hourly bump sends the same words.

## Bucket groups: parent and child

- **A bucket group is not a record.** It is a plan item whose who is another bucket
  (`{kind: bucket, ref: <id>}`), and the tree is computed from the plans on every read (`planner/groups.py`),
  so it cannot disagree with them.
- **Parent and child:** the bucket that holds the item is the parent; the named bucket is the child. A child
  is **under automation** while the item is live (`ready` or `in_progress`); `not_ready` has not handed the
  work over; `done` or `dropped` has ended it.
- **One parent:** a bucket two buckets name belongs to the one whose live item is oldest. A self-reference
  makes no group; a loop is broken on read (the smallest id has no parent).
- **Reads:** each bucket in `GET /api/buckets` carries `parent {bucket, item}` and `children [{bucket,
  item}]`. The Completed page carries neither.
- **Writes are checked:** a write that names a bucket outside the project, the bucket itself, or a bucket
  above it (a loop) is refused. A done or dropped item is never checked.
- **Nothing rolls up.** A child's status never moves its parent's item. The parent's conductor marks its
  item `done` (with an outcome that links the child) only when the child is **Completed**; a child whose
  rundown says it is finished stays nested. **The parent's conductor never completes or abandons the
  child**; a person clicks Complete on it. The app does not start the child's conductor.
- **The parent is told when a child moves:** the tick compares each child's signature (rundown, status with
  stamps, done and not-dropped plan counts) with what it last saw (kept on disk), and sends one `child-moved`
  message listing every changed child, queued, at most once per `nests.quiet_s`. Adding a child wakes no
  one.
- **The child is told when its parent changes the item that names it:** a `plan-update` or `plan-drop` that
  changes the item's title, state, who, context or drops it sends `parent-moved` to the person's session on
  the child, steered at once (a closed session is reopened). Nothing is sent for a Completed or Abandoned
  child.
- The Work page and Right Now draw children under their parent with an "Automated" chip.
