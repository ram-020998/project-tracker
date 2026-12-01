# SAIL GridLayout (Editable Grid) Usage Instructions

## Overview
GridLayout (`a!gridLayout`) displays a table of SAIL components for **inline editing**. Unlike `a!gridField`, which is read-only, its rows hold input fields that users edit directly. The rows are a list held in a rule input or local variable (for example line items the form will write with `a!writeRecords`); each row is built with `a!forEach` over that list.

## GridLayout vs GridField

### ✅ Use a!gridLayout (Editable Grid) For:
- **Inline editing** - users modify data directly in the table
- **Bulk data entry** - several rows created or updated at once
- **Add/remove rows** - dynamic row management

### ❌ Use a!gridField (Read-only Grid) Instead For:
- Read-only data display, record lists, reports and dashboards (`grid-field-instructions.md`)

## Parameters

**Essential:**
- **label** (Text): grid label
- **headerCells**: column headers, `a!gridLayoutHeaderCell()`
- **columnConfigs**: column widths, `a!gridLayoutColumnConfig()`
- **rows**: rows built with `a!gridRowLayout()`

**Display & Styling:**
- **instructions** (Text): supplemental guidance below the label
- **emptyGridMessage** (Text): message when there are no rows (default: "No items available")
- **height**: `"AUTO"` (default; the grid grows with its content — use this most of the time), or a fixed height with scrolling rows and a frozen header: `"SHORT"` (~120px), `"SHORT_PLUS"`, `"MEDIUM"` (~240px), `"MEDIUM_PLUS"`, `"TALL"` (~360px), `"TALL_PLUS"`, `"EXTRA_TALL"` (~600px). Set a fixed height only when the grid sits in a constrained container or competes with other components for vertical space.
- **spacing**: `"STANDARD"` (default in browsers) or `"DENSE"`
- **borderStyle**: `"STANDARD"` (default, all borders), `"LIGHT"` (row borders only), or `"LIGHT_WITH_OUTER_BORDERS"`
- **shadeAlternateRows** (Boolean): alternate row shading (default: true)

**Selection:** `selectable`, `selectionValue`, `selectionSaveInto`, `selectionStyle`, `selectionDisabled`, `selectionRequired` — see Row Selection.

**Validation:** `validations` (messages displayed below the grid), `validationGroup` (group name, no spaces).

**Accessibility:**
- **labelPosition**: `"ABOVE"` (default), `"ADJACENT"`, `"COLLAPSED"`, `"JUSTIFIED"`
- **rowHeader** (Integer): 1-based index of the column screen readers announce as each row's header. Set it.

**Other:** `addRowLink` (a link, e.g. `a!dynamicLink()`, that adds a row); `totalCount` (total row count for pagination display).

## Header Cells and Alignment

```sail
a!gridLayoutHeaderCell(
  label: "Amount",
  helpTooltip: "Total including tax",
  align: "RIGHT"  /* "LEFT" (default), "CENTER", "RIGHT" */
)
```

`showWhen` hides a header cell. **Column alignment is set on the header cell, not on the column config.** Align text and names LEFT, numbers and currency RIGHT, status indicators CENTER, action buttons CENTER or RIGHT.

## Column Configuration

`a!gridLayoutColumnConfig(width:, weight:, showWhen:)`. `weight` (1-10, default 1) applies to `"DISTRIBUTE"` columns.

| Width | Approx. | Use for |
|---|---|---|
| `"DISTRIBUTE"` (default) | proportional to `weight` | most columns |
| `"ICON"` | ~48px | icon-only columns, row delete |
| `"ICON_PLUS"` | ~60px | small indicators |
| `"NARROW"` | ~100px | short text, numbers |
| `"NARROW_PLUS"` | ~150px | IDs, short codes, dates |
| `"MEDIUM"` | ~200px | names, standard fields, dropdowns |
| `"MEDIUM_PLUS"` | ~300px | longer text fields |
| `"WIDE"` | ~400px | descriptions, notes |

`"AUTO"` is not a valid gridLayout column width. Strategies:
- **Few columns, no horizontal scrolling:** all `DISTRIBUTE` with weights (weights 2, 2, 1 give 40%/40%/20%).
- **Spreadsheet-style:** fixed widths matched to each column's content.
- **Mixed:** fixed widths for icon and action columns, `DISTRIBUTE` for the rest (fixed columns take their width first; distributed ones share what remains). Names: `MEDIUM` or weight 2-3; descriptions: weight 3-5.

## Rows

`a!gridRowLayout(contents:, id:, selectionDisabled:, showWhen:)`. `id` uniquely identifies the row for selection; `selectionDisabled` disables selection for that row only.

**The number of items in each row's `contents` must equal the number of `columnConfigs`, and the number of `headerCells`.**

**✅ Allowed in row contents** (platform list): Barcode, Buttons (`a!buttonArrayLayout`), Checkbox, Boolean Checkbox, Date, Date & Time, Dropdown, Decimal (`a!floatingPointField`), Encrypted Text, File Upload, Image, Integer, Link, Multiple Dropdown, Paragraph, Pickers, Progress Bar, Radio Buttons (use sparingly), Record Action Field, Rich Text Display (read-only formatted text), Tags, and Text.

**❌ NOT allowed in row contents:** `a!sideBySideLayout`, `a!columnsLayout`, `a!cardLayout`, or any nested layout. Put each field directly in `contents`.

**Every input in a row gets a `label` and `labelPosition: "COLLAPSED"`.** The header cell shows the column name visually; the collapsed label is what a screen reader announces for the field, and a visible label breaks the row layout. Save edits with `saveInto: fv!item.<field>`.

Row variations:
- **Computed read-only cell:** `a!richTextDisplayField(label: "Total", labelPosition: "COLLAPSED", value: a!richTextItem(text: dollar(fv!item.quantity * fv!item.unitPrice), style: "STRONG"))`.
- **Cell locked by row state:** `disabled: fv!item.statusId = cons!PM_TASK_STATUS_COMPLETED_ID` on the input.
- **Dropdown in a row:** take its choices from the lookup query, as in `dropdown-patterns.md`, not from hard-coded lists.

## Complete Example: Adding and Deleting Rows

`a!gridLayout` has no built-in row deletion — there is no `rowDeletions` parameter and no `a!gridRowDeletion()` function ("The function a!gridRowDeletion is unavailable"). Delete a row from a cell inside the row: an icon link (below, with `altText`) or a SMALL button. An icon-only button needs `accessibilityText`, e.g. `a!buttonWidget(icon: "trash", accessibilityText: "Delete line item " & fv!index, style: "LINK", size: "SMALL", color: "SECONDARY", value: fv!index, saveInto: a!save(local!lineItems, remove(local!lineItems, save!value)))`.

Add rows with `addRowLink`: append a new row and advance an id counter so each row keeps a unique `id`.

```sail
a!localVariables(
  local!lineItems: {
    a!map(id: 1, productCode: "", description: "", quantity: 1, unitPrice: 0)
  },
  local!idCounter: 2,
  a!gridLayout(
    label: "Order Line Items",
    headerCells: {
      a!gridLayoutHeaderCell(label: "Product Code"),
      a!gridLayoutHeaderCell(label: "Description"),
      a!gridLayoutHeaderCell(label: "Quantity", align: "RIGHT"),
      a!gridLayoutHeaderCell(label: "Unit Price", align: "RIGHT"),
      a!gridLayoutHeaderCell(label: "Total", align: "RIGHT"),
      a!gridLayoutHeaderCell(label: "")
    },
    columnConfigs: {
      a!gridLayoutColumnConfig(width: "NARROW_PLUS"),
      a!gridLayoutColumnConfig(width: "DISTRIBUTE", weight: 3),
      a!gridLayoutColumnConfig(width: "NARROW"),
      a!gridLayoutColumnConfig(width: "NARROW"),
      a!gridLayoutColumnConfig(width: "NARROW_PLUS"),
      a!gridLayoutColumnConfig(width: "ICON")
    },
    rows: a!forEach(
      items: local!lineItems,
      expression: a!gridRowLayout(
        id: fv!item.id,
        contents: {
          a!textField(
            label: "Product Code",
            labelPosition: "COLLAPSED",
            value: fv!item.productCode,
            saveInto: fv!item.productCode,
            required: true
          ),
          a!textField(
            label: "Description",
            labelPosition: "COLLAPSED",
            value: fv!item.description,
            saveInto: fv!item.description
          ),
          a!integerField(
            label: "Quantity",
            labelPosition: "COLLAPSED",
            value: fv!item.quantity,
            saveInto: fv!item.quantity,
            required: true,
            validations: if(
              and(a!isNotNullOrEmpty(fv!item.quantity), fv!item.quantity < 1),
              "Quantity must be at least 1",
              {}
            )
          ),
          a!floatingPointField(
            label: "Unit Price",
            labelPosition: "COLLAPSED",
            value: fv!item.unitPrice,
            saveInto: fv!item.unitPrice,
            required: true
          ),
          a!richTextDisplayField(
            label: "Total",
            labelPosition: "COLLAPSED",
            value: a!richTextItem(
              text: dollar(fv!item.quantity * fv!item.unitPrice),
              style: "STRONG"
            )
          ),
          a!richTextDisplayField(
            label: "Remove",
            labelPosition: "COLLAPSED",
            value: a!richTextIcon(
              icon: "times",
              altText: "Remove line item " & fv!index,
              link: a!dynamicLink(
                value: fv!index,
                saveInto: a!save(local!lineItems, remove(local!lineItems, save!value))
              ),
              linkStyle: "STANDALONE",
              color: "SECONDARY"
            )
          )
        }
      )
    ),
    addRowLink: a!dynamicLink(
      label: "Add Line Item",
      value: a!map(id: local!idCounter, productCode: "", description: "", quantity: 1, unitPrice: 0),
      saveInto: {
        a!save(local!lineItems, append(local!lineItems, save!value)),
        a!save(local!idCounter, local!idCounter + 1)
      }
    ),
    validations: if(length(local!lineItems) < 1, "Add at least one line item", {}),
    emptyGridMessage: "No line items. Click 'Add Line Item' to begin.",
    rowHeader: 1
  )
)
```

## Row Selection

```sail
a!gridLayout(
  label: "Employees",
  selectable: true,
  selectionValue: local!selectedEmployees,  /* the selected rows' ids */
  selectionSaveInto: local!selectedEmployees,
  selectionStyle: "CHECKBOX",
  selectionRequired: false,
  ...
)
```

- `selectionValue` holds the `id`s of the selected `a!gridRowLayout` rows.
- `selectionStyle`: `"CHECKBOX"` (default), `"ROW_HIGHLIGHT"` (click the whole row), `"CHECKBOX_SUBTLE_HIGHLIGHT"`, `"SUBTLE_HIGHLIGHT"`.
- `selectionRequired: true` requires at least one selected row before submitting.

## Validation

- **Field level:** `validations` on each input; check for null before comparing (`and(a!isNotNullOrEmpty(fv!item.email), not(contains(fv!item.email, "@")))`), as the Quantity field above does.
- **Grid level:** `validations` on `a!gridLayout`, e.g. "Add at least one line item" when the list is empty.
- **Validation groups:** set the same `validationGroup` on the grid and its fields (`required: true, requiredMessage: "First name is required", validationGroup: "employeeGrid"`) to validate them only when a button with that group is clicked.

## Best Practices

### ✅ DO:
- Give every row input a `label` with `labelPosition: "COLLAPSED"`
- Set `rowHeader` so screen readers announce each row
- Provide clear header labels, and right-align numeric columns
- Set `required: true` and `validations` on required fields
- Provide add and delete controls (`addRowLink`, a delete cell)
- Give each row a unique `id`
- Use `emptyGridMessage` to guide users when the grid is empty
- Use `placeholder` text to guide entry, and `disabled` conditionally by row state

### ❌ DON'T:
- Put `a!sideBySideLayout`, `a!columnsLayout`, `a!cardLayout` or other nested layouts in rows
- Use `"AUTO"` as a column width (mixing it with `DISTRIBUTE` is not possible)
- Build very wide grids (more than ~8 columns gets difficult)
- Set a fixed height unless the grid needs to scroll
