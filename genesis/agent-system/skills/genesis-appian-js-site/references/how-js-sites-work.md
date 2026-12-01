# How an Appian JavaScript site works

Source: the export of a working application, "RSM Board & Committee Tracker" (Appian 26.12.0.40, site
"RBC Boards & Committees Portal", URL stub `rbc-boards-committees`), its front-end ZIP, and Appian's early-adoption
notes ("JavaScript UIs - Early Adoption Steps"). Facts marked **seen** are in those files; **unproven** ones are
not, so say so in your report when you rely on them.

## 1. The objects

| Object | What it holds for a JS site |
|---|---|
| **Site** (type Web Application) | No pages. Its export carries `ewhEnabled = true` ("enterprise web hosting"), `ewhDocumentUuid` = the front-end ZIP document, and one `ewhWebApiUuids` entry per web API the front end may call (**seen**). Site security: Viewer for the persona groups, Administrator for the admin group. |
| **Document** | The front-end ZIP itself, an ordinary Appian document in an application folder; the readers are the site's user groups (**seen**). |
| **Web APIs** | The whole data surface of the site: one per endpoint (**seen**: 6 GET, 2 POST). Viewer for the persona groups, Administrator for the admin group. |
| **Expression rules** | All logic: one `*_api<Endpoint>` rule per GET endpoint and one `*_prepare<Action>` rule per write, plus shared helpers (JSON response, roles, date formatting, lookups, record-to-JSON maps). The sample has **no interfaces at all**. |
| **Process models** | The writes (create/update, approve), started synchronously from the POST web APIs so record events (the audit trail) are written (**seen**). |
| **Groups + constants** | One group per persona, a constant per group (roles are checked against constants), a constant per process model, and a constant for the regular Appian base URL (**seen**). |

The site object's `ewh*` fields can only be set in the Site Designer. The Appian MCP's `createSite`/`updateSite`
know pages of type INTERFACE, RECORD_LIST and ACTION only: **the user creates and updates the JS site by hand**.

## 2. How it is served (seen in the sample)
- The front end lives at `/suite/sites/<url stub>/`; `index.html` is at the root of the ZIP. Every page path
  under the site (extensionless, such as `/suite/sites/<stub>/items/5/edit`) serves `index.html`, and the
  JavaScript routes on `location.pathname` with the History API (the early-adoption notes give the same rule).
- `index.html` sets `<base href="/suite/sites/<stub>/">` and loads every CSS and JS file by an **absolute** URL
  under `/suite/sites/<stub>/assets/`. Asset file names carry a content hash (`app.e8192606cf.js`).
- The JavaScript calls `/suite/webapi/<alias>` on the **same origin** with `credentials: "include"`. Appian handles
  authentication: the browser's Appian session is the identity, and `loggedInUser()` in the web API is that user.
- Writes (POST) send the `X-APPIAN-CSRF-TOKEN` header with the value of the `__appianCsrfToken` cookie.
- The sample keeps a constant with the **regular Appian domain** and sends it to the JS in the session response,
  for Sign out (`<base>/suite/logout`) and links to Tempo/Designer. Its description says the site may be served
  from another host than the regular domain (**unproven** in detail; always build such links from the constant).

## 3. The Content Security Policy
Appian serves the site with `script-src 'self'` and `style-src 'self'` and it may not be changed (early-adoption
notes). In practice:
- No inline `<script>` code, no `<style>` element, no `style="…"` attribute, no `onclick="…"`-style attributes.
- No script, stylesheet, font or image from another host: bundle Font Awesome, web fonts and logos under `assets/`.
- No `eval`, `new Function`, string `setTimeout`. The sample also avoids `innerHTML` entirely and builds the DOM
  with `createElement`/`textContent` (that also makes HTML injection impossible); do the same.
- Changing an element's look = toggling a CSS class. Icons: an empty `<span data-g="&#xf015;">` drawn by
  `.i::before { content: attr(data-g); font-family: FontAwesome; }` in bundled CSS (**seen**).

## 4. The environment (early-adoption notes)
- Feature toggle `ae.javascript-user-interface-customer-environment.site-enterprise-web-hosting-enabled` on, and the
  feature switched on in the Admin Console (Permissions tab).
- Only some site types can host it: sites-customer, sites-strict-customer, japan-customer, canada-customer,
  sites-bug-bounty, sites-customer-test, sites-preview. Engineering's sandbox:
  `https://juice-customer-test-daily.appiancloud-test.com/suite/` (the sample was built there).
- Sandboxes can be taken down: after any work, the user exports (downloads) the application.

## 5. Not yet seen (say so if you depend on it)
- The size limit of the ZIP, file types the host refuses, and response headers (caching) for site files. Hashed
  asset names make caching safe whatever the headers are; `index.html` is not hashed.
- Whether replacing the ZIP document's content (a new version of the same document) is picked up by the site
  without re-selecting it in the Site Designer. The user does the upload; tell them to check the live site.
- Web API methods other than GET and POST (PUT, DELETE). The sample uses POST for every write; do the same.
