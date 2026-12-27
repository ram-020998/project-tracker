# 09. Automations and attention

Sources: `.kiro/steering/automation-plugins.md` (incl. The leader lease), `bucket-automation.md`,
`beats.md`, `plugin-context.md` (Notifications), `focus-mode.md`, `mute-button.md` and
`notification-style.md` (referenced); code `app/plugins/ootb/automation/*`,
`app/plugins/community/focus-mode/`, `app/server/planner/work_hours.py` (installed build only).

## The one-sentence version

A 30-second tick on every machine does all unattended work; team work (automations and leader hooks) runs
once on whichever roster member's machine holds a 5-minute lease; code-written nudges catch what the LLM
conductor misses, bundled into one rate-limited message; and everything that asks for a person is one list
of needs (ready plan items plus orange beats) that every badge, count and card reads, quieted per person
and locally with mutes, acknowledgements, monitors or Focus mode.

## 1. The scheduler tick

- One loop, `server._scheduler_loop`, wakes every `SCHED_TICK_SECS` (30 s) on every machine. Every step is a
  `with step(...)` that runs every tick. Steps described in other documents:
  - refresh due source instances (doc 4), auto-spawn (below)
  - plugin scheduler hooks (`runtime.tick`), automations (below)
  - reconcile conductors and agents (`_reconcile_conductors`), claim legacy buckets (doc 7)
  - claim ready agent items and send briefs, release dead ones (`drive_agent_items`)
  - nudges (`tell_conductors`), deliver decision answers (`deliver_decision_answers`)
  - tell parents of moved children, pick up hand-offs, fulfil share requests (docs 6 and 7)
  - helper-machine claims (`drive_helper_items`)
  - log credits, then reap sessions of Completed and Abandoned buckets
  - resend refused seeds
- **Nothing it decides lives only in memory.** What each nudge told, the bump guard, the child buckets
  watched and their unsent changes, what this machine declined, idle marks, compaction attempts: all in
  `data/scheduler-memory.json` (`planner/scheduler_memory.py`). A module keeps a table with
  `scheduler_memory.keep(section, {})`; `load()` fills tables at start; `flush()` writes once at the end of a
  tick when something changed, as a merge so a `dev.sh` server sharing the file does not clobber it.
- **Working hours (version difference):** on `main`, nothing reads the time of day. In the installed
  2026.12.21 build, `planner/work_hours.py` holds `MESSAGE` and `OPEN_SESSION` actions (and `PULL`, unless
  the user setting is off) to Monday to Friday 07:00 to 20:00 local; `WRITE` is never held.

## 2. The leader lease: team work runs once

- With several teammates' machines on one project, `planner/lease.py` lets **one machine lead it**. A project
  has one lease, `leader`. The automations runner and every plugin hook registered `leader=True` (chat tags,
  auto-spawn) run under it. Different people can lead different projects. **Source refreshes still run on
  every machine**, because each keeps its own board.
- **The row:** `TEAM#<project>`, `LEASE#leader`, with `holder` (`<login>@<host>`), `expires_at`, and the
  holder's roster `login`. One conditional put takes it only when missing, expired or already yours, so two
  racing machines agree on one winner.
- **Timing:** asked every tick; the answer is remembered 120 s when held (`RENEW_MEMO_SECS`) and 60 s when
  refused (`REFUSED_MEMO_SECS`), so a machine writes the row about once every two minutes. The lease lasts
  `TTL_SECS` (300 s): one missed renewal loses nothing, and a dead leader's lease expires within about 5
  minutes with no manual failover.
- **Who may lead:** only a member on the roster (`automations.tick` skips a project whose roster lacks the
  signed-in login before taking the lease).
- **Automatic or Manual** (the Leader card at the top of Setup > Automations; row `LEASECFG#leader`):
  - **Automatic** (default): first to ask wins.
  - **Manual**: only the chosen login's machine takes or renews the lease, and it takes over from any other
    holder. With nobody chosen, nobody leads and automations wait. **Make me the leader** takes it at once.
- A crown next to the leader's name in Setup > Roster.

## 3. Automations

- **An automation is code plus instances.** The code is an `automation` component with **one schedule**
  (`spec.schedule`: `{every: day|week, day, hour}` or `{cron: "<expression>"}`), `spec.instructions`,
  `spec.done` (a template for the file that marks a run finished) and an `instance` schema. Work on two
  schedules is two components: the community `tech-debt` plugin's daily `scan` and weekly `digest`, where
  `digest` names `scan` in `spec.needs`. `spec.replaces` lists components it supersedes.
- **The Python:** `ctx.slots.register("automation", ctx.id, AutomationSpec(run, is_done=None))`, and
  `run(job)` usually just returns `job.open_session()`, which opens the session that follows the job's
  instructions (with optional `facts=[...]`).
- **Instances** are the project's data in the `automation_instances` document, keyed by instance id
  (`<component id>.<4 hex>`; a key equal to the component id is its legacy instance):

  ```json
  { "automation-weekly-digest.3fa9": {"automation": "automation-weekly-digest", "name": "Docs",
                                      "schedule": {"day": 2, "hour": 13}, "values": {"findings_repo": "g/f"}},
    "automation-weekly-digest": {"enabled": false, "values": {"findings_repo": "g/other"}} }
  ```

  `enabled: false` turns one off; `schedule` overrides or replaces with `cron`; `values` are checked against
  the `instance` schema; a missing required value makes it `blocked`. Saved through
  `POST /api/automation-save` (add, change or `remove: true`). Read once a minute per project.
- **A run:**
  1. Every tick, the leader works out which instances are due. Daily: once per date after its hour. Weekly:
     from its day and hour for the rest of that ISO week (a machine off on Monday catches up on Tuesday).
     Cron (five fields, local time, `planner/cron_expr.py`): **once for the latest time it fired**, never once
     per missed time; a never-run instance is not caught up beyond a day (`CRON_CATCH_UP`).
  2. A run opens one ordinary session titled `automation <instance id> <period> <project>`. Its first message
     is facts only (`automations.seed_for`): the period, the instance name, each set value, where to write the
     `done` file, the GitLab host, the plugin's files folder, any facts `run` added; it names the instructions
     file and reads no project skills.
  3. **Skipped for a period whose `done` file exists.** A community plugin's instance in a project that has
     not enabled the plugin is left out before the lease is asked.
  4. `reap` closes a run's session once its `done` file exists (not while it cooks). Reaping runs on every
     machine, because it reads the local session list.
  5. A failed run is not stamped and is retried after `RETRY_AFTER` (10 minutes).
- **The runs document** (`automation_runs`): each instance's stamp (date, ISO week or cron minute, so a new
  leader does not repeat a done run), `tried`, and the last `RUNS_KEPT` (100) runs `{job, automation, outcome,
  label, detail, session, at, by}` with `outcome` `opened`, `already` or `failed`. A cron instance's `already`
  writes no row (every 5 minutes it would push everything else out).
- **Setup > Automations** lists the project's instances as collapsed rows, with the Leader card on top.
  **Setup > Runs** shows the runs. `GET /api/scheduled-jobs?project=` feeds both.
- **Shipped automations:**
  - `ootb`: `auto-spawn` (sessions for new items of sources marked `auto_spawn`; at most 3 per instance per
    pass; never twice per item), `chat-tags` (Google Chat `@Bug`, `@Feature`, `@Idea`, `@Question`),
    `architecture-review`, `competitive-analysis`.
  - community: `tech-debt` scan and digest; `automated-triager-worker` (makes a bucket and a session per
    matching work item itself); project `doc-center`'s `pipeline-fixer` `failed-job-fixer`.
- Overlap between instances is the project's to manage; core adds no blocking or dedup rule. Events as a
  trigger are not built.

## 4. Nudges: code watching for what the conductor misses

`bucket-automation.md` opens: "A conductor is an LLM." For some things a bucket needs, the app watches by
code and **nudges** the conductor with a `conduct-refresh` message whose Reason names what to do.

- **One module:** `planner/nudges.py`. `RULES` is the table; `tick` and `fire` are the plumbing;
  `server.py` builds an `Env` (clock, person, held sessions, slots, the Paused check, how to send).
- **Who may be nudged:** the person's In-progress bucket whose session the gateway lists and that is not
  stopped on an approval or question. Paused is never nudged. A rule with `idle` waits for a session that is
  not working.
- **Told memory** (`TOLD`, on disk): `(reason, scope, bucket, *hit key)` to `(times, last time)`. Pruned for
  gone buckets and entries older than 14 days. A rule's `every`, `cap`, `per_hour` and `per_tick` bound how
  often one thing is said. A failed send is retried next tick.
- **Most nudges are details of one `activity` message** (`nudges.DETAILS`): `changes`, `stale`,
  `done-in-world`, `ready`, `still` (the bump). Doc 7 has each. At most 6 an hour, never within 5 minutes.
- **The design rule for adding one:** first ask whether it is one more detail of `activity`. Each new message
  costs the conductor a reread of `conduct-refresh.md` (23.7k characters) and `conduct-bucket.md` (28.9k),
  "which is what costs tokens, not the message."
- **Adding a rule:** one `Rule(...)` entry, a `## Reason:` section in `conduct-refresh.md` (a test checks),
  a row in the Reason table of `buckets.md`, and a test in `tests/test_nudges.py`.

## 5. Beats: what a session is doing

- A **beat** is the pulse on a card, row or chat: **purple, Cooking** (working) or **orange, Awaiting
  orders** (waiting on the person). **A beat is an activity indicator.** What counts as needing the person is
  a **need** (below), not a beat.
- **Nothing about a beat is stored.** It is read live from the gateway's `GET /api/chat/slots` (one call for
  every key, cached 3 s). One function decides it: `beats.compute`.
- **Activity** (`beats.activity_of`): Cooking when the slot is `running`, `preparing`, `wake_starting` or
  `compacting`, has a queued message that will run, or has running or queued sub-agents, unless it
  `needs_input` or has a `pending_approval`; otherwise Awaiting orders.
- **When each kind of session may beat orange:**

| Session | Orange when |
|---|---|
| A bucket's session (the person's own) | only while the bucket **can notify** (`beats.can_notify`): its effective status is In progress (the `bucket-status` with `notifies`), not archived, not one the person left. Cooking (purple) always shows |
| A permanent chat | only while waiting on the person: a pending approval, a question, or a turn that ended on options |
| An Ad-Hoc session | the same, **plus an unseen reply** |

- **An unseen reply (Ad-Hoc only):** an idle, unmuted Ad-Hoc session whose latest turn ended with a reply the
  person has not seen. It beats after `UNSEEN_GRACE_S` (15 s), so a reply watched as it arrives never
  flashes. Only turns that began after `beats.UNSEEN_SINCE` (2026-12-14T17:03Z) count, so nothing flooded at
  deploy. **Seen** means the chat was on screen, the tab visible and the window focused for `READ_AFTER_MS`
  (2 s); then the page mutes the session at that turn (`chat-mute`).
- **One cadence:** every beating thing uses `--beat-cook-period` (9 s) and `--beat-wait-period` (1.1 s) and is
  synchronised to the document timeline (`installBeatSync`), so all beats of one colour pulse together.
- `GET /api/attention` (polled every 4 s) carries the beats, `unseen`, `muted`, `session_buckets`, `needs`
  and the plugins' `notifications`. Only the session side is read each poll; the bucket-table side is cached
  15 s.

## 6. Needs: the one list of what needs the person

`planner/attention.py` (`attention.needs`) is the only thing every count, badge, Work row mark, Home row and
Mobile Mode card reads. `test_attention.py` asserts three routes return the same ids. A need is one of:

1. **A plan item ready for the person** (`kind: item`): state `ready` and its who is the person, a role they
   hold on the project, `owner` while they own the bucket, or any kind whose `plan-assignee` says so. The
   bucket must be able to ask (`attention.can_ask`): not Completed, Paused, Abandoned, archived or left. A
   Backlog bucket still asks.
2. **An orange beat** (`kind: session`), with `reason`: `approval`, `input`, `options`, **`stuck`** (a planned
   bucket's conductor is idle, asked nothing, and the plan cannot move without the person) or `''` (a bucket
   with no plan only finished its turn).

Rules, each pinned by a randomised test:

- **No orange beat without a need.**
- **One need per bucket per ask.** A `stuck` or `options` beat on a bucket that also has an item ready for the
  person is folded into that item, which keeps the option buttons (counting both once made the header say 4
  where the circles added up to 3). An `approval` or `input` beat is never merged: it stops the session.
- **A need exists only when the person can act on it.** A stalled agent item that is the conductor's problem
  (`no-conductor-session`, `conductor-blocked`) is not the person's need.

A `stuck` beat carries one plain line per item (`attention.stuck_words`, from `runner.plan_health`), for
example "item 707b214f in_progress, held by bucket eb9985a368 (Oracle), its session is cooking", or "no
plan item is in progress or ready, so nothing is moving". It is the preview on Home, the notification text
and the Mobile Mode card.

## 7. Count circles

- An orange beating circle (`AttentionBadge`) on the project switch, each project page tab, the Home link,
  the person's bubble and the project cards widget. **Its number is the count of needs** (`orangeCount`).
- **A bucket has one count** (`needsOfBucket(...).length`): its ready items and its session's wait. A bucket
  is on exactly one list page: Work (In progress, Paused), Backlog (`surfaced`), Completed (Completed,
  Abandoned). Each page's tab counts its own cards; the three add up to the Work total.
- A project's circle adds its page chats (`page: plugin`, told apart by `page_id`) and the alerts its pages
  raise. Home and User Settings chats count on the Home link and bubble; Ad-Hoc sessions only on the Ad-Hoc
  link.
- **Opening does not clear a count.** It clears when the session starts a turn, is muted, or stops waiting.
  The exceptions: the project's **Setup chat** (looking at it clears an `options` wait) and an Ad-Hoc unseen
  reply.
- Needs are never rolled up: a child's need is drawn on the child's row, and on its parent's group toggle
  only while the group is closed.

## 8. Notifications from plugins (`host/notifications.py`)

- A plugin's server code raises one with `ctx.notifications.raise_(scope, id, payload, key=, needs=, page=,
  bucket=)` and takes it back with `clear`; raising the same `(scope, id, key)` replaces it. A plugin's
  notifications are derived (kept in the registry, at most 500, payload up to 4,000 characters) and raised
  again by the plugin after a restart.
- Outside callers use the `notification_raise` tool or `POST /api/notification-raise`; those are stored in
  `data/caller-notifications.json` (dropped after 7 days).
- **Every notification says which page it opens, with no default**, and that page is where it counts.
- `bucket=` ties it to a bucket: that bucket's mute, pause, completion or archive hides it at read time
  (never deletes it).
- `time_sensitive` lets it break through a quiet period; `mobile` gives it a Mobile Mode card.
- **Acknowledge** (opening its row, or the explicit control) hides a plugin or caller notification until the
  raiser ends it; kept locally in `data/acknowledged-notifications.json` keyed by `(id, scope, key)`. A
  condition that ends and comes back tells the person again.
- **Core needs have no Acknowledge**: an approval, a question, options, or a ready plan item ends only when
  answered. A plugin builds no acknowledge or "seen" action of its own.

## 9. Ways to quiet things

### Mute (`chat-mute`, `planner/mutes.py`)

- Silences one session's **orange** beat (purple still shows). A bucket is muted from its row, card and the
  Plan tab bar (not from its chat rail); permanent chats and Ad-Hoc sessions from their rail.
- **Muting a bucket's session silences the whole bucket**: its ready plan items stop being needs, its
  decision cards go, and its bucket-tied notifications are left out, all until the mute ends.
- **Lengths:** **Next activity** ends at the session's next turn (the mute is the session's `last_turn_ts`
  marker; a new turn moves it). Four timed lengths hold until their time, whatever turns happen
  (`mutes.TIMED`).
- **Local and instant:** written to `data/mutes.json` only (never the shared row); per person; newest 200
  kept. The page applies the same rule at the click (`applyMute` in `mute.ts`); a shared case file
  (`app/sdk/conformance/mute_parity_cases.json`) is run against both the server and the page so they cannot
  drift.

### Monitors

- A session with a monitor armed (a loop that wakes it on an interval to watch an MR, pipeline or ticket)
  wakes itself, so it gets **no orange beat** anywhere (`beats.is_monitor_quiet`), unless stopped on an
  approval or question.
- The gateway does not expose monitors to the app, so `monitors.loop_state` **infers** it from the session's
  newest 100 messages: the "Automation loop armed" notice (interval, cap), `nudge` rows, the stop tools'
  results. A loop is over when stopped, its last cycle ran, or its cap passed.
- **Structured monitors** (`monitor_watch`) are recognised by their notice; they end on a stop line, a
  terminal wake (`pull_request_merged`, `pull_request_closed`), or after 7 days. (Before this was matched, a
  structured-monitored session beat orange; bucket 124ee0d287, 2026-12-18.)
- **Known gap, stated:** a loop stopped from the dashboard leaves no message, so its session stays quiet until
  the cap or time runs out.

### Focus mode (community `focus-mode`, installed per person)

- **Focus** in the header opens a modal: **Block projects** (the picked ones go dark) or **Keep available**
  (all but the picked ones go dark), the length (30 minutes; 1, 2, 4 or 8 hours; until tomorrow morning),
  **Start focus**, and every focus running. Also the page `/focus`.
- A dark project's tab is dimmed with a ring that empties as a countdown. Opening it shows only "You are in
  focus mode", the time left, a **36-character code** (letters and digits, both cases) and **Leave focus
  mode**: the person must type the code by hand to light that one project. **There is no End button
  anywhere**; the timer is the only other way out.
- **Focus hides and silences; it never stops work.** Sessions in a dark project keep running. Every way of
  asking (button, calendar, teammate) calls the same services (`focus.py`, pure and tested).

### Notification style

Colour and pulse of beats and time-sensitive notifications are per-person user settings
(`notification-color`, `notification-pulse`, `time-sensitive-color`, `time-sensitive-pulse`).
