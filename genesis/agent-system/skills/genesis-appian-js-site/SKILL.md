---
name: genesis-appian-js-site
description: Use when building an Appian JavaScript site (a Web Application site whose pages are a JavaScript front end instead of SAIL interfaces) — designing the web API contract, creating the web APIs and the expression rules behind them through the Appian MCP, writing the JavaScript pages, and building the front-end ZIP the user uploads by hand. For the genesis-appian-dev agent.
---

# Appian JavaScript sites (front-end ZIP + web APIs)

An Appian **JavaScript site** is a site of type **Web Application**. Instead of pages that show SAIL interfaces it
serves a static front end (one ZIP: `index.html` + `assets/`) at `/suite/sites/<url stub>/`. The JavaScript reads
and writes data **only** through the application's **web APIs**, same origin, with the user's Appian session.
Everything here is taken from a working reference application (RSM Board & Committee Tracker, Appian 26.12):
`references/how-js-sites-work.md` says what was seen there and what is still unproven.

**Who does what.** You build the back end through the Appian MCP (record types, groups, constants, process
models, expression rules, web APIs) and write the front end as files, then build the ZIP with
`scripts/build_site.py`. **The user** creates or updates the site by hand: Web Application type, the ZIP, the
attached web APIs (`references/handoff.md`). The MCP has no tool for those site fields; never try to work around it.

All Appian domain rules still apply (genesis-appian-development skill: naming, UUID-qualified references,
`testInputs`, dependency order, the delete confirmation). This skill adds what a JS site needs on top.

## Before you start: confirm with the user
1. The application (existing or new) and its **prefix**; the site's **URL stub** (lower-case, hyphens; it is in
   every asset URL, so changing it later means a rebuild).
2. The **personas** (one Appian group each) and, per persona, the **pages** and the **actions** (create, edit,
   approve, ...). This decides every endpoint and every permission check.
3. The **regular Appian base URL** (`https://<host>`, no trailing slash) for Sign out and links out of the site.
4. That the target environment can host JS sites (feature toggle
   `ae.javascript-user-interface-customer-environment.site-enterprise-web-hosting-enabled`, an allowed site type).
   Your MCP server points at one environment; if it is not the one that hosts the site, stop and say so.
5. The **project folder** for the front-end sources and the build (ask; suggest `<current folder>/<url stub>/`).
6. The look: a design guide, brand colours and fonts (bundled files only), or "Appian default".

## Procedure
1. **Write the API contract first**: `<project>/api-contract.md`, one section per endpoint (method, url alias,
   query parameters or JSON body, the response JSON, who may call it, each status code it returns), plus the
   session response. Both sides are built from it; show it to the user before building (`references/web-apis.md` §1).
2. **Back end, in dependency order** (`references/web-apis.md`): groups → constants (groups, process models, the
   base URL) → record types and relationships → reference data → process models for writes → shared rules
   (`templates/sail/rules-shared.sail`) → per-entity rules (`templates/sail/rules-entity.sail`) → web APIs
   (`templates/sail/web-apis.sail`) → security. Test every `PREFIX_api*` and `PREFIX_prepare*` rule with
   `testRule` as each persona you can, including a caller who must be refused (403) and bad input (400/422).
3. **Front end** (`references/frontend.md`): copy `templates/site/` to `<project>/site/` and adapt it. One route
   per page, one `api()` call per endpoint of the contract, the same JSON keys as the contract.
4. **Build**: `python3 {{GENESIS_HOME}}/skills/genesis-appian-js-site/scripts/build_site.py build --src <project>/site
   --url-stub <stub>`. Fix every ERROR and read every WARNING; repeat until clean. Output:
   `<project>/build/<stub>-site.zip`.
5. **Hand off** (`references/handoff.md`): the ZIP path and sha256, the exact list of web APIs to attach (name,
   alias, UUID), the groups that need Viewer on the site, and what was and was not verified. Remind the user to
   export (download) the application afterwards.
6. **Changes later**: change the contract first, then the rules and web APIs, then the JS; rebuild; hand off the
   new ZIP and any new web API to attach.

## Non-negotiable rules
- **Every request is authorized on the server**, in the rule behind the web API, from the persona groups. The JS
  hides what a user may not do; it never decides it. Record-level security and process model security still apply.
- **Web API bodies are thin**: read the request, call one `PREFIX_api*` rule (GET) or one `PREFIX_prepare*` rule
  then one smart service (POST), answer through `PREFIX_jsonResponse`. Never more than one smart service per call.
- **One JSON shape per entity**, made by its `PREFIX_<entity>ToMap` rule: camelCase keys, ids as numbers, dates
  `YYYY-MM-DD`, date-times ISO UTC, labels next to ids, `can<Action>` flags. Every error is
  `{ok: false, message}`; a validation error adds `errors: [{field, message}]` with `field` = the JSON key.
- **The CSP is fixed** (`script-src 'self'`, `style-src 'self'`; do not ask to change it): no inline scripts, styles,
  `style=` or `on…=` attributes; no CDN, Google Fonts or other external file; no `innerHTML`, `eval`,
  `new Function`. Build the DOM with `createElement`/`textContent`. `build_site.py` enforces this.
- **Calls**: `fetch('/suite/webapi/<alias>', {credentials: 'include'})`; writes also send
  `X-APPIAN-CSRF-TOKEN` from the `__appianCsrfToken` cookie. Only same-origin `/suite/webapi/` URLs.
- **Paths**: every asset URL is `__SITE_BASE__/assets/...` in the sources (the build makes it
  `/suite/sites/<stub>/assets/<name>.<hash>.<ext>`); `index.html` keeps `<base href="__SITE_BASE__/">`; page routes
  are extensionless paths under the site (Appian serves `index.html` for all of them).
- **A way to sign out** on every page: `<appianBaseUrl>/suite/logout`, the base URL from the session response.
- **Accessible by default**: labelled inputs, focus moved to the page title on navigation, errors linked to fields,
  keyboard-usable menus and dialogs, text alternatives for icons (`references/frontend.md` §7).
- **No secrets in the front end**: it runs as the signed-in user; there are no keys or tokens to embed.

## Reference map (paths relative to this skill)
| Work | File |
|---|---|
| How a JS site is stored and served; what is verified vs unproven | `references/how-js-sites-work.md` |
| The contract, web API patterns, rules behind them, security | `references/web-apis.md` |
| Shared / per-entity rules, web API bodies (SAIL to adapt) | `templates/sail/rules-shared.sail`, `templates/sail/rules-entity.sail`, `templates/sail/web-apis.sail` |
| Front-end structure, routing, API client, pages, forms, lists, a11y | `references/frontend.md` |
| Starter front end (copy, then adapt) | `templates/site/` (`index.html`, `assets/js/app.js`, `assets/css/tokens.css`, `assets/css/app.css`) |
| Build, checks, hand-off checklist, report | `references/handoff.md`, `scripts/build_site.py` |
