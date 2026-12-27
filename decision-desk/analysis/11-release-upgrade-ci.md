# 11. Release, upgrade, CI and how the repo is run

Sources: `.kiro/steering/version-bump.md`, `versioning-and-upgrades.md`, `upgrade-scripts.md`,
`ci-pipeline.md`, `ci-generated-jobs.md`, `code-owners.md`, `documentation.md`, `working-rules.md`,
`principles.md`, `worktrees.md` (referenced); the DD `README.md` (Install, Develop, Version and upgrades);
GitLab project settings.

## The one-sentence version

A release is a GMT date in one file, published by CI as `v<date>` beside a `rolling` beta; the app upgrades
itself from GitLab release archives with an all-or-nothing copy and a verified rollback, and stops at a Kiro
Crew Sync whenever its manifest changes; data moves through idempotent, once-per-machine upgrade scripts; CI
runs only the jobs a diff can break; and the repo documents only present truth, one home per fact, with no
ADRs.

## 1. Versions and the two channels

- **A version is a date in GMT**, `YYYY.MM.DD` (for example `2026.11.12`); a second release the same day adds
  `.1`, a third `.2`. **The one line in `app/VERSION` is the only place it is written**; the tag, release
  name, description and the Upgrade list are derived. `planner/versioning.py` (`calver`) is the one parser;
  everything else passes version strings as opaque text.
- `version` in `app/app.json` is Kiro Crew's own `X.Y.Z` (`0.1.0`) and a release never changes it, so a
  release never makes the Upgrade stop at Sync for that reason.
- **Two channels**, chosen by the person (User Settings > Beta user, setting `update_channel`):

| | Stable | Beta (rolling) |
|---|---|---|
| GitLab release | tag `v<version>`, at the commit that changed `app/VERSION`; never moves | tag `rolling`, force-moved to every merge to main whose install check passed; its release record is recreated each time |
| Version | `YYYY.MM.DD[.N]` | the commit's short sha |
| Made by | job `release-version`, only when `v<version>` does not exist yet | job `release-rolling`, every merge |
| Notes | `release-notes/<version>.md` | none |
| Also | | turns on `soon` pages and beta features |

- **`install-check`** gates both on every merge to main: a valid `app/app.json` and `app/VERSION`, the files
  the manifest names, the MCP trust list, an exact copy by `scripts/installer.py` that compiles, parses and
  imports, and that copy's server answering `/healthz`.
- **How a build knows its version** (`versioning.build_version`): `DECISION_DESK_BUILD_VERSION` (an upgrade
  knows what it downloaded), else the short sha in a git checkout (`-dirty` when edited), else
  `app/VERSION`, else `unknown`. The stamp `app/version.json` is written before anything is built or started.
- **Running vs built version:** the server's version at start (`GET /api/version`, `/healthz`) vs the version
  baked into the UI bundle. When they differ the page is **stale**: the version is drawn in the accent colour
  and **Reload** appears.

### Release notes rules

- `release-notes/<version>.md`, added by the MR that bumps `app/VERSION`; published as the release
  description; the file is the one writer (never edit in GitLab). A published note may be reworded in an MR
  that changes only notes files; a tag never moves.
- **Only what a person using the app can see or do differently.** The test: "Now, when I ___, ___." In: a new
  or changed button, page, setting, message; something that now works; a visible speed or behaviour change;
  something to do after upgrading; a bug fix by its symptom. **Never:** backend, routes, storage, refactors,
  tests, CI, scripts by name, steering, MR or issue numbers, file or function names, env vars.
- **Taking a version back:** only the newest, by an MR that lowers `app/VERSION` to the previous one and
  removes only that version's notes; the GitLab release and tag are deleted by hand and its `release-version`
  job cancelled.

## 2. Installing

- **An install is a published GitLab release; neither install nor upgrade needs a git checkout.** The source
  archive (with `app/` and `scripts/`) is all a person needs. A test puts a `git` that fails on the PATH to
  keep it so.
- **Steps (README):**
  1. Get a `ddk_` key from an onboarder (sent through a secrets channel).
  2. Find the newest `v<date>` release (ignore `rolling`) with `glab api .../releases`.
  3. Download and unpack the archive (`glab api .../repository/archive.zip?sha=$TAG`).
  4. Run `./scripts/setup.sh` (Windows: `scripts\setup.ps1`) from your own terminal. It:
     - installs `glab`, `gws`, `acli` (and `gcloud` for `gws`) when missing, without asking;
     - offers to log in to each, in your terminal; `gws` needs the team's OAuth client, read from the secret
       `gws-config` in the `peng-os` Google Cloud project with your own `gcloud` login and saved to
       `~/.config/gws/client_secret.json` (0600); failures only warn and are listed at the end;
     - asks for the API key and checks it with the broker (or takes `DECISION_DESK_API_KEY`);
     - builds the UI, installs the app into Kiro Crew, trusts and enables it;
     - makes you join a project (`DECISION_DESK_SETUP_PROJECTS` when there is no terminal).
     It keeps the release in `state/source/`, so the unpacked folder can be deleted. Safe to re-run.
  5. `./scripts/set-api-key.sh` to change the key later (asked hidden, checked with the broker).
  6. Hard-reload the dashboard.
- **An agent may do the download, but a person runs setup**: Kiro Crew refuses `kirocrew app install` from an
  agent, and the key is typed hidden. A key pasted in an onboarding prompt may be passed once as
  `DECISION_DESK_API_KEY=<key> ./scripts/setup.sh` and never written anywhere else.
- **Windows** is native (PowerShell): app home `%LOCALAPPDATA%\decision-desk`; tools via winget or scoop;
  shims are `.cmd` launchers needing Git for Windows's bash.
- **Install from a git clone** (developers): `./scripts/setup.sh` in a clone builds, installs from the clone,
  trusts and enables. `state/repo_root` records it.

## 3. Upgrading (the header's version control)

### The check (`GET /api/update-check`)

- Asks GitLab through `glab` for the newest release on the person's channel (`releases.list_releases` by
  `v<version>` tags, never GitLab's `permalink/latest`, which is always `rolling`).
- **Stable to stable:** newer when the date is later.
- **Any mix of sha and date** is decided by GitLab's commit history (`releases.is_contained`, compare). When
  GitLab cannot say, **nothing is offered**: "a downgrade past the upgrade scripts is worse than a missed
  upgrade." The apply asks again before downloading.
- The page polls every 60 s; the server keeps the answer 300 s per channel (`MIN_CHECK_INTERVAL_S`; it was
  30 s, which made every poll wait on GitLab, #391); a failed check is kept 30 s. A failure is reported as an
  error, never as "up to date".
- The listing carries every release's notes, so the version card and **Release Notes** (Setup) cost no extra
  call.

### The Upgrade button (`VersionBadge`, `ui/src/Updates.tsx`)

- **Upgrade is never disabled.** When it cannot run (`canApply` false: a `./scripts/dev.sh` server, or no
  `glab`), a click opens an Ad-Hoc session (`update-blocked` instructions) that explains the blocker and
  helps clear it.
- **The confirmation** (`v<current> → v<upgrade>`) lists every dated release the upgrade passes over with
  full notes, newest first; on beta also the commit titles since the newest passed release.
- **A new stable release is forced, gradually** (`ForcedUpgrade`):
  - on the release day (in the person's time zone): only a bold Upgrade in the header;
  - from the next local day: the confirmation opens on the first page load of each day, with **Not Now**
    (the day is recorded in the user setting `upgrade_popup_day`);
  - once `DECISION_DESK_FORCE_UPGRADE_DAYS` (default 3) days old (from midnight GMT of the version's date):
    locked, no Not Now, opens on every load;
  - beta is forced only when the upgrade passes a dated release the running build lacks;
  - an upgrade that cannot run is never forced.

### Apply

`versioning.start_apply` starts a detached `python versioning.py apply <channel>`, which outlives the server
it restarts. It looks up the newest release again, downloads its archive into `state/incoming/`, and runs
`scripts/update.sh`, which starts `scripts/install/update_app.py`:

1. Build the release (`.venv`, UI).
2. Reuse each plugin's built output from `state/source/` when its `build` script is byte-for-byte unchanged.
3. Move the built release to `state/source/` (the old one put back on failure).
4. Re-link the `glab` shim and every `shim` component.
5. **Compare the release's `app/app.json` with the installed one** (Sync, below).
6. **Copy `app/` over `~/.kiro/crew/apps/decision-desk`** with `scripts/installer.py replace`, after saving
   the installed copy to `state/previous-install/`. `installer.py` holds the one list of what the copy never
   touches (`installed.json`, `approved-grants.json`, `.app_secret`, `data`, `node_modules`, `.venv`,
   `.git`, ...).
   - **All or nothing** (#368): the new tree goes into a hidden sibling folder, then the install is switched
     over one top-level entry at a time; any failure renames everything back.
   - A file identical in the release and the install is not touched (the gateway seals installed
     `app.json` read-only).
   - **The rollback is checked:** after a failed copy, `replace` runs from `previous-install/` and then a
     file-by-file `installer.py diff`; only when both succeed does the status say "The previous version was
     put back", else "rollback failed, the install may be incomplete" with both errors.
7. Run the upgrade scripts (`upgrade.py --mark-started`).
8. Stop the old server; Kiro Crew starts the new one.

A failed upgrade keeps its real reason (read from `state/update.log`). A missing `version.json` after a
half-finished copy is reported as "the installed version is unknown" and recovered.

### Sync

- **The copy installs only when the release's `app/app.json` is byte-for-byte the installed one**, because a
  copy would skip Kiro Crew's approval of what the manifest declares (permissions, crons, agents, MCP
  servers). When it differs, nothing is installed and the status is `sync`: the person presses **Sync** in
  the dashboard to approve and install.
- **Clone installs:** Kiro Crew's source for a clone install is the clone, so Sync would install the clone's
  code. The upgrade stops and says to run `bash ~/.local/state/decision-desk/state/source/scripts/setup.sh`
  from a terminal, which installs the downloaded release and ends the clone install (`state/repo_root` is
  removed).
- Wording rule: say **upgrade**, never "update".

## 4. Upgrade scripts (data migrations)

- **What:** a new version sometimes needs stored data to change shape. A script does it once on each machine
  that has the old shape; a `SCOPE = "shared"` script changes the team's rows once, on one machine.
- **Where:** `scripts/upgrades/<id>.py` (files starting `_` or `.` are helpers); runner `scripts/upgrade.py`;
  shared half `scripts/upgrade_shared.py` (lease, backup, verify, a ledger in the table); local ledger
  `state/upgrades.json`:
  `{"applied": {id: {at, version, result, detail}}, "failed": {id: {at, count, error}}}`.
- **Names and order:** `YYYYMMDD-NN-what-it-does`; scripts run in id order; a badly named file fails the
  run before any starts. Ids order scripts, never versions.
- **A script** has a header (summary line, `What it fixes:`, `Needs:`, `Safe to run twice`) and two
  functions: `needed()` (read-only, cheap) and `apply(dry_run=False)` (returns one line). A test checks the
  header and both functions.
- **Rules:**
  - **Idempotent:** skip what is already in the new place, never overwrite, delete nothing.
  - **`needed()` raises when it cannot tell** (no credentials, table down), so the script is retried; `False`
    would record it as "not needed" forever.
  - **One scope per script**; a change needing both is a pair.
  - **No dependencies between scripts**; each checks for itself.
  - **No prompts** (the Upgrade button has no terminal); paths from `planner/paths.py`.
- **When they run:** after the new version is installed (`update.sh`); on a fresh install as a baseline (all
  recorded as not needed); at server start for scripts not yet run for this version.
- **Expand and contract:** a contract step (deleting old rows, cleaning up) waits for an explicit
  `upgrade.py --cutover <expand id>`, run once every teammate's server has the new code. Examples:
  `20261114-41/-42` (status and proof moved onto the bucket, then old rows deleted),
  `20261207-01/-02` (credits logged under a login, then empty-user entries cleaned).
- **A change that leaves data in an old shape ships its script in the same MR**, with a test that an old-shape
  app home comes out with its data.

## 5. Developing

- **Worktrees** under `.worktrees/`, one name everywhere (`worktrees.md`); in a worktree `scripts/setup.sh`
  only builds (`.venv`, UI) and the post-checkout hook runs it.
- **`./scripts/dev.sh "<title>"`** starts a checkout's server on a free port with Vite in front and opens the
  browser; the title becomes the tab name. UI edits hot-reload; server edits need a restart. **It uses the
  same DynamoDB table, source files and logins as the installed app, so changes made there are real.** A
  `dev.sh` server never sends writes on a session's or automation's behalf.
- **Commands:**

  ```
  cd app/ui && npm install && npm run build
  cd app/ui && npm run lint && npm test
  cd app/server && python -m pytest tests
  DECISION_DESK_STORE=off DECISION_DESK_HOME=/tmp/dd-state PORT=7851 python3 app/server/server.py
  python3 scripts/ci/run_plugin.py <plugin key> --stage checks
  node app/ui/typecheckCommunity.mjs <plugin>
  python3 scripts/plugin.py check
  python3 scripts/preflight.py
  ```
- **Logs:** `~/.local/state/decision-desk/logs/server.log` (`grep -E 'WARNING|ERROR' ... | tail -50`).

## 6. CI

- **The rule:** "a merge request pays only for the checks its changed paths can break, and the nightly run
  pays for everything." The generated jobs grow with the number of components; core jobs do not.
- **The plan job** runs `scripts/ci/plan.py`, which **reads the diff and nothing else**, from the right base:
  merged-results and merge trains use the target tip (`CI_MERGE_REQUEST_TARGET_BRANCH_SHA`); a plain MR uses
  the merge base; by hand, the merge base with `origin/main` (`--base` overrides). A scheduled run, `--full`
  or `DD_FULL=1` selects everything.
- **Generated jobs:**
  - **one checks job per selected component**: its pytest on `FakeContext`, its `*.test.mjs`, its
    `tests/host/`;
  - **one e2e job per selected plugin**: `<plugin>:e2e:community`; for `ootb`, one job per functional area
    (`<area>:e2e:ootb`) and only the areas whose specs cover the change. A component has no e2e of its own.
  - A change to a component that cannot draw a page (an agent, a source type, a connection) with no spec of its
    own runs only its checks job.
  - **A core path selects no plugin job**, except a declared **job input** (a file a generated job runs or
    reads, from `scripts/ci/plugin-impact.json`), which selects every plugin in full; a lockfile selects a
    **canary**.
- **Every passing check leaves an artifact at a stable path**, so a session can attach it to a bucket as proof.
- **GitLab settings:** a pipeline must pass to merge, merge trains on, squash always, delete branch on merge.
- **Locally:** `python3 scripts/preflight.py` runs the checks your change reaches in CI's order and stops at
  the first red. The pre-push hook (`scripts/hooks/pre-push`) runs lint and guard tests. Large tests run on CI.
- Releases need the project's `RELEASE_TOKEN` variable; CI images are pinned (`ci-releases-and-tests.md`).

## 7. Who approves what (`CODEOWNERS`)

| Line | Owners |
|---|---|
| `*` | `@@maintainer`, `@@owner` |
| `/app/plugins/community/` | `@@developer`, `@@maintainer`, `@@owner` |
| `/app/plugins/project/` | `@@developer`, `@@maintainer`, `@@owner` |

- The last matching line wins; roles are not inclusive (so the plugin lines name all three); only direct
  project members count; GitLab reads the file from the **target** branch, so an MR cannot widen its own
  ownership. One approval is enough.
- So a **Developer** (ramaswamy.u's access level on the project, 30) can land a change that touches only a community or
  project plugin; core and `ootb` need a Maintainer or Owner.
- A community or project plugin never needs a core file for its own actions (generated registries).

## 8. How the repo documents itself

- **Documentation records what is true now**, one home per fact. Two sorts of truth: a **fact** (checkable
  against code, a command or a test) and a **principle** ("flexible about X and prescriptive about Y,
  because Z").
- **Never documented:** history ("now", "no longer", "used to", dates, MR or issue numbers), **decisions** (no
  ADRs, no design documents, no `docs/` folder; the debate stays in the work item or MR, the outcome becomes a
  principle or a fact), plans and open questions (they live in GitLab work items; `product.md` lists only
  what is missing today), what the code says plainly, instructions the page already gives.
- **Where things live:**
  - `.kiro/steering/<topic>.md`: a core topic or a contract shared by several plugins. Front matter gives a
    `description`, an `inclusion` (`always` or `fileMatch`) and file patterns. `product.md`'s index of
    steering files is generated by `scripts/ci/check_steering_index.py --write`.
  - A plugin's own facts: its `README.md`, or `app/plugins/**/steering/<name>.md` with a stub of the same name
    in `.kiro/steering/` (front matter plus a `#[[file:...]]` line), so a plugin MR stays plugin-only.
  - **One term per concept** (`naming.md`); a guard test enforces it.
- **Working rules** (`working-rules.md`):
  - The server uses the standard library only (plus Kiro Crew's bundled `boto3`); outside data comes through
    the `glab`, `gws` and `acli` CLIs.
  - **A GET writes nothing.** Every new route, poll or loop states its table calls per request and per minute
    and adds no uncached one (`table-budget.md`).
  - **Close a work item when its work is done** (`Closes #<n>` in the MR; check after the merge).
  - **Keep the documentation true in the same change**, in the file that owns each fact.
  - **Before changing a plugin, open its `README.md`.**
  - **Run preflight before the first push**; run large tests on CI, not locally.
## 9. How a bug or feature request is worked (`bug-and-feature-triage.md`)

- **Arrival:** a GitLab work item of `michael.chirlin/decision-desk`, a Google Chat `@Bug` or `@Feature` tag, a
  right-click Report Bug or Request Feature, an error banner, or a chat message. **Filing and working are
  separate steps**: the chat-tag session and the right-click requests only file a work item, and the bucket
  they leave stays Backlog. A project may install `automated-triager-worker` to start the work for each
  matching work item.
- **Every report passes the same gates in order**, answered by reading and running the code, never by
  guessing ("main" is `origin/main` after `git fetch`):

| Gate | Question | When the answer is no |
|---|---|---|
| 1 | Is it fixed yet? (a bug reproduced on main from a worktree with `./scripts/dev.sh`; a feature looked for under another name) | the proof shows it working on main; the work item closes naming the MR or commit |
| 2 | Is it still relevant? (does the page, plugin or flow it names still exist?) | the work item closes naming what replaced it; restated against the replacement if it has the same problem |
| 3 | Does it fit the principles and belong in DD at all? (a second source of truth, a status roll-up, a GET that writes, core naming a plugin, a UI control for what chat already does; or a problem that is Kiro Crew's, GitLab's, a source's or a team's config) | the session reshapes or declines it and records why in the context; a problem that belongs elsewhere is filed there |

- **A session asks a person only when its best recommendation is not obvious**, or conflicts with something
  already decided.
- **A session a person started that opens an MR for a report finishes it**: merge, close the work item,
  document, complete the bucket. **A session an automation started stops where a person's word is needed.**
- A DD maintainer can skip filing and gates 1 to 3 with **Open Bucket** in the About this modal.
