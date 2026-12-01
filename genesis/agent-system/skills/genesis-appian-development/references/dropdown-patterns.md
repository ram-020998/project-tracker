# Dropdown Patterns

**Purpose:** Patterns for populating choice fields from lookup table record types vs hardcoded values.

**Applies to all choice components:** `a!dropdownField`, `a!multipleDropdownField`, `a!checkboxField`, and `a!radioButtonField`. All four accept a records-powered `data` parameter and all four require `choiceLabels` and `choiceValues`. Examples below use `a!dropdownField`; the same rules apply to the others.

> **`choiceLabels` and `choiceValues` are ALWAYS required — even when you pass a record type to `data`.** The `data` parameter replaces the *query*, not the choice mappings: `choiceValues` names the record field to save (usually the primary key) and `choiceLabels` the field to show. Don't leave the component to pick fields for you. See "Two ways to populate from a record type" below.

Record references below use the short quoted form (`'recordType!CM Case Priority.fields.label'`); a saved expression must use the UUID-qualified form.

---

## Decision Tree: Query vs Hardcode

```
Need a dropdown field?
├─ Is this a lookup table record type (Priority, Status, Type, Category)?
│  │
│  ├─ YES → Query from record type (Section 1)
│  │  - Values can change without code changes
│  │  - Respects isActive flag
│  │  - Admin-managed data
│  │  - Examples: CM Case Priority, CM Case Status, Order Type, Ticket Category
│  │
│  └─ NO → Is it a fixed set of values (never changes)?
│     │
│     ├─ YES → Hardcode is acceptable (Section 2)
│     │  - True/False, Yes/No
│     │  - Days of week, Months
│     │  - System constants
│     │
│     └─ NO → Query from record type (Section 1)
```

---

## Section 1: Populate from Lookup Table Record Type

**Use when:**
- Lookup table record type exists (Priority, Status, Type, Category)
- Values can be added/removed/modified by admins
- Values have isActive flag for soft delete

A lookup record type has the fields `id`, `label`, `sortOrder`, `isActive`; the record that uses it stores
the integer FK (`priorityId`) and has a MANY_TO_ONE relationship to it (`priority`).

### Two ways to populate from a record type

| Approach | How | When to prefer |
|----------|-----|----------------|
| **`data` parameter** (simplest) | Pass the record type (or `a!recordData()`) to `data`; point `choiceValues`/`choiceLabels` at record fields | Straightforward "all active rows" dropdowns — no local variable needed |
| **Query into local + `index()`** | `a!queryRecordType(...).data` into a `local!`, then map with `index()` | When you reuse the same data elsewhere, need complex filtering, or must transform values |

**Both require `choiceLabels` AND `choiceValues`.** Neither approach lets you omit them.

### Pattern: `data` Parameter (Preferred for Simple Lookups)

Pass the record type to `data` and point the choice parameters at record fields — `choiceValues` at the primary key, `choiceLabels` at the display field. No local variable or `index()` needed.

```sail
a!dropdownField(
  label: "Priority",
  placeholder: "Select a priority",
  data: a!recordData(
    recordType: 'recordType!CM Case Priority',
    filters: a!queryFilter(
      field: 'recordType!CM Case Priority.fields.isActive',
      operator: "=",
      value: true
    )
  ),
  /* choiceValues + choiceLabels are STILL REQUIRED with data */
  choiceValues: 'recordType!CM Case Priority.fields.id',
  choiceLabels: 'recordType!CM Case Priority.fields.label',
  /* sort the choices; field is the literal "choiceLabels" or "choiceValues" */
  sort: a!sortInfo(field: "choiceLabels", ascending: true),
  value: local!priorityId,
  saveInto: local!priorityId,
  required: true
)
```

**Notes:**
- Set both explicitly; don't rely on any default choice of fields.
- To build a label from multiple fields, use `fv!data`: `choiceLabels: fv!data['recordType!Location.fields.city'] & " (" & fv!data['recordType!Location.fields.state'] & ")"`. You **cannot** reference related-record fields via `fv!data` in `choiceLabels`.
- `sort` uses the literal string `"choiceLabels"` or `"choiceValues"` as its `field`, not a record field reference.

❌ **WRONG - `data` alone, no choice mappings** (the most common error — which field is shown and which is saved is not specified):
```sail
a!dropdownField(
  label: "Priority",
  data: 'recordType!CM Case Priority'
)
```
✅ Add `choiceValues: 'recordType!CM Case Priority.fields.id'` and `choiceLabels: 'recordType!CM Case Priority.fields.label'`, as above. This applies equally to `a!multipleDropdownField`, `a!checkboxField`, and `a!radioButtonField`.

### Pattern: Query Active Lookup Values (into a local variable)

❌ **WRONG - Hardcoded values:**
```sail
a!dropdownField(
  label: "Priority",
  choiceLabels: {"Low", "Medium", "High", "Critical"},
  choiceValues: {1, 2, 3, 4},
  value: local!priorityId,
  saveInto: local!priorityId
)
```

**Problems with hardcoding:**
- Admin adds new priority → Code must be updated
- Can't deactivate a priority without code changes
- Out of sync if priority IDs change
- Violates single source of truth

✅ **CORRECT - Query from record type:**
```sail
a!localVariables(
  /* Query active priorities once at interface load */
  local!priorities: a!queryRecordType(
    recordType: 'recordType!CM Case Priority',
    fields: {
      'recordType!CM Case Priority.fields.id',
      'recordType!CM Case Priority.fields.label'
    },
    filters: a!queryFilter(
      field: 'recordType!CM Case Priority.fields.isActive',
      operator: "=",
      value: true
    ),
    pagingInfo: a!pagingInfo(
      startIndex: 1,
      batchSize: 100,
      sort: a!sortInfo(
        field: 'recordType!CM Case Priority.fields.sortOrder',
        ascending: true
      )
    )
  ).data,
  
  a!formLayout(
    titleBar: "New Case",
    contents: {
      a!dropdownField(
        label: "Priority",
        placeholder: "Select a priority",
        choiceLabels: index(local!priorities, 'recordType!CM Case Priority.fields.label', {}),
        choiceValues: index(local!priorities, 'recordType!CM Case Priority.fields.id', {}),
        value: local!priorityId,
        saveInto: local!priorityId,
        required: true
      )
    }
  )
)
```

**Benefits:**
- ✅ Values dynamically loaded from database
- ✅ Admins can add/remove priorities without code changes
- ✅ Respects isActive flag (only shows active options)
- ✅ Respects sortOrder for consistent display order
- ✅ Single source of truth (record type)

**Every lookup query needs all three:**
- **Query once, in a local variable** — one local per lookup table (`local!priorities`, `local!statuses`), never `a!queryRecordType(...)` inside `choiceLabels`/`choiceValues`, where the query runs again on every interaction.
- **Filter `isActive = true`** — without it, deactivated values are offered.
- **Sort by `sortOrder`** in `pagingInfo` — without a sort the order is not defined.

---

### Pattern: Displaying the Selected Value

When showing the selected value read-only (a summary view), display the **label**, not the ID, in a display component:

❌ **WRONG - Shows ID:**
```sail
a!richTextDisplayField(
  label: "Priority",
  labelPosition: "ADJACENT",
  value: local!priorityId  /* Shows "2" instead of "Medium" */
)
```

✅ **CORRECT - Shows label via relationship:**
```sail
/* If queried with relationship traversal */
a!richTextDisplayField(
  label: "Priority",
  labelPosition: "ADJACENT",
  value: a!defaultValue(local!case['recordType!CM Case.relationships.priority.fields.label'], "N/A")
)
```

✅ **Or look it up in the priorities list:**
```sail
a!richTextDisplayField(
  label: "Priority",
  labelPosition: "ADJACENT",
  value: if(
    a!isNullOrEmpty(local!priorityId),
    "N/A",
    a!localVariables(
      /* wherecontains returns a LIST of positions — {} when not found */
      local!pos: wherecontains(local!priorityId, index(local!priorities, 'recordType!CM Case Priority.fields.id', {})),
      if(
        a!isNullOrEmpty(local!pos),
        "Unknown",
        index(local!priorities, 'recordType!CM Case Priority.fields.label', {})[local!pos[1]]
      )
    )
  )
)
```

Check for the not-found case explicitly. `index(index(local!priorities, wherecontains(...), {}), "label", "Unknown")` never returns "Unknown": with no match the inner `index` returns `{}`, and the outer one returns `{}` too, so the field shows blank. When found it returns a one-item list rather than a scalar.

---

## Section 2: Hardcoded Values (When Acceptable)

**Use when:**
- Fixed set of values that NEVER change
- Not managed by admins
- No isActive flag needed

Acceptable cases: Boolean choices (Yes/No), system constants (days of the week, months), and fixed
business rules (a visibility of Public / Internal / Private saved as `"PUBLIC"`, `"INTERNAL"`, `"PRIVATE"`).

```sail
a!dropdownField(
  label: "Is Active",
  choiceLabels: {"Yes", "No"},
  choiceValues: {true, false},
  value: local!isActive,
  saveInto: local!isActive
)
```
