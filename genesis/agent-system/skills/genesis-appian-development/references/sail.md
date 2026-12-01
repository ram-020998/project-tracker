# SAIL Interfaces

## Contents

- [Interface Structure](#interface-structure)
- [Layout Hierarchy](#layout-hierarchy)
- [Data Binding](#data-binding)
- [Interaction Patterns](#interaction-patterns)
- [Grid Patterns](#grid-patterns)
- [Link Types](#link-types)
- [Iterating in Interfaces](#iterating-in-interfaces)
- [Dropdowns](#dropdowns)
- [Pitfalls](#pitfalls)
- [Platform Quirks](#platform-quirks)

## Interface Structure

Every SAIL interface is a single expression that returns a component tree. It typically uses `a!localVariables()` to define state, then returns a top-level layout containing nested components. Send the expression body without a leading `=`.

Use `a!formLayout()` as the top-level layout for forms (start forms, task forms). Use `a!headerContentLayout()` for dashboards and landing pages. Use `a!wizardLayout()` for multi-step forms. (`a!paneLayout()` is also top-level — `component-reference.md` "Top-Level Layouts".)

Top-level layouts cannot be nested inside other layouts.

The create/update form — its inputs (`ri!record`, `ri!isUpdate`, `ri!cancel`), title, Submit and Cancel buttons — is in `interfaces.md` "Create/Update Form".

Record references below use the short quoted form (`'recordType!Case.fields.title'`). A saved expression must use the UUID-qualified form, `'recordType!{uuid}Case.fields.{uuid}title'` — the unquoted shorthand `recordType!Case` does not work in expression validation. Details: `expressions.md`.

## Layout Hierarchy

Nest layouts to organize content. The standard nesting pattern is:

1. **Top-level layout** — `a!formLayout()`, `a!headerContentLayout()`, or `a!wizardLayout()`
2. **Sections** — `a!sectionLayout()` groups related fields under a heading
3. **Columns** — `a!columnsLayout()` with `a!columnLayout()` children arranges content side by side
4. **Components** — input fields, display fields, grids, buttons

Use `a!columnsLayout()` with two `a!columnLayout()` children for a standard two-column form layout. Use `a!sideBySideLayout()` with `a!sideBySideItem()` children for inline label-value pairs or compact arrangements.

Use `a!cardLayout()` to visually group content in a bordered or shaded container. Use `a!boxLayout()` for titled containers with a header bar.

### Section Layout

`a!sectionLayout()` takes `label`, `contents`, `showWhen`, and `validations` parameters. Use it to group related fields under a heading. Sections stack vertically inside the top-level layout's `contents` parameter.

### Columns Layout

`a!columnsLayout()` takes a `columns` parameter containing `a!columnLayout()` items. Each column takes `contents` and optionally `width` (for fixed or relative sizing). Columns stack on narrow screens by default.

```
a!columnsLayout(
  columns: {
    a!columnLayout(contents: { /* left column */ }),
    a!columnLayout(contents: { /* right column */ })
  }
)
```

## Data Binding

### Local Variables

Use `a!localVariables()` at the top of the interface expression to define mutable state. Local variables hold form data, UI state flags, and computed values.

```
a!localVariables(
  local!record: ri!record,
  local!showDetails: false,
  /* return a component tree here */
)
```

Local variables are mutable — update them with `a!save()` in component event parameters like `saveInto`.

### Interface Inputs

Interface inputs use the `ri!` prefix. They are passed in from the parent context (process model, site page, or another interface). The `ri!` name must exactly match the input name defined on the interface object. The standard form inputs: `interfaces.md` "Input Patterns".

### Saving Values

Use `a!save()` in `saveInto` parameters to update local variables or rule inputs when users interact with components.

```
a!textField(
  label: "Name",
  value: local!record['recordType!Employee.fields.firstName'],
  saveInto: a!save(
    local!record['recordType!Employee.fields.firstName'],
    save!value
  )
)
```

`save!value` is a special variable available inside `saveInto` that contains the new value from user input.

For simple cases where the save target matches the value source, you can use the shorthand:

```
a!textField(
  label: "Name",
  value: local!name,
  saveInto: local!name
)
```

Multiple saves can be chained in a list:

```
saveInto: {
  a!save(local!record['recordType!Case.fields.statusId'], cons!CM_STATUS_OPEN_ID),
  a!save(local!statusChanged, true)
}
```

## Interaction Patterns

### Conditional Visibility

Use `showWhen` on any component or layout to control visibility. The value must be a Boolean expression.

```
a!sectionLayout(
  label: "Update Details",
  showWhen: local!isUpdate,
  contents: { ... }
)
```

Common patterns:
- Show/hide sections based on mode: `showWhen: ri!isUpdate`
- Show/hide fields based on another field's value: `showWhen: local!record['recordType!Case.fields.categoryId'] = cons!CM_CATEGORY_OTHER_ID`
- Role-based visibility: `showWhen: a!isUserMemberOfGroup(loggedInUser(), cons!ADMIN_GROUP)`

When `showWhen` is `false`, the component is not rendered and its expressions are not evaluated.

### Dynamic Defaults

Set default values for new records using conditional logic:

```
a!localVariables(
  local!record: if(
    ri!isUpdate,
    ri!record,
    'recordType!Case'(
      'recordType!Case.fields.statusId': cons!CM_STATUS_OPEN_ID,
      'recordType!Case.fields.openedDate': today()
    )
  ),
  /* form contents */
)
```

### Validation

Add field-level validation with the `validations` parameter. Return a list of text strings — empty list means valid, non-empty strings display as error messages.

```
a!textField(
  label: "Email",
  value: local!email,
  saveInto: local!email,
  required: true,
  requiredMessage: "Email is required",
  validations: if(
    a!isNullOrEmpty(local!email),
    {},
    if(
      find("@", local!email) > 0,
      {},
      "Enter a valid email address"
    )
  )
)
```

Use `required: true` for mandatory fields. Use `requiredMessage` to customize the required field message. A field's `validations` message shows as soon as the field's value is non-null — while the user enters or changes the value, not only on submit — which is why the example returns `{}` for an empty value and leaves emptiness to `required`. Required checks are enforced when a validating button (`submit: true`, or `validate: true`) is clicked, and submission is blocked while any validation message is showing.

Form-level validations go in `a!formLayout`'s `validations` parameter (or a section's `validations`). They display below the form contents, by the buttons, and block submission while non-empty.

### Read-Only Fields

Inside a form, `readOnly: true` shows a field's value without allowing edits — use it to lock a field by mode or state:

```
a!textField(
  label: "Title",
  value: local!record['recordType!Case.fields.title'],
  saveInto: local!record['recordType!Case.fields.title'],
  readOnly: local!record['recordType!Case.fields.statusId'] = cons!CM_STATUS_CLOSED_ID
)
```

To show a record read-only, use display components (`a!richTextDisplayField`, `a!sideBySideLayout` with label-value pairs), not read-only input fields — `interfaces.md` "Showing and Editing One Record".

## Grid Patterns

### Record Grid (Read-Only)

Use `a!gridField()` with `a!recordData()` to display a grid of records:

```
a!gridField(
  label: "Open Cases",
  data: a!recordData(
    recordType: 'recordType!Case',
    filters: a!queryFilter(
      field: 'recordType!Case.fields.statusId',
      operator: "=",
      value: cons!CM_STATUS_OPEN_ID
    )
  ),
  columns: {
    a!gridColumn(
      label: "Title",
      sortField: 'recordType!Case.fields.title',
      value: fv!row['recordType!Case.fields.title']
    ),
    a!gridColumn(
      label: "Status",
      sortField: 'recordType!Case.relationships.status.fields.label',
      value: fv!row['recordType!Case.relationships.status.fields.label']
    ),
    a!gridColumn(
      label: "Assigned To",
      value: fv!row['recordType!Case.relationships.assignedToUser.fields.firstName'] & " " &
        fv!row['recordType!Case.relationships.assignedToUser.fields.lastName']
    )
  },
  pageSize: 10,
  showSearchBox: true,
  showRefreshButton: true
)
```

Inside grid column `value` expressions, use `fv!row` to access the current row's record data.

**Filter a record grid on its data source** — `a!recordData(filters: ...)` (an `a!queryFilter` or `a!queryLogicalExpression`), as above. `a!gridField` has neither a `filters` nor a `queryFilter` parameter — either name passes validation and is silently ignored, so the grid shows every row. For filters the end user can change, reference the record type's user filters in the grid's `userFilters` parameter.

**Selection style:** do NOT use `selectionStyle: "NONE"` — not a valid value. Valid values: `"CHECKBOX"`, `"ROW_HIGHLIGHT"`, `"CHECKBOX_SUBTLE_HIGHLIGHT"`, `"SUBTLE_HIGHLIGHT"`. To disable selection, omit the parameter entirely.

### Record Actions on Grids

Neither list nor related actions surface on a custom grid by themselves; wire them with the grid's `recordActions` (only allowed when `data` is a record type or `a!recordData()`, like `showSearchBox`, `showRefreshButton` and `userFilters`) or with `a!recordActionField()` in a column. Examples and placement: `appian-workflow-patterns.md` "Surfacing Record Actions on Interfaces".

### Record Link in Grid

**Do NOT put a bare `a!recordLink()` in `a!gridColumn(value:)`** — a link is not a valid column value. Wrap it in `a!linkField(links: a!recordLink(label: ..., recordType: ..., identifier: ...))`, or in an `a!richTextItem(link: ...)` inside `a!richTextDisplayField`:

```
a!gridColumn(
  label: "Name",
  value: a!richTextDisplayField(
    label: "Name",
    labelPosition: "COLLAPSED",
    value: a!richTextItem(
      text: fv!row['recordType!Case.fields.title'],
      link: a!recordLink(recordType: 'recordType!Case', identifier: fv!identifier)
    )
  )
)
```

The full list of components a column value accepts: `components/grid-field-instructions.md`.

### Editable Grid

Use `a!gridLayout()` for editable grids where users add, edit, and remove rows. Every row input keeps a `label` (hidden with `labelPosition: "COLLAPSED"`) so screen readers can name it:

```
a!gridLayout(
  label: "Line Items",
  headerCells: {
    a!gridLayoutHeaderCell(label: "Item"),
    a!gridLayoutHeaderCell(label: "Quantity"),
    a!gridLayoutHeaderCell(label: "Actions")
  },
  rows: a!forEach(
    items: local!lineItems,
    expression: a!gridRowLayout(
      contents: {
        a!textField(
          label: "Item " & fv!index,
          labelPosition: "COLLAPSED",
          value: fv!item.name,
          saveInto: a!save(local!lineItems[fv!index].name, save!value)
        ),
        a!integerField(
          label: "Quantity " & fv!index,
          labelPosition: "COLLAPSED",
          value: fv!item.quantity,
          saveInto: a!save(local!lineItems[fv!index].quantity, save!value)
        ),
        a!richTextDisplayField(
          label: "Remove " & fv!index,
          labelPosition: "COLLAPSED",
          value: a!richTextItem(
            text: "Remove",
            link: a!dynamicLink(
              saveInto: a!save(local!lineItems, remove(local!lineItems, fv!index))
            )
          )
        )
      }
    )
  ),
  addRowLink: a!dynamicLink(
    label: "Add Item",
    saveInto: a!save(
      local!lineItems,
      append(local!lineItems, a!map(name: "", quantity: 0))
    )
  )
)
```

More row patterns: `components/grid-layout-instructions.md`.

## Link Types

Use the appropriate link type for navigation and actions:

- `a!recordLink()` — navigate to a record view (requires `recordType` and `identifier`)
- `a!dynamicLink()` — trigger a `saveInto` action without navigation (for in-page interactions)
- `a!startProcessLink()` — start a process model (requires `processModel`)
- `a!safeLink()` — open an external URL
- `a!authorizationLink()` — link to an authorization page
- `a!documentDownloadLink()` — download a document
- `a!userRecordLink()` — link to a user's record

Wrap links in `a!linkField()` for standalone display or use them inside `a!richTextDisplayField()` with `a!richTextItem()`.

## Iterating in Interfaces

Use `a!forEach()` to render a list of components dynamically. Inside the expression, use `fv!item`, `fv!index`, `fv!isFirst`, `fv!isLast`.

```
a!forEach(
  items: local!cases,
  expression: a!cardLayout(
    contents: {
      a!richTextDisplayField(
        value: a!richTextItem(text: fv!item['recordType!Case.fields.title'], style: "STRONG")
      )
    }
  )
)
```

## Dropdowns

Populate a dropdown for a lookup field from its record type — `dropdown-patterns.md`.

## Pitfalls

- Saving unquoted or plain-text record type names — see the record-reference note at the top of this file
- Nesting a top-level layout (`a!formLayout`, `a!headerContentLayout`) inside another layout — top-level layouts must be the outermost component
- Calling `a!save()` with only a target — `a!save(local!x)` is an error (it takes a target and a value). To store what the user entered, pass `save!value` as the value
- Using `a!save()` outside of a `saveInto` parameter — `a!save()` only works inside `saveInto`
- Setting `validate: true` on Cancel buttons — this prevents cancellation when required fields are empty
- Forgetting `submit: true` on form buttons — without it, the button saves values but doesn't close the form
- Using `a!gridField()` without `a!recordData()` — `a!gridField` expects a record data source for record-backed grids
- Referencing `fv!row` outside of a grid column's `value` expression — `fv!row` is only available inside grid columns
- Referencing `fv!item` outside of `a!forEach()` — function variables are scoped to their parent function
- Putting `a!columnLayout()` outside of `a!columnsLayout()` — columns must be direct children of a columns layout
- Using `a!forEach()` to render components but forgetting it returns a list — the parent parameter must accept a list

## Platform Quirks

### 1. Record Count Queries

Use `fetchTotalCount: true` on `a!queryRecordType` to get accurate counts via `.totalCount`:

```
a!queryRecordType(
  recordType: 'recordType!Case',
  filters: a!queryFilter(field: 'recordType!Case.fields.statusId', operator: "=", value: cons!CM_STATUS_OPEN_ID),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1),
  fetchTotalCount: true
).totalCount
```

Sort uses `a!sortInfo(field: ..., ascending: true())`. More query patterns: `query-record-type-patterns.md`.

### 2. Site Page Visibility

Standard visibility expressions work as expected. Use `"true"` for always-visible pages. For conditional visibility, use expressions like `a!isUserMemberOfGroup(loggedInUser(), cons!GROUP_NAME)`.

### 3. headerContentLayout Header Slot

The `header` parameter of `a!headerContentLayout` requires `a!cardLayout` or `a!billboardLayout`; `a!sectionLayout` is rejected — `layouts/header-content-layout-instructions.md`.

### 4. Process Model Node Types

Standard gateway type IDs: XOR = `core.4`, AND = `core.2`, OR = `core.3`, Start = `core.0`, End = `core.1`.
