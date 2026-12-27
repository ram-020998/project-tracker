# 10. The pages

Sources: `.kiro/steering/page-plugins.md`, `app-shell.md`, `page-chat.md`, `home.md`,
`home-widgets.md`, `search.md`, `right-click.md`, `pages.md`, `tutorial.md`, `setup-tab-plugins.md`,
`office-page.md`; the plugins' own steering and READMEs: `page/right-now/steering/right-now.md`,
`page/work/steering/work-page.md`, `page/work/README.md`, `page/work/steering/bucket-pane.md`,
`page/inbox/steering/inbox.md`, `page/adhoc/README.md`, `page/project-stats/README.md`,
`community/mobile-mode/page/mobile-mode/steering/mobile-mode.md`,
`community/focus-mode/page/focus-mode/README.md`.

## The one-sentence version

Every screen is a page component with its own address, header tab and host-drawn side chat: Home and Stats
are widget grids, Right Now only reads rundowns, Inbox is the board, Work, Backlog and Completed list
buckets by recorded status, an open bucket has Plan, Design, Judge and Context tabs beside its conductor's
chat, and Setup is a stack of tab components; search, right-click questions, Mobile Mode, Focus, the Office
and a sandboxed tour sit on top.

## The rule behind it

**Every screen is a component that owns its own address**, so a new page needs no change to the router, the
header or the help. Three component types draw screens: `page`, `setup-tab` and `widget`.

### A page's manifest (`page.schema.json`)

| `spec` | Meaning |
|---|---|
| `slug`, `context` | URL stub; `project` (`/p/<project>/<slug>/...`) or `global` (`/<slug>/...`) |
| `order` | header place: Right Now 0, Inbox 1, Backlog 2, Work 3, Completed 4, Stats 6, Setup 9999; across projects Home 1, Ad-Hoc 2, Mobile Mode 3. Pages with no order follow, in the team's `page_order`, and may sit in a header group (`page_groups`) |
| `default` | where an address naming no page lands (Work for a project, Home across projects) |
| `teamOnly` | not in Personal (the Office) |
| `soon` | not built yet: dimmed tab and a placeholder, enabled only for beta users |
| `frame` | the body is a frame of files, a CI report or a program (custom pages) |
| `icon`, `about`, `params`, `static` | lucide icon, help text, kept query params, static folder |

`entry.ui` exports `definePage({ Page, ... })`; `entry.py` serves its reads. A frame page needs only
`entry.py` (one call to `library/frame-page`'s `install`).

## The shell (on every page)

### The header (`Header.tsx`), two rows

- **Top row, left:** the brand mark, **Home**, **Ad-Hoc** and **Mobile Mode**, then the project switch
  (`ModeSwitch`; drag a tab to reorder, an order that is yours alone) and **Browse teams** (join or leave
  teams, search by name).
- **Top row, right:** **Search** (magnifier), **Copy Link** (copies the page URL), your avatar (opens
  `/settings`), the **status control** (services and their health; red when one fails, doc 4), and the
  **version control** (version plus Reload, Upgrade, Upgrading…, Retry or Sync; doc 11).
- **Second row, inside a project:** the project's page tabs (Right Now, Inbox, Backlog, Work, Completed,
  Stats, custom pages, Setup last), each with an icon and an orange count circle (doc 9). Page groups draw as
  dropdown tabs.
- The browser tab's title and the page help are drawn from the same table the pages fill in; core names no
  page. The help lists the page's keyboard shortcuts.

### The side chat (`page-chat.md`)

- **Every page has a permanent side chat, "Ask about <page>", drawn by the host.** No manifest key turns it
  on or off; conformance refuses a manifest that tries.
- Server half: `app/server/host/page_chat.py` registers `<plugin id>.chat-open`; the chat is the person's
  own, one per project, opened by their first message. The session is told the plugin's
  `instructions/<plugin id>-chat.md` when it ships one, else a generic page-chat file. It runs as
  `dd-customizer`.
- UI half: `app/ui/src/host/PageChat.tsx`. `?chat=0` folds it to a 44px rail; on a phone it is a pane under
  the page, always open.

### Search (`search.md`)

- Opened by the magnifier or the person's chosen keys (`search-shortcut` user setting): **Shift Shift**
  (default) or **Ctrl + Space**. The keys work wherever the focus is, including text boxes and the embedded
  chat.
- A large modal with a scope choice (All projects, or one project) and kind tabs (All, Buckets, Items,
  Sessions). Nothing is searched until two letters and a quarter-second pause; an empty box shows **Recent**
  (the 15 most recently changed buckets).
- **Finding matters more than finding fast:** it searches every field, widens its match in stages and shows
  each stage as it lands; when words are not enough, **Ask Kiro to Find It** hands the hunt to a session.

### Right-click (`right-click.md`)

- A right-click anywhere opens DD's own modal instead of the browser menu, with the **context** of what was
  clicked and a box: **Just Ask**, **Request Feature**, **Report Bug**. Each opens a session that already
  knows what the person was looking at.
- **Every element says what it is** (`data-ctx`), enforced by lint (`app/ui/src/clickKinds.ts`).
- Gestures are user settings: on a computer `right-click` (default; Shift + right-click gives the browser
  menu), `shift-right-click` or `off`; on touch `long-press` (default), `double-tap` or `off`.
- Setup's **Questions?** link opens the same modal with the whole app as context.

### Other shell pieces

- **Error and message strip**, tooltips (at most ten words), shared UI primitives and tokens (`ui-*.md`
  steering).
- **The status control** lists every service and connection with its last calls.
- **Touch devices** get a few differences (Session tab first on a bucket, no drag of project tabs).

## Pages across projects

### Home (`/home`, `page/home-page`)

- **The one cross-project page.** A grid of **widgets** in independent columns (`ColumnGrid`): each column
  stacks on its own; columns are 340 px where they fit, never below 240 px (else one column, dragging off),
  at most 8. In **edit mode** a grip starts a pointer drag; the card is carried under the pointer and a
  dashed placeholder shows where it lands. "+ Add a widget" opens the gallery.
- **The layout is one local document per person** (`settings/home-layout.json`) that every writer saves
  through one action: the page's own drag, the gallery, and the **Home chat** (which can rearrange it).
- **Every widget reads across all projects.** A widget is never pinned to one board; the only per-widget
  filter is a **project tag**. A widget's options and project tag are set in one dialog (the gear in edit
  mode).
- **A source-native widget cannot exist without its source** (Inbox, Chats, Merge requests, Pipelines,
  Calendar, MR proof gap need an enabled instance of their source type); aggregate widgets (Proof funnel,
  Work by type) are always allowed. The server enforces this on save.
- **Widgets shipped:** buckets-by-status, calendar, chats, credits-by-person, decisions, emails,
  jira-mentions, merge-requests, mr-history, mr-proof-gap, my-buckets, project-cards, proof-funnel,
  scheduled-pipelines, waiting-sessions ("Needs your attention"), work-by-type. Each widget's README says what
  it shows and counts.
- **Widget alerts:** a widget can raise an alert that counts on the Home link.

### Ad-Hoc (`/adhoc`, `page/adhoc`)

- Sessions with nowhere else to render (no bucket, no page chat). **+** opens a blank one (instructions
  `adhoc-new`). `?archive=1` shows the Archive, where **Reopen** is the only action.
- A row beats purple while working and orange while waiting on the person or when its latest reply is unseen
  (doc 9).

### Mobile Mode (`/mobile`, community `mobile-mode`, installed per person)

- **One card at a time, whatever needs the person next**, like swiping a feed. "A mode you enter": no header,
  only **Exit** (back to where you came from; Escape too), "Mobile Mode", and **Refresh**.
- Shows only what advertises a need or notification: decision cards with their options, waiting sessions
  with their last message and options, ready plan items, mobile-enabled notifications. The person answers
  with the same decision and chat actions; a pick is sent to the session.
- **It never moves the person along on its own**, so a card does not vanish after a tap.
- The same on every device.

### Focus (`/focus`, community `focus-mode`, installed per person)

See doc 9. Its entry sits in the header beside Mobile Mode.

### User Settings (`/settings`)

- Each setting is a `user-setting` component (one key, its home, default and values): beta user (update
  channel), help with agent items, auto-compact, notification colour and pulse, search shortcut, right-click
  gestures, row actions, mine-named-items, only-mine-team-sources, refresh-work-hours, bucket-list-links,
  about-this. A plugin can add its own (the Office's character and looks).
- **User Settings > Plugins:** community plugins a person installs for themselves.
- **User Settings > Connections:** the person's API keys per connection, stored locally.
- Has its own chat. Lives inside the Setup shell.

## Pages inside a project

### Right Now (`page/right-now`, order 0, the first tab)

- **Nobody writes this page.** A status report someone has to write goes stale, and a generated one stores a
  second copy of what the buckets already say. It reads `GET /api/buckets` and its own
  `GET /api/rundown-recap`, and writes nothing.
- **A card per person**, the signed-in person first, then others by display name, "Nobody" last. A bucket's
  person is its conductor, else the first with a session on it, else the first added by hand.
- **A row per bucket in progress** (recorded `in_progress`, not paused or abandoned), newest rundown first:
  the name (a link), its rundown and how long ago it was written, or "No rundown yet".
- **Live:** re-reads every 15 s.
- **Children** are drawn under their parent with an **Automated** chip and their own rundown, with a badge
  for what needs the person in them.
- **The recap** lists the rundowns written in a chosen window, from the rundown history.

### Inbox (`page/inbox`, `/p/<project>/inbox`)

- **The cached board for the project** (doc 4): one row per item, parents with children under them. Say
  "Inbox" for the page and "board" only for the data.
- **Every item action names the item by its `sig`**: dismiss, add label, mark done, restore, flip, Start
  session.
- **Filters in the address:** `?source=` (one chip per facet; GitLab splits into MRs, work items and
  pipelines), `?due=1` (due today or overdue), `?mine=1` (Assigned to me), `?status=`, `?q=` (title,
  subtitle, status, badges, labels), `?cleared=` (the Done / hidden lane: all, done, hidden). One predicate
  (`passesFilter`) drives the rows, the counts and every chip's count.
- An **Assignee** column (first assignee, +N, all in the tooltip) and an Age column.
- **Making buckets:** drag one card onto another; tick several rows and choose Start session (one bucket for
  all); **Organize** (doc 5).
- A bucket write for an item goes to the item's own project, never the page's selection.

### Backlog and Completed (`page/backlog`, `page/completed`)

- Cards over the same buckets read, the same row and Mine rule, and a chat each.
- **Backlog** lists `surfaced` buckets and has **I'm feeling lucky**.
- **Completed** lists Completed buckets, with Abandoned in a folded group whose header carries the counts of
  the cards it hides.

### Work (`page/work`, the default page)

- **The list:** In progress and Paused buckets as two folding groups, nothing to drag. **What the list shows
  is what was recorded**: a bucket's label is its recorded status, its place is its last interaction, and
  nothing about either is computed from its items.
- **A card:** the conductor's **verb** as one blue pill (no pill when empty; Paused or Abandoned replace it),
  a soft purple **progress shade** along the bottom edge (the number only in a tooltip), a credits coin, the
  count circle, and the bucket's people.
- **Order:** active buckets by last interaction, latest first.
- **Mine** narrows to the person's buckets; search narrows by text. **+ New work** at the top.
- **Statuses are few and loose on purpose.** "Do not add a Reviewing status or tighten the order without
  asking the product owner."
- A warning when one item is in two buckets (derived on every render).
- **Bucket groups:** children under their parent with an Automated chip; a group badge counts children's
  needs only while the group is closed.

### The open bucket (`/p/<project>/<page>/<bucket>[/<tab>]`)

- **Layout:** the bucket's name (renamed in place) and the tab row; under them the header for the open tab
  (the bucket's type and people beside that tab's action bar); the bucket's session in the chat on the right
  (`clamp(360px, 45%, 540px)`). On a phone the chat is a fifth tab, **Session**, drawn first.
- **Which tab opens:** the address wins; else the first tab with a badge (a need on it); else the tab this
  device last had open on that bucket; else Plan (Session on a phone).
- **The chat rail** (session actions): Summarize, Compact, Reload, Open (`/chat?sid=<session>`). Mute is not
  on the bucket's rail (it is on the bucket's row, card and Plan bar). With no session the chat says "No
  session on this bucket yet." and offers Start; a first message opens the conductor (doc 7).

| Tab | Holds |
|---|---|
| **Plan** | the rundown box with its progress shade; the plan grouped by state (Proposed first, live items, Done newest first); each person's decision as a card with options and Custom response; Claim this item on a role's item; Add item (types and free text); **Replan**; the plan chart (Mermaid, dashed nodes for items dropped since); the bar with Start, Prove, Hand Off, Pause, Mute |
| **Design** | the design document; the open questions as decisions; **Update design** |
| **Judge** | CI, point-in-time and longevity proof, Demoable and Demo This; bar with Review, Reopen, Complete, Resume, Abandon (doc 8) |
| **Context** | **Description** (whole, in a card); **Links** (link cards of driving and reference members; a paste-or-drag link box; **Find** asks the session to search for links; per-card drawer: Remove Link, Keep as Reference, Copy Link, **Refresh**, which asks the item's source about that one item); **Scratchpad**; **Review**; **Sessions** (Share, Load, Request); the bucket's **context**, folded last because it is written for sessions |
| **Session** (phone) | the chat |

- **Plugins add tabs** (`bucket-tab` components), for example true-coverage's Playwright tab.
- **Proof and review are written by a session and read by a person**; the page draws no editor for them (doc
  8 notes the server does not enforce it).
- **Each link shows once** (the same MR under two addresses collapses); a bucket can be a link too.

### Stats (`page/project-stats`, order 6)

- The project's own widget grid, with rows and columns (up to 30 widgets, 10 rows, 8 columns), stored as one
  shared project document (`project-stats.layout`; Personal's is local). Last write wins.
- Only widgets placed for a project are offered: buckets-by-status, credits-by-person.

### Custom pages (`pages.md`)

- A **frame page** is a `page` component whose body is static files, a CI job's report, or a program DD runs.
  It has its own slug, address, header tab and chat, like any page.
- An `ootb` page is always on. A community page is on when the project turns its plugin on; a project
  plugin's page is on for its own project.
- Shipped: `true-coverage` (true-coverage; Playwright traces of scheduled pipelines; a bucket tab with the
  MRs' traces), `e2e-results`, `test-eval-report`, `openapi-viewer` (any OpenAPI spec via Scalar),
  `repo-docs`, `team-bookmarks`, `contributions`, `appian-dev`'s serve page, `notepad`; project pages
  `add-user` (decision-desk), `appian-compatibility` and `athena` (doc-center), `usage` and `dynamodb`
  (decision-desk), `sites-credentials` (synapse).

### The Office (community `pixel-office`, team projects only)

- A project's pixel office: one character per person on the roster or with a session on an open bucket,
  each at a desk with a pile of papers, one sheet per open bucket. A team lays it out and picks furniture
  (ping pong, foosball, arcade) and looks.
- **It adds nothing to the data**: it draws what buckets and the roster say; a person's desk and look are the
  only things it stores. Built from the pixel-agents app in a frame.

### Setup (`page/setup-shell`, last tab)

- A left menu of `setup-tab` components, plus a Setup chat and the links **Questions?**, **Take a Tour** and
  **Release Notes**. **+** creates a project; the person-plus icon is Browse teams.

| Tab | `section` | What it holds |
|---|---|---|
| User Settings | | doc above |
| Settings | `project` | look (colour, icon), credits red line, privacy, agent helpers |
| Work Plan | `plan` | the plan a new bucket starts with: chart and items, shipped versus the project's own, a button that asks the Setup chat to write one (doc 6) |
| Sources | `sources` | where the work comes from: one card per instance, Add a source (doc 4) |
| Roster | `roster` | roles and members (team only); the leader's crown |
| Pages | `pages` | turn pages on or off; drag to order and group header tabs |
| Plugins | `bundles` | installed and available community plugins; Reload Local Plugins |
| Automations | `automations` | the Leader card and the project's automation instances |
| Skills | `skills` | project skills: plain text a team keeps about how it works, with triggers (team only) |
| Runs | `runs` | recent automation runs |
| Logs | `logs` | what the last collect pass did per source; the run trace |

## The first-run tutorial (`tutorial.md`)

- A click-through tour of the **real UI on made-up data**: the project **Appian Cafe** (`appian-cafe`) at the
  ordinary addresses (`/p/appian-cafe/work`, `/home?tour=cafe`).
- **A mock server at one seam:** `TutorialHost` gives the app a private query client and an API
  (`tutorial/mockApi.ts` answering from `tutorial/fixtures.ts`), so nothing reaches the real server; there is
  a practice chat; no community plugin is on.
- **Two tours in one:** the **beginner tour** (8 steps, about two minutes: what DD is, projects, Work in
  brief, the chat every page has, right-click, the header), ending with **Do full tour** (Setup, Inbox, the
  rest of Work, Home, Stats) or **Done**.
- Offered the first time someone opens the app; replayable from **Take a Tour** in Setup. A community page
  has no tour step.
