# Record Query Patterns

Patterns for querying Appian record data: which query function to use, fields, filters, relationships,
paging, sorting and aggregations.

Examples use the short quoted form `'recordType!Case.fields.title'` for readability. An expression you
save must use the UUID-qualified form (`'recordType!{uuid}Case.fields.{fieldUuid}title'`); see
"Building UUID-Qualified Paths" below and `expressions.md` "Record Type References".

## Table of Contents

- [Choosing the Query Function](#choosing-the-query-function)
- [a!queryRecordByIdentifier() — One Record](#aqueryrecordbyidentifier--one-record)
- [a!queryRecordType() — Required Parameters](#aqueryrecordtype--required-parameters)
- [Basic Queries and Filters](#basic-queries-and-filters)
- [Relationships in Queries](#relationships-in-queries)
- [Paging and Sorting](#paging-and-sorting)
- [Advanced Filtering](#advanced-filtering)
- [Aggregation Queries](#aggregation-queries)
- [Result Handling](#result-handling)
- [Common Patterns](#common-patterns)
- [Checklist of Mistakes](#checklist-of-mistakes)

---

## Choosing the Query Function

| Use Case | Function | Returns | Max Related Records |
|----------|----------|---------|---------------------|
| **Query multiple records** with filters, sorting | `a!queryRecordType()` | Array of records | 100 per base record |
| **Load ONE specific record** by identifier/PK | `a!queryRecordByIdentifier()` | Single record | 250 per relationship |
| **Grid/chart data source** (component parameter only) | `a!recordData()` | Data source object | 100 per base record |
| **Aggregate data** (COUNT, SUM, AVG, etc.) | `a!queryRecordType()` with `a!aggregationFields()` | Array of maps | N/A (no related records) |

- Know the identifier → `a!queryRecordByIdentifier()` (summary views, record actions, after a Write
  Records node, or when you need more than 100 related records).
- Need COUNT/SUM/AVG (KPIs, charts, metrics) → `a!aggregationFields()`; it cannot be combined with
  `relatedRecordData`.
- Feeding a grid or chart → `a!recordData()` in the component's `data` parameter. Never store it in a
  `local!` variable; it is only for component parameters.
- Otherwise (filters, search results, paged lists) → `a!queryRecordType()`.

```sail
/* ❌ WRONG - a!queryRecordType() when you have a specific ID */
local!case: a!queryRecordType(
  recordType: 'recordType!Case',
  filters: a!queryFilter(field: 'recordType!Case.fields.id', operator: "=", value: ri!caseId),
  fields: {...},
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1)
).data[1]  /* Returns an array, needs [1] */

/* ✅ CORRECT - returns the single record directly, no [1] */
local!case: a!queryRecordByIdentifier(
  recordType: 'recordType!Case',
  identifier: ri!caseId,
  fields: {...}
)
```

---

## a!queryRecordByIdentifier() — One Record

A null or empty `identifier` is an error, not an empty result, and saving the interface evaluates it
with null inputs. Guard it: `if(a!isNullOrEmpty(ri!caseId), null, a!queryRecordByIdentifier(...))`.

```sail
local!customer: a!queryRecordByIdentifier(
  recordType: 'recordType!Customer',
  identifier: ri!customerId,  /* Primary key value */
  fields: {
    'recordType!Customer.fields.fullName',
    'recordType!Customer.fields.email',
    /* Related (1:M) case fields */
    'recordType!Customer.relationships.cases.fields.id',
    'recordType!Customer.relationships.cases.fields.title'
  },
  relatedRecordData: {
    a!relatedRecordData(
      relationship: 'recordType!Customer.relationships.cases',
      limit: 250,  /* Up to 250 here, vs 100 max for a!queryRecordType() */
      sort: a!sortInfo(field: 'recordType!Case.fields.createdAt', ascending: false)
    )
  }
)
```

- **Returns a single record** (not an array): read fields directly, without `[1]`.
- **Omitting `fields` returns only the primary key**; every other field is null.
- **Single primary key** (one field with `"isPrimaryKey": true` in `getRecordType`): pass the value.
- **Composite primary key** (several `isPrimaryKey` fields, found on existing record types; new ones use
  a single `id`): pass a record constructor — the record type reference called with parentheses, with
  **every** PK field, keyed by full field references:

```sail
/* ✅ CORRECT */
identifier: 'recordType!Part Supplier'(
  'recordType!Part Supplier.fields.partId': 4,
  'recordType!Part Supplier.fields.supplierId': 45
)

/* ❌ WRONG - a list {partId: 4, supplierId: 45}, a!map(partId: 4, supplierId: 45),
   or the constructor with short names 'recordType!Part Supplier'(partId: 4, supplierId: 45) */
```

**Cannot be used for:**
- ❌ Aggregations (`a!aggregationFields()` is not supported)
- ❌ Filtering or searching (there is no `filters` parameter)
- ❌ Non-synced record types in portals ("Cannot use an a!queryRecordByIdentifier() function with a
  non-synced record type in Portals"). Synced record types work in portals.
- ❌ Looping over several identifiers — query them in one call instead:

```sail
/* ❌ WRONG - one query per id (the same holds for a!queryRecordType inside a!forEach) */
a!forEach(
  items: ri!caseIds,
  expression: a!queryRecordByIdentifier(recordType: 'recordType!Case', identifier: fv!item, fields: {...})
)

/* ✅ CORRECT - one query with "in" */
a!queryRecordType(
  recordType: 'recordType!Case',
  fields: {...},
  filters: a!queryFilter(field: 'recordType!Case.fields.id', operator: "in", value: ri!caseIds),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
).data
```

**More than 250 related records:** load the base record without related data, then query the related
record type on its foreign key with its own paging:

```sail
local!cases: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: {...},
  filters: a!queryFilter(field: 'recordType!Case.fields.customerId', operator: "=", value: ri!customerId),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1000)
).data
```

---

## a!queryRecordType() — Required Parameters

```sail
a!queryRecordType(
  recordType: 'recordType!Case',
  fields: { /* ALL fields you need */ },                 /* omitting returns only the primary key */
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: N), /* REQUIRED */
  fetchTotalCount: true                                  /* OPTIONAL - only when you read .totalCount */
)
```

- **fields**: without it, only the primary key is populated and every other field is null. To select
  every field, use `fields: a!selectionFields(allFieldsFromRecordType: 'recordType!Case')`. It must be the
  whole `fields` value: listing it beside other field references (`fields: {a!selectionFields(...),
  'recordType!Case.relationships.status.fields.label'}`) fails. Put the extra fields in its own
  `selectFields` parameter instead: `a!selectionFields(allFieldsFromRecordType: 'recordType!Case',
  selectFields: {'recordType!Case.relationships.status.fields.label'})`. The same holds in
  `a!queryRecordByIdentifier`.
- **pagingInfo**: always required, even for a single-record query. A null `pagingInfo` fails with "Query
  has an empty value for 'pagingInfo'". For record types, `batchSize` must be 0 to 5,000.
- **fetchTotalCount**: defaults to `false`. Set it to `true` only when you need `.totalCount` (paging
  controls, "showing X of Y"), because it runs an extra count query. With the default, `.totalCount` is
  `-1`, not the count.

---

## Basic Queries and Filters

```sail
local!openCases: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: {
    'recordType!Case.fields.id',
    'recordType!Case.fields.title',
    'recordType!Case.fields.createdAt'
  },
  filters: a!queryFilter(
    field: 'recordType!Case.fields.statusId',
    operator: "=",
    value: cons!CM_STATUS_OPEN_ID
  ),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
).data,

/* Rows are record instances: read fields with full field references */
local!firstTitle: local!openCases[1]['recordType!Case.fields.title']
```

`filters` takes a single `a!queryLogicalExpression` or a list of `a!queryFilter`. Use
`a!queryLogicalExpression` to state AND/OR explicitly or to nest (see
[Advanced Filtering](#advanced-filtering)):

```sail
filters: a!queryLogicalExpression(
  operator: "AND",
  filters: {
    a!queryFilter(field: 'recordType!Case.fields.statusId', operator: "=", value: cons!CM_STATUS_OPEN_ID),
    a!queryFilter(field: 'recordType!Case.fields.assignedTo', operator: "=", value: loggedInUser())
  }
)
```

---

## Relationships in Queries

- **Many-to-one (M:1)**: put the related fields in `fields`.
- **One-to-many (1:M)**: list the related fields in `fields` and control them with
  `a!relatedRecordData()` in `relatedRecordData`.

### Many-to-One: Related Fields in `fields`

```sail
local!cases: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: {
    'recordType!Case.fields.id',
    'recordType!Case.fields.title',
    'recordType!Case.fields.statusId',
    'recordType!Case.relationships.status.fields.id',     /* component value */
    'recordType!Case.relationships.status.fields.label',  /* display */
    'recordType!Case.relationships.priority.fields.label'
  },
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
).data,

local!statusLabel: local!cases[1]['recordType!Case.relationships.status.fields.label']
```

Include the relationship itself (`'recordType!Case.relationships.status'`, without `.fields.x`) only when
you want every field of the related record; usually list just `id` and `label`.

Filter or sort on a related M:1 field with the same path:

```sail
filters: a!queryFilter(
  field: 'recordType!Case.relationships.priority.fields.label',
  operator: "=",
  value: "High"
)
```

### One-to-Many: `a!relatedRecordData()`

| Aspect | Many-to-One (M:1) | One-to-Many (1:M) |
|--------|-------------------|-------------------|
| **How to include** | Add to `fields` | Add to `fields`, control with `a!relatedRecordData()` |
| **Default limit** | N/A (single record) | 10 records per base record |
| **Max limit** | N/A | 100 (`a!queryRecordType`), 250 (`a!queryRecordByIdentifier`) |
| **Sort/filter** | On the base query | Inside `a!relatedRecordData()` |
| **Example** | Case → Status | Case → Notes |

```sail
local!cases: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: {
    'recordType!Case.fields.id',
    'recordType!Case.fields.title',
    'recordType!Case.relationships.notes.fields.description',
    'recordType!Case.relationships.notes.fields.createdAt'
  },
  relatedRecordData: {
    /* Last 3 internal notes per case; without this, the first 10 notes */
    a!relatedRecordData(
      relationship: 'recordType!Case.relationships.notes',
      filters: a!queryFilter(
        field: 'recordType!Note.fields.isInternal',  /* Note field, not Case field */
        operator: "=",
        value: true
      ),
      sort: a!sortInfo(field: 'recordType!Note.fields.createdAt', ascending: false),
      limit: 3
    ),
    /* A second related set */
    a!relatedRecordData(
      relationship: 'recordType!Case.relationships.attachments',
      limit: 100
    )
  },
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
).data
```

**Key rules:**
1. **Default limit is 10** — set `limit` whenever you need more or fewer.
2. **Max limit is 100** for `a!queryRecordType()` (250 for `a!queryRecordByIdentifier()`).
3. **The limit applies per base record** — 3 notes per case, not 3 notes total.
4. **Filter and sort fields start from the related record type** (`'recordType!Note.fields…'`). A base
   field such as `'recordType!Case.fields.statusId'` inside `a!relatedRecordData` is an error.
5. **Only one-to-many relationships** — a many-to-one relationship fails with "Only one-to-many type
   record type relationship references can be used"; put its fields in `fields` instead.

### Building UUID-Qualified Paths

A saved query uses UUID-qualified paths. With several related record types, take each UUID from the
right `getRecordType` call:

```
getRecordType(caseUuid)     → Case field UUIDs + relationship UUIDs (status, priority)
getRecordType(statusUuid)   → Status field UUIDs (id, label)
getRecordType(priorityUuid) → Priority field UUIDs (id, label)
```

```sail
/* ✅ CORRECT - relationship UUID from Case, field UUIDs from the related type */
'recordType!{case-uuid}Case.relationships.{status-rel-uuid}status.fields.{status-label-uuid}label',
'recordType!{case-uuid}Case.relationships.{priority-rel-uuid}priority.fields.{priority-label-uuid}label'

/* ❌ WRONG - Status's label UUID in the Priority path */
'recordType!{case-uuid}Case.relationships.{priority-rel-uuid}priority.fields.{status-label-uuid}label'
/* Fails with: "The field [...] used in 'fields' was invalid" */
```

Field UUIDs are unique per field per record type: two lookups that both have a `label` field have
different `label` UUIDs, so a UUID copied from the wrong type fails validation.

---

## Paging and Sorting

```sail
a!queryRecordType(
  recordType: 'recordType!Case',
  fields: { /* fields */ },
  pagingInfo: a!pagingInfo(
    startIndex: 1,
    batchSize: 20,
    sort: {
      a!sortInfo(field: 'recordType!Case.relationships.priority.fields.sortOrder', ascending: true),
      a!sortInfo(field: 'recordType!Case.fields.createdAt', ascending: false)  /* newest first */
    }
  ),
  fetchTotalCount: true
)
```

- **`sort` (singular) goes inside `a!pagingInfo`.** `a!queryRecordType` has no `sort` or `sorts`
  parameter; saving one fails with "Unrecognized Keyword ... sort".
- One sort: `sort: a!sortInfo(...)`; several: `sort: {a!sortInfo(...), a!sortInfo(...)}`. Related M:1
  fields sort by their relationship path.
- Without `sort`, results are ordered by the base record type's primary key.
- **Batch sizes:** dropdowns and pickers `100` (lookup data), grids `20`, export and bulk processing
  `1000`, a single aggregate count `1`.
- **The result** has `.data` (the rows), `.totalCount` (`-1` without `fetchTotalCount: true`) and
  `.batchSize`.

---

## Advanced Filtering

### Filters with Variables: `applyWhen`

A filter whose `value` comes from a variable needs `applyWhen`, so that it is skipped when the value
is null or empty:

```sail
filters: a!queryLogicalExpression(
  operator: "AND",
  filters: {
    /* Always applied - literal value */
    a!queryFilter(field: 'recordType!Case.fields.isActive', operator: "=", value: true),
    /* Applied only when a value is chosen */
    a!queryFilter(
      field: 'recordType!Case.fields.statusId',
      operator: "=",
      value: ri!statusId,
      applyWhen: a!isNotNullOrEmpty(ri!statusId)
    ),
    a!queryFilter(
      field: 'recordType!Case.fields.assignedTo',
      operator: "=",
      value: local!selectedUser,
      applyWhen: a!isNotNullOrEmpty(local!selectedUser)
    )
  }
)
```

```sail
/* ❌ WRONG - building the filter list with reject() + if() */
local!filters: reject(
  fn!isnull,
  {
    if(
      a!isNotNullOrEmpty(ri!priorityId),
      a!queryFilter(field: 'recordType!Case.fields.priorityId', operator: "=", value: ri!priorityId),
      null
    ),
    if(
      a!isNotNullOrEmpty(ri!statusId),
      a!queryFilter(field: 'recordType!Case.fields.statusId', operator: "=", value: ri!statusId),
      null
    )
  }
),
filters: local!filters
```

`applyWhen` exists for exactly this: the `reject()` form adds two functions, an `if()` per filter and an
intermediate list, and every new filter has to be threaded through the wrapper.

### Nested Logical Expressions (AND + OR)

A nested `a!queryLogicalExpression()` goes in `logicalExpressions`, not in `filters`:

```sail
filters: a!queryLogicalExpression(
  operator: "AND",
  filters: {
    a!queryFilter(field: 'recordType!Case.fields.isActive', operator: "=", value: true)
  },
  logicalExpressions: {
    a!queryLogicalExpression(
      operator: "OR",
      filters: {
        a!queryFilter(field: 'recordType!Case.fields.priorityId', operator: "=", value: cons!CM_PRIORITY_HIGH_ID),
        a!queryFilter(field: 'recordType!Case.fields.priorityId', operator: "=", value: cons!CM_PRIORITY_CRITICAL_ID)
      }
    )
  }
)
/* isActive = true AND (priority High OR priority Critical) */

/* ❌ WRONG - a!queryLogicalExpression inside filters: { a!queryFilter(...), a!queryLogicalExpression(...) } */
```

### Filter Operators

| Data Type | Valid Operators |
|-----------|----------------|
| **Text** | `=`, `<>`, `in`, `not in`, `starts with`, `ends with`, `includes`, `not includes`, `is null`, `not null` |
| **Number** | `=`, `<>`, `>`, `>=`, `<`, `<=`, `between`, `in`, `not in`, `is null`, `not null` |
| **Date/DateTime** | `=`, `<>`, `>`, `>=`, `<`, `<=`, `between`, `in`, `not in`, `is null`, `not null` |
| **Boolean** | `=`, `<>`, `in`, `not in`, `is null`, `not null` |
| **User** | `=`, `<>`, `in`, `not in`, `is null`, `not null` |

---

## Aggregation Queries

`a!measure`'s `function` is `"COUNT"`, `"SUM"`, `"AVG"`, `"MIN"`, `"MAX"` or `"DISTINCT_COUNT"` (unique values, e.g. distinct customers: `a!measure(function: "DISTINCT_COUNT", field: 'recordType!Order.fields.customerId', alias: "customers")`).

```sail
/* One count */
local!openCasesQuery: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: a!aggregationFields(
    measures: {
      a!measure(
        function: "COUNT",
        field: 'recordType!Case.fields.id',  /* field is REQUIRED even for COUNT */
        alias: "count"
      )
    }
  ),
  filters: a!queryFilter(field: 'recordType!Case.fields.statusId', operator: "=", value: cons!CM_STATUS_OPEN_ID),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1)
).data,
local!openCount: if(
  a!isNotNullOrEmpty(local!openCasesQuery),
  local!openCasesQuery[1].count,  /* read the alias as a property */
  0
),

/* Several KPIs from one query: group by a related label */
local!casesByStatus: a!queryRecordType(
  recordType: 'recordType!Case',
  fields: a!aggregationFields(
    groupings: {
      a!grouping(field: 'recordType!Case.relationships.status.fields.label', alias: "statusLabel")
    },
    measures: {
      a!measure(function: "COUNT", field: 'recordType!Case.fields.id', alias: "count")
    }
  ),
  pagingInfo: a!pagingInfo(
    startIndex: 1,
    batchSize: 100,
    sort: {
      a!sortInfo(field: "statusLabel", ascending: true),  /* aliases, not field references */
      a!sortInfo(field: "count", ascending: false)
    }
  )
).data
/* → {{statusLabel: "Open", count: 15}, {statusLabel: "Closed", count: 23}, ...} */
```

- **Results are maps, not records.** Read them by alias (`item.count`, `item["count"]`); a field
  reference such as `local!counts[1]['recordType!Case.fields.id']` fails.
- **Sort by the alias** (a text string). A field reference in an aggregation's sort fails with "Query
  has an invalid sort defined. When aggregating data using a!grouping() and a!measure(), the sort must
  reference a field alias."
- Other measures: `"SUM"`, `"AVG"`, `"MIN"`, `"MAX"`, each with its own `field` and `alias`. A date
  grouping can take `interval` (e.g. `"DATE_TEXT"`).
- Pick one group's value out of a grouped result:

```sail
if(
  contains(local!casesByStatus.statusLabel, "Open"),  /* list first, then the value */
  local!casesByStatus.count[wherecontains("Open", local!casesByStatus.statusLabel)[1]],
  0
)
```

---

## Result Handling

| Query Type | Returns | Property Access | Example |
|------------|---------|-----------------|---------|
| **Fields query** | Record instances (typed) | Full field references | `item['recordType!Case.fields.title']` |
| **Aggregation query** | Maps (untyped) | Text alias | `item.count` |

Check for rows before reading one:

```sail
local!query: a!queryRecordType(...),
local!firstRecord: if(a!isNullOrEmpty(local!query.data), null, local!query.data[1])
```

Query once and reuse the result: keep it in a `local!` and derive the subsets from it rather than
querying again (see `expressions.md` "Logic and Performance").

---

## Common Patterns

### Dropdown Choices from a Lookup

```sail
local!statusOptions: a!queryRecordType(
  recordType: 'recordType!Status',
  fields: {
    'recordType!Status.fields.id',     /* choiceValues: the saved value */
    'recordType!Status.fields.label'   /* choiceLabels: what the user sees */
  },
  filters: a!queryFilter(field: 'recordType!Status.fields.isActive', operator: "=", value: true),
  pagingInfo: a!pagingInfo(
    startIndex: 1,
    batchSize: 100,
    sort: a!sortInfo(field: 'recordType!Status.fields.sortOrder', ascending: true)
  )
).data,

a!dropdownField(
  label: "Status",
  choiceLabels: index(local!statusOptions, 'recordType!Status.fields.label', {}),
  choiceValues: index(local!statusOptions, 'recordType!Status.fields.id', {}),
  value: local!selectedStatusId,
  saveInto: local!selectedStatusId
)
```

The same `id` + `label` pair feeds pickers, checkboxes and radio buttons. See `dropdown-patterns.md`.

### Search and Date-Range Filters

```sail
filters: a!queryLogicalExpression(
  operator: "AND",
  filters: {
    a!queryFilter(
      field: 'recordType!Case.fields.title',
      operator: "includes",
      value: local!searchText,
      applyWhen: a!isNotNullOrEmpty(local!searchText)
    ),
    a!queryFilter(
      field: 'recordType!Case.fields.createdAt',
      operator: ">=",
      value: local!startDate,
      applyWhen: a!isNotNullOrEmpty(local!startDate)
    ),
    a!queryFilter(
      field: 'recordType!Case.fields.createdAt',
      operator: "<=",
      value: local!endDate,
      applyWhen: a!isNotNullOrEmpty(local!endDate)
    )
  }
)
```

---

## Checklist of Mistakes

Each is covered in the section named.

- ❌ No `fields` → only the primary key is populated ([Required Parameters](#aqueryrecordtype--required-parameters)).
- ❌ No `pagingInfo` → "Query has an empty value for 'pagingInfo'".
- ❌ Reading `.totalCount` without `fetchTotalCount: true` → `-1`.
- ❌ `a!queryRecordType(...).data[1]` for a known id → use `a!queryRecordByIdentifier()`.
- ❌ A query inside `a!forEach` → one query with `operator: "in"`.
- ❌ `a!relatedRecordData()` on a many-to-one relationship → put its fields in `fields`.
- ❌ A 1:M relationship without `a!relatedRecordData()` → only 10 related rows per record.
- ❌ Base-type fields in `a!relatedRecordData` filters or sorts → start from the related type.
- ❌ `sort`/`sorts` on `a!queryRecordType` → `sort` inside `a!pagingInfo`.
- ❌ A nested `a!queryLogicalExpression` in `filters` → `logicalExpressions`.
- ❌ A variable filter without `applyWhen`, or filters built with `reject()` + `if()`.
- ❌ Field references on aggregation results, or in an aggregation's sort → aliases.
