# Record Types

## Table of Contents

- [Create JSON Schema](#create-json-schema)
- [Source Configuration](#source-configuration)
- [Field Configuration](#field-configuration)
- [Naming Conventions](#naming-conventions)
- [Standard Field Structure](#standard-field-structure)
- [Relationships](#relationships)
- [Updating Record Types](#updating-record-types)
- [Record Actions](#record-actions)
- [User Filters](#user-filters)
- [Common Pitfalls](#common-pitfalls)
- [Confirmation and Completion Patterns](#confirmation-and-completion-patterns)
- [Title Expression](#title-expression)
- [Sequential Relationship Creation](#sequential-relationship-creation)
- [Sample Data](#sample-data)
- [Custom (Calculated) Record Fields](#custom-calculated-record-fields)

Expression examples in this file use the short form `'recordType!Case.fields.statusId'` for readability. A saved expression (`visibilityExpr`, a title expression, a custom field) must use the UUID-qualified form the record type returns, `'recordType!{rtUuid}CM Case.fields.{fieldUuid}statusId'`.

## Create JSON Schema

```json
{
  "name": "CM Case",
  "pluralName": "Cases",
  "sourceType": "DATABASE",
  "createTable": true,
  "tableName": "CM_CASE",
  "description": "Support cases submitted by customers",
  "fields": [
    {"fieldName": "id", "fieldType": "INTEGER", "isPrimaryKey": true},
    {"fieldName": "title", "fieldType": "TEXT", "length": 255},
    {"fieldName": "description", "fieldType": "TEXT", "length": 4000},
    {"fieldName": "statusId", "fieldType": "INTEGER"},
    {"fieldName": "priorityId", "fieldType": "INTEGER"},
    {"fieldName": "customerId", "fieldType": "INTEGER"},
    {"fieldName": "assignedTo", "fieldType": "USER"},
    {"fieldName": "createdBy", "fieldType": "USER"},
    {"fieldName": "createdAt", "fieldType": "DATETIME"},
    {"fieldName": "modifiedBy", "fieldType": "USER"},
    {"fieldName": "modifiedAt", "fieldType": "DATETIME"}
  ]
}
```

`statusId` and `priorityId` are FKs to reference tables (see `data-modeling.md` "Status and Other Managed Value Sets"); each FK and USER field gets its relationship after creation.

## Source Configuration

- `sourceType`: `DATABASE` (most common), `WEB_SERVICE`, `PROCESS`, `SALESFORCE`
- `createTable`: `true` — Appian creates the DB table. `false` — table must already exist.
- `tableName`: `[PREFIX]_[ENTITY]`, UPPER_SNAKE_CASE, singular (`CM_CASE`). Defaults to snake_case of the record type name, so set it to get the prefixed form.
- `dataSourceUuid` and `schema`: for DATABASE types. Discover from existing record types in the same app if available.

## Field Configuration

Each field requires:
- `fieldName` — camelCase identifier used in SAIL expressions (e.g., `firstName`, `customerId`). The platform auto-generates the database column name in UPPER_SNAKE_CASE.
- `fieldType` — one of: TEXT, EXTRA_LONG_TEXT, NUMBER, INTEGER, DECIMAL, DATE, DATETIME, BOOLEAN, USER, GROUP, DOCUMENT (TIME only on custom fields; FOLDER is not a field type)

Optional:
- `isPrimaryKey` — set on exactly one field (the record type tools accept a single primary key); this skill uses INTEGER
- `isUnique` — unique constraint
- `length` — for TEXT fields (omitted or 0 = 255-character Text; use EXTRA_LONG_TEXT beyond 4,000)
- `displayName`, `description`

See `references/field-types.md` for the complete field type reference.

### USER Field Requirements

USER fields (`createdBy`, `modifiedBy`, `assignedTo`) store usernames only. Every USER field gets a MANY_TO_ONE relationship to `SYSTEM_RECORD_TYPE_USER`, named `{fieldName}User`, so the record type can reach the user's name and email. Add it without asking whenever you create or add a USER field. Parameters, constants and order: `relationship-patterns.md` "USER Field Relationships to SYSTEM_RECORD_TYPE_USER".

## Naming Conventions

- **Record type name**: `PREFIX EntityName` in Title Case, singular — `CM Case`, `CM Customer`, `CM Letter of Authorization`
- **Plural name**: Title Case, plural, no prefix — `Cases`, `Customers`, `Letters of Authorization`
- **Table name**: `[PREFIX]_[ENTITY]` in UPPER_SNAKE_CASE, singular — `CM_CASE`, `CM_CUSTOMER`, `CM_LETTER_OF_AUTHORIZATION`
- **Field names**: camelCase — `createdAt`, `assignedTo`, `customerId` (DB column auto-generated as UPPER_SNAKE_CASE)
- **Primary key**: `id` (INTEGER) on every record type — see `data-modeling.md`
- **Foreign keys**: `[referencedEntity]Id` in camelCase — `customerId`, `statusId`

## Standard Field Structure

Order: primary key → business fields → foreign keys → USER fields → audit fields.

1. Surrogate PK: `id` (INTEGER, isPrimaryKey: true)
2. Business fields from requirements
3. Foreign key fields (INTEGER)
4. USER reference fields (`assignedTo`, `approvedBy`)
5. Audit fields (entities only, not reference/junction tables): `createdBy` (USER), `createdAt` (DATETIME), `modifiedBy` (USER), `modifiedAt` (DATETIME)

## Relationships

Relationships require both record types to exist first — add them after creating all record types. The relationship JSON, the bidirectional convention, relationship types and naming are in `relationship-patterns.md`.

## Updating Record Types

**Always get before update** — updates replace provided fields entirely. Get the current state, modify what you need, then update.

## Record Actions

Record actions are process-model-backed operations surfaced in the record list (LIST_ACTION) or on individual records (RELATED_ACTION). Add them with `addRecordTypeAction`.

### JSON Schema

```json
{
  "displayName": "Edit Case",
  "processModelUuid": "<update-pm-uuid>",
  "actionType": "RELATED_ACTION",
  "key": "editCase",
  "visibilityExpr": "and(loggedInUser() = rv!record['recordType!Case.fields.createdBy'], rv!record['recordType!Case.fields.statusId'] = cons!CM_STATUS_OPEN_ID)",
  "contextExpr": "{record: rv!record}",
  "icon": "f044",
  "dialogWidth": "MEDIUM_PLUS"
}
```

| Field | Required | Description |
|---|---|---|
| `displayName` | Yes | Label shown to users |
| `processModelUuid` | Yes | Process model to launch |
| `actionType` | Yes | `LIST_ACTION` (record list button) or `RELATED_ACTION` (per-record action) |
| `key` | Yes | Unique within the record type; used in SAIL references (`'recordType!Case.actions.editCase'`) |
| `visibilityExpr` | No | SAIL expression → `true` shows the action, `false` hides it. Default: `true()`. Uses `rv!record` for field access (RELATED_ACTION). |
| `contextExpr` | No | SAIL expression passing record data to the process model. RELATED_ACTION only. Keys map to process parameter names. |
| `icon` | No | Font Awesome hex code (e.g., `f044` = pencil, `f1f8` = trash, `f067` = plus) |
| `dialogWidth` | No | `NARROW`, `MEDIUM`, `MEDIUM_PLUS` (default), `WIDE`, `EXTRA_WIDE`, `FIT` |
| `dialogHeight` | No | `AUTO` (default), `FIT`, `SHORT`, `MEDIUM`, `TALL`, `EXTRA_TALL` |

### Action Types

| Type | Where it appears | `rv!record` available | Typical use | Typical restriction |
|---|---|---|---|---|
| `LIST_ACTION` | Button on the record list header | No | Create new records (`"key": "createCase"`, `"icon": "f067"`, no `contextExpr`) | Usually no `visibilityExpr` — any user who can see the list and initiate the process model can create |
| `RELATED_ACTION` | Per-record action on record views/grids | Yes | Edit, delete, status transitions | Edit: the owner (`loggedInUser()` compared to the owner/submitter field). Delete: admins or the owner |

### Visibility Expressions

`visibilityExpr` is one gate among several: a user sees the action only if they can see the record, can initiate the action's process model, pass any Views and Actions security configured on the record type, and the visibility expression returns true. Omitting `visibilityExpr` (or `"true()"`) removes only that last gate — it does not make the action visible to users who lack initiator rights on the process model.

| Restriction | `visibilityExpr` |
|---|---|
| Owner only | `loggedInUser() = rv!record['recordType!Case.fields.createdBy']` |
| Group only | `a!isUserMemberOfGroup(loggedInUser(), cons!CM_ADMIN_GROUP)` |
| Status only | `rv!record['recordType!Case.fields.statusId'] = cons!CM_STATUS_OPEN_ID` |
| Combined | `and(...)` of the above, as in the schema example |

More role and data checks: `security.md` "Role-Based Access Patterns".

### Context Expressions

For RELATED_ACTION, `contextExpr` passes the record into the process model. The keys in the dictionary must match process parameter names (case-sensitive):

```
"contextExpr": "{record: rv!record}"
```

The process model needs a parameter named `record` typed to the record type's `typeReference`. Always set `contextExpr` on a RELATED_ACTION.

### Surfacing Actions After Configuration

Configuring an action does not make it appear to users — you must also place it where users can reach it:

- **LIST_ACTION** (create): auto-appears on Appian's built-in record list, which is rarely used. On a custom `a!gridField()` backed by a record type, wire it via the grid's `recordActions` parameter (a toolbar above the grid): `recordActions: a!recordActionItem(action: 'recordType!Case.actions.createCase')`.
- **RELATED_ACTION** on a **record view** (Summary View): usually surfaced via the view's `relatedActionShortcuts`, or `a!recordActionField()` for precise positioning. (The auto-generated related-actions tab is hidden in modern apps via `hideRelatedActionsView: true`.)
- **RELATED_ACTION** on a **custom grid** or anywhere **outside a record view**: does NOT auto-surface. For a per-row action, add a grid column whose value is `a!recordActionField(actions: a!recordActionItem(action: 'recordType!Case.actions.editCase', identifier: fv!identifier), style: "MENU_ICON")` (or `"LINKS"`). The grid's `recordActions` shows a related action in a toolbar acting on the selected row instead — that needs grid selection, and `recordActions` applies only when the grid's data is a record type. When you add a RELATED_ACTION, also update any dashboard that shows that record type in a custom grid.

Full decision guide: `appian-workflow-patterns.md` "Surfacing Record Actions on Interfaces".

## User Filters

User filters let end users filter the record list via dropdowns or date pickers. Three types: `LIST_OF_VALUES`, `DATE_RANGE`, `EXPRESSION`.

Add filters after record type fields and relationships exist. See `references/record-type-user-filters.md` for full schemas, EXPRESSION filter examples, related record filtering, and design guidance.

## Common Pitfalls

- **Composite primary keys** — Appian supports them, but they block record events and codeless field edits, and the record type tools accept only one primary key field; use a single INTEGER surrogate PK (named `id` by house convention)
- **Wrong field type names** — case-sensitive: TEXT, INTEGER, DATETIME (not text, integer)
- **Not discovering existing RTs** — always list record types in the app to check what exists and get dataSourceUuid/schema from existing RTs
- **USER fields with Username suffix** — use `createdBy`, `modifiedBy` (not `createdByUsername`)

## Confirmation and Completion Patterns

### Delete Operations

The delete workflow — `getObjectDependents`, structural checks, showing the user what will break, and waiting for explicit confirmation — is in `confirmation-patterns.md`. Record-type-specific facts to include:

- **Record type:** its record views, actions and user filters are deleted with it. Views may be referenced in sites or interfaces; actions may be referenced in interfaces or process models.
- **Field:** if the field is a relationship's `sourceRecordTypeFieldUuid` (FK) or `targetRecordTypeFieldUuid` (PK), that relationship must be deleted first. A view that displays the field shows an empty column. Use of the field in security expressions cannot be detected automatically — tell the user it needs manual verification. A field not in use still gets a yes/no confirmation.
- **Relationship:** HIGH risk when it is the only navigation path between the two record types. Check for the reverse relationship (MANY_TO_ONE ↔ ONE_TO_MANY): deleting one side leaves navigation one-way, so for a bidirectional pair suggest deleting both sides.

### Name Collision Detection

See `confirmation-patterns.md` (Universal Workflow 2): record type names need not be unique, but call `listRecordTypes(appUuid)` before `createRecordType` to avoid a confusing duplicate in the application; field names must be unique within their record type (check the `fields` array from `getRecordType`).

### Proactive Completion Patterns

Complete these without asking and tell the user what was done:

- **USER field relationships** — "USER Field Requirements" above. Don't ask "Should I add a relationship to the User record type?"
- **Reverse relationships** — `relationship-patterns.md` "Bidirectional Relationship Rule".
- **Sample data** — don't add it; say none was added (see "Sample Data" below).

## Title Expression

Set a title expression after creating a record type to define the text shown in record links and headers.

**Format:**
```
rv!record['recordType!{recordTypeUuid}RecordTypeName.fields.{fieldUuid}fieldName']
```

**Construction:**
1. Get the record type UUID and exact name (including spaces) from the creation response
2. Get the field UUID for the title field (`label` for reference tables, `title`/`name` for entities)
3. Combine using the exact format above — record type name must include spaces, field name is camelCase

**Common mistakes:**
- ❌ `rf!label` — wrong prefix
- ❌ Using database column name (`LABEL`) instead of field name (`label`)
- ❌ Missing spaces in record type name ("CMCaseStatus" vs "CM Case Status")

## Sequential Relationship Creation

Add relationships to the same record type **one at a time** — or as one `addRecordTypeRelationship` call with a list, which the tool adds in order. Each relationship addition increments the record type's `versionId`. Parallel additions to the same record type cause 409 version conflict errors.

```
Add relationship "status" (versionId=2)    → succeeds, versionId now 3
Add relationship "priority" (versionId=3)  → succeeds, versionId now 4
```

If you get a 409, fetch the current record type to get the latest `versionId` and retry.

## Sample Data

Sample data is optional — an empty record type is valid. After creating a database-backed record type, don't add data and don't ask; tell the user no sample data was added and that they can ask for it (see `confirmation-patterns.md` "Sample data (inform, don't ask)"). When the user asks, apply the defaults below instead of asking, and insert with `insertRecordData` (CSV).

### Defaults

| Table | Quantity | Variety |
|---|---|---|
| Reference table | All its values (3-10, the complete vocabulary, e.g. `CASE_STATUS`: Created, Assigned, Approved, Closed; `PRIORITY`: Low, Medium, High, Critical). Each row: `id` (auto), `label`, `sortOrder` (1, 2, 3...), `isActive` (true) | — |
| Primary entity | 15-20 diverse, realistic records (e.g. maintenance requests titled "HVAC System Failure", "Water Leak") | 3-4 per status/priority, spread over 3-6 months, 2-4 per assignee, realistic value ranges ($50-$5000, not all $100) |
| Junction table | 20-30 links | Varied patterns — some students in 2-3 courses, dates across 2-3 semesters |

By field type: TEXT gets realistic names/descriptions; INTEGER sequential ids or reasonable numbers; DATETIME recent dates with realistic spacing; FK fields reference existing target records; USER fields real usernames (below).

### Sample Data Decision Rules

Ask only when there is a genuine blocking issue or ambiguity.

- **Quantity.** An explicit count ("Add 10 sample employees") wins — a specified count may not vary every distribution dimension. No count → the defaults above; don't ask "How many sample records?"
- **Distribution.** "Add sample data" or "add realistic data" → the variety above; don't ask what distribution. A specified distribution ("Add 5 high priority cases") → follow it (all same priority).
- **Only the requested table.** Don't populate related tables automatically: "add sample projects" populates Project only, even if `Project.tasks` exists.
- **FK target table HAS DATA** → reuse it: `listRecordData(targetRecordTypeUuid, limit=20)` and distribute FK values across the existing records (e.g. 15 cases across 4 statuses). Don't create more target records.
- **FK target table is EMPTY — blocking.** Say which table (and which field references it) is empty and offer: (1) the user provides the values, (2) standard values (e.g. Created, Assigned, Approved, Closed for a status), (3) skip sample data for now. Options 1 and 2 create the target records first, then the source records. Ask because the user may have specific domain values ("Draft, Review, Published").
- **USER field values.** Query `listRecordData(uuid="SYSTEM_RECORD_TYPE_USER", limit=20)` and distribute the real usernames across the records. Never fabricate usernames ("user1", "admin", "john.doe") — they may not exist, so the insert fails or the user relationship has nothing to traverse.
- **Which table.** If several record types were created in the conversation and the user says "add sample data" without naming one, ask which (listing each with its kind — reference table, entity — plus an "all, in dependency order" option). With one table there is no ambiguity. Populate in dependency order: reference tables before entities.

---

## Custom (Calculated) Record Fields

Use `addCustomRecordField` to create expression-based fields not backed by database columns.

**Parameters:** `fieldName`, `expression` (required), `calculationType` (`REAL_TIME` | `SYNC_TIME`), `fieldType`

### Decision: SYNC_TIME vs REAL_TIME

| Use Case | calculationType | Syntax |
|----------|----------------|--------|
| Concat fields from same record | SYNC_TIME | `rv!record[...]` + standard functions |
| Conditional labels from same record | SYNC_TIME | `a!match()`, `if()` |
| Related record fields (through a relationship) | REAL_TIME | `a!customField*()` functions |
| Date calculations with today() | REAL_TIME | `a!customFieldDateDiff()` |
| Aggregations of related records (COUNT, SUM, …) | — | Not available through the API; see "Aggregate Related Record Fields" below |

### SYNC_TIME Rules

**ALLOWED:**
- `rv!record['recordType!{<rtUuid>}<RecordName>.fields.{<fieldUuid>}<fieldName>']`
- Standard SAIL functions: `if()`, `concat()`, `index()`, `a!defaultValue()`, `a!match()`, arithmetic
- Referencing other SYNC_TIME custom fields on the same record type

**FORBIDDEN:**
- ❌ Referencing REAL_TIME custom fields — their values are not materialized in the database and will be null at sync time
- ❌ `a!customField*()` functions
- ❌ Related records (no `.relationships.` traversal)
- ❌ `today()` / `now()`

### REAL_TIME Rules

**ALLOWED:**
- `'recordType!{<rtUuid>}<RT>.fields.{<fieldUuid>}<field>'` (single-quoted, with {uuid} braces)
- `'recordType!{<rtUuid>}<RT>.relationships.{<relUuid>}<rel>.fields.{<fieldUuid>}<field>'`
- `a!customField*()` functions (REQUIRED — must use at least one)
- `today()`, `now()`, `fv!value`, literal values

**FORBIDDEN:**
- ❌ `rv!record[...]` — SYNC_TIME only
- ❌ `local!x` — not supported
- ❌ **ANY function that does not start with `a!customField`** — this includes `if()`, `concat()`, `count()`, `sum()`, `average()`, `length()`, `index()`, `a!defaultValue()`, `a!match()`, and ALL other standard SAIL functions. The ONLY callable functions are the `a!customField*()` functions listed below, plus `today()` and `now()` as literal values.
- ❌ Positional arguments — ALL parameters MUST be named

### Available `a!customField*()` Functions

The table lists each function's complete set of parameters — no other parameters exist. All are named (no positional arguments). An *array* parameter takes a list in `{ }`; a *scalar* takes one value. A value can be a field reference, a nested `a!customField*()` call, or a literal unless stated otherwise.

| Function | Parameters | Constraints |
|---|---|---|
| `a!customFieldDateDiff` — date difference | `startDate`, `endDate` (required: DATE/DATETIME field, nested function, `today()` or `now()`); `interval` (optional: `"DAY"` default, `"HOUR"`, `"MINUTE"`, `"SECOND"`) | At least one of `startDate`/`endDate` must be a field reference or nested function — `today()`/`now()` in both is rejected. See "Date Intervals" |
| `a!customFieldDefaultValue` — null fallback | `value` (required: field or nested function to check); `default` (required: literal, field ref, or `today()`/`now()`) | |
| `a!customFieldConcat` — concatenate | `value` (required, array of fields, string literals, nested functions) | 2-10 values |
| `a!customFieldSum` | `value` (required, array of numeric fields or nested functions) | |
| `a!customFieldSubtract` | `value1`, `value2` (required, scalar; `value2` is subtracted from `value1`) | |
| `a!customFieldMultiply` | `value` (required, array of numeric fields or nested functions) | |
| `a!customFieldDivide` | `numerator`, `denominator` (required, scalar) | `denominator` must not be zero |
| `a!customFieldMatch` — conditional mapping | `value` (required, scalar); repeating `equals` (scalar number or string) or `whenTrue` (one `a!customFieldCondition(...)`), each followed by `then` (scalar result); `default` (required, scalar) | `equals` is always a SINGLE value, never an array. Do not nest one `a!customFieldMatch` inside another — use flat `whenTrue`/`then` pairs, checked in order, first match wins. For `<=`, `>=`, `<`, `>`, `between`, `in`, use `whenTrue`, not a made-up parameter name |
| `a!customFieldCondition` — condition inside `whenTrue` | `field` (required: `fv!value` for the parent match's value, or a field reference); `operator` (required: `"="`, `"<>"`, `">"`, `">="`, `"<"`, `"<="`, `"between"`, `"in"`, `"not in"`, `"is null"`, `"not null"`, `"starts with"`, `"includes"`); `value` (required) | `value` must be a **literal** — not a record field, related field or custom field function. A scalar for most operators, `{lower, upper}` for `"between"`, `{v1, v2, ...}` for `"in"`/`"not in"` |
| `a!customFieldLogicalExpression` — AND/OR | `operator` (required: `"AND"` or `"OR"`); `conditions` (required, array of `a!customFieldCondition(...)`) | |

Examples (short-form references; the saved expression uses the UUID-qualified form above):

```
a!customFieldMatch(
  value: 'recordType!Case.fields.statusId',
  equals: 1,
  then: "Active",
  equals: 2,
  then: "Closed",
  default: "Unknown"
)
```

```
a!customFieldMatch(
  value: a!customFieldDateDiff(
    startDate: 'recordType!Case.fields.createdAt',
    endDate: now(),
    interval: "DAY"
  ),
  whenTrue: a!customFieldCondition(field: fv!value, operator: "<=", value: 7),
  then: "This Week",
  whenTrue: a!customFieldCondition(field: fv!value, operator: "<=", value: 30),
  then: "This Month",
  default: "Older"
)
```

```
a!customFieldConcat(value: {'recordType!Case.fields.title', " - ", 'recordType!Case.relationships.customer.fields.name'})
a!customFieldLogicalExpression(
  operator: "AND",
  conditions: {
    a!customFieldCondition(field: fv!value, operator: ">=", value: 0),
    a!customFieldCondition(field: 'recordType!Case.fields.statusId', operator: "in", value: {1, 2})
  }
)
```

### Error Handling (Automatic Validation on Create/Update)

Validation is built into `addCustomRecordField` and `updateCustomRecordField` — no separate validation step needed. If the expression is invalid, the tool returns a 400 error with a descriptive message. Fix the expression and retry.

**Common 400 errors and fixes:**
- "Function 'count' is not supported in custom field expressions" → use only `a!customField*()` functions
- "Expression validation failed: ..." → syntax error or hallucinated parameter, re-read the function signatures above
- "Expression contains unresolvable field or relationship references" → bad UUID, re-check with `getRecordType`

### Limits

- Max 100 total fields, max 40 custom fields per record type
- Real-time: max 5 relationship levels deep
- Custom fields cannot be primary keys

### Common Pitfalls

- **`daysbetween()` does not exist** — use `a!customFieldDateDiff()` for REAL_TIME
- **`today()`/`now()` are REAL_TIME only** — do not use in SYNC_TIME
- **All UUIDs must come from `getRecordType` response** — never fabricate

### Date Intervals (Critical)

When both `startDate` and `endDate` are DATE values (a DATE field, or `today()`), `interval` must be `"DAY"` — `"HOUR"`, `"MINUTE"` and `"SECOND"` are rejected because a date has no time component. For finer intervals, at least one side must be a DATETIME value (a DATETIME field, or `now()`).

```
/* WRONG — both sides are DATE, so only "DAY" is allowed */
a!customFieldDateDiff(startDate: 'recordType!Case.fields.dueDate', endDate: today(), interval: "HOUR")

/* CORRECT — DATETIME field with now() for hours */
a!customFieldDateDiff(startDate: 'recordType!Case.fields.createdAt', endDate: now(), interval: "HOUR")
```

Mixing a DATE with a DATETIME is not rejected. Pair DATETIME fields with `now()` when you want the difference measured to the current moment, and DATE fields with `today()`.

### Aggregate Related Record Fields (Limitation)

Aggregation custom fields (COUNT, SUM, AVG, MIN, MAX of related records) use an internal template pathway that is **not available via the custom field expression API**. These can only be created through the Appian Designer UI using the "Aggregate Related Record Fields" template.

**If a user requests an aggregation field:** Inform them it must be created manually in Appian Designer and provide the details they'll need:
- Which record type to add it to
- Which one-to-many relationship to traverse
- Which field on the related record to aggregate
- Which function (COUNT, SUM, AVG, MIN, MAX)
- Any filters to apply
