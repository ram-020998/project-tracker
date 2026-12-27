# 07. Sessions and agents

Sources: `.kiro/steering/session-gateway.md`, `actionable-sessions.md`, `agent-plugins.md`,
`bucket-sessions.md`, `adhoc-sessions.md`, `buckets.md` (Rundown, plan, context and conductor; the Reason
table; the bump), `bucket-automation.md`; the plugins' own steering
`app/plugins/ootb/plan-assignee/agent/steering/agent-items.md` and
`app/plugins/ootb/agent/bucket-conductor/steering/conductor-pass.md`; instruction folders
`app/plugins/ootb/agent/bucket-conductor/instructions/` (`conduct.md`, `conduct-refresh.md`,
`conduct-bucket.md`) and `app/plugins/ootb/agent/worker/instructions/` (`decision-desk.md`,
`do-the-work.md`, `investigate-error.md`, `just-ask.md`, `search-find.md`, `update-blocked.md`,
`work-plan-item.md`).

## The one-sentence version

DD talks to Kiro Crew through one gateway module, one session opener and one send path; every button runs
one instructions file with a context-only seed; a bucket's first session is always its conductor, which
has no write tools, reads live state, keeps the plan whole, asks people only through plan decisions, and
runs every piece of real work as a sub-agent of a plan item in its own session (or on a consenting helper
machine), with metered credits logged per person.

## 1. One module talks to Kiro Crew

### The gateway client (`app/server/planner/gateway.py`)

- **The only code** that builds a gateway URL, reads the internal secret or calls `urlopen` for it.
- `gateway.request(method, path, body=None, *, timeout, stream)` returns a `Response(status, json, text,
  content_type, raw)` and **never raises**; `status 0` means unreachable. `stream=True` is for `/api/chat`,
  which streams a whole agent turn.
- **Slot operations** (a slot is a Kiro Crew session): `create_slot`, `read_slot`, `slot_state`,
  `list_slots`, `apply_labels`, `apply_project`, `apply_folder`, `close_slot` (404 counts as closed),
  `rename_slot`, `reload_slot`, `reopen_slot`, `set_agent`. They address the **key** the create call
  returned, never the title. A slot made a moment ago answers 404 until loaded, so mutators retry.
- **A reopen never makes a session.** The gateway's `/resume` of a key with no saved conversation opens an
  empty session under it, and its answer cannot tell the difference (issue #360). So `reopen_slot` reads
  state first, resumes, then counts messages from the reopened slot; an empty one is closed again and
  refused.
- **Hermetic backends** (any backend with its own app home: an e2e run, a test server, or
  `DECISION_DESK_STORE=off`) answer every gateway call with status 0, so tests never create stray chats on
  the person's real gateway. `DECISION_DESK_GATEWAY=on|off` overrides.

### Where a session opens (`server.spawn_session`)

The only place DD creates a session:

1. `gateway.spawn(slot_name, seed, placement, on_created=...)` creates the slot.
2. The token `<this-session-key>` in the seed is replaced with the real key (the only moment it is known).
3. `on_created` records the session in the local list (`adhoc_sessions.record`).
4. On a background thread, before the first turn, `place_session` pins the working directory, files the
   session into a sidebar folder and applies labels.
5. `send_seed` sends the seed turn (`SEED_ATTEMPTS` tries). A refused seed is kept with the row and re-sent
   by the `resend_refused_seeds` tick for up to `RESEND_WINDOW_S` (10 minutes).

| Session | Starts in | Filed under | Opened by |
|---|---|---|---|
| For a collected item (Inbox Start Session, a parent pipeline's per-child sessions, auto-spawn) | the `dir` of the item's source, else its project's clone | the folder named for the source's project | `server.spawn_item` (also marks the item started and linked) |
| DD's own (error row, a bucket's Start, + New work, Organize, Ad-Hoc +) | the decision-desk checkout | folder `decision-desk`, label `decision desk` | `server.spawn_desk_session` |
| Project work (New work, lucky, a bucket's Start) | the project's single repo clone; with several repos the seed tells the session to choose and `set_project` | as above | `spawn_desk_session(..., repo_scope=scope)` |

Folders are looked up by name and never created.

### One send path (`planner/session_send.py`, `send`)

Every message DD puts into a session (button instructions, Summarize, Organize, Reopen, text typed into a
closed session's chat, a Mobile Mode card) goes through `send(key, message, meta, no_session, compact,
queue)`:

| State | What `send` does |
|---|---|
| open | **steers**: a running turn reads the message mid-work; an idle session starts a turn |
| archived (404) | resumes it, then steers; a session that cannot be resumed is refused with nothing sent |
| `queue=True` | queued behind the current turn instead of steered |

A send to an unknown key would make the gateway open a new session; `send` never does that.

## 2. One button, one instructions file

- **Each session-opening button kind runs exactly one instructions file**, owned by the plugin that owns the
  button. A plugin binds kinds when it loads (`ctx.buckets.bind_instruction("<kind>", "<file>")`, or an
  action's `spec.does.instruction.file`, or a source type's `spec.kinds.<kind>.work`, bound as
  `work-this:<type key>:<kind>`).
- **The seed carries context only**: what the app read at the click (`_clicked_line`, `_recorded_line`),
  the bucket's name, id, scope, members, rundown, the backend line. Instructions are edited as documents; a
  seed that held instructions would drift from its file.
- **Instructions are skills only the app triggers.** The seed names the file by absolute path. No
  `SKILL.md`, no front matter, no `app.json` entry; the file lives in its plugin's `instructions/` folder.
- **A button never refuses because of status**: the page may be stale; the session works out what the
  person meant. Conformance runs every action in every status and fails one that refuses because of it.
- **Conformance on files:** a bound file must exist and start with a `#` heading; the first paragraph starts
  `Opened ` (reference files: `Reference, `); no file says "the user"; no unbound file except reference
  files (`decision-desk`, `home-approaches`, `page-new`, `perform-*`, page chat files).
- **Placeholders** such as `{{CONDUCT_BUCKET_PATH}}` and `{{AGENTS}}` are filled per project
  (`planner/instructions.PLACEHOLDERS`).

## 3. Which agent a session runs as

`host/agents.agent_for(context, requested)` picks the agent when a slot is created: the default unless a
non-default agent's `applies(context)` is true. A community or project plugin's agent is offered only in a
project that enabled its plugin.

| Agent | Used for | Tools and notes |
|---|---|---|
| `dd-worker` (default) | sub-agents for plan items, the Prove/Review/Demo This sub-agents, an item's own session with no bucket, automation runs with no bucket | full tools incl. `fs_write`, `code`, bash; the hook dispatcher; the `decision-desk` and `do-the-work` references |
| `dd-bucket-conductor` | **a bucket's core session**, for the person the row names as conductor (`server.CONDUCTOR_AGENT`) | **no `fs_write`, no `code`** (`spec.withholds`); `execute_bash` for reads and "a job of one or two commands"; `conduct`, `conduct-refresh`, `conduct-bucket` |
| `dd-teammate` | a person's session on a bucket someone else conducts (`server.TEAMMATE_AGENT`) | the conductor's tools; relays to the conductor, appends to the context, merges shared documents, leaves sub-agents to the conductor |
| `dd-adhoc` | Just Ask, an error row's AI button, a blocked upgrade, a blank Ad-Hoc session, a new project | |
| `dd-customizer` | the permanent page chats | |
| `dd-conductor` | only when an opener names it | dashboard `session_create`, `session_read_message`, `session_status` allowed; `session_send` and `session_close` ask the person |
| `decision-desk` | deprecated; never chosen | kept so old sessions resume |
| `dd-appian-dev`, `dd-jarvis-intel`, `dd-a11y-expert`, `dd-tea` | plugin agents for plan items | only where the plugin is on |

**A bucket's core session is always its conductor**, whichever page or job made it.
`server.open_core_session` is the one place that names the agent (`ctx.sessions.open_core` for plugins), and
`test_core_session_paths.py` fails on any other path.

| Path | Opened by | First message |
|---|---|---|
| Start working (Backlog bucket), Reopen / Demo this with no session | `bucket_spawn` | `work-bucket`, or the action's file |
| Start working, a picked-up hand-off, Conduct, Take over | `bucket_conduct` | `conduct` |
| First message typed in a bucket's empty chat | `bucket_first_message` | `conduct` (or `teammate`) plus the message |
| + New work, I'm feeling lucky | `_new_bucket_with_session` | `start-new-work`, `feeling-lucky` |
| Open bucket | `ctx.buckets.new_work` | `open-bucket` |
| Inbox Start session | `bucket_from_item` | the item's `work-*` file under a core-session preamble |
| auto-spawn | `bucket_from_item` with `unassigned` | the same, plus "nobody is watching" |
| Chat tags | `ctx.sessions.open_core` | `chat-tag`, `chat-question` |
| Drag-to-group, `bucket-save`, a child bucket | none | |

- **Opening a bucket starts nothing.** An empty bucket chat shows a header and a message box (`StartBox`).
  The first message claims the conductor with a compare-and-swap, then opens the session as
  `dd-bucket-conductor` (row names you, or nobody and you won) or `dd-teammate`. A first message that loses
  the claim never runs the conductor agent.
- **Tie in:** Take over on a bucket where you already have an open linked session switches that session's
  agent to the conductor (`gateway.set_agent`, history kept) instead of opening another.
- **The agent follows the row.** After a take-over or hand-off, the sessions tick (`_reconcile_conductors`)
  switches each idle session's agent to match `conducted_by`. The old conductor gets one `took-over`
  message: finish running sub-agents, apply their updates, you are now a teammate.
- Every core session's first message carries `instructions.duty_line()`: keep the rundown and plan true by
  running the whole `conduct-bucket` pass at the start, whenever something could affect the bucket, and
  before every turn ends.

## 4. The conductor's pass

`conduct-bucket.md` is the one file that holds the whole pass. Replan sends it; the standing duty and every
wake name it.

- **It runs in full every time something could affect the bucket**: a chat turn that changes scope, answers
  or redirects a decision, or reports new facts; a plan item completing; a stall bump; any wake; a sub-agent
  finishing; a monitor result; an MR opening or merging; a person answering.
- **Replan is the baseline of every wake.** `conduct-refresh.md` says each Reason starts with it, then does
  only its own part.
- **Step 2, read the live state, comes first** on every wake and button: a tool call for every member and
  link (MR state, draft, merge status, head and main pipeline, unresolved threads; Jira status and recent
  comments; issue state and notes; pipeline result and failing job; release or tag; latest chat or email
  messages), one result line per member (state and when read), before any write. A failed read is `unread`
  and never assumed. Buttons with their own file (Complete, Abandon, Prove, Review, Reopen, Start, Add item)
  open with a "Step 0" that runs only this step.
- **The plan holds the whole expected flow**, not just the next step: the agent work, each decision a person
  will make, the merge and follow-ups, Complete last; only the next item(s) `ready`. Every Replan may
  rewrite the `not_ready` tail; `done` items stay. Instructions ask for this; no code enforces the shape.
- **Ask a person one way: a ready decision on the plan.** No `[OPTIONS: ...]` line for a go, a merge, a scope
  or a next step; that line only answers a direct question in chat.
- **The rundown step** writes text, verb and progress in one `rundown_set`.
- **What the conductor does not do:** no file or code writes; only reads and one-or-two-command jobs (start a
  dev harness, deploy to a dev site). Everything else is a plan item for a person, a role, an agent or
  another bucket.
- **The narrow pass:** only for Reason `activity` when every detail is covered by reading just the members
  and items it names, the pass is `plan_read` plus that read. A decision (2026-12-22) for Dan to confirm.

### Wakes: the Reason table

The app prompts the conductor with `conduct-refresh` (`server.conductor_refresh`) naming a **Reason**:

| Reason | When | Delivery |
|---|---|---|
| `decision-answered`, `item-finished`, `item-noted`, `item-requested` | a person acted on the plan | **steered at once**, even into a running turn and past an options wait; a closed session is reopened; only an approval or question holds it |
| `parent-moved` | the parent changed the item naming this bucket | the same |
| `activity` | one message about what happened (below) | steered when free; state details only when the conductor is not working |
| `agent-ready` | the tick claimed ready agent items | steered, carrying the briefs; never reopens a closed session; claims given back if the send fails |
| `agent-finished`, `agent-failed` | a sub-agent wrote its outcome, or ran out of tries | queued; not into a session waiting on the person; not reopened |
| `child-moved` | a child bucket changed | queued, at most once per `quiet_s` |
| `compaction` | Compact or `session_compact` on the conductor's session | queued behind `/compact` |
| `summarize` | Summarize clicked on the bucket's chat rail | one steer: answer, append a dated context note, bring the fields true |
| `took-over` | someone took the bucket over | once per take-over |

**The `activity` message** (`planner/nudges.py`, `tell_conductors`) is the app's one message about what
happened. Its details:

- `changes`: unseen change-log entries (a teammate's replan, an answer, a context edit, a link added, a link
  that moved at its source: "At the source, link mr:g/p!7: merged.");
- `stale`: a member the board credited finished after the rundown or context was written (within
  `member_facts.RECENT_S`, 3 days);
- `done-in-world`: an `in_progress` item with no outcome whose every named member finished;
- `ready`: a ready item for no person that nothing runs for `READY_IDLE_S`;
- `still`: **the bump**.

At most `ACTIVITY_PER_HOUR` (6) per bucket, never within `ACTIVITY_EVERY_S` (5 minutes) of the last; only
on the conductor's own machine; a quiet bucket gets none.

**The bump** (`still`): when a bucket has not moved for `reignite.BUMP_AFTER_S` (1 hour), code presses
Replan for its conductor, with the same words as a person's press (`server.replan_line`), no model.

- "No change" is `reignite.last_moved`: the row's `updated`, status time, context time, conductor session
  start, last rundown, any plan item's `updated_at`. An MR, pipeline or chat turn alone is not a change.
- Not bumped: Paused, a status the app does not run (Backlog, Completed, Abandoned), a session the person
  does not hold, stopped on an approval or question, or working (a long sub-agent run is not interrupted).
- **Never twice in a row:** after a bump, the first idle tick past `BUMP_SETTLE_S` (120 s) records what the
  bump's own turn left (`nudges.SETTLED`); the next bump waits until the bucket moves past that and then
  stands still for another hour. No daily count.
- The memory (`TOLD`, `SETTLED`) is on disk in `data/scheduler-memory.json`. This fixed the bug of
  2026-12-11, where an in-memory guard was forgotten on every restart.

**Human input reaches the conductor at once** (`_wake_conductor`): steered, ignoring an options wait,
reopening a closed session. The app's own reasons keep the gentler rules (queued, no wake of a waiting or
closed session).

## 5. Agent plan items: how the real work is done

An item whose who is `{agent, <agent>}` is done by **a sub-agent the conductor runs with `spawn_run` in its
own session**. On the conductor's machine **no separate chat opens** for a plan item.

- **Run now:** the conductor calls `plan_do_ready(scope, id)` (`POST /api/plan-do-ready`). In plan order and
  one write under the bucket-save lock, it claims every ready agent item its kind's `claim` hook takes:
  `in_progress`, `started_at`, `attempts`, and the **conductor's own session key** on the item. It answers
  one brief per item (the item, its context, the rundown, the rest of the plan, the bucket's context, the
  `work-plan-item` instructions, and the item type's own instructions, such as `perform-bucket-review` for a
  Review). The tool tells the conductor to run all briefs in **one** `spawn_run` (one task each, naming each
  agent) and end its turn.
- **Left ready:** the scheduler tick (`drive_agent_items` and `start_ready_agent_items`) does the same claim
  for items the conductor left ready, only when the gateway lists the conductor's session and it is not
  stopped on an approval or question, and steers one `agent-ready` message with every brief. A failed send
  gives every claim back (no try counted).
- **Outcome:** the sub-agent writes `outcome` with `plan_update` and leaves `state` alone. The tick queues one
  `agent-finished` message; **the conductor confirms** and sets `done`, or sets `ready` again with what is
  missing. No person is notified.
- **Death:** the slot judged is the conductor's. An `in_progress` item is released when its session was never
  recorded (`OPENING_S`), the conductor's session is gone (`DEAD_AFTER_S`, confirmed by a 404), or the
  conductor sat idle for `idle_s` with no outcome. **Never released while the slot is working** (incl. a
  running or queued sub-agent) **or waiting on the person.** After `max_attempts`, the item goes `not_ready`
  and `agent-failed` is sent.
- **No cap:** the app counts no sub-agents; concurrency is Kiro Crew's own `spawn_run` limit.
- **Which agents:** the registered `agent` plugins (not deprecated, not `sub_agent: false`, allowed by the
  project's gate) **and every other agent on the gateway's roster** (`GET /api/agents/installed`, read at
  most once a minute), minus Kiro Crew's own runtime specs. A roster agent has no DD tools, so its brief
  ends with `starter.no_tools_brief` and **the conductor writes its outcome**. A project's own
  `.kiro/agents` (such as solutions-os's `jarvis-intel`) is not usable unless an agent plugin wraps it,
  because the gateway accepts one only under its `subagent_cwd_allowed_roots`.
- **The conductor chooses the agent of each item** from the `{{AGENTS}}` list in `conduct.md` (each agent with
  its plugin's description).
- **Reviews are `dd-worker` items** given the review instructions, not a separate agent.

### Helper machines (`planner/helper.py`)

- The conductor may offer a ready `dd-worker` item with `anywhere: true`. Another machine may take it and
  run it in a visible `dd-worker` session on its own gateway.
- **Three consents:** the conductor offered it (its checklist keeps out items that need the conductor's own
  login or credits); the machine's login turned on **Help with agent items** (user setting
  `help_with_agent_items`, off by default); the project turned on `agent_helpers` and lists that login on its
  roster. A service login on the roster (the kcad autonomous pod, role Agent) counts like a person.
- **The helper's tick** (`routes/plan.drive_helper_items`, every tick) lists offered ready items in the
  projects it may help, skips buckets it conducts and items it declined in the last hour
  (`DECLINE_MEMORY_S`), and checks locally for a clone of the repo and each tool on a `Needs: glab, acli`
  line in the item's context.
- **Claim:** the same compare-and-swap as the conductor's (`starter.claim_for_helper`): `in_progress`, one try
  counted, `claimed_by <login>@<host>`, no session key.
- **Heartbeat:** a lease row per item (TTL 300 s, renewed every 120 s while the session works). The conductor
  judges the item by the lease alone: a lapsed lease after `OPENING_S` fails the item ("its helper <machine>
  went offline") and it is released.
- The conductor holds back its own claim of an offered item for `OFFER_GRACE_S` (90 s), so a helper gets the
  first look. A helper that cannot open its session or lacks a tool declines (`Declined by <machine>: <why>`
  in the context).
- **Limits:** one item at a time per helper; only offered `dd-worker` items; a helper's credits are not
  logged.

### A teammate's own item

When a teammate (not the conductor) runs an item in their own session, the item records their session and
`claimed_by`, and the conductor's row still says whose items are whose.

## 6. Session records and permanent chats

- **Two facts, two homes:** that a person works on a bucket is shared (`workers` on the row); which session
  is theirs is local (`data/adhoc-sessions.json`, `adhoc_sessions.attach`). Nobody else ever gets your key or
  embeds your session.
- **The local record** (`data/adhoc-sessions.json`, newest first, at most `MAX_SESSIONS` 500; rows tied to a
  bucket, a chat, pinned or permanent are protected): `key`, `title`, `kind`, `project`, `scope`, `created`,
  `seed` (first 240 characters), `unsent`, `error`, `bucket`, `chat`, `closed`, `worker`, `helper`,
  `unassigned`.
- **Ad-Hoc is only for sessions with nowhere else to render.** A bucket's session renders in its chat; a
  permanent chat beside its page. The decision is made from the session's own record, never from reading
  buckets or settings.
- **Permanent chats:** every page's "Ask about <page>" chat, the Home chat, the Setup chat, the User Settings
  chat. One per person per project per page (`ctx.chats`), run as `dd-customizer`.
- **Closing:** Archive on Ad-Hoc closes the slot and stamps `closed`; **Reopen** resumes it and then sends
  the reopen instructions. **Completed and Abandoned buckets close your session** on the next tick
  (`planner/bucket_reaper.py`) unless it is still Cooking; Reopen on the bucket brings it back.
- **Compaction:** the Compact session action and the `session_compact` tool; an auto-compact user setting
  compacts quiet permanent chats. After any compaction the conductor is told to `plan_read` first.

## 7. Handing over and sharing

- **Hand off** switches the conductor (doc 5). The receiver's machine opens a new conductor session on its
  next tick (`pick_up_handoffs`) or when they open the bucket; its first message names who handed it over and
  quotes the note, then runs `conduct`. **No transcript is read, exported or sent**: the rundown, plan and
  context are the summary. The giver stays a worker; their session becomes a teammate's.
- **Share / Load / Request** (the Sessions section of the Context tab, `page/work/ui/SessionsSection.tsx`):
  - **Share** exports your session (the gateway's "Export to a file", gzipped JSON of user and assistant
    messages) to S3 `sessions/<scope>/<bucket>/<person>.kcsession.json.gz`, one per person per bucket.
  - **Load** imports a teammate's export as a **new session of your own**; theirs is untouched; nothing is
    sent into the new one.
  - **Request** records `share_requests[login] = now`; the teammate's machine shares on its next tick with no
    prompt (`fulfil_session_share_requests`). Kept up to 7 days (`SHARE_REQUEST_TTL`).
  - Nothing can delete an export; the docs warn transcripts can hold pasted secrets.

## 8. Credits

- **Metered, not estimated.** The gateway puts `meta.turn_stats.credits` on every assistant message of an
  **open** slot. The tick (`log_session_credits`, before the reaper archives Completed buckets' sessions)
  folds them into the project's `session_credits` document, keyed `<login>:<session key>`. Personal's go to
  `data/personal/credits.json`.
- Each server writes only its own person's entries, so everyone sees everyone's share. A teammate's session
  costs their own login's credits.
- It reads a slot only when `last_turn_ts` moved and counts messages newer than the entry's `last_ts`, so a
  compacted session is not counted twice.
- **Sub-agents count:** their credits are not on `turn_stats`, only in the completion message the gateway adds
  (`Usage: 7.18 credits`, or `· 22.7 credits ·` per agent in a batch), so `subagent_credits_of` parses that
  text. Sub-agents run inline send no completion message and are not counted.
- **The page:** each bucket row carries `credits`, `credit_turns`, `credit_people`; `CreditsCoin` shows the
  total coloured aqua at 0, yellow at half the red line, red from the line up (default `credits_red_above`
  1000). Nothing limits spending.
- Clean-ups exist for historic "empty user" entries (upgrade script `20261207-02` and a per-person
  carry-over at start).

## Version note: working hours

In the installed 2026.12.21 build, `planner/work_hours.py` gates `MESSAGE` (messages to conductors,
sub-agent starts) and `OPEN_SESSION` (hand-offs, automations, auto-spawn) to Monday to Friday 07:00 to
20:00 local time; `WRITE` (giving back a dead sub-agent's item, recording an answer) is never gated. On
`main` the module is gone and `bucket-automation.md` says nudges go out at any hour.
