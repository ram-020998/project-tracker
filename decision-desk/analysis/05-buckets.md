# 05. Buckets

Sources: `.kiro/steering/buckets.md`, `bucket-status-and-proof.md` (State, Personal),
`app/plugins/ootb/page/work/steering/bucket-intake.md`, `bucket-sessions.md` (People, Sessions);
code `app/plugins/ootb/bucket-status/*/manifest.json`, `app/server/planner/buckets.py`, `store.py`,
`rundown.py` (by reference).

## The one-sentence version

A bucket is one row per piece of work holding cached snapshots of items from any source (driving or
reference), one recorded status that only a click or its session sets and nothing derives, and the
conductor's rundown, plan and context; every edit is a compare-and-swap on a fresh read, so many sessions
and teammates can write it at once.

## The rules behind it

- **The bucket owns its status, and items own none.** A status computed from items is one nobody asserted,
  so it cannot be trusted, and a roll-up hides which person or session said it.
- **Only actioned things are stored.** A bucket is a row only once someone made, renamed, added to, removed
  from or worked it. A grouping nobody acted on is a suggestion computed on each read.
- **Every way of making a bucket ends in the same record**, because the Work page and the proof read one
  shape.

## The record

One row, `BUCKET#<id>` in `TEAM#<project>` (Personal: `data/personal/buckets.json`). The id is ten
characters of `0-9a-f`.

| Group | Fields | Limits |
|---|---|---|
| Identity | `id`, `name`, `team_id` (the project; `put_bucket` raises "A bucket needs a project." without one) | name cut at 120 characters |
| Members | `members` (snapshots), `reference` (ids marked reference), `excluded` (auto buckets) | 1000 members |
| Status | `state`, `state_at`, `state_by`; stamps `paused`, `abandoned` | |
| Text | `description` | 2,000 |
| | `proof`, `longevity`, `reproduce` (doc 8), `scratchpad`, `review` | 20,000 each |
| | `design` (with `design_at`, `design_by`) | |
| Conductor's fields | `rundown_log` (rundown, verb, progress history), `plan` (doc 6), `plan_chart` (Mermaid, 10,000), `context` (20,000, with `context_at`, `context_by`) | log 200 entries; plan 200 items |
| People | `conducted_by {login, since}`, `workers` (logins with a session), hand-added people, `left`, a pending `handoff`, `share_requests` | |
| Plugins | `attrs.<component id>` (for example `attrs.page-work.assets`: proof files) | |
| Concurrency | `version` (compare-and-swap counter), `updated` | |
| Requests | `item_requests` (free-text "add an item" requests waiting for the conductor) | |

Rows over 250,000 characters move their plan, design and rundown log into `BPART#` rows
(`planner/bucket_parts.py`); `TeamStore` hides the split from every caller. Members are never split.

## Members

- **A member is a cached snapshot, not the truth.** It keeps title, source, link, subtitle and source
  instance. While the source answers, the page draws the live item and ignores the copy. When the source
  stops answering (merged, closed, gone), the member reads as a tombstone built from the snapshot. The
  collector refreshes snapshots (`buckets.refresh_snapshots`): title, source, link, instance, but not
  `subtitle` (some sources word it for the person looking, so two teammates' collectors would rewrite it
  back and forth), and saves with the old `updated` so the bucket keeps its place.
- **Driving or reference.** The thing a bucket is about must be proven and completed: it **drives**. A work
  item filed for later or a doc that was read is **reference**. Every member drives unless marked; only the
  exception is stored (`reference` on the row, route `bucket-reference`, tool `bucket_mark_member`). Prove
  and Complete name the reference members in their seeds ("reference only, do not prove / complete them"),
  and Complete collates completion steps from driving members only. The Links section draws a reference
  card dimmed. The `decision-desk.md` instructions say: the thing the bucket is about and the MRs opened for
  it drive; a follow-up item or a pasted background link is reference.
- **One item, one member.** The same MR or ticket can be known under two ids (the board's `mr:376`, a
  session's `mr:<project>!376`). Members with the same link are one item: `add_member` adds no twin, and
  when the board's own item arrives its id replaces the twin's. `dedupe_members` collapses stored duplicates
  on every read and save.
- **A link member is its live item.** A member added from a link has the id the link spells out
  (`gl:<project>#12`), not the board's (`wi:<project>#12`). The read matches it to the live item by id,
  else by a normalised link (query and note fragments dropped, trailing slash dropped, `/-/issues/12` read
  as `/-/work_items/12`).
- **A member's `badge`**: one word (up to 40 characters) a session asserts for a link with no source of
  its own (`Merged` green, `Failed` red, else amber). Only the appian-dev capture sets one.
- **One item in two buckets is allowed.** The Work page warns; the warning is derived on every render.
- **No dependencies between buckets.** There is no `depends_on` (a save drops it), no blocking read, no
  marker. A related bucket is a link member, with the reason in the context. Handing work to another bucket
  is a plan item that names it (bucket groups, doc 6).
- **The bucket marker.** An item with the label `desk-bucket:<bucket id>`, or a description line
  `Desk-Bucket: <bucket id>`, is stored as a member of that bucket by the collector
  (`snapshot_marked_bucket_members`), and stays after it merges. A member the person removed stays out. A
  session opened from a bucket stamps its MRs; an ad-hoc one is tied with `glab mr update --label`. A marker
  is never inferred. (The appian-dev plugin adds a `Desk-Bucket: <scope>/<bucket id>` trailer on branches
  and a merge capture.)
- **The glab shim** (`shim/glab`) is DD's wrapper on the PATH that does the stamping; see
  `app/plugins/ootb/connection/glab/README.md`.

## How a bucket is made

| Path | What happens |
|---|---|
| **+ New work** (Work list) | Action `bucket-new-work` with the page's project makes the bucket and opens a session (instructions `start-new-work`) that names it with `bucket-save`. The clicker is on the bucket's people from the first moment. **The click waits only on the local gateway**: `_new_bucket_with_session` makes the session first and `_persist_new_bucket` writes the row behind the answer, retrying for up to `PERSIST_GIVE_UP_S` (180 s). Until it lands, the buckets read lists it from memory (`_PENDING_NEW`). It is also kept on disk (`data/pending-buckets.json`) until stored, so a server that stops loses nothing; an entry is dropped only after 7 days. A session that does not open writes nothing, so no empty "New work" bucket is left. |
| **I'm feeling lucky** (Backlog page) | Same as New work with instructions `feeling-lucky` and an optional topic (up to 4,000 characters). Enabled only when the project has a Backlog bucket or an Inbox item in no bucket. The session reads those, picks the most applicable, renames its bucket, adds the pick's items and works it. It never edits or deletes the Backlog bucket it copied from; it deletes its own empty bucket when there is nothing to pick. |
| **Drag to group** (Inbox) | Dropping one card on another makes a bucket from the two in one write (`bucket-create-from`; named from a shared Jira key, else the first title). Dropping on a card already in a bucket adds to it. Pointer-event based (mouse and touch). Opens no session. |
| **Start session on several ticked Inbox rows** | One bucket for all of them (`bucket-from-item` with `items`) after one seed popup, plus a session. |
| **Organize** (Inbox button) | Sends instructions `organize-inbox` into the project's Inbox chat. That session sorts loose Inbox items into **Backlog** buckets only: it adds, moves, merges and rewrites Backlog buckets; every Inbox item ends in a Backlog bucket; an item that belongs to a started bucket also gets a Backlog bucket "Related: <that bucket>". It never deletes a bucket it did not make and never makes a catch-all. |
| **Chat tags** | A Google Chat message starting with `@Bug`, `@Feature`, `@Idea` or `@Question` opens a Backlog bucket and sometimes a session (`google-chat-source.md`). |
| **Inbox Start session, auto-spawn, automations** | `bucket_from_item` makes a bucket for an item. An automation's bucket names no worker (`unassigned`); the machine that ran it conducts it. |
| **Suggested bucket** | Computed on every read, free, from items that share a Jira key (prefixes `DECISION_DESK_JIRA_PREFIXES`, default `ADCS`) or a GitLab issue reference, once two or more do. Stored only when someone acts on it. Dropped when fewer than two of its items are not already in a stored bucket: a person's placement wins. |
| **Auto bucket** | A bucket with an `auto_key` (id `auto-<key>`); a member a person removes is remembered in `excluded`. Deleting an adopted auto bucket archives it. |
| **Sessions directly (the agent API)** | `bucket-save` (tool `bucket_update`, `update_scratchpad`, `update_review`), `bucket-create-from`, `bucket-reference`, `bucket-complete`, `bucket-delete`; `add-context` (tool `bucket-action-add-context__add_link`) takes a live board id **or** a snapshot `{id, title, source, url, subtitle, badge}` for off-board work (a merged MR, a closed ticket), resolved at once and credited Done when finished; `people` (tool `bucket-action-people__set_people`). The procedure is `app/plugins/ootb/agent/worker/instructions/decision-desk.md`. |

**Nothing on the page deletes a bucket.** `bucket-delete` and the `bucket_delete` tool exist for sessions
cleaning up their own test buckets; only a person on the bucket can delete it (anyone when nobody is on it).

## Status

### The five statuses (each a `bucket-status` component)

| Label | Stored as | Kind | Manifest notes |
|---|---|---|---|
| Backlog | `surfaced` (the default when none recorded) | rest | `core: not-started`, `notifies: false`, order 10 |
| In progress | `in_progress` | phase; the UI never prints it, it shows the conductor's verb and progress | `notifies: true` |
| Completed | `accepted` | rest | |
| Paused | the `paused` stamp | stamp over the real state, which returns on Resume | |
| Abandoned | the `abandoned` stamp | stamp | |

`buckets.effective_state` reads Abandoned, then Paused, else the recorded state. Retired states
(`waiting`, `verified`, `proving`, `completing`, `closing`) read as `in_progress`. "There is no Proving, no
Completing, no Waiting on you, no Verified, no 'Ready for your yes', and no bucket is ever `proven`."

### How status is recorded

- **One writer:** `buckets.record_state(scope, bucket_id, state, by, allowed_from=None)`, a compare-and-swap
  on the row's `version`, up to `_CAS_ATTEMPTS` (6) retries. It refuses `paused`/`abandoned` (stamps have
  their own path), records only from the states in `allowed_from`, leaves `state_at` alone when the state is
  unchanged, and does not touch `updated` (so the list does not reorder).
- **`state_by`:** `desk` for a click or `node-state`, `session` for `bucket-complete`, `upgrade` for a
  migrated row.
- **A save never carries the status.** `clean_bucket` leaves `state*` out and `put_bucket`/`_keep_status`
  put the stored values back, so a rename, a member add or a session joining can neither move nor lose it.
- **Who records what:**

| Status | Recorded by |
|---|---|
| Backlog | the default; a session through `node-state` |
| Paused / Abandoned | the Pause click; the Abandon click of a bucket with no session (with a session, the session puts the stamp on last after closing work); a session's `node-state`. Resume and Reopen take stamps off; a session attaching or recording another status takes Paused off; only recording Backlog (or Reopen) takes Abandoned off |
| In progress | **in code, whenever a session is linked to the bucket** (`server._attach_session` then `_start_bucket`), and by the Prove and Complete clicks; a session through `node-state` |
| Completed | the session through `bucket-complete` (tool `bucket_complete`) or `node-state`, by one rule, `buckets.complete_from`: from any live status **once the plan's final item is ready or done**, never on an Abandoned bucket. On Personal, the Complete click itself |
| Cooking / Awaiting orders | never recorded; read live from the session (doc 9) |

- **No enforced transitions.** The usual order is Backlog, In progress, Completed, but a session can set any
  status from any status except Completed (which needs the plan rule), because real work goes back and
  forth. Reopen takes Completed back to In progress.
- **One label per state everywhere** (`app/ui/src/labels.ts`): Backlog, In progress (only in counts),
  Completed, Paused, Abandoned.
- **`bucket_health`** (`GET /api/bucket-health?scope=`) lists Completed buckets that still hold an open plan
  item, read-only.

### Personal has no proof

Personal buckets are local, take only Backlog, Doing and Completed, refuse Paused and Abandoned, and refuse
`proof-add`, Prove, Demo This and Reopen (`PERSONAL_NO_PROOF`). **The Complete click is the whole of it**:
it records Completed on the local row and sends nothing.

## Rundown, verb, progress, context

Assertions the conductor keeps current. They never move status and are never derived from anything.

- **Rundown:** one sentence, one line, `RUNDOWN_MAX` (200) characters (a longer one is refused, never cut),
  written with `rundown_set(text, verb?, progress?)`. Only an append-only log is stored
  (`rundown_log: [{text, at, by, verb, progress}]`, newest 200); the current rundown is the last entry.
  The same text, verb and progress add no entry. The whole history is in `GET /api/bucket-plan`
  (`rundown_history`).
- **Verb:** one word ending in -ing (`VERB_MAX` 40), drawn as one blue pill; **no code branches on its
  text**.
- **Progress:** 0 to 100, one decimal. A new bucket reads 0 until written (about 1 for a new one, about 99
  when basically done, per the instructions); a Completed bucket always reads 100.
- **Context:** free text, 20,000 characters, for everything an agent or a returning person needs.
  `context-set` replaces it; `context-append` (tool `context_append`) adds one dated line with the login on
  the fresh row inside the compare-and-swap, so appends never lose each other.
- **Description** stays the short statement of what the work is, never its status.

## The conductor (the record side; sessions are doc 7)

- **Who conducts is the row's `conducted_by {login, since}`**, whether or not that person holds a session.
  Holding a session on a bucket does not make you its conductor.
- **An in-progress bucket always has a conductor.** `buckets.claim_conductor` runs inside the same
  compare-and-swap that records In progress (`record_state(claim=)`), names the login when nobody
  conducts, never replaces one. So two starts at once leave one conductor. Every path that makes a bucket
  In progress passes who did it (New work, Start working, a drag, a status a session records, Load, Take
  over, every trigger and automation).
- **Take over** (`bucket-take-over`, tool `bucket_take_over`, "I want to conduct") names the taker at once.
  **Hand off** (`bucket-handoff`, tool `bucket_hand_off`, to someone on the roster) names the receiver in one
  compare-and-swap, adds a dated context line, and records a pending `handoff {to, by, at, note}`. Both are
  row writes with no timing rule. Neither works on a user-specific project.
- Only an explicit let-go (closing the session) clears the line. The tick never clears it for want of a
  session; it fills a missing `since` and logs in-progress buckets nobody conducts.
- **Reads:** `server.conductor_of(scope, row)` answers `conductor`, `conductor_since` and, only to the
  conductor, `conductor_session` (a session key means something only on its owner's gateway).
- **A plan item ready for someone is a notification** for that person, role or bucket owners
  (`buckets.owners_of`: everyone who had a session on it, its conductor, the people added by hand, minus
  those who left; anyone when none are left).

## People on a bucket

- `workers` (shared, on the row) says who works on it; which session is theirs is in their own local
  `data/adhoc-sessions.json`. A person never embeds someone else's session or has their key.
- A bucket's people are derived from its members' `people` (what each source names), the workers, the
  conductor and the hand-added people; **Leave** records the person in `left` (the conductor cannot leave).
- **A session opened for the team names no one:** auto-spawn passes `unassigned`, so the leader's login is
  not added to `workers`, but that machine's person is named conductor.

## Safe concurrent edits

Several sessions and teammates write the same row:

- **Every edit of a stored bucket is a change function applied to a fresh read** (`modify_bucket(bid,
  change)`): the store reads the row, runs `change` on a copy, and writes only if nobody wrote since
  (compare-and-swap on `version`; Personal uses a file lock). A lost race re-reads and re-runs, up to 6
  times. So an edit takes only its own change and keeps every other field written since. A `change` touches
  only the row, reads no table or source, and is never nested. Two edits of the same field are
  last-writer-wins (each is logged).
- `put_bucket` is only for a row nobody stored yet (a new bucket, an adopted suggestion).
- **A whole-row save never takes a plan item or a rundown entry away** (`rundown.keep_stored`): a missing
  plan item is added back at the end, an item both rows hold keeps the one with the later `updated_at`, the
  log is the union. This fixed issue #364, where a stale save emptied a plan.
  `tests/test_bucket_stale_save_keeps_plan.py` and `tests/test_bucket_edits_on_the_fresh_row.py` pin it.
- **The change log** (`planner/change_log.py`, row `CHANGES#<bucket id>`): entries are derived in the
  store's own write step by comparing the stored row with the row about to be written, inside the
  compare-and-swap retry, and appended once the bucket write succeeds (a lost race neither doubles nor drops
  one). Newest 50 kept (`KEEP`), each `{n, at, by, via, on, kind, seen}`. The conductor is told about unseen
  entries (doc 7, `activity`).

## Reading buckets

- `GET /api/buckets?scope=` answers every bucket's whole row plus the board's items (`nodes`), with `user`,
  `completed_total`, `pending`, `errors`. A project with 600 buckets is about 15 MB, mostly plans, so a
  reader asks for `fields=a,b,c` (at most 64 names) and `bucket=<id>` for one row. The Work list asks for
  light fields (`description_head` instead of `description`). Answers carry an `ETag`; an unchanged poll
  gets 304.
- Each row carries `status` (effective), `completed`, `proof_assets`, `has_proof`, `parent`, `children`,
  `members` with live item data (`state`: active, done, dismissed, gone), `credits`, `conductor` fields,
  `plan_stalled`, `plan_unanswerable`, `plan_answers`.
- `GET /api/bucket-plan?scope=&id=` is the plan's own read (`plan_read` tool): rundown and history, plan,
  context, chart, hand-off, item requests and the conductor.
