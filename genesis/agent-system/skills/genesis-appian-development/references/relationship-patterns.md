# Relationship Patterns Reference

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Table of Contents

- [Adding a Relationship](#adding-a-relationship)
- [Bidirectional Relationship Rule](#bidirectional-relationship-rule)
- [One-to-Many](#one-to-many)
- [Many-to-Many via Junction Tables](#many-to-many-via-junction-tables)
- [Self-Referential Relationships](#self-referential-relationships)
- [One-to-One Relationships](#one-to-one-relationships)
- [Reference Table Relationships](#reference-table-relationships)
- [Relationship Naming](#relationship-naming)
- [USER Field Relationships to SYSTEM_RECORD_TYPE_USER](#user-field-relationships-to-system_record_type_user)

Field names follow `data-modeling.md`: camelCase, primary key `id`, foreign key `[referencedEntity]Id`. This file writes a relationship as `DECLARING.sourceField → TARGET.targetField (TYPE, name)`.

## Adding a Relationship

Both record types must exist first, so add relationships after creating the record types. `addRecordTypeRelationship` takes a list of relationships for the record type that declares them; each entry is:

```json
{
  "relationshipName": "customer",
  "sourceRecordTypeFieldUuid": "<fk-field-uuid>",
  "targetRecordTypeFieldUuid": "<pk-field-uuid>",
  "targetRecordTypeUuid": "<target-rt-uuid>",
  "relationshipType": "MANY_TO_ONE"
}
```

`relationshipType` is `MANY_TO_ONE`, `ONE_TO_MANY` or `ONE_TO_ONE`. The source field belongs to the declaring record type: its FK for MANY_TO_ONE, its PK for ONE_TO_MANY (the target field is then the child's FK). Take every UUID from a `createRecordType`/`getRecordType` response.

Each addition increments the record type's `versionId`. Put a record type's relationships in one call (the tool adds them in order) or make the calls one after another — parallel additions to the same record type fail with 409 (see `record-types.md` "Sequential Relationship Creation"). Both a relationship and its FK field are needed — a relationship without an FK field, or an FK field without a relationship, is incomplete.

## Bidirectional Relationship Rule

This skill declares every relationship in both directions — entities, reference tables and junction tables alike. That is our convention, not a platform requirement: a one-sided relationship is valid and works in its own direction. It matters because a relationship belongs to the record type that declares it and is traversable only from that record type — `Case.customer` lets Case queries read customer fields, but Customer cannot reach its cases until Customer declares the ONE_TO_MANY. Declaring both sides up front means either direction is available when an interface or query needs it.

The table with the FK field is the "many" side and declares MANY_TO_ONE; the referenced table is the "one" side and declares ONE_TO_MANY.

Complete the reverse side without asking: after adding a MANY_TO_ONE (e.g. `Task.project`), add the ONE_TO_MANY on the target pointing back, with the pluralized name (`tasks`), and tell the user both were added. Ask only for information you cannot infer, such as a reverse name that isn't obvious (suggest the pluralized name). Don't ask "Should I add the reverse relationship?"

## One-to-Many

The most common pattern. The child holds the FK field and the MANY_TO_ONE; the parent has only the ONE_TO_MANY, no FK field.

```
CASE.customerId → CUSTOMER.id        (MANY_TO_ONE, customer)   "each case belongs to one customer"
CUSTOMER.id     → CASE.customerId    (ONE_TO_MANY, cases)      "a customer has many cases"
```

## Many-to-Many via Junction Tables

Implement many-to-many through a junction table. Never put multi-valued data directly in a column.

```
CASE_TAG:
├─ id (INTEGER PK)
├─ caseId (INTEGER FK → CASE, required)
└─ tagId (INTEGER FK → TAG, required)

CASE_TAG.caseId → CASE.id       (MANY_TO_ONE, case)
CASE_TAG.tagId  → TAG.id        (MANY_TO_ONE, tag)
CASE.id         → CASE_TAG.caseId (ONE_TO_MANY, tags)
TAG.id          → CASE_TAG.tagId  (ONE_TO_MANY, cases)
```

Both connected entities declare ONE_TO_MANY to the junction table, named after the *other* entity.

**Naming:** table `[PREFIX]_[ENTITY1]_[ENTITY2]` (e.g. `CM_CASE_TAG`); PK `id`; FK fields `[entity1]Id` and `[entity2]Id`.

**Uniqueness:** the pair `(caseId, tagId)` must be unique to prevent duplicate links. Appian cannot enforce a compound unique constraint, so document it and enforce it in application logic (see `data-modeling.md` "Unique Constraints").

### When to Create a Junction Table

Create one when:
- "Select multiple [items] from a list" where the items are a separate entity
- "Assign [entities] to multiple [other entities]"
- Many-to-many relationships between distinct business entities
- The relationship itself has temporal attributes, status, or business rules

Do not create one when:
- Requirements use singular language ("assign case to worker") — use a simple FK
- No domain precedent for many-to-many exists
- When in doubt, use a simple FK — it's easier to upgrade to a junction table later

### Additional Attributes on Junction Tables

By default a junction table has only the surrogate PK and the two FKs (3-7 fields in total). Add attributes only when requirements explicitly mention them:

- **Temporal**: `assignedDate`, `removedDate`, `effectiveDate` — when the relationship has a lifecycle
- **Audit**: `createdBy`, `createdAt` — when who/when matters for compliance
- **Metadata**: `isPrimary`, `sortOrder`, `notes` — when the relationship itself has properties

## Self-Referential Relationships

For hierarchies where an entity references itself (parent/child, manager/subordinate, category trees). Both relationships are declared on the same record type:

```
CASE:
├─ id (INTEGER PK)
└─ parentCaseId (INTEGER FK → CASE, optional)

CASE.parentCaseId → CASE.id           (MANY_TO_ONE, parentCase)
CASE.id           → CASE.parentCaseId (ONE_TO_MANY, childCases)
```

- The FK field must be optional (not required) so root records — records with no parent — can exist.
- FK field name: `parent[Entity]Id`.
- Add only when requirements explicitly mention a hierarchy, or the entity is inherently hierarchical (CATEGORY, DEPARTMENT). Never suggest one speculatively — it adds significant complexity.

## One-to-One Relationships

Use when separating sensitive data, optional attribute groups, or when 1:1 related data has 4+ fields.

| Fields (excluding PK/FK) | Action |
|---|---|
| 1-3 fields | Keep inline on the parent entity |
| 4+ fields | Consider a separate entity with a 1:1 relationship |

Reasons to separate:
- **Sensitive data**: isolate PII or confidential fields in a restricted table
- **Optional attribute groups**: a large set of optional fields that only some records use
- **Performance**: separate rarely-queried fields from frequently-queried ones

The separate table holds the FK, with `isUnique: true` on the FK field to enforce 1:1. Both sides declare ONE_TO_ONE:

```
CASE_CONFIDENTIAL:
├─ id (INTEGER PK)
└─ caseId (INTEGER FK → CASE, required, isUnique: true)

CASE_CONFIDENTIAL.caseId → CASE.id                   (ONE_TO_ONE, case)
CASE.id                  → CASE_CONFIDENTIAL.caseId  (ONE_TO_ONE, caseConfidential)
```

## Reference Table Relationships

A reference table's structure (`id`, `label`, `sortOrder`, `isActive`) is in `data-modeling.md` "Reference Tables". The entity holds the FK; the reference table declares a ONE_TO_MANY back to each entity that references it:

```
CASE.statusId → CASE_STATUS.id       (MANY_TO_ONE, status)
CASE_STATUS.id → CASE.statusId       (ONE_TO_MANY, cases)
```

### Entity-Scoped vs. Shared Reference Tables

| Pattern | When to Use | Example |
|---|---|---|
| Entity-scoped: `[PREFIX]_[ENTITY]_STATUS` | Default — use for most reference tables | `CM_CASE_STATUS`, `CM_ORDER_STATUS` |
| Shared: `[PREFIX]_PRIORITY` | Only when 3+ entities from different functional areas use the same values | `CM_PRIORITY` (used by CASE, ORDER, TICKET) |

### Hierarchical Reference Tables

A reference table may have an FK to a parent reference table — e.g. `CARRIER_PRODUCT.carrierId → CARRIER.id`, where both are lookups. A reference table with an FK to an *entity* table is likely misclassified and should be an entity instead.

### A TEXT Field That Has a Reference Table

When a value set has its own reference table, the entity stores an INTEGER FK to it, not a TEXT copy of the value: `category` (TEXT) becomes `categoryId` (INTEGER FK → `CASE_CATEGORY.id`) with a `category` relationship. If the reference table is left out of scope, keep the field as TEXT.

## Relationship Naming

| Relationship | Rule | Examples |
|---|---|---|
| MANY_TO_ONE | Drop the `Id` suffix from the FK field | `customerId` → `customer`, `statusId` → `status`, `parentCaseId` → `parentCase` |
| ONE_TO_MANY to an entity | Pluralize the target entity, camelCase | `CASE` → `cases`, `CASE_NOTE` → `caseNotes`, `CATEGORY` → `categories`, `ADDRESS` → `addresses` |
| ONE_TO_MANY to a junction table | Pluralize the *other* connected entity | CASE → CASE_TAG → TAG: `tags`; TAG → CASE_TAG → CASE: `cases`; ORDER → ORDER_PRODUCT → PRODUCT: `products` |
| ONE_TO_ONE, side with the FK | Same as MANY_TO_ONE | `caseId` → `case` |
| ONE_TO_ONE, side without the FK | Target entity, camelCase, singular | `CASE_CONFIDENTIAL` → `caseConfidential` |
| Self-referential inverse | Semantic plural | `parentCase` → `childCases`, `manager` → `subordinates`, `parentCategory` → `childCategories` |
| USER field | `{fieldName}User` | `assignedTo` → `assignedToUser` (see below) |

camelCase from a table name: split on underscores, lowercase the first word, capitalize the first letter of each later word, join.

Pluralization:
- Most nouns: add `s`
- Ends in s, x, z, ch, sh: add `es`
- Ends in consonant + y: change y to `ies`
- Irregular: use standard English (PERSON → `people`, CHILD → `children`)

A relationship name must be unique within its record type and cannot match a field name on that record type — which is why a USER field's relationship is `assignedToUser`, not `assignedTo`.

## USER Field Relationships to SYSTEM_RECORD_TYPE_USER

USER fields store references to Appian authenticated users. This skill gives every USER field a MANY_TO_ONE relationship to the platform's system user record type.

### Why Every USER Field Gets the Relationship

The USER field itself only stores the username. The relationship is what lets the record type traverse to the user's record — first name, last name, email — in queries, grids, filters and record views (e.g. `'recordType!Case.relationships.assignedToUser.fields.firstName'`). Without it, those user details are unreachable from the record type.

Add it automatically for every USER field; don't ask. Tell the user it was added.

### When to Use USER Fields

**Use USER type for:**
- Appian authenticated users in the system
- Audit fields tracking who performed actions (`createdBy`, `modifiedBy`)
- Assignment and ownership (`assignedTo`), approval workflow (`approvedBy`, `requestedBy`), issue reporting (`reportedBy`)

**Do NOT use USER type for:**
- ❌ External users (customers, vendors) → TEXT field + separate entity
- ❌ Employees who aren't Appian users → an Employee entity
- ❌ Roles or groups → GROUP field type
- ❌ Don't create a custom USER or EMPLOYEE table to represent Appian users — use USER fields with the system relationship

### Field Naming

Name the field for the role or action; the USER type already says it is a user:
- ✅ `createdBy` (not `createdByUsername`, `createdByUser`)
- ✅ `modifiedBy` (not `modifiedByUsername`, `lastModifiedBy`)
- ✅ `assignedTo` (not `assignedToUser`, `assignee`)
- ✅ `approvedBy` (not `approver`, `approvedByUser`)
- ✅ `requestedBy`, `reportedBy` (not `requestedByUser`, `reportedByUser`)

### Relationship Parameters

For each USER field, add one MANY_TO_ONE relationship:

- `relationshipName`: `{fieldName}User` — `createdBy` → `createdByUser`, `modifiedBy` → `modifiedByUser`, `assignedTo` → `assignedToUser`, `approvedBy` → `approvedByUser`
- `sourceRecordTypeFieldUuid`: UUID of the USER field (from the field creation response)
- `targetRecordTypeFieldUuid`: `"SYSTEM_RECORD_TYPE_USER_FIELD_username"`
- `targetRecordTypeUuid`: `"SYSTEM_RECORD_TYPE_USER"`
- `relationshipType`: `"MANY_TO_ONE"`

`SYSTEM_RECORD_TYPE_USER` (the system record type) and `SYSTEM_RECORD_TYPE_USER_FIELD_username` (its key field) are the same in every environment. They are **literal string values**, not variables to retrieve — use them exactly as shown.

### Execution Order

1. **After** the FK relationships to reference tables and entities (`statusId`, `priorityId`, `customerId`)
2. **Before** inserting any sample data, so the data can be traversed
3. **Sequentially**, one at a time, like any relationship on the same record type

```
Ticket fields: id, title, statusId, priorityId, createdBy (USER), modifiedBy (USER), assignedTo (USER)

1. Ticket.statusId → Status.id (MANY_TO_ONE, status);     Status.id → Ticket.statusId (ONE_TO_MANY, tickets)
2. Ticket.priorityId → Priority.id (MANY_TO_ONE, priority); Priority.id → Ticket.priorityId (ONE_TO_MANY, tickets)
3. Ticket.createdBy → SYSTEM_RECORD_TYPE_USER (MANY_TO_ONE, createdByUser)
4. Ticket.modifiedBy → SYSTEM_RECORD_TYPE_USER (MANY_TO_ONE, modifiedByUser)
5. Ticket.assignedTo → SYSTEM_RECORD_TYPE_USER (MANY_TO_ONE, assignedToUser)
```

USER values in sample data must be real usernames from the environment — see `record-types.md` "Sample Data".
