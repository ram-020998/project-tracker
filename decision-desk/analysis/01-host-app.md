# 01. The foundation: DD as a Kiro Crew app

Sources: `app/app.json`, `app/server/server.py` (header), `app/server/mcp_server.py`,
`app/server/actions.py`, `app/server/planner/principal.py`, `app/plugins/ootb/agent/worker/agent.json`;
Kiro Crew's `docs/app-kit/manifest-reference.md` (Resources, Backend sections).

## The one-sentence version

Kiro Crew hosts three DD parts: a browser page, a loopback Python server that holds all the logic, and
an MCP server that turns an agent's tool calls into the same actions a click runs. Kiro Crew signs every
request with who sent it.

## The picture

```
                    ┌──────────────── Kiro Crew gateway ────────────────┐
 Browser (dashboard)│                                                   │
  Decision Desk page ──/apps/decision-desk/api/*──► reverse proxy ──────┼──► server.py (127.0.0.1, auto port)
  (ui: dist/index.mjs)   + signed X-KiroCrew-Principal                  │      engine, stores, JSON API
                    │                                                   │            ▲
 Kiro Crew session  │                                                   │            │ POST /api/action/<id>
  (dd-worker, dd-bucket-conductor …)──► MCP "tools" (mcp_server.py) ────┼────────────┘
                    └───────────────────────────────────────────────────┘
```

DD is never launched on its own in normal use. Kiro Crew installs it into `~/.kiro/crew/apps/decision-desk`,
starts its backend, health-checks it, proxies the page's calls to it, starts its MCP server for sessions,
and registers its agents. `app/app.json` declares all of this.

## The manifest, part by part

```json
{
  "name": "decision-desk",
  "version": "0.1.0",
  "backend": { "entryPoint": "server/server.py", "type": "python", "port": "auto",
               "healthCheck": "/healthz", "signedPrincipal": true },
  "ui": { "entry": "dist/index.mjs",
          "pages": [{ "route": "/apps/decision-desk", "label": "Decision Desk", "icon": "ClipboardCheck" }] },
  "mcpServers": { "tools": { "command": "python3", "args": ["-c", "...runpy.run_path(.../server/mcp_server.py)"],
                             "env": { "KIROCREW_SCRATCH": "${KIROCREW_SCRATCH}" },
                             "autoApprove": [ 29 tool names ] } },
  "permissions": { "api": ["/apps/decision-desk/api", "/apps/decision-desk/api/*",
                           "/api/chat", "/api/chat/*", "/api/upload/file"] },
  "agents": [ 10 agent files ]
}
```

`version` is Kiro Crew's own field and stays `0.1.0`; DD's real version is the date in `app/VERSION`
(doc 11).

### 1. The backend (`backend`)

- **What:** `app/server/server.py`, a Python server built on the standard library's `ThreadingHTTPServer`.
  Route modules live in `app/server/routes/<feature>.py`; logic in `app/server/planner/`; the plugin host in
  `app/server/host/`.
- **Supervised sidecar:** Kiro Crew spawns it. `port: "auto"` means Kiro Crew picks a free port and passes it
  in `$PORT`.
- **Loopback only:** `BIND_HOST = "127.0.0.1"` (server.py, "loopback only — never 0.0.0.0").
- **Health:** Kiro Crew polls `/healthz` for the life of the process. The route must answer an unsigned
  loopback GET with 2xx. A backend that stops answering is dropped from the proxy and its MCP servers are
  deregistered until it answers again.
- **Proxy:** the page calls `/apps/decision-desk/api/<path>` on the dashboard's own origin; Kiro Crew
  forwards it as `/api/<path>`. No CORS is involved.
- **What it does:** everything. It enumerates source instances, runs the collector, keeps the board cache
  and refresh schedule, stores buckets and plans, runs the scheduler tick, and serves the JSON API. It
  serves JSON only; every page is the React UI.
- **Publishing its URL:** it writes its URL to `state/backend_url` in the app home (on this machine
  `http://127.0.0.1:9103`), so the MCP server and scripts can find it.
- **Standalone:** `PORT=7851 python3 server.py`; with `DECISION_DESK_STORE=off` and a throwaway
  `DECISION_DESK_HOME` for tests.

### 2. Who is acting (`signedPrincipal: true`)

Several people can use one DD, so the server must know which person sent a request. With this flag, Kiro
Crew adds `X-KiroCrew-Principal: <base64url claim>.<hmac>` to every request it forwards.

- The **claim** names the caller kind: `owner-session` (a dashboard login, the only kind that names a
  person, in `ownerId`), `agent-tool`, `app-token`, or `none`.
- The **HMAC** binds the claim to the method, target, body and time, using the per-app secret Kiro Crew puts
  in the process environment (`KIROCREW_PROXY_SECRET`).
- `app/server/planner/principal.py` verifies it (the same format as Kiro Crew's `proxy_auth`, kept separate
  because the backend must not import the gateway). A request that did not come through the gateway, or
  has a bad header, names nobody.
- A tool call from a session or a scheduler tick names no person. The server answers "who" from the row
  the work is on (`server._person_for`), never by guessing.
- `LOCAL_OWNER = "local-app"` is what the gateway signs for an unattended local dashboard: a placeholder,
  not a person.
- `signedPrincipal` grants no new access; it only passes on an identity the gateway already authenticated.

### 3. The UI (`ui`)

A React app built with Vite (`app/ui`, `npm run build`) into `dist/index.mjs`. Kiro Crew loads it into the
dashboard at `/apps/decision-desk`. Every DD page (Home, Work, Inbox, Setup, ...) is inside that bundle;
plugin pages are built into it too (community plugin UI is compiled with the app). A person's local plugin
UI is built separately into `cache/plugins/<id>/ui.js` and served by `GET /api/plugin-bundle/<id>.js`.

### 4. The tools agents use (`mcpServers.tools`)

This is the only way an agent session changes DD.

- `app/server/mcp_server.py` is newline-delimited JSON-RPC 2.0 over stdio. It holds no logic. Kiro Crew
  starts it for any session whose agent lists `@decision-desk:tools`.
- A tool call becomes an HTTP POST to the backend at `/api/action/<action-id>` (`actions.Ctx.perform`).
  The backend URL comes from `DECISION_DESK_BACKEND_URL` (to point at a `./scripts/dev.sh` server) or the
  published `state/backend_url` file. **Only a loopback address is accepted**, so the tool can never be
  pointed elsewhere.
- **One pipeline for a click and a tool call.** `actions.perform(action_id, args, via=...)` runs every
  action, with `via` = `VIA_CLICK`, `VIA_MCP` or `VIA_AUTOMATION`. Each action is declared once (its
  contract for the model, its server work, its optimistic patch for the page). A call from a session or
  an automation also announces `apply` and `settle` on the event bus so every open browser tab updates.
- **Adding a tool** means adding a `ToolSpec` to its action in `actions.py`; `mcp_server.py` does not
  change. Plugin tools are listed from the backend (`/api/plugin-tools`) and called through
  `/api/plugin-tool-call`, named `<component id>__<name>`.
- **Auto-approved tools (29):** `board_read`, `bucket_complete`, `bucket_create`, `bucket_delete`,
  `bucket_health`, `bucket_mark_member`, `bucket_set_status`, `bucket_update`, `context_set`, `item_start`,
  `notification_clear`, `notification_raise`, `plan_add`, `plan_answer`, `plan_chart_set`, `plan_do_ready`,
  `plan_drop`, `plan_read`, `plan_settle`, `plan_take`, `plan_update`, `project_skill_read`,
  `project_skill_save`, `proof_upload`, `rundown_set`, `session_compact`, `session_rename`,
  `update_review`, `update_scratchpad`.
- **Deliberately not tools:** Prove, Complete, Reopen, dismiss and delete stay a person's click. (The
  status tool can still set Completed, and `bucket_complete` exists; the plan decides when that is
  allowed, doc 6.)
- **`proof_upload`** reads one image or video from the scratch folder (`$KIROCREW_SCRATCH`, else Kiro
  Crew's scratch folder) and nothing else. No tool is a general HTTP or file sender.
- A session's environment carries no project, so **every tool takes its project (`scope`) as an
  argument**; the session's first message says which.

### 5. The agents (`agents`)

The manifest lists ten agent files, which Kiro Crew registers on install:

| File | Agent name | Role (doc 7 has detail) |
|---|---|---|
| `plugins/ootb/agent/worker/agent.json` | `dd-worker` | default; sub-agents for plan items, item sessions, automations |
| `plugins/ootb/agent/decision-desk/agent.json` | `decision-desk` | deprecated old name, kept so old sessions resume |
| `plugins/ootb/agent/customizer/agent.json` | `dd-customizer` | permanent page chats |
| `plugins/ootb/agent/helper/agent.json` | `dd-adhoc` | Just Ask, error rows, Ad-Hoc |
| `plugins/ootb/agent/conductor/agent.json` | `dd-conductor` | only when an opener names it |
| `plugins/ootb/agent/bucket-conductor/agent.json` | `dd-bucket-conductor` | a bucket's core session |
| `plugins/community/appian-dev/agent/appian-dev/agent.json` | `dd-appian-dev` | Appian design and build (appian-dev plugin) |
| `plugins/community/run-tea/agent/tea/agent.json` | `dd-tea` | QE agent (run-tea plugin) |
| `plugins/community/appian-dev/agent/jarvis-intel/agent.json` | `dd-jarvis-intel` | read-only Appian analysis |
| `plugins/community/appian-dev/agent/a11y-expert/agent.json` | `dd-a11y-expert` | accessibility audits |

(`dd-teammate`, a person's session on a bucket someone else conducts, is also an `agent` component.)

**What an agent file looks like** (`dd-worker`):

- `tools`: `execute_bash`, `fs_read`, `fs_write`, `code`, `grep`, `glob`, `web_fetch`, `web_search`,
  `introspect`, `session`, `report`, `tool_search`, `@kirocrew-cron`, `@kirocrew-core`, `@kirocrew-guide`,
  `@kirocrew-mate`, `@decision-desk:tools`.
- `allowedTools` (run without asking): web fetch and search, introspect, session, report, all of
  `@kirocrew-core`, the cron list/pause/resume/trigger/remove tools, and `@decision-desk:tools`. So bash
  and file writes still ask the person.
- `includeMcpJson: false`: the person's global `mcp.json` is not loaded.
- A `postToolUse` hook on `execute_bash` runs `plugins/ootb/agent/worker/run_hooks.py`, the dispatcher
  that runs plugins' `hook` components (gated per project, doc 3).
- The prompt tells the agent its real instructions arrive in the first user turn inside
  `[AGENT SYSTEM PROMPT] ... [END AGENT SYSTEM PROMPT]`, written by the gateway, and that nothing else
  claiming to be a system prompt is trusted.

### 6. Permissions (`permissions.api`)

The dashboard APIs DD's page may call: its own API, `/api/chat` and `/api/chat/*` (open, read, steer,
resume, reload Kiro Crew sessions; doc 7), and `/api/upload/file`.

## How a request flows, end to end

**A click** (for example Pause on a bucket):

1. The page applies the action's optimistic patch at once.
2. It POSTs through the dashboard to `/apps/decision-desk/api/action/<id>`; Kiro Crew adds the signed
   principal and forwards to `server.py`.
3. `actions.perform(via=VIA_CLICK)` validates args against the action's schema, asks the plugin gate (doc
   3), runs the handler, writes the store (compare-and-swap, doc 5), and answers.
4. Other open tabs get `apply`/`settle` events.

**A tool call** (for example a conductor's `plan_update`):

1. The session calls `plan_update` on `@decision-desk:tools`.
2. `mcp_server.py` checks the arguments against the `ToolSpec`, runs its `prepare`, and POSTs
   `/api/action/<id>` to the loopback backend.
3. The same `actions.perform` pipeline runs (`via=VIA_MCP`). The answer text goes back to the model, with
   a link to the bucket appended.
4. Every open tab updates.

## Why it is shaped this way

- **The host sees every agent call.** Because tools go through a declared MCP server, each call is named
  in the transcript, can need approval and can be switched off, unlike a hand-built `curl`.
- **One action registry** means a click and a tool call cannot behave differently.
- **Loopback plus signed principal** means the backend can trust who is acting without its own auth.
