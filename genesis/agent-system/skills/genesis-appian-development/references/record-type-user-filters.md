# Record Type User Filters

User filters let end users filter the record list via dropdowns or date pickers. They appear at the top of the record list and are configured on the record type itself.

## When to Add User Filters

Add user filters when requirements mention:
- "filtering capabilities" or "search and filter"
- "users should be able to filter by..."
- "sortable/filterable record list"

User filters are step 10 in the dependency order — add them after record type fields and relationships exist, since `sourceRef` requires a field UUID.

## Filter Types

| facetType | Use for | How it works |
|---|---|---|
| `LIST_OF_VALUES` | Text, status, category, user fields | Dropdown of distinct values from the field |
| `DATE_RANGE` | Date or datetime fields | From/to date picker |
| `EXPRESSION` | Custom bucketing, computed filters | SAIL expression defines options and filter logic |

---

## LIST_OF_VALUES

Creates a dropdown populated with distinct values from the referenced field.

### Schema

```json
{
  "name": "Status",
  "facetType": "LIST_OF_VALUES",
  "sourceRef": "<field-uuid>",
  "labelExpression": "\"Status\""
}
```

**`labelExpression` is required.** It is the label users see over the filter: an expression evaluated with nothing in scope, almost always a text literal (`"\"Status\""`; the MCP tools quote bare text for you). `fv!value` is not in scope in it, and a label for each option goes on the option. A LIST_OF_VALUES filter sent without one is not stored: the record type saves, and then the filter's own write fails with HTTP 500 "A facet field requires a non-null label expression".

### Optional Properties

| Property | Purpose |
|---|---|
| `allowMultipleSelections` | `true` (default) allows selecting multiple options |
| `useRelatedRecordValues` | `true` when sourceRef points to a related record field — auto-populates options from the related record |
| `relatedRecordDisplayField` | UUID of a Text field on the related RT to use as option labels (required with `useRelatedRecordValues`) |
| `relatedRecordSort` | `ASCENDING`, `DESCENDING`, or `UNSORTED` (required with `useRelatedRecordValues`) |

### Related Record Filters

To filter by a field on a related record type, set `sourceRef` to `<relationship-uuid>/<field-uuid>` and `useRelatedRecordValues: true`. The options then show the related record's values (e.g., organization or department names) rather than raw foreign key IDs:

```json
{
  "name": "Organization",
  "facetType": "LIST_OF_VALUES",
  "sourceRef": "<relationship-uuid>/<org-name-field-uuid>",
  "labelExpression": "\"Organization\"",
  "useRelatedRecordValues": true,
  "relatedRecordDisplayField": "<org-name-field-uuid>",
  "relatedRecordSort": "ASCENDING"
}
```

---

## DATE_RANGE

Creates a from/to date picker that filters records within a date window.

### Schema

```json
{
  "name": "Submitted Date",
  "facetType": "DATE_RANGE",
  "sourceRef": "<field-uuid>"
}
```

### Optional Properties

| Property | Purpose |
|---|---|
| `startDateExpression` | Default "from" date when the record list loads (SAIL expression) |
| `endDateExpression` | Default "to" date when the record list loads (SAIL expression) |

Example default window — the last 30 days: `"startDateExpression": "today() - 30"`, `"endDateExpression": "today()"`.

---

## EXPRESSION

Fully custom filter using SAIL. You define both the options shown to users and the filter logic applied when selected. Use for custom bucketing, computed values, or filters that don't map to a single field.

### Schema

```json
{
  "name": "Priority Level",
  "facetType": "EXPRESSION",
  "expression": "a!recordFilterList(name: \"Priority Level\", options: {...})"
}
```

The `expression` must evaluate to either:
- `a!recordFilterList()` — for list-style options
- `a!recordFilterDateRange()` — for expression-driven date range

### Example: numeric range buckets

Expression examples use the short form `'recordType!Order.fields.amount'`; the saved `expression` must use the UUID-qualified form `'recordType!{rtUuid}CM Order.fields.{fieldUuid}amount'`.

```
a!recordFilterList(
  name: "Amount",
  options: {
    a!recordFilterListOption(
      id: 1,
      name: "Under $1,000",
      filter: a!queryFilter(field: 'recordType!Order.fields.amount', operator: "<", value: 1000)
    ),
    a!recordFilterListOption(
      id: 2,
      name: "$1,000 - $10,000",
      filter: a!queryFilter(field: 'recordType!Order.fields.amount', operator: "between", value: {1000, 10000})
    ),
    a!recordFilterListOption(
      id: 3,
      name: "Over $10,000",
      filter: a!queryFilter(field: 'recordType!Order.fields.amount', operator: ">", value: 10000)
    )
  }
)
```

Each option has an integer `id`, a `name`, and a `filter`. `between` takes `{lower, upper}`; `in` takes a list. Other common shapes:

| Filter | Options |
|---|---|
| Status groups | "Open" → `a!queryFilter(field: 'recordType!Submission.fields.statusId', operator: "in", value: {cons!CM_STATUS_NEW_ID, cons!CM_STATUS_IN_REVIEW_ID})`; "Closed" → the same with the closed status ids |
| Boolean as friendly labels | "Active" → `isActive` `=` `true`; "Inactive" → `isActive` `=` `false` |

Send the expression as one string in the filter's `expression` property (inner quotes escaped), as in the schema above.

### When to Use EXPRESSION vs LIST_OF_VALUES

| Scenario | Use |
|---|---|
| Filter by distinct values of a field (status, category) | `LIST_OF_VALUES` |
| Filter by date window | `DATE_RANGE` |
| Group values into buckets (salary ranges, age bands) | `EXPRESSION` |
| Boolean field with friendly labels ("Active"/"Inactive") | `EXPRESSION` |
| Combine multiple fields in one filter option | `EXPRESSION` |
| Filter by computed value or expression | `EXPRESSION` |

Prefer `LIST_OF_VALUES` and `DATE_RANGE` when possible — they're simpler, auto-maintain their options, and require no SAIL. Use `EXPRESSION` only when the guided types can't express the filter logic.

---

## Design Guidance

- Create one filter per meaningful filterable dimension (status, category, date, assignee)
- Filter `name` should be a user-friendly label (e.g., "Status", "Submitted Date")
- Add filters after relationships are established if filtering on related fields
- For foreign key fields that reference a lookup table, use `useRelatedRecordValues: true` to show human-readable labels instead of IDs
