# Data Modeling

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Primary Key Convention

Every record type needs a primary key. Appian lets you choose any field as the key, of any name, and supports composite keys (more than one key field). This skill standardizes on one shape:
- Field name: `id`
- Field type: INTEGER
- Auto-generated

The name `id` is a house convention, not a platform rule — the system User record type, for example, is keyed on `username`. Follow the convention so every FK, relationship and query in the app reads the same way: name PK fields `id`, not `case_id` or `customer_id`.

Prefer a single surrogate key over a composite key. Composite keys work, but with limits: record events cannot be configured on a record type with a composite key, codeless data modeling cannot modify its source fields, and every identifier-taking function (`a!recordLink`, `a!queryRecordByIdentifier`, `a!recordActionItem`, `a!syncRecords`) then needs values for all key fields.

Use `id` + UNIQUE constraint pattern for logical keys:
```
ORDER_ITEM:
├─ id (INTEGER PK)                    ← Single surrogate key
├─ orderId (INTEGER FK)
├─ lineNumber (INTEGER)
└─ UNIQUE constraint: (orderId, lineNumber)
```

## Naming Conventions

### Database Table Names

- Format: `[PREFIX]_[ENTITY]` in UPPER_SNAKE_CASE
- Examples: `CM_CASE`, `CM_CASE_STATUS`, `CM_PRIORITY`
- Singular nouns: `CM_CASE` not `CM_CASES`
- Application prefix is mandatory for all tables
- Keep table names under 30 characters for Oracle compatibility. If over 30, remove context words (NETWORK, SYSTEM, RECORD, DATA) first.
- Status tables follow `[PREFIX]_[ENTITY]_STATUS` (`CM_CASE_STATUS`) — never a generic `STATUS` alone
- Use entity-scoped names unless a reference table is shared by 3+ entities from different functional areas (see `relationship-patterns.md` "Entity-Scoped vs. Shared Reference Tables")

### Database Column Names

- Format: UPPER_SNAKE_CASE
- Generated from the record type field names (see below); examples: `STATUS_ID`, `CREATED_BY`, `MODIFIED_AT`, `IS_ACTIVE`
- Primary key: `ID`
- Foreign keys: `[REFERENCED_TABLE]_ID`
- Boolean fields: `IS_[CONDITION]`
- Date fields: `[CONTEXT]_DATE` or `[CONTEXT]_AT` for DATETIME

### Record Type Names

- Format: "[Prefix] Entity Name" in Title Case, singular
- Examples: "CM Case", "CM Case Status", "CM Priority"
- Plural name: no prefix — "Cases", "Case Statuses", "Priorities"

### Record Type Field Names

- Format: camelCase
- Examples: `statusId`, `createdBy`, `modifiedAt`, `isActive`
- Primary key: `id`
- Foreign keys: `[referencedEntity]Id` (`customerId`, `statusId`) — never snake_case or `[entity]_id`
- Boolean fields: `is[Condition]`
- Date fields: `[context]Date` for DATE (`dueDate`), `[context]At` for DATETIME (`closedAt`) — never `_on`
- USER fields: name the role — `createdBy`, `modifiedBy`, `assignedTo` — with no `Username` suffix. Each gets a MANY_TO_ONE relationship named `{fieldName}User` (`assignedToUser`); see `relationship-patterns.md` "USER Field Relationships to SYSTEM_RECORD_TYPE_USER"

Appian auto-generates database column names from record type field names (camelCase → UPPER_SNAKE_CASE). You rarely need to set `sourceFieldName` explicitly.

## Normalization Principles

Design for 3rd Normal Form (3NF):

1. **Repeating groups** → Separate tables with FK relationships
2. **Categories/classifications** → Reference tables (not TEXT fields)
3. **Multi-valued attributes** → Related tables or junction tables
4. **Derived/calculated values** → Computed in queries, not stored
5. **Attributes depending on non-key fields** → Move to separate table

**Normalize When:**
- Enumerated values with 3+ options → reference table (MANDATORY)
- Multi-valued attributes → junction table
- Repeating groups → child entity with FK to parent
- Fields depending on non-key attributes → separate table

**Keep Denormalized When:**
- Exactly 2 universal binary values (Yes/No, True/False) → BOOLEAN field
- One-to-one with 3 or fewer fields → inline on parent
- Requirements say "stored with" or "stored on" parent → fields on parent

For a one-to-one with 4+ fields, see `relationship-patterns.md` "One-to-One Relationships".

## Reference Tables

Reference tables are small, static controlled vocabularies.

**5-Criteria Test (ALL must be true):**
1. Small, static dataset (< 50 records)
2. Controlled vocabulary structure
3. Lookup/validation purpose (dropdowns, filters)
4. No temporal/transactional attributes
5. Minimal relationships (only one-to-many outward)

**Mandatory Structure (4 fields in this order):**
```
[TABLE_NAME]:
├─ id (INTEGER PK)
├─ label (TEXT, required)                    ← Display value
├─ sortOrder (INTEGER, required)             ← Display order (1, 2, 3...)
└─ isActive (BOOLEAN, required, default: true) ← Soft delete flag
```

**Why isActive matters:**
- Deprecate values without breaking existing records
- Hide inactive values from dropdowns while preserving data
- Enable business rule changes without data migration

**Example:** `CM_CASE_STATUS` with rows Created (sortOrder 1), Assigned (2), Approved (3), Closed (4). Its display field (and title expression) is `label`.

### Status and Other Managed Value Sets

Store a status, priority, category or type as an INTEGER FK to its reference table — `statusId` on the entity, with a MANY_TO_ONE relationship `status` — not as a TEXT `status` column holding `"Open"`. Expressions then either compare the FK to a constant that holds the row's id, or read the label through the relationship:

```
'recordType!Case.fields.statusId' = cons!CM_STATUS_OPEN_ID              /* INTEGER constant: id of the Open row */
'recordType!Case.relationships.status.fields.label'                     /* the display value */
```

**Why this is required, even in a small application.** Applications keep changing after they are built,
and a value set held in a table can change with them without migrating data or rewriting expressions:

- **New reporting.** A report or chart that groups or filters by status reads the relationship and the
  table's `sortOrder`, and a new report needs no new list of strings.
- **Statuses that evolve.** A new status is a new row. A retired one is `isActive: false`, a soft delete:
  dropdowns stop offering it, while existing records keep it and still display it.
- **Renames.** A label can be renamed or translated in one row; the ids that data and expressions use don't
  change.

A TEXT column scatters the same strings through every rule, filter and interface. Each of those places must
then be found and edited for any of these changes, and a misspelt `"Pending review"` fails silently.
"Keeping the model small" is not a reason to skip the table.

**If a value set stays as text** (the user asks for it, or an existing column holds text), still name each
value once: one TEXT constant per value (`cons!CM_STATUS_OPEN` = `"Open"`), and compare through the
constant everywhere, never the literal.

### Quick Checks: Entity vs Reference Table

- Does it grow with user actions? → Entity
- Does it have workflow/lifecycle fields? → Entity
- Does it have FKs to entity tables? → Entity
- Is it a small, static list that populates dropdowns? → Reference table
- Does its name end in _TYPE, _STATUS, _CATEGORY, _PRIORITY? → Likely reference table

### Binary Values (2 Options)

For universal binary concepts (Yes/No, True/False, Active/Inactive), use BOOLEAN — do not create a reference table. For domain-specific pairs (Approved/Rejected, Form/Request), create a reference table even though there are only 2 values.

## Entity Structure

**Standard Field Order:**
1. `id` (INTEGER PK)
2. Business fields from requirements
3. Foreign keys to reference tables and related entities
4. USER reference fields: `assignedTo`, `approvedBy`, etc.
5. Audit fields (on primary entities only)

**Entity Size Guidelines:**
- Primary entities: 10-30 fields typically
- If approaching 40+ fields, consider splitting (address, payment, custom attributes)
- Reference tables: Exactly 4 fields (id, label, sortOrder, isActive)
- Junction tables: 3-7 fields (id + 2 FKs + 0-4 metadata)

## Audit Fields (Primary Entities ONLY)

Include on primary entities (CASE, ORDER, REQUEST):

```
├─ createdBy (USER, required → SYSTEM_RECORD_TYPE_USER via createdByUser)
├─ createdAt (DATETIME, required)
├─ modifiedBy (USER, optional → SYSTEM_RECORD_TYPE_USER via modifiedByUser)
└─ modifiedAt (DATETIME, optional)
```

Never add audit fields to:
- Reference tables (static data)
- Junction tables (only FKs)
- Event/history tables (already tracking changes)

## Soft Delete Pattern (CONDITIONAL)

Only include when requirements mention keeping history of deleted items, ability to restore, or audit trail for deletions.

```
├─ isDeleted (BOOLEAN, default=false, required)
├─ deletedAt (DATETIME, optional)
└─ deletedBy (USER, optional)
```

## Relationships

Relationship types, the bidirectional convention, junction and self-referential tables, relationship naming and USER field relationships are in `relationship-patterns.md`. The data-model rules that shape them:

- A many-to-many needs a junction table: `id` + two FKs (+ 0-4 metadata fields), e.g. `STUDENT_COURSE` with `studentId`, `courseId` and the compound uniqueness `(studentId, courseId)`.
- A self-referential FK (`parentCaseId`) is optional, so root records can exist. Add one only when requirements explicitly mention a hierarchy — never speculate.
- Every USER field gets a MANY_TO_ONE to `SYSTEM_RECORD_TYPE_USER` (key field `SYSTEM_RECORD_TYPE_USER_FIELD_username`).

## Document Handling

For entities requiring document attachments:

**Single document per record:** Add a DOCUMENT field directly to the entity.

**Multiple documents per record:** Create a separate `[ENTITY]_DOCUMENT` record type:
- `id` (INTEGER PK)
- `[entity]Id` (INTEGER FK → parent entity)
- `document` (DOCUMENT)
- ONE_TO_MANY relationship from parent entity

The DOCUMENT field type references Appian's built-in document system. Use `SYSTEM_RECORD_TYPE_DOCUMENT` (key field: `SYSTEM_RECORD_TYPE_DOCUMENT_FIELD_id`) when creating relationships to the system document record type.

Use entity-specific naming for document tables (e.g., `CM_CASE_DOCUMENT`, `CM_REQUEST_DOCUMENT`).

## Unique Constraints

**Single-Field (Enforced at Database):**
Use `isUnique: true` on the field — email, employee number, license plate.

**Compound (Documented Only — Application Logic):**
Document in implementation notes: "UNIQUE constraint: (orderId, lineNumber)"
- Combinations that must be unique together
- Cannot be enforced at database level in Appian
- Must be handled in application logic

## External System IDs (CONDITIONAL)

Only when requirements mention integration/sync:
```
CUSTOMER:
├─ id (INTEGER PK)                    ← Appian internal ID
├─ salesforceId (TEXT, UNIQUE)        ← External system ID
├─ lastSyncedAt (DATETIME, optional)
```

Keep `id` as PK for internal relationships. Never use external IDs as FKs.

## Common Pitfalls

- Creating user/employee entities — use USER fields instead
- Adding relationship without FK field (or vice versa) — need both
- A TEXT field with a fixed list of values for 3+ options — create a reference table
- Fabricating usernames in sample data — use real usernames (see `record-types.md` "Sample Data")
- Duplicate field names, or duplicate relationship names, within a record type
- Orphaned tables without relationships
