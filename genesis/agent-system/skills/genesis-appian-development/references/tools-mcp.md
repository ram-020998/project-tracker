# Appian MCP Tool Reference

## Discovery

Appian platform operations are available as MCP tools. The tools are self-describing — inspect their parameter schemas directly for field names, types, and descriptions.

Tool names follow a pattern like `mcp__appian__<toolName>` (the exact prefix depends on server configuration). Look for characteristic tool names like `createApplication`, `createRecordType`, `listInterfaces`, `getProcessModel` regardless of prefix.

This reference covers patterns, conventions, and non-obvious behaviors that tool schemas don't communicate well.

## Key Behaviors

### Updates are partial replacement
Most update tools accept only the fields you want to change — omitted fields are preserved. However, **array fields are full replacement**: if you provide `nodes` on `updateProcessModel`, you must include ALL nodes (not just new ones). Same for `pages` on `updateSite`, `inputs` on `updateInterface`, and `processVariables` on `updateProcessModel`.

### SAIL expressions are strings
Pass SAIL expressions as plain string values. No special escaping beyond normal JSON string escaping.

**Expression bodies** on interfaces, expression rules, and web APIs accept two input modes on create/update:

- **`expressionFilePath`** — read from a local file. Preferred when filesystem is available — enables targeted edits on validation failure instead of full regeneration.
- **`expression`** — inline string. Use for short expressions or environments without filesystem access.

If both are provided, `expressionFilePath` takes precedence. At least one must be supplied on create/update.

When you edit through a file, run `getInterface`, the edit and `updateInterface` in sequence on that file, never in parallel: parallel steps can save stale content and revert a fix. Read the returned expression after `updateInterface` before assuming the edit is live, and do not write a file and call a tool that reads it in the same batch, because they race.

On `get*` tools, `expressionFilePath` is optional. When provided, the expression is written to that file and stripped from the response (saves context tokens). When omitted, the expression is returned inline.

**File-based workflow** (recommended when filesystem is available):

1. **Create:** Write SAIL to a file. Pass `expressionFilePath`. On validation failure, edit the file and retry.
2. **Get:** Pass `expressionFilePath`. Expression is written there and stripped from response.
3. **Update:** Edit the file. Pass the same `expressionFilePath`.

**Inline workflow** (hosted environments without filesystem):

1. **Create:** Pass `expression` directly.
2. **Get:** Omit `expressionFilePath`. Expression is returned in the response.
3. **Update:** Pass `expression` with the full updated expression.

All other expression fields (titleExpression, contextExpr, visibilityExpression, custom record field expressions, gateway conditions, etc.) remain inline string parameters.

### CSV format for record data
`insertRecordData`, `updateRecordData`, and `deleteRecordData` all use CSV format (header row + data rows), not JSON arrays. Boolean values must be `1`/`0` (not `true`/`false`). Dates use `YYYY-MM-DD`, datetimes use `YYYY-MM-DD HH:MM:SS`.

### UUIDs are always in responses
Every create tool returns the new object's `uuid` directly in the response. No special output formatting needed — just read it from the JSON response.

### Before calling create operations

Before any `create` call, list the existing objects of that type and check the proposed name for collisions (`confirmation-patterns.md` → Universal Workflow 2, which has the list call per object type and the collision scope rules); only then create.

## UUID Handling

Never invent, guess or reuse a UUID — from an example, another environment or an earlier conversation.
A wrong UUID fails with a 404 or, worse, modifies or deletes the wrong object. UUIDs come from three
sources:

1. **Creation responses.** Every create tool returns the new object's `uuid` and its nested UUIDs
   (fields, parameters). `createRecordType` returns each field as `{"uuid": "...", "fieldName": "statusId"}`.
   Read them from the response and use them in the next call; when a build has several dependent steps,
   list the UUIDs in your reply so they stay findable in the conversation.
2. **The environment.** List the object type and filter by name: `listRecordTypes`,
   `listRecordTypeFields`, `listInterfaces`, `listConstants`, `listGroups`, `listProcessModels`.
   Check that the `name`, the object type and the parent (a field's record type) match before using it.
3. **Platform constants**, literal strings that are the same in every environment:
   `SYSTEM_RECORD_TYPE_USER` and `SYSTEM_RECORD_TYPE_USER_FIELD_username` (see `relationship-patterns.md`
   "USER Field Relationships to SYSTEM_RECORD_TYPE_USER"), and `SYSTEM_RECORD_TYPE_GROUP`, the system group
   record type.

Don't pass a field UUID where a record type UUID is expected, or the reverse;
`sourceRecordTypeFieldUuid` and `targetRecordTypeFieldUuid` must be real field UUIDs. A step that needs a
UUID from an earlier step waits for that step's response. For when to re-verify a UUID before an update
or delete, see `confirmation-patterns.md` (Universal Workflow 3: UUID Verification).

## Multi-Step Patterns

### Record type creation sequence
A complete record type setup spans multiple calls:
1. `createRecordType` (with fields) → get UUID and field UUIDs from response
2. `addRecordTypeRelationship` (after ALL related record types exist)
3. `addRecordTypeView` (needs interface UUIDs)
4. `addRecordTypeAction` (needs process model UUIDs)
5. `addRecordTypeUserFilter` (needs field UUIDs)

### Connected system configuration loop
Connected systems use an iterative pattern:
1. `createConnectedSystem` → response includes `schema` (available properties) and `properties` (current values, mostly null)
2. Read the schema to see what fields are available
3. `updateConnectedSystem` with the fields you want to set
4. If you changed a discriminator field (e.g., `authType`), the schema changes — repeat from step 2

### Process model node type discovery
Before configuring unfamiliar node types:
1. `getProcessModelNodeTypeSchema` with the type ID (e.g., `"internal3.write_records_to_source_23r3"`)
2. Use `referenceUuid` parameter to enrich schema with context from a referenced object (integration inputs, subprocess PVs)
3. Use `formInterfaceUuid` for attended nodes to discover form input mappings

### Integration configuration loop
Same iterative pattern as connected systems:
1. `createIntegration` → response includes `schema` and `properties`
2. Read schema, set properties via `updateIntegration`
3. Repeat — schema may change based on operation or discriminator values
4. Properties marked `isExpressionable=true` accept SAIL expressions; for literal strings, wrap in quotes: `'"my value"'`

### Data model with several record types

Build in this order; each phase needs the objects of the one before:

1. Reference (lookup) record types — `createRecordType`, then their rows with `insertRecordData`.
2. Entity record types, with their INTEGER FK fields (`statusId`) and USER fields (`assignedTo`).
3. Relationships, after every record type exists (a missing target is a 404): the MANY_TO_ONE from each
   FK, its ONE_TO_MANY reverse (our convention), and a MANY_TO_ONE to `SYSTEM_RECORD_TYPE_USER` for every
   USER field. Add them one at a time per record type: each call bumps `versionId`, and parallel calls
   conflict with a 409 (`record-types.md` "Sequential Relationship Creation"). Naming, the reverse side
   and the USER relationship are in `relationship-patterns.md`.
4. Title expressions with `updateRecordType` (`record-types.md` "Title Expression").

Entity sample data comes only if the user asks for it; otherwise tell them none was added
(`record-types.md` "Sample Data"). When it is added, it goes after the relationships, with FK values
from the reference rows and usernames queried from `SYSTEM_RECORD_TYPE_USER` (`listRecordData`), never
made up.

## Non-Obvious Behaviors

The process model, record action and record event rules live in `process-models.md` "Required
Configuration", `record-types.md` "Record Actions" (with `appian-workflow-patterns.md` "Surfacing Record
Actions on Interfaces") and `record-events.md` "Pitfalls".

### Querying with relationships
A record type's `getRecordType` response holds its own field UUIDs and its relationship UUIDs, but not
the field UUIDs of the related record types. Call `getRecordType` on each related record type too, then
build the references; a guessed related-field UUID fails with "field was invalid". The full workflow is
in `query-record-type-patterns.md` "Building UUID-Qualified Paths".

### testInterface and testRule
- `testInterface` renders the interface with the inputs you provide and returns the component tree + any `diagnostics.error` entries
- `createInterface`/`updateInterface` evaluate only the branches active under the default inputs (null unless `testInputs` were stored), so call `testInterface` with inputs that render each otherwise-inactive branch (`isUpdate` paths, `showWhen` sections, components fed by `ri!record`). See `validation-checkpoint.md` "What createInterface / updateInterface Validate".
- `testRule` (type: `EXPRESSION_RULE` or `INTEGRATION`) executes with provided inputs and returns the result
- To exercise a form on the site (clicks, submits, roles), see `site-testing.md`.

### validateDesignObjects vs validateExpression
- `validateDesignObjects` checks a saved object (by UUID), or every object in an app or package. It reports three levels: check (expression validation), test (test cases), and lint (design quality). Pass `objectUuid` for one object, `appUuid`/`packageUuid` for a scan.
- `validateExpression` validates a raw SAIL expression without saving. Declare rule inputs in `bindings` (`[{name: "caseId", domain: "ri", type: "Number (Integer)"}]`) and `ri!` references validate, with a misspelled `ri!` reported. `createInterface` and `createExpressionRule` validate too and refuse on error, so validating first is optional. `validateExpression` does not report an unknown parameter name (`a!cardLayout(decorativeBar: "START")` passes), but `createInterface` rejects one with "Unrecognized Keyword". Take parameter names from `component-reference.md`, not from `validateExpression`.

## Error Patterns

- **Expression evaluation errors** on properties marked `isExpressionable` — you likely need to quote a literal string value: `'"my value"'` not `'my value'`
- **409 Conflict** — object already exists or is already configured (record events)
- **Validation errors after update** — check that renamed/removed inputs don't break `ri!` references in expressions
- **Missing parent** — folders need `parentFolderUuid`, process models need PM folder UUID, documents need document folder UUID

## Handling Tool Limitations

Not every operation can be completed with the available tools. When you hit one that can't, stop retrying and move on.

The tools do not cover every Appian object type, configuration option, or field type. When an error indicates the operation itself isn't supported — as opposed to a correctable input mistake — flag it as a manual step for the user rather than continuing to retry.

When surfacing a manual step:
- State the action clearly (e.g., "Create a constant of type Process Model in Appian Designer")
- Provide context values generated during automation (UUIDs, names) so the user can complete it without re-discovering them
- Continue with the rest of the plan — don't block on one unsupported operation unless downstream steps depend on its output
