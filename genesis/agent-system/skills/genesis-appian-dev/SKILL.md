---
name: genesis-appian-dev
description: Use before any Appian MCP call by the genesis-appian-dev agent — where the Appian domain skill is, how the Appian MCP server is wired, the scope limits (no site testing yet), the Genesis Hub cautions and the Hub site repo (genesis-hub-site), credential handling and how to refresh the domain skill from the server bundle.
---

# Appian development through the Appian MCP

## The domain skill: genesis-appian-development
`{{GENESIS_HOME}}/skills/genesis-appian-development/SKILL.md` holds all Appian knowledge: rules that always apply,
conventions, live-verified gotchas, the reference map and the dependency order. Read its SKILL.md whole at the start
of a task, then load the references its **Reference Map** names for each piece of work (paths are relative to that
skill folder). It wins over memory and over any other Appian skill your skill tool lists (such as `appian`, an older
copy whose conventions differ, e.g. the primary-key name).

## The server
The profile declares one MCP server, `appian`: `/opt/homebrew/bin/uv run --directory <APPIAN_MCP_DIR> python -m
lcp_mcp_server`, with `LCP_URL`, `LCP_AUTH_METHOD`, `USERNAME`, `PASSWORD` rendered at install from the git-ignored
`{{TRACKER}}/agent-system/install.conf` (`APPIAN_*` keys; template `install.conf.example`). Its tools show as
`@appian/<tool>` and are auto-approved (`allowedTools` + an `mcp` rule `appian/*`); the global `~/.kiro/settings/mcp.json`
is not loaded (`includeMcpJson: false`).

If no `@appian` tool is listed, the server did not start or did not authenticate: say so and stop. Tell the user to
check the `APPIAN_*` keys in install.conf, run `{{TRACKER}}/agent-system/update.sh`, and start a new session. Never
work around it with another server.

## Scope for now
- JavaScript sites (Web Application sites): follow `{{GENESIS_HOME}}/skills/genesis-appian-js-site/SKILL.md`. You
  build the web APIs, their rules and the front-end ZIP; the user creates/updates the site, uploads the ZIP and
  attaches the web APIs by hand (the MCP cannot set those site fields).
- No site testing: skip the domain skill's "Test before you report done" site step and `references/site-testing.md`
  (no SAIL CLI runs) until the user turns testing on. Saving and `testInterface` renders still apply. Say in every
  report that the site was not tested.
- Report the type, name and UUID of every object created or changed, the environment URL, and what was not verified.

## Genesis Hub (the `Genesis Hub` Appian app)
Its Web API contract is frozen (ADR-064); collaboration rules in ADR-063 and ADR-065. Before touching it read lessons
L-071 (the local emulator hid a contract mismatch), L-078 (live Appian differs from the documented contract) and
L-084 (`a!fromJson` turns date-looking strings into datetimes; null text comes back as `""`). A contract change needs
a Genesis spec first: hand it to genesis-spec.

**The Genesis Hub site** (ADR-092) is part of Genesis: the Hub's read-only JavaScript site, with its sources in the repo
`{{REPOS}}/genesis-hub-site` (branch `main`, untagged; area `hub-site`). That repo is the project folder for all Hub
site work: start at its `docs/README.md`, which routes to its architecture, porting procedure, backend cookbook,
verification and the Genesis sync log. It is GET-only (`gh_mui_*` web APIs, `GH_MUI_*` rules) and never edits the
contract's `GH_*` objects. Commit locally there; never push or tag. Each hand-off records the uploaded ZIP's sha256.

## Credentials
Never print, echo or write the Appian password or token, and never read install.conf or the installed profile
(`~/.kiro/agents/genesis-appian-dev.json` holds the rendered values). If a secret reaches any output, tell the user to
rotate it (L-100).

## Refreshing the domain skill (genesis-docs)
The source is the skill bundled with the Appian MCP server, `<APPIAN_MCP_DIR>/skills/appian/` (its `.bundle-manifest`
gives the bundle version and a sha256 per file). The copy differs from it in one line: SKILL.md's frontmatter `name`
is `genesis-appian-development` (the installer requires name = folder). To refresh: replace the folder's contents with
the bundle's, restore that `name` line, run the agent-system tests, `update.sh --dry-run`, then ask the user to run
`update.sh`. Never edit the copy's content by hand; a fix belongs upstream in the server's skill.
