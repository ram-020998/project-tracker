# The back end of a JS site: contract, web APIs, rules, security

Templates: `templates/sail/rules-shared.sail`, `templates/sail/rules-entity.sail`, `templates/sail/web-apis.sail`.
They use the authoring syntax (`rule!`, `cons!`, `'recordType!{uuid}Name.fields.{uuid}field'`); an application
export shows the same code compiled to `#"<uuid>"` form, which you never write.

## 1. Write the API contract first
`<project>/api-contract.md` is the single source both sides are built from. One section per endpoint:

```
### GET PREFIX_items  — web API "PREFIX Items"
Who: users, admins (else 403)
Query: q (text, name contains), statusId (int), sort (name|dueDate|updatedAt|status, default updatedAt),
       dir (asc|desc, default desc), startIndex (int >= 1, default 1), batchSize (1..500, default 25)
200: {ok: true, items: [Item], totalCount, startIndex, batchSize}
403: {ok: false, message}
Item: {id, name, description, statusId, statusName, dueDate "YYYY-MM-DD", ownerUsername, ownerName,
       updatedAt ISO-UTC, updatedByName, canEdit}
```

Name everything after the contract: web API **name** `PREFIX <Resource> [Action]` ("PREFIX Item Save"); **url
alias** lower-case snake case, the prefix first (`prefix_item_save`; it must be unique in the environment);
rules `PREFIX_api<Resource>` for each GET, `PREFIX_prepare<Resource><Action>` for each write, `PREFIX_<entity>ToMap`
for each JSON shape. Query-parameter and body keys are camelCase and identical in the contract, the web API body
and the JS.

### The endpoints every JS site has
| Endpoint | Purpose |
|---|---|
| `GET prefix_session` | The first call. `{ok, user: {username, name, email}, roles: {is<Persona>...}, lookups: {<list>: [{id, label}]}, appianBaseUrl, today: "YYYY-MM-DD"}`. The JS keeps it for the whole visit: navigation, guards, dropdowns, Sign out. |
| `GET prefix_<entities>` | A list: filters, whitelisted sort, paging, `totalCount`. Add `scope=mine|all` when one persona sees its own rows and another sees all. |
| `GET prefix_<entity>?id=N` | One record with what its detail page needs (history, related rows). 400 bad id, 404 missing or not visible. |
| `POST prefix_<entity>_save` | Create (no `id` in the body) or update (`id`). |
| `POST prefix_<entity>_<action>` | One endpoint per business action (approve, cancel, assign...). Never a generic "update any field" endpoint. |

Add only what the pages need; each extra endpoint is more surface to secure.

## 2. The response contract (every endpoint)
- Every answer goes through `PREFIX_jsonResponse(statusCode, body)` (`a!httpResponse`, JSON content type,
  `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, body via `a!toJson`).
- Success: `{ok: true, ...}`. Failure: `{ok: false, message: "<a sentence the user can act on>"}`.
- Validation failure (422) adds `errors: [{field, message}]`, `field` being the JSON key of the input.
- Status codes: **200** done · **202** accepted, the process has not finished (still `ok: true`) · **400** a
  malformed request (missing or non-numeric id) · **403** this user may not · **404** not found or not visible to
  this user · **422** invalid data · **500** the write failed. **401** comes from Appian itself when the session
  has ended (the JS shows "sign in again").
- Messages never contain stack traces, SQL, UUIDs or other users' data.

## 3. GET web APIs
The body is an adapter (`templates/sail/web-apis.sail`):
```
a!localVariables(
  local!qp: index(http!request, "queryParameters", a!map()),
  rule!PREFIX_apiItems(q: tostring(index(local!qp, "q", "")), ...)
)
```
- Every query parameter is read with `index(local!qp, "<name>", "")` and passed as **Text**; a missing one is "".
- The `PREFIX_api*` rule (inputs all Text) does the work, in this order:
  1. **Authorize**: `local!roles: rule!PREFIX_getCurrentUserRoles()`; refuse with 403 before querying anything.
  2. **Parse and clamp**: `tointeger()` for ids and numbers, `PREFIX_parseIsoDate` for dates (never `datevalue`),
     `trim()` for text; clamp `startIndex >= 1` and `1 <= batchSize <= <max>` with a default.
  3. **Whitelist the sort**: an `a!map(jsName: <field reference>, ...)`; an unknown name falls back to the default.
     Never build a field reference from user input. Add the primary key as a second sort so paging is stable.
  4. **Query** with `a!queryRecordType`: `fields: rule!PREFIX_get<Entity>QueryFields()` (otherwise only the key comes
     back), every filter with `applyWhen` so an empty parameter adds no filter, `fetchTotalCount: true` for lists.
     Nested OR/AND groups go in `logicalExpressions`, not in `filters`.
  5. **Map** each row with `PREFIX_<entity>ToMap` and answer `{ok, items, totalCount, startIndex, batchSize}`.
- A "mine" scope filters on the owner field `= loggedInUser()` on the server; never trust a username sent by the JS
  for that.
- Summary numbers for a dashboard (KPIs) are computed by a rule and returned with the list (`kpis`), not counted
  in the JS from one page of rows.

## 4. POST web APIs (writes)
```
a!localVariables(
  local!rawBody: tostring(index(http!request, "body", "")),
  local!payload: if(a!isNullOrEmpty(local!rawBody), a!map(), a!fromJson(local!rawBody)),
  local!prep: rule!PREFIX_prepareItemSave(payload: local!payload),
  if(local!prep.status <> 200,
    rule!PREFIX_jsonResponse(statusCode: local!prep.status,
      body: a!map(ok: false, message: local!prep.message, errors: a!defaultValue(local!prep.errors, {}))),
    a!startProcess(processModel: cons!PREFIX_PM_SAVE_ITEM, processParameters: a!map(item: local!prep.record, ...),
      isSynchronous: true, onSuccess: ...200..., onError: ...500..., onIncomplete: ...202...))
)
```
- The body arrives as text in `http!request.body`; parse it once with `a!fromJson`.
- The **prepare** rule (input `payload`, a Map) decides everything and writes nothing. Its checks, in order:
  persona allowed (403) → for an update, the record exists and is visible (404) → this user may change it, e.g. owner
  or admin (403) → business state allows it, e.g. only Pending can be approved (403 or 422) → validation (422, via
  `PREFIX_validate<Entity>`). It returns `{status, message, errors, record, isUpdate, ...}`.
- The prepare rule builds the record itself. **Server-owned fields never come from the payload**: owner, created
  and updated by/at, status after an edit, approver. Read the existing record for an update and copy them over.
- Validation (`PREFIX_validate<Entity>`) returns `errors` as `{field, message}` and the normalized values. Check
  required fields, lengths, formats, ranges, and every id against its lookup list (a forged id must fail).
- **Write through a process model** (as the sample does) when the write needs record events (an audit trail),
  several record types, or follow-up steps: `a!startProcess(..., isSynchronous: true)` so the click waits;
  `onSuccess` 200, `onError` 500, `onIncomplete` 202. The process model takes the record (and flags) as process
  parameters, writes with a Write Records node that captures record events, and every persona that may POST needs
  **Initiator** on it.
- **Or write directly** with `a!writeRecords(records: ..., onSuccess: ..., onError: ...)` for a simple write without
  record events (`fv!recordsUpdated` holds the saved rows, so you can return the new id). This variant is not in
  the reference sample: report it as unproven.
- One smart service per call. Two writes in one body fail the call and may leave the first written.
- Make writes safe to repeat where you can (the JS disables the button while a call is in flight, but a retry after
  a timeout can still arrive): for example, approving an already approved item returns 422 "already approved".

## 5. The JSON shape of an entity (`PREFIX_<entity>ToMap`)
- camelCase keys, the same shape from every endpoint that returns the entity.
- ids as numbers; text as `""` when null; dates `YYYY-MM-DD` (`PREFIX_formatDate`); date-times ISO-8601 UTC
  (`PREFIX_formatDateTime`); users as `<role>Username` plus `<role>Name`.
- Labels of related lookups next to their ids (`statusId`, `statusName`); a colour or icon key if the UI needs one.
- Derived booleans the UI needs (`isCurrent`, `isOverdue`) computed on the server, with `today()` there.
- Permission flags `canEdit`, `canApprove`, ... computed from the record and the roles. The JS shows an action only
  when its flag is true; the prepare rule checks the same condition again.

## 6. Security checklist (do every item; report any you could not)
- One group per persona; a Group constant for each; `PREFIX_getCurrentUserRoles` checks membership against the
  constants (never a group name).
- Each web API: **Viewer** for the persona groups that call it, **Administrator** for the admin group.
  `createWebApi` with `appUuid` applies the application's default security: read it back (`getWebApi`) and tell
  the user what to change if it is not right.
- Record types: the personas can view the records their endpoints query; add record-level security when a persona
  may see only some rows (the endpoint's own filter is not a security boundary on its own).
- Process models: **Initiator** for every persona that triggers the write.
- The front-end ZIP document and the site: readable by / Viewer for the persona groups (the user sets the site).
- Rules and constants need no runtime grant.
- Nothing in a response that the caller's persona may not see; `scope=all` style switches checked against roles.
- Logging off (`loggingEnabled: false`) unless the user asks for it; never log a request body with personal data.

## 7. Testing what you can (no site testing yet)
- `testRule` every `PREFIX_api*`, `PREFIX_prepare*` and `PREFIX_validate*` rule: valid input, empty input, bad ids,
  bad dates, a sort name outside the whitelist, a too-large batch. Test as each persona you can sign in as; at least
  confirm the 403 branch by reading it.
- Read every web API back with `getWebApi` and check method, alias, the one rule it calls and the parameter names
  against `api-contract.md`.
- Say in the report which endpoints were exercised only through their rules (all of them, until the user tries
  the site) and that the site itself was not tested.
