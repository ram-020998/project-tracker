Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Post-Change Verification

After creating or modifying any Appian design object, re-read it to confirm the change applied correctly. Don't assume success from a non-error response — verify the actual state matches your intent. When objects reference each other, check both ends: a reference is only correct if the object it names exists and has what the reference expects. Individual creates succeeding does not prove the wiring.

### What to Verify

| Object | Re-read and confirm | Cross-references to check |
|---|---|---|
| Record type | name, plural name, description; from the source configuration, every field's type, primary key and length. With `createTable: true`, the table name, data source UUID and schema | — |
| Relationship | `listRecordTypeRelationships`: the name, type (ONE_TO_MANY, MANY_TO_ONE, ONE_TO_ONE) and target record type UUID | each direction the design traverses exists on the record type it is traversed from (below) |
| Interface | name, description; each input's name, type and `multiple`; the expression you sent comes back unchanged | every `ri!` in the expression has a matching input with the right name and type |
| Expression rule | name, description, inputs, expression body | the body's `ri!` names match the inputs |
| Process model | nodes, variables, connections; the security group name matches an existing group | `startForm.interfaceUuid` is an existing interface; each `inputMap` key is an input on that interface and each value a process variable on the model; a User Input Task's `forms.interfaceUuid` exists; a Write Records node's record type exists; `rule!` calls in script tasks resolve |
| Record type action / view | `listRecordTypeActions`, `listRecordTypeViews` | an action's `processModelUuid` is an existing process model; a view's `interfaceExpression` calls an existing interface through `rule!` |
| Site | all pages, in the right order, with visibility set where needed | each page's `targetUuid` is an existing interface; each `visibilityExpr` is a valid expression (`"true"`, `"false"` or a group check) whose `cons!` constants exist and are of type GROUP |
| Web API | name, URL alias, HTTP method, request body type, expression body | — |
| Constant, group, folder, document | name, type, value (constants), parent (folders, groups) | — |
| Any object created with `appUuid` | it appears when you list that type scoped to the application | if not, add it with `addObjectsToApplication` |

### When to Skip Verification

- Deleting an object — if the delete call succeeds, the object is gone; no need to re-read
- Listing objects — read-only operations don't change state; nothing to verify
- Simple metadata updates (renaming an object) — low risk; verify only if the rename is critical to downstream references

### Relationship Directions

A relationship is traversable only from the record type that declares it (see `relationship-patterns.md` "Bidirectional Relationship Rule"). Verify each direction the design uses: after a MANY_TO_ONE on the FK side, if the design also queries from the target (a grid of a customer's cases), list the target's relationships for the ONE_TO_MANY, and the same in reverse. For many-to-many through a junction table, the junction needs a MANY_TO_ONE to each entity, and each entity that lists its links needs a ONE_TO_MANY to the junction.

## Discrepancy Handling

When verification reveals a mismatch between what you intended and what actually exists, diagnose the issue and attempt a corrective action.

### Common Discrepancies and Corrections

| Symptom | Likely cause | Correction |
|---|---|---|
| A field you sent in `fields` is missing from the record type | invalid `fieldType` or a malformed definition | get the current source configuration, add the field with a valid type, update with the complete field list |
| A query, grid or reference needs to traverse from a record type with no relationship that way (`'recordType!Customer.relationships.cases'` does not exist) | the relationship was added only on the other record type, or the second add failed; a one-sided relationship is valid but not traversable from the other end | add the relationship on the record type you traverse from — a ONE_TO_MANY on Customer to Case, using the same common fields as Case's MANY_TO_ONE |
| The expression uses `ri!inputName` but the interface has no such input | the input was not added, or the add failed | add the input with the right name and type, then re-check the expression |
| The interface expression comes back empty or a placeholder | the update failed silently or had a syntax error | re-send the expression with every `ri!` matching an input |
| A start form's `inputMap` names an interface input that doesn't exist | the input was renamed or the mapping used the wrong name | fix the `inputMap` key, or add the input to the interface |
| A created object is not in the application's inventory | `appUuid` was not passed, or the association failed | `addObjectsToApplication` with the object's UUID and type identifier |
| A page's `targetUuid` returns not-found | the interface was deleted, or the wrong UUID was used | create the interface, or update the page with the right UUID |

### Discrepancy Reporting

When you detect a discrepancy:

1. State what you expected vs. what you found
2. Explain the likely cause
3. Describe the corrective action you're taking
4. After applying the correction, re-verify to confirm the fix worked
5. If the correction fails, report the issue to the developer with enough detail for them to investigate

## Error Interpretation

Errors from the Appian platform fall into categories that determine whether to retry, adapt your approach, or escalate to the developer.

### Retry (Transient Errors)

These errors are temporary and may succeed on a second attempt:

- **Timeout or connection errors** — the platform was temporarily unavailable; wait briefly and retry once
- **500 Internal Server Error with no specific message** — may be a transient platform issue; retry once
- **Rate limiting (429)** — you're making requests too quickly; wait and retry with a brief pause

Retry at most once. If the same error occurs on retry, treat it as a persistent error and adapt or escalate.

### Adapt (Wrong Parameters or Approach)

These errors mean your request was malformed or used incorrect values. Don't retry with the same parameters — fix the issue first:

- **400 Bad Request** — the request body is malformed or missing required fields. Check the error message for specifics. Common causes: missing required field, invalid field type name, wrong QName format, duplicate name.
- **404 Not Found** — the object UUID you referenced doesn't exist. The object may have been deleted, or you're using the wrong UUID. Re-discover the object by listing and searching.
- **409 Conflict** — a uniqueness constraint was violated. Common causes: duplicate Web API method + URL alias combination, duplicate constant name. Change the conflicting value and retry.
- **422 Unprocessable Entity** — the request is syntactically valid but semantically wrong. Common causes: invalid relationship configuration, circular dependency, field type mismatch.

When adapting:

1. Read the error message carefully — it usually identifies the specific problem
2. Fix the identified issue in your request
3. Re-send the corrected request
4. Verify the result after the corrected request succeeds

### Escalate (Permissions or Missing Prerequisites)

These errors require developer intervention — the agent cannot resolve them:

- **401 Unauthorized** — authentication failed. The agent's credentials are invalid or expired. Report to the developer.
- **403 Forbidden** — the agent doesn't have permission to perform this action. The object or operation requires higher privileges. Report to the developer with the specific action that was denied.
- **Missing data source** — if creating a database-backed record type fails because no data source is available, the developer needs to configure a data source in the Appian environment.
- **Missing external system details** — an integration or connected system can be created with `createIntegration` / `createConnectedSystem`, but the base URL, credentials or other values only the developer knows must come from them.
- **Platform configuration issues** — errors related to environment configuration (database connectivity, external system availability, license limits) require developer or admin intervention.

### Error Response Patterns

Read the full error message, not just the status code — the body often names the field or value at fault. When reporting to the developer, include what you were trying to do, the status code and message, and what you've already tried.

### Recovery After Errors

If an error occurs partway through a multi-step operation (e.g., creating a record type succeeded but adding relationships failed):

1. **Assess what completed** — re-read the objects that were part of the operation to determine current state
2. **Don't start over** — if the record type was created successfully, don't delete it and recreate; continue from where the error occurred
3. **Fix forward** — address the specific failure and continue with the remaining steps
4. **Re-verify the full result** — after recovering, verify the entire set of changes, not just the step that failed

## Runtime Verification

After creating or updating any interface, test-render it to catch runtime errors that syntax validation misses.

A render is not a click. Submit paths, record actions and behavior as other users are covered in `site-testing.md`.

### Interface Checks

After every interface create or update, test the interface and verify:

1. `diagnostics.error` must be null — any value means a runtime rendering failure
2. No `"-1"` values in rendered text — `.totalCount` is `-1` unless the query sets `fetchTotalCount: true` (default `false`). Add `fetchTotalCount: true`, or count with `a!aggregationFields()` and a COUNT measure
3. Grid column data must contain strings or proper component objects — NOT serialized `"[@attributes=..."` text (indicates a link/complex object placed directly in a value slot)
4. Filtered grids must return fewer rows than total record count — proves the filter parameter is working
5. Alert/count cards must show non-negative integers

If any check fails: identify the root cause from the rendered component tree, fix the expression, re-test until all checks pass, then proceed.

### Process Model Checks

After creating nodes, list all nodes and verify:
- The connection graph forms a valid path from Start (node 1) to End (node 2) — every node must be reachable
- XOR gateways have `decision.conditions` with valid `targetNodeId` values that reference existing nodes
- No orphan nodes (nodes with no incoming or outgoing connections, except Start and End)

For references between objects (record actions, start forms, summary views, site pages), see "What to Verify" above.
