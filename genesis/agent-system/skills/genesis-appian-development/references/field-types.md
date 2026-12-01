# Record Type Field Types

Eleven field types are accepted for database-backed record type fields: TEXT, EXTRA_LONG_TEXT, NUMBER, INTEGER, DECIMAL, DATE, DATETIME, BOOLEAN, USER, GROUP, DOCUMENT. Use the exact `fieldType` string value — these are case-sensitive. TIME is accepted only for custom (expression-backed) fields, because the database column layer has no time-of-day type; FOLDER is not a record field type.

## Field Type Reference

### TEXT

String value for names, descriptions, codes, and free-text content.

- **Constraints**: `length` (integer). Omitted or 0 gives Appian's Text type, which stores up to 255 characters. Long Text stores up to 4,000 characters and truncates longer values in Appian. For longer content (notes, descriptions over 4,000 characters) use EXTRA_LONG_TEXT.
- **When to use**: Names, titles, descriptions, codes, notes, any textual content. Use for short codes (max 20 chars) and display names such as a reference table's `label` (max 100 chars).
- **Naming**: camelCase, no special prefix. A reference table's display field is `label` (see `data-modeling.md` "Reference Tables").
- **Example**: `fieldName: "title", fieldType: "TEXT", length: 200`

### EXTRA_LONG_TEXT

Text field for content longer than Long Text allows.

- **Constraints**: Stores up to 64,000 characters; longer values do not sync into the record type. A record type can have at most three Extra Long Text fields, and these fields can only be used in certain places in an application.
- **When to use**: Long free-text content — comments, detailed descriptions, notes — that can exceed 4,000 characters. Use TEXT for everything else.
- **Example**: `fieldName: "detailedNotes", fieldType: "EXTRA_LONG_TEXT"`

### NUMBER

Numeric value that can hold both integers and decimals. A general-purpose numeric type.

- **Constraints**: None specific. Stores both whole numbers and decimals.
- **When to use**: When you need a numeric field that may hold either integers or decimals, or when the precision requirements are not strict. Prefer INTEGER or DECIMAL when the data type is known.
- **Example**: `fieldName: "score", fieldType: "NUMBER"`

### INTEGER

Whole number value without decimals.

- **Constraints**: None specific. No decimal component.
- **When to use**: Primary keys (with `isPrimaryKey: true`), foreign keys, counts, quantities, and any whole-number value. This skill uses a single INTEGER primary key on every record type (a convention — Appian also allows Text keys and composite keys).
- **Naming**:
  - Record type field: Primary keys = `id` (house convention), Foreign keys = `[referencedEntity]Id` (camelCase, e.g., `statusId`)
  - Database column: Primary keys = `ID`, Foreign keys = `[REFERENCED_TABLE]_ID` (UPPER_SNAKE_CASE, e.g., `STATUS_ID`)
- **Example**: `fieldName: "id", fieldType: "INTEGER", isPrimaryKey: true`
- **Example FK**: `fieldName: "statusId", fieldType: "INTEGER"` → Database column: `STATUS_ID`

### DECIMAL

Numeric value with decimal precision.

- **Constraints**: None specific. Stores fractional values.
- **When to use**: Currency amounts, percentages, measurements, ratings, and any value requiring decimal precision.
- **Example**: `fieldName: "totalAmount", fieldType: "DECIMAL"`

### DATE

Date value without a time component (year-month-day).

- **Constraints**: None specific. Stores date only.
- **When to use**: Birthdays, due dates, effective dates, and any date where time of day is not relevant.
- **Naming**: end in `Date` (e.g., `dueDate`, `effectiveDate`, `birthDate`) — never `_on`.
- **Example**: `fieldName: "dueDate", fieldType: "DATE"`

### DATETIME

Date and time value with timestamp precision.

- **Constraints**: None specific. Stores both date and time.
- **When to use**: Audit timestamps (`createdAt`, `modifiedAt`), event timestamps, and any value where both date and time matter.
- **Naming**: end in `At` (e.g., `createdAt`, `closedAt`).
- **Example**: `fieldName: "createdAt", fieldType: "DATETIME"`

### TIME

Not available as a database-backed field type — the request is rejected. Use DATETIME for a moment in time, or TEXT for a free-form time string. A custom (expression-backed) field may be declared TIME.

### BOOLEAN

True/false value.

- **Constraints**: None specific. Stores true or false.
- **When to use**: Flags, toggles, binary states. Use for universal binary concepts (active/inactive, enabled/disabled). For domain-specific binary pairs (approved/rejected), consider a reference table instead.
- **Naming**: `is` prefix, camelCase (e.g., `isActive`, `isArchived`, `isPrimary`).
- **Example**: `fieldName: "isActive", fieldType: "BOOLEAN"`

### USER

Reference to an Appian user.

- **Constraints**: None specific. Stores an Appian username.
- **When to use**: Assigned users, created-by/modified-by audit fields, and any field that references an Appian platform user. Never create a separate record type to represent users — use USER fields that reference Appian's built-in user system.
- **Naming**:
  - Record type field: camelCase with context (e.g., `assignedTo`, `createdBy`, `modifiedBy`)
  - Database column: UPPER_SNAKE_CASE (e.g., `ASSIGNED_TO`, `CREATED_BY`, `MODIFIED_BY`)
  - Do NOT use `Username` suffix on record type fields
- **Standard audit fields**: `createdBy`, `modifiedBy` (NOT `createdByUsername`, `modifiedByUsername`)
- **Relationship**: each USER field gets a MANY_TO_ONE to `SYSTEM_RECORD_TYPE_USER` named `{fieldName}User` — see `relationship-patterns.md` "USER Field Relationships to SYSTEM_RECORD_TYPE_USER"
- **Example**: `fieldName: "createdBy", fieldType: "USER"` → Database column: `CREATED_BY`

### GROUP

Reference to an Appian group.

- **Constraints**: None specific. Stores an Appian group identifier.
- **When to use**: When a record needs to reference an Appian security group — for example, assigning ownership to a team or department group.
- **Example**: `fieldName: "owningGroup", fieldType: "GROUP"`

### DOCUMENT

Reference to an Appian document.

- **Constraints**: None specific. Stores a reference to an uploaded document.
- **When to use**: File attachments, uploaded documents. For a single document per record, add a DOCUMENT field directly. For multiple documents per record, create a separate child record type with a DOCUMENT field and a one-to-many relationship from the parent.
- **Example**: `fieldName: "attachment", fieldType: "DOCUMENT"`

## Field Configuration Properties

Each field in the `fields` array of `createRecordType` (and `addRecordTypeField`) supports these properties:

| Property | Type | Required | Default | Description |
|---|---|---|---|---|
| `fieldName` | string | yes | — | Record field name in camelCase; the database column is generated in UPPER_SNAKE_CASE |
| `fieldType` | string | yes | — | One of the 11 types above |
| `isPrimaryKey` | boolean | no | false | Set on exactly one field — the record type tools accept a single primary key |
| `isUnique` | boolean | no | false | Enforces uniqueness constraint on the column |
| `length` | integer | no | 0 | Column length for TEXT fields (0 = 255-character Text) |
| `displayName` | string | no | — | Human-readable label for the field |
| `description` | string | no | — | Description of the field's purpose |
