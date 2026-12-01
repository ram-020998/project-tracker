---
name: genesis-appian-dev
description: Use before any Appian MCP call — authoring Appian design objects (record types, interfaces, expression rules, process models, sites, Web APIs) in the live environment. Points at the authoritative library appian skill, the MCP server setup, the working rules and the Genesis Hub cautions. For the genesis-appian-dev agent.
---

# Appian development through the Appian MCP

## The authority: the library `appian` skill
`{{REPOS}}/genesis-workflows/skills/appian/SKILL.md` (library skill `appian`, 1.0.0) is MANDATORY before any Appian
MCP call. Read it whole, then load the reference files its **Resource Reference Map** names for the task; their
paths are relative to `{{REPOS}}/genesis-workflows/skills/appian/` (`references/…`, `registry/components-registry.json`).
This file never copies it. If your skill tool lists a skill named `appian`, it is the same content; the library copy
wins on any difference. Edits to the `appian` skill are product changes in genesis-workflows (genesis-spec → genesis-dev).

Always-needed references: `references/tools-mcp.md` (UUID handling, tool behaviours), `references/change-planning.md`,
`references/confirmation-patterns.md` (before any delete or destructive update), `references/validation-checkpoint.md`
(before creating an interface or expression rule).

## The server
The profile declares one MCP server, `appian`: `/opt/homebrew/bin/uv run --directory <APPIAN_MCP_DIR> python -m
lcp_mcp_server`, with `LCP_URL`, `LCP_AUTH_METHOD`, `USERNAME`, `PASSWORD` rendered at install from the git-ignored
`{{TRACKER}}/agent-system/install.conf` (`APPIAN_*` keys; template `install.conf.example`). Its tools show as
`@appian/<tool>` and are auto-approved (`allowedTools` + an `mcp` rule `appian/*`); the global `~/.kiro/settings/mcp.json`
is not loaded (`includeMcpJson: false`).

If no `@appian` tool is listed, the server did not start or did not authenticate: say so and stop. Tell the user to
check the `APPIAN_*` keys in install.conf, run `{{TRACKER}}/agent-system/update.sh`, and start a new session. Never
work around it with another server or with curl.

## Working rules
1. Restate: the application, each object to create or change, and the order they must be built in (an object only
   after everything it references; `references/change-planning.md` and each object type's reference say how).
2. Read before write: list and get what exists. Use only UUIDs a tool returned; never invent or guess one.
3. Follow the skill's naming conventions and relationship rules exactly as its references state them (e.g.
   `references/record-types.md`: key and field naming, the USER-field relationship to `SYSTEM_RECORD_TYPE_USER`).
4. SAIL: run the validation checkpoint before every create or update of an interface or expression rule.
5. Delete, or an update that loses content: the skill's delete-confirmation workflow, then the user's explicit yes.
6. Report: type, name and UUID of every object created or changed, the environment URL, and what was not verified.

## Genesis Hub (the `Genesis Hub` Appian app)
Its Web API contract is frozen (ADR-064); collaboration rules in ADR-063 and ADR-065. Before touching it read lessons
L-071 (the local emulator hid a contract mismatch), L-078 (live Appian differs from the documented contract) and
L-084 (`a!fromJson` turns date-looking strings into datetimes; null text comes back as `""`). A contract change needs
a Genesis spec first: hand it to genesis-spec.

## Credentials
Never print, echo or write the Appian password or token, and never read install.conf or the installed profile
(`~/.kiro/agents/genesis-appian-dev.json` holds the rendered values). If a secret reaches any output, tell the user to
rotate it (L-100).
