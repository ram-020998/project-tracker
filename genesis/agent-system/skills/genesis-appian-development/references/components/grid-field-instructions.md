# SAIL GridField Usage Instructions

## Overview
GridField displays tabular data with built-in sorting, paging, selection, and search. It is for read-only presentation, with rich formatting per column: text, links, tags, buttons, progress bars. For editable rows use `a!gridLayout` (`grid-layout-instructions.md`).

Examples use the short record reference form (`'recordType!Case.fields.title'`) for readability; expressions you save must use UUID-qualified references (see SKILL.md).

## Record-Only Parameters

`showSearchBox`, `showRefreshButton`, `userFilters` and `recordActions` require `data` to be a record type or `a!recordData()`. With any other data (a list of maps, a query result), the grid fails to render:

```
A grid component [label="Items"] has an invalid value for "showSearchBox". "userFilters" and "showSearchBox" may only be specified when "data" is sourced from a Record Type.
```

This happens even when the value is `false`, so omit them entirely rather than setting them to false. On record data, `showSearchBox` and `showRefreshButton` default to `true`.

```sail
/* ❌ WRONG - non-record data */
a!gridField(data: local!rows, columns: {...}, showSearchBox: false)

/* ✅ CORRECT - record data */
a!gridField(data: 'recordType!Case', columns: {...}, showSearchBox: true)
```

## Built-in Search, Filters, Export and Actions

A grid backed by record data (`'recordType!Case'` or `a!recordData()`) gets these features; use them instead of building search or filter fields for that grid. Never mix custom search/filter fields with the built-in features on the same grid — it produces two competing search UIs.

| Feature | Parameter | Default | Description |
|---------|-----------|---------|-------------|
| Search box | `showSearchBox` | `true` | Full-text search across searchable record fields |
| Refresh button | `showRefreshButton` | `true` | Manual data refresh |
| Export button | `showExportButton` | `false` | Download grid data to Excel |
| User filters | `userFilters` | none | Dropdown and date range filters defined on the record type (`record-type-user-filters.md`) |
| Record actions | `recordActions` | none | Action buttons above the grid |

**Custom filter fields are right when they drive several components** — e.g. dashboard-wide Region and date filters applied to a grid and a chart. Put them in a card above, and pass them to each component as `a!queryFilter(..., applyWhen: a!isNotNullOrEmpty(local!filterRegion))` inside its `a!recordData(filters: ...)`. The grid's own `showSearchBox` still works alongside them.

For where record actions belong (grid toolbar, related-action shortcuts, `a!recordActionField`), see `appian-workflow-patterns.md`. For a per-row action, put `a!recordActionField(actions: a!recordActionItem(action: ..., identifier: fv!identifier))` in a column; reserve row buttons for secondary actions (Delete, Duplicate, Share) — the primary action, viewing the record, is a link on the row's name or title.

## Function Variables in Grid Columns

Grid columns get `fv!row` and `fv!identifier` — not the `a!forEach` variables.

- ✅ `fv!row` - the current row's data
- ✅ `fv!identifier` - the row's identifier: the record's primary key for record data, the 1-based position for list data
- ❌ `fv!index` - NOT AVAILABLE ("Could not find variable 'fv!index'")
- ❌ `fv!item` - NOT AVAILABLE ("Could not find variable 'fv!item'")

```sail
/* ❌ WRONG */
link: a!dynamicLink(value: fv!index, saveInto: local!selectedId)
/* ✅ CORRECT */
link: a!dynamicLink(value: fv!identifier, saveInto: local!selectedId)
```

## Selection: selectionValue Holds Identifiers

With `selectable: true`, `selectionValue` is always a **list of identifiers** — the 1-based positions (`{1, 3, 5}`) for list data, the primary keys for record data — never row objects.

```sail
a!gridField(
  label: "Courses",
  labelPosition: "COLLAPSED",
  data: local!courses,
  columns: {...},
  selectable: true,
  selectionValue: local!selectedCourses,
  selectionSaveInto: local!selectedCourses,
  maxSelections: 5
)

/* ❌ WRONG - fv!item is an integer, not a map */
a!forEach(items: local!selectedCourses, expression: fv!item.type)
/* Error: Invalid index: Cannot index property 'type' of type Text into type Number (Integer) */

/* ✅ CORRECT - look the row up by its identifier */
a!forEach(
  items: local!selectedCourses,
  expression: index(local!courses, fv!item, a!map()).type
)
```

The same lookup drives everything built on the selection: displaying the selected items, `showWhen` conditions, and disabling a Next button (`a!isNullOrEmpty(index(local!courses, fv!item, a!map()).startDate)`). For a single selection: `index(local!courses, index(local!selectedCourses, 1, null), null)`. For record data, query the selected primary keys instead of indexing a list.

Selection styling: `selectionStyle: "CHECKBOX"` or `"ROW_HIGHLIGHT"`; `showSelectionCount: "AUTO"` (default: shown when `maxSelections` > 1), `"ON"`, `"OFF"`.

## Grid Column Restrictions

### ❌ NEVER use these in a gridColumn `value`:
- **`a!sideBySideLayout`** - put icons and text in one `a!richTextDisplayField` instead
- **`a!columnsLayout`**, **`a!cardLayout`** - not supported in grid cells
- **Arrays of components** - only a single component per cell
- **`a!textField`** - use plain text or `a!richTextDisplayField`

### ✅ ONLY use these in a gridColumn `value`:
- Plain text values
- `a!richTextDisplayField` (formatting, icons, multiple lines) — `a!richTextItem` must be inside it, never directly in a column
- `a!tagField` (status indicators)
- `a!buttonArrayLayout` (actions; wraps multiple buttons)
- `a!progressBarField` (progress indicators)
- `a!imageField` (small images/avatars)
- `a!linkField` (links, e.g. wrapping `a!recordLink`)
- `a!recordActionField` (per-row record actions)

```sail
/* ❌ WRONG */
a!gridColumn(value: a!sideBySideLayout(items: {a!sideBySideItem(item: a!richTextIcon(icon: "user")), ...}))

/* ✅ CORRECT - icons and stacked lines in one rich text field */
a!gridColumn(
  label: "Contact",
  value: a!richTextDisplayField(
    labelPosition: "COLLAPSED",
    value: {
      a!richTextIcon(icon: "user", size: "SMALL", color: "SECONDARY"),
      " ",
      fv!row['recordType!Customer.fields.name'],
      char(10),
      a!richTextIcon(icon: "phone", size: "SMALL", color: "SECONDARY"),
      " ",
      a!richTextItem(text: fv!row['recordType!Customer.fields.phone'], color: "SECONDARY", size: "SMALL")
    }
  )
)
```

## When to Use GridField vs Alternatives

- ✅ **GridField**: read-only tables of records, transactions, reports.
- ❌ **Editable tables**: use `a!gridLayout`.
- ❌ **Key-value pairs**: use `a!sideBySideLayout`.
- ❌ **Cards/tiles**: use `a!cardGroupLayout` for non-tabular presentation.

## GridField Parameters

- **data**: a record type, `a!recordData()`, or a list/query result
- **columns**: list of `a!gridColumn()`
- **pageSize**: rows per page (default 10; 10-25 is typical); **pagingSaveInto** tracks paging state
- **emptyGridMessage**: text shown when there are no rows — always provide a meaningful one
- **initialSorts** / **secondarySorts**: lists of `a!sortInfo(field: ..., ascending: ...)`; `initialSorts` applies on first load only
- **selectable**, **selectionValue**, **selectionSaveInto**, **maxSelections**: see Selection above
- **spacing**: `"STANDARD"` (default) or `"DENSE"`
- **borderStyle**: `"LIGHT"` (default, row borders only), `"LIGHT_WITH_OUTER_BORDERS"`, or `"STANDARD"` (all borders)
- **shadeAlternateRows**: row striping (default false)
- **height**: omit it (or `"AUTO"`) so the grid grows with its content. Set it **only** when the grid needs a fixed height with scrolling rows: `"SHORT"` (~120px), `"SHORT_PLUS"` (~180px), `"MEDIUM"` (~240px), `"MEDIUM_PLUS"` (~300px), `"TALL"` (~360px), `"TALL_PLUS"` (~480px), `"EXTRA_TALL"` (~600px).

## GridColumn Configuration

```sail
a!gridColumn(
  label: "Column Header",                       /* column title */
  value: fv!row['recordType!Case.fields.title'], /* cell content */
  width: "MEDIUM",
  sortField: 'recordType!Case.fields.title',    /* enables sorting */
  align: "START",
  backgroundColor: "NONE"                       /* optional cell highlight */
)
```

### sortField Rules
- **sortField matches the primary field the column displays.** A column showing the related status label sorts on `'recordType!Case.relationships.status.fields.label'`, not on `'recordType!Case.fields.statusId'` (that sorts by id, not by what the user sees).
- **Each sortField is unique across the grid's columns.** Two columns with the same sortField fail at runtime:
  ```
  Expression evaluation error: Each column must have a unique value for "sortField"
  ```
- **Omit sortField on computed columns** (`if`/`a!match`/concatenation) — only raw field displays are sortable — and on any column that cannot have a unique one; sorting is then disabled for that column.

### Column Width
- **A few columns**: set every width to `"AUTO"`.
- **Spreadsheet-style grids**: set a fixed width per content size:
  - `ICON` (~48px) - single icons or indicators
  - `ICON_PLUS` (~60px) - short abbreviations
  - `NARROW` (~82px) - very short numbers/text
  - `NARROW_PLUS` (~172px) - short numbers/text
  - `MEDIUM` (~260px) - names, short titles
  - `MEDIUM_PLUS` (~430px) - short descriptions
  - `WIDE` (~600px) - long descriptions/paragraphs

❌ `WIDE_PLUS` is NOT a valid column width.

### Column Alignment
`"START"` (left, default), `"CENTER"`, `"END"` (right — use for numbers and amounts).

### Cell Background Color
`backgroundColor` on `a!gridColumn` is evaluated per row, so `if()`/`a!match()` on `fv!row` highlights individual cells, e.g. `backgroundColor: if(fv!row['recordType!Case.fields.dueDate'] < today(), "ERROR", "NONE")` for overdue dates.

## Standard Grid Example

One record-backed grid showing the common column types: a linked title with a stacked date, a related label, right-aligned currency, and a status tag.

```sail
a!gridField(
  label: "Cases",
  labelPosition: "COLLAPSED",
  data: 'recordType!Case',
  columns: {
    /* Linked text: make the first text field (name, title) the link, not a numeric id */
    a!gridColumn(
      label: "Case",
      value: a!richTextDisplayField(
        labelPosition: "COLLAPSED",
        value: {
          a!richTextItem(
            text: fv!row['recordType!Case.fields.title'],
            style: "STRONG",
            link: a!recordLink(recordType: 'recordType!Case', identifier: fv!identifier),
            linkStyle: "STANDALONE"
          ),
          char(10),
          a!richTextItem(
            text: text(fv!row['recordType!Case.fields.createdAt'], "MMM d, yyyy"),
            color: "SECONDARY",
            size: "SMALL"
          )
        }
      ),
      width: "MEDIUM",
      sortField: 'recordType!Case.fields.title'
    ),
    a!gridColumn(
      label: "Customer",
      value: fv!row['recordType!Case.relationships.customer.fields.name'],
      width: "MEDIUM",
      sortField: 'recordType!Case.relationships.customer.fields.name'
    ),
    a!gridColumn(
      label: "Amount",
      value: dollar(fv!row['recordType!Case.fields.amount']),
      width: "NARROW_PLUS",
      align: "END",
      sortField: 'recordType!Case.fields.amount'
    ),
    a!gridColumn(
      label: "Status",
      value: a!tagField(
        labelPosition: "COLLAPSED",
        size: "SMALL",
        tags: a!tagItem(
          text: fv!row['recordType!Case.relationships.status.fields.label'],
          backgroundColor: a!match(
            value: fv!row['recordType!Case.fields.statusId'],
            equals: cons!CM_STATUS_APPROVED_ID, then: "POSITIVE",
            equals: cons!CM_STATUS_DENIED_ID, then: "NEGATIVE",
            equals: cons!CM_STATUS_IN_REVIEW_ID, then: "ACCENT",
            default: "SECONDARY"
          )
        )
      ),
      width: "NARROW_PLUS",
      sortField: 'recordType!Case.relationships.status.fields.label'
    )
  },
  pageSize: 15,
  initialSorts: a!sortInfo(field: 'recordType!Case.fields.createdAt', ascending: false),
  borderStyle: "LIGHT",
  shadeAlternateRows: true,
  emptyGridMessage: "No cases found",
  showExportButton: true
  /* No height - the grid grows with its content */
)
```

## Best Practices

### ✅ DO:
- Choose column widths by content type, and set them (unset widths cause layout issues)
- Provide a meaningful `emptyGridMessage`
- Keep text styling consistent across similar columns
- Right-align (`align: "END"`) numeric columns
- Use linked rich text with `linkStyle: "STANDALONE"` for the identifying column; tags with semantic colors for status; formatted text with one consistent date format for dates; button arrays with consistent styling for actions
- Stack content in one cell rather than building very wide grids with many columns

### ❌ DON'T:
- Put `a!sideBySideLayout`, `a!columnsLayout` or `a!cardLayout` in a grid column
- Set `height` unless the grid needs a fixed height with scrolling
- Reuse a sortField, or set one that differs from the displayed field, or set one on a computed column
- Set record-only parameters on non-record data
