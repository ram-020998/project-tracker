# SAIL Component Reference

Commonly used SAIL components with parameters and examples. [registry/components-registry.json](../registry/components-registry.json) lists all components, keyed by name (`jq '.["a!gridField"]'`): an entry with `exists: false` gives a `reason` and `alternatives`; one with `exists: true` carries `criticalWarnings` and, when `hasInstructionFile` is true, the `instructionFile` path (a file under `references/`) with detailed guidance. Components are also in Appian's `functions.json` — see [function-reference.md](function-reference.md#looking-up-a-function-or-component-not-listed-here).

## Contents

- [Components and Parameters to Check First](#components-and-parameters-to-check-first)
- [Layout Components](#layout-components)
- [Input Components](#input-components)
- [Display Components](#display-components)
- [Grid Components](#grid-components)
- [Charts](#charts)
- [Action Components](#action-components)
- [Record Action Components](#record-action-components)
- [Wizard Components](#wizard-components)
- [Common Patterns](#common-patterns)

---

## Components and Parameters to Check First

### Components That DO NOT Exist

These components do not exist in Appian SAIL. Do not use them:

- `a!richTextEditor` - NO rich text editor exists. Use `a!paragraphField` for multi-line text input, `a!styledTextEditorField` for rich text editing with formatting toolbar, or `a!richTextDisplayField` for displaying formatted text (read-only)
- `a!pickerField` - no generic picker exists. Use the typed pickers: `a!pickerFieldUsers`, `a!pickerFieldGroups`, `a!pickerFieldUsersAndGroups`, `a!pickerFieldRecords`, `a!pickerFieldDocuments`, `a!pickerFieldFolders`, `a!pickerFieldDocumentsAndFolders`, or `a!pickerFieldCustom` (with `suggestFunction`)
- `a!imageUploadField` - use `a!fileUploadField`
- `a!tag` - use `a!tagField(tags: a!tagItem(...))`. `a!tag()` raises no error but evaluates to null, so nothing renders
- `a!wizardStepLayout` - wizard steps are `a!wizardStep()`
- `a!paneComponent` - panes are `a!pane()`
- `a!decimalField` - use `a!floatingPointField`
- `a!timeField` - there is no time input; `a!timeDisplayField` displays a time read-only
- `a!richTextLink` - put the link in an `a!richTextItem`'s `link` parameter

### Component Parameter Warnings

- **a!formLayout:** Use `titleBar` parameter for the form title, **NOT** `label` (label parameter does not exist). It has no `instructions` or `titleBarSubtitle`; put instructions in rich text at the top of `contents`.
- **Text limits:** `a!textField` and `a!paragraphField` take `characterLimit`; `maxLength` does not exist on any component.
- **a!sectionLayout:** Does **NOT** have `showBorder` parameter. Use `divider` parameter for visual separation, or wrap in `a!cardLayout(showBorder: true)` if you need borders
- **a!dropdownField:** Use `disabled` parameter for edit mode toggle, **NOT** `readOnly` (readOnly parameter does not exist for dropdowns)
- **a!checkboxField:** Use `disabled` parameter for edit mode toggle, **NOT** `readOnly` (readOnly parameter does not exist for checkboxes)
- **a!gridField:** `showSearchBox`, `showRefreshButton`, `showExportButton`, `userFilters` and `recordActions` only work when `data` is a record type or `a!recordData()`. With local data (a!map arrays) `showSearchBox`, `showRefreshButton`, `userFilters` and `recordActions` raise an error even when set to `false` — omit them

---

## Layout Components

### Top-Level Layouts

| Component | Description | When to Use | Instruction File |
|---|---|---|---|
| `a!formLayout()` | Header, content area, and button footer. Cannot be nested. | Start forms, task forms, any form that collects data | layouts/form-layout-instructions.md |
| `a!headerContentLayout()` | Content beneath a card or billboard header, flush with page edge. | Dashboards, landing pages, summary views | layouts/header-content-layout-instructions.md |
| `a!paneLayout()` | Two or three vertical panes with independent scrolling | Multi-panel interfaces, side-by-side views | layouts/pane-layout-instructions.md |
| `a!wizardLayout()` | Multi-step form with step indicator. Uses `a!wizardStep()` children. | Complex forms organized into sequential steps | layouts/wizard-layout-instructions.md |

### a!formLayout

| Parameter | Type | Description |
|---|---|---|
| `titleBar` | Text | Title displayed at the top of the form. **Use this, NOT `label`** |
| `contents` | Any Type | Components and layouts displayed in the form body |
| `buttons` | Button Layout | `a!buttonLayout()` with primary and secondary buttons |
| `validations` | List of Text | Form-level validation messages, displayed below the form contents by the buttons |
| `validationGroup` | Text | Validation group name for targeted validation |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `focusOnFirstInput` | Boolean | Auto-focus the first input field on load |
| `isButtonFooterFixed` | Boolean | Fix buttons to the bottom of the viewport |

### a!headerContentLayout

| Parameter | Type | Description |
|---|---|---|
| `header` | Any Type | Card or billboard layout displayed as the header |
| `contents` | Any Type | Components and layouts displayed below the header |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `backgroundColor` | Text | Background color. Valid: `"WHITE"` (default), `"TRANSPARENT"`, `"CHARCOAL_SCHEME"`, `"NAVY_SCHEME"`, `"PLUM_SCHEME"`, or hex color |

### Container Layouts

| Component | Description | Key Parameters |
|---|---|---|
| `a!sectionLayout()` | Groups content under a heading | `label`, `contents`, `showWhen`, `isCollapsible`, `isInitiallyCollapsed`, `validations` |
| `a!columnsLayout()` | Side-by-side columns | `columns` (list of `a!columnLayout()`), `alignVertical`, `stackWhen`, `showDividers`, `spacing` — See layouts/columns-layout-instructions.md |
| `a!columnLayout()` | Single column inside `a!columnsLayout()` | `contents`, `width`, `showWhen` |
| `a!cardLayout()` | Bordered/shaded container | `contents`, `style`, `showBorder`, `padding`, `showWhen`, `link`, `tooltip` — See layouts/card-layout-instructions.md |
| `a!boxLayout()` | Titled container with header bar | `label`, `contents`, `style`, `showWhen`, `isCollapsible`, `padding` |
| `a!sideBySideLayout()` | Inline items side by side | `items` (list of `a!sideBySideItem()`), `alignVertical`, `showWhen`, `spacing` — See layouts/sidebyside-layout-instructions.md |
| `a!sideBySideItem()` | Single item inside `a!sideBySideLayout()` | `item`, `width`, `showWhen` |
| `a!tabLayout()` | Content organized into selectable tabs | `tabs` (list of `a!tabItem()`), `selectedTab`, `selectedTabSaveInto`, `showWhen` — See layouts/tab-layout-instructions.md |

### a!columnsLayout Details

| Parameter | Type | Description |
|---|---|---|
| `columns` | List | `a!columnLayout()` items |
| `alignVertical` | Text | `"TOP"` (default), `"MIDDLE"`, `"BOTTOM"` |
| `stackWhen` | List of Text | `"PHONE"` (default), `"TABLET_PORTRAIT"`, `"TABLET_LANDSCAPE"`, `"DESKTOP_NARROW"`, `"DESKTOP"`, `"DESKTOP_WIDE"`, `"NEVER"` |
| `showDividers` | Boolean | Show vertical dividers between columns. Default: false |
| `spacing` | Text | `"STANDARD"` (default), `"NONE"`, `"DENSE"`, `"SPARSE"` |
| `marginAbove` | Text | `"NONE"` (default), `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `marginBelow` | Text | `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"` |

### a!columnLayout Details

| Parameter | Type | Description |
|---|---|---|
| `contents` | Any Type | Components and layouts in this column |
| `width` | Text | `"AUTO"` (default), `"EXTRA_NARROW"`, `"NARROW"`, `"NARROW_PLUS"`, `"MEDIUM"`, `"MEDIUM_PLUS"`, `"WIDE"`, `"WIDE_PLUS"`, `"EXTRA_WIDE"`, `"1X"` through `"10X"` (relative) |
| `showWhen` | Boolean | Controls visibility. Default: true |

### a!cardLayout Details

| Parameter | Type | Description |
|---|---|---|
| `contents` | Any Type | Components and layouts inside the card |
| `style` | Text | `"NONE"` (default), `"STANDARD"`, `"ACCENT"`, `"SUCCESS"`, `"INFO"`, `"WARN"`, `"ERROR"` |
| `showBorder` | Boolean | Show card border. Default: true |
| `padding` | Text | `"LESS"` (default), `"NONE"`, `"EVEN_LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `link` | Link | Makes the entire card clickable |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `height` | Text | `"AUTO"` (default), `"EXTRA_SHORT"`, `"SHORT"`, `"SHORT_PLUS"`, `"MEDIUM"`, `"MEDIUM_PLUS"`, `"TALL"`, `"TALL_PLUS"`, `"EXTRA_TALL"` |

### a!sectionLayout Details

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Section heading |
| `contents` | Any Type | Components and layouts in this section |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `isCollapsible` | Boolean | Allow section to collapse. Default: false |
| `isInitiallyCollapsed` | Boolean | Start collapsed. Default: false |
| `validations` | List of Validation | Section-level validation messages |
| `divider` | Text | `"NONE"` (default), `"BELOW"`, `"ABOVE"` — adds line divider above/below section |
| `dividerColor` | Text | `"SECONDARY"` (default), `"STANDARD"`, `"ACCENT"`, or hex color — divider line color |
| `dividerWeight` | Text | `"THIN"` (default), `"MEDIUM"`, `"THICK"` — divider line thickness |
| `marginAbove` | Text | `"NONE"` (default), `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `marginBelow` | Text | `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"` |
| `labelHeadingTag` | Text | `"H1"`, `"H2"`, `"H3"`, `"H4"`, `"H5"`, `"H6"` — required for accessibility when `isCollapsible: true` |

### a!paneLayout Details

| Parameter | Type | Description |
|---|---|---|
| `panes` | List | Two or three `a!pane()` items. Size each pane with its own `width`: `"AUTO"` (default), `"EXTRA_NARROW"`, `"NARROW"`, `"NARROW_PLUS"`, `"MEDIUM"`, `"MEDIUM_PLUS"`, `"WIDE"`, `"WIDE_PLUS"`; `a!pane()` also takes `contents`, `backgroundColor`, `padding` |
| `showPaneDividers` | Boolean | Show divider lines between panes. Default: true |
| `showWhen` | Boolean | Controls visibility. Default: true |

There is no split-ratio parameter — `a!paneLayout(panes: {a!pane(contents: {...}, width: "NARROW"), a!pane(contents: {...})})`.

**See layouts/pane-layout-instructions.md for detailed guidance**

### a!sideBySideLayout Details

| Parameter | Type | Description |
|---|---|---|
| `items` | List | List of `a!sideBySideItem()` items |
| `alignVertical` | Text | `"TOP"` (default), `"MIDDLE"`, `"BOTTOM"` |
| `spacing` | Text | `"STANDARD"` (default), `"NONE"`, `"DENSE"`, `"SPARSE"` |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `marginAbove` | Text | `"NONE"` (default), `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `marginBelow` | Text | `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"` |

**See layouts/sidebyside-layout-instructions.md for detailed guidance**

### a!tabLayout Details

| Parameter | Type | Description |
|---|---|---|
| `tabs` | List | List of `a!tabItem(label: ..., contents: {...})` items |
| `selectedTab` | Integer / Any Type | Active tab — its 1-based index, or its `id` when every `a!tabItem` sets `id` |
| `selectedTabSaveInto` | Save | Variables updated with the active tab's index (or id) when the user changes tabs |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `marginAbove` | Text | `"NONE"` (default), `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `marginBelow` | Text | `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"` |

**See layouts/tab-layout-instructions.md for detailed guidance**

## Input Components

### Text and Number Inputs

| Component | Description | Key Parameters |
|---|---|---|
| `a!textField()` | Single-line text input | `label`, `value`, `saveInto`, `required`, `requiredMessage`, `readOnly`, `disabled`, `placeholder`, `validations`, `showWhen`, `characterLimit`, `inputPurpose` |
| `a!paragraphField()` | Multi-line text input | Same as textField plus `height` |
| `a!integerField()` | Integer number input | `label`, `value`, `saveInto`, `required`, `readOnly`, `validations`, `showWhen` |
| `a!floatingPointField()` | Decimal number input | Same as integerField |
| `a!dateField()` | Date picker | `label`, `value`, `saveInto`, `required`, `readOnly`, `validations`, `showWhen` |
| `a!dateTimeField()` | Date and time picker | Same as dateField |
| `a!timeDisplayField()` | Read-only time display (no time input component exists) | `label`, `labelPosition`, `value`, `showWhen` |

### Selection Inputs

| Component | Description | Key Parameters |
|---|---|---|
| `a!dropdownField()` | Single-select dropdown | `label`, `placeholder`, `choiceLabels`, `choiceValues`, `data`, `sort`, `value`, `saveInto`, `required`, `showWhen`, `searchDisplay` |
| `a!multipleDropdownField()` | Multi-select dropdown | Same as dropdownField but `value` is a list |
| `a!radioButtonField()` | Radio button group | `label`, `choiceLabels`, `choiceValues`, `data`, `sort`, `value`, `saveInto`, `required`, `choiceLayout`, `showWhen` |
| `a!checkboxField()` | Checkbox group | `label`, `choiceLabels`, `choiceValues`, `data`, `sort`, `value`, `saveInto`, `required`, `choiceLayout`, `showWhen` |
| `a!cardChoiceField()` | Card-based selection (single or multiple) | `label`, `data`, `cardTemplate`, `value`, `saveInto`, `maxSelections`, `showWhen` — See components/card-choice-field-instructions.md |
| `a!pickerFieldUsers()`, `a!pickerFieldRecords()`, … | Type-ahead pickers, one per type (users, groups, records, documents, folders); `a!pickerFieldCustom()` takes a `suggestFunction` | `label`, `labelPosition`, `value`, `saveInto`, `maxSelections` (unlimited by default; set `1` for a single selection), `required`, `showWhen` |

### a!dropdownField Details

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Field label |
| `labelPosition` | Text | `"ABOVE"` (default), `"ADJACENT"`, `"COLLAPSED"`, `"JUSTIFIED"` |
| `placeholder` | Text | Placeholder text when no value selected |
| `choiceLabels` | List | Display labels for each option. **Always required, including when `data` is set.** With `data`, use a record field reference (e.g., `'recordType!Priority.fields.label'`); use `fv!data[...]` only to format/combine multiple fields into one label |
| `choiceValues` | List | Values corresponding to each label. **Always required, including when `data` is set.** With `data`, use a record field reference — usually the primary key (e.g., `'recordType!Priority.fields.id'`) |
| `value` | Any Type | Currently selected value |
| `saveInto` | Save | Target for saving selected value |
| `required` | Boolean | Whether selection is required. Default: false |
| `requiredMessage` | Text | Custom required message |
| `disabled` | Boolean | Disable the dropdown. Default: false |
| `validations` | List of Text | Validation messages |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `searchDisplay` | Text | `"AUTO"` (default), `"ON"`, `"OFF"` — controls search within dropdown |
| `data` | Record Type / `a!recordData()` | Records-powered data source. Replaces querying into a local variable — but does **NOT** replace `choiceValues`/`choiceLabels`, which are still required and point at record fields. See `references/dropdown-patterns.md` |
| `sort` | List of Sort Info | Sort order for records-powered choices (used with `data`). Use `"choiceLabels"` or `"choiceValues"` as the `a!sortInfo()` field |
| `instructions` | Text | Help text displayed below the label |
| `helpTooltip` | Text | Tooltip shown on hover |
| `accessibilityText` | Text | Screen reader text |
| `validationGroup` | Text | Group name for targeted validation |
| `marginAbove` | Text | `"NONE"` (default), `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"` |
| `marginBelow` | Text | `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"` |

### a!radioButtonField / a!checkboxField Details

Both take the same choice parameters. `a!checkboxField` and `a!multipleDropdownField` hold a **list** in `value`; `a!radioButtonField` and `a!dropdownField` hold a single value.

| Parameter | Type | Description |
|---|---|---|
| `choiceLabels` | List | Display labels for each option. **Always required, including when `data` is set** (use a record field reference, or `fv!data[...]` to combine fields) |
| `choiceValues` | List | Values corresponding to each label. **Always required, including when `data` is set** (use a record field reference — usually the primary key) |
| `data` | Record Type / `a!recordData()` | Records-powered data source. Does **NOT** replace `choiceValues`/`choiceLabels`. Supported on `a!dropdownField`, `a!multipleDropdownField`, `a!checkboxField`, `a!radioButtonField` |
| `sort` | List of Sort Info | Sort order for records-powered choices. Use `"choiceLabels"` or `"choiceValues"` as the `a!sortInfo()` field |
| `choiceLayout` | Text | `"STACKED"` (default), `"COMPACT"` |
| `value` | Any Type | Currently selected value(s) |
| `saveInto` | Save | Target for saving selected value |

### Other Input Components

| Component | Description |
|---|---|
| `a!fileUploadField()` | File upload (also for images) with `value`, `saveInto`, `maxSelections`, `validations` |
| `a!encryptedTextField()` | Masked text input for sensitive data |
| `a!styledTextEditorField()` | Rich text editor with formatting toolbar (stores HTML) |

### Common Input Parameters

These parameters are shared across most input components:

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Field label displayed to the user |
| `labelPosition` | Text | `"ABOVE"` (default), `"ADJACENT"`, `"COLLAPSED"`, `"JUSTIFIED"` |
| `value` | Any Type | Current field value |
| `saveInto` | Save | Where to save the value on change |
| `required` | Boolean | Whether the field is required. Default: false |
| `requiredMessage` | Text | Custom message when required field is empty |
| `readOnly` | Boolean | Display value without allowing edits. Default: false |
| `disabled` | Boolean | Show field but prevent interaction. Default: false |
| `placeholder` | Text | Placeholder text when field is empty |
| `validations` | List of Text | Validation error messages |
| `showWhen` | Boolean | Controls visibility. Default: true |
| `helpTooltip` | Text | Help text shown on hover |
| `accessibilityText` | Text | Screen reader text |
| `validationGroup` | Text | Group name for targeted validation |

## Display Components

| Component | Description | Key Parameters |
|---|---|---|
| `a!richTextDisplayField()` | Rich text with formatting, links, icons | `value` (list of `a!richTextItem()`), `showWhen` — See components/rich-text-instructions.md |
| `a!richTextItem()` | Text element inside rich text | `text`, `style`, `size`, `color`, `link`, `showWhen` |
| `a!richTextIcon()` | Icon inside rich text | `icon`, `color`, `size`, `link`, `altText` |
| `a!richTextImage()` | Image inside rich text | `image` (an `a!documentImage()` / `a!webImage()`, which carry `link` and `altText`), `showWhen` |
| `a!richTextBulletedList()` | Bulleted list in rich text | `items` (list of `a!richTextItem()`), `showWhen` |
| `a!richTextNumberedList()` | Numbered list in rich text | `items` (list of `a!richTextItem()`), `showWhen` |
| `a!richTextListItem()` | Item in a list | `text`, `nestedList`, `showWhen` |
| `a!stampField()` | Large icon with label for KPIs | `icon`, `text`, `backgroundColor`, `contentColor`, `size`, `showWhen` — See components/stamp-field-instructions.md |
| `a!tagField()` | Colored tag/badge | `tags` (list of `a!tagItem()`), `size`, `showWhen` |
| `a!tagItem()` | Single tag inside tag field | `text`, `backgroundColor`, `textColor` |
| `a!imageField()` | Image display | `images`, `size`, `showWhen`, `isThumbnail` — See components/image-field-instructions.md |
| `a!documentImage()` | Image from Appian document | `document`, `altText`, `link` |
| `a!webImage()` | Image from URL | `source`, `altText`, `link` |
| `a!progressBarField()` | Progress bar | `percentage`, `label`, `style`, `showWhen` |
| `a!gaugeField()` | Circular gauge | `percentage`, `primaryText`, `secondaryText`, `color`, `size`, `showWhen` |
| `a!milestoneField()` | Step indicator | `steps`, `active` (index of the current step), `showWhen` |
| `a!linkField()` | Standalone link display | `links`, `showWhen` |
| `a!headingField()` | Semantic heading (use it for page and section titles, not styled rich text) | `text`, `size` (`"LARGE_PLUS"`, `"LARGE"`, `"MEDIUM_PLUS"` default, `"MEDIUM"`, `"SMALL"`, `"EXTRA_SMALL"`), `headingTag` (`"H1"`-`"H6"`), `color`, `fontWeight`, `align`, `link`, `showWhen` |
| `a!messageBanner()` | Message to the user (success, error, warning, info) | `primaryText`, `secondaryText`, `backgroundColor` (`"INFO"` default, `"SUCCESS"`, `"WARN"`, `"ERROR"`, or hex), `highlightColor` (`"INFO"` default, `"POSITIVE"`, `"WARN"`, `"NEGATIVE"`, or hex), `icon`, `announceBehavior` (`"DISPLAY_ONLY"` default, `"DISPLAY_AND_ANNOUNCE"` for a message that appears after an action, `"ANNOUNCE_ONLY"`), `showWhen` |

### a!richTextDisplayField Details

```
a!richTextDisplayField(
  value: {
    a!richTextItem(text: "Total: ", style: "STRONG"),
    a!richTextItem(text: dollar(local!total), size: "LARGE", color: "ACCENT"),
    " ",
    a!richTextIcon(icon: "check-circle", color: "POSITIVE", altText: "Complete")
  }
)
```

Rich text style values: `"PLAIN"` (default), `"STRONG"`, `"EMPHASIS"`, `"UNDERLINE"`, `"STRIKETHROUGH"` (pass a list to combine)
Rich text size values: `"SMALL"`, `"STANDARD"` (default), `"MEDIUM"`, `"MEDIUM_PLUS"`, `"LARGE"`, `"LARGE_PLUS"`, `"EXTRA_LARGE"`
Rich text color values: `"STANDARD"` (default), `"ACCENT"`, `"POSITIVE"`, `"NEGATIVE"`, `"WARN"`, `"SECONDARY"`, or hex color

### a!stampField Details

| Parameter | Type | Description |
|---|---|---|
| `icon` | Text | Icon name (e.g., `"briefcase"`, `"users"`, `"bar-chart"`). Names come from Appian's icon alias list — `"chart-bar"` is not one and errors |
| `text` | Text | Label text below the icon |
| `backgroundColor` | Text | `"ACCENT"` (default), `"POSITIVE"`, `"NEGATIVE"`, `"WARN"`, `"SECONDARY"`, `"TRANSPARENT"`, or hex color |
| `contentColor` | Text | `"STANDARD"` (default), `"ACCENT"`, `"POSITIVE"`, `"NEGATIVE"`, `"WARN"`, or hex color |
| `size` | Text | `"EXTRA_TINY"`, `"TINY"`, `"SMALL"`, `"MEDIUM"` (default), `"LARGE"` |
| `showWhen` | Boolean | Controls visibility |

## Grid Components

### a!gridField (Grid Field)

**See components/grid-field-instructions.md for detailed guidance**

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Grid title |
| `data` | Any Type | Record type reference or `a!recordData()` (enables search, refresh, export, user filters, record actions); also accepts a list of maps or a query result |
| `columns` | List | `a!gridColumn()` definitions |
| `pageSize` | Integer | Rows per page. Default: 10 |
| `showSearchBox` | Boolean | Show search input. Default: true **⚠️ record data only** |
| `showRefreshButton` | Boolean | Show refresh button. Default: true **⚠️ record data only** |
| `showExportButton` | Boolean | Show export to Excel button. Default: false **⚠️ record data only** |
| `selectable` | Boolean | Allow row selection. Default: false |
| `selectionStyle` | Text | `"CHECKBOX"` (default), `"ROW_HIGHLIGHT"` |
| `selectionValue` | List | Currently selected rows |
| `selectionSaveInto` | Save | Where to save selections |
| `showWhen` | Boolean | Controls visibility |
| `emptyGridMessage` | Text | Message when no data |
| `rowHeader` | Integer | Column index to use as row header for accessibility |

### a!gridColumn

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Column header |
| `value` | Any Type | Cell value expression using `fv!row` |
| `sortField` | Record Field | Field to sort by when column header is clicked |
| `align` | Text | `"START"` (default), `"CENTER"`, `"END"` |
| `width` | Text | `"AUTO"` (default), `"ICON"`, `"ICON_PLUS"`, `"NARROW"`, `"NARROW_PLUS"`, `"MEDIUM"`, `"MEDIUM_PLUS"`, `"WIDE"`, `"1X"` through `"10X"` |
| `showWhen` | Boolean | Controls visibility |

### a!recordData

| Parameter | Type | Description |
|---|---|---|
| `recordType` | Record Type | The record type to query |
| `filters` | Query Filter | `a!queryFilter()` or `a!queryLogicalExpression()` |
| `relatedRecordData` | List | `a!relatedRecordData()` items to filter, sort or limit one-to-many related records |
| `fields` | List | Fields to retrieve (optional). When empty in a read-only grid, the fields referenced elsewhere (e.g. in columns) are retrieved; use `a!selectionFields()` for all fields |

`a!recordData` has only these four parameters — no `pagingInfo`. Page and sort on the grid with `pageSize` and `initialSorts`.

### a!gridLayout (Editable Grid)

**See components/grid-layout-instructions.md for detailed guidance**

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Grid title |
| `headerCells` | List | `a!gridLayoutHeaderCell()` definitions |
| `rows` | List | `a!gridRowLayout()` items (typically from `a!forEach()`) |
| `addRowLink` | Link | `a!dynamicLink()` to add a new row |
| `totalCount` | Integer | Number of rows of data displayed in the grid |
| `showWhen` | Boolean | Controls visibility |
| `validations` | List of Text | Grid-level validation messages |

### a!gridRowLayout

| Parameter | Type | Description |
|---|---|---|
| `contents` | List | Cell components (one per header cell) |
| `id` | Any Type | Unique row identifier |
| `showWhen` | Boolean | Controls visibility |

## Charts

**See components/chart-instructions.md for detailed guidance on all chart types**

| Component | Description | Key Parameters |
|---|---|---|
| `a!areaChartField()` | Line chart with shaded area for trend visualization | `label`, `categories`, `series` (list of `a!chartSeries()`), `yAxisMax`, `yAxisMin`, `showWhen` |
| `a!barChartField()` | Horizontal bar chart for value comparison | `label`, `categories`, `series` (list of `a!chartSeries()`), `yAxisMax`, `yAxisMin`, `stacking`, `showWhen` |
| `a!columnChartField()` | Vertical bar chart for time-based data | `label`, `categories`, `series` (list of `a!chartSeries()`), `yAxisMax`, `yAxisMin`, `stacking`, `showWhen` |
| `a!lineChartField()` | Line chart for trend visualization | `label`, `categories`, `series` (list of `a!chartSeries()`), `yAxisMax`, `yAxisMin`, `showWhen` |
| `a!pieChartField()` | Circular slices showing parts of whole | `label`, `series` (list of `a!chartSeries()`), `style` (`"PIE"`/`"DONUT"`), `seriesLabelStyle`, `showDataLabels`, `showAsPercentage`, `showWhen` |
| `a!scatterChartField()` | Two-dimensional relationship visualization (record data only — no `series`) | `data` (record type / `a!recordData()`), `primaryGrouping`, `xAxisMeasure`, `yAxisMeasure`, `xAxisTitle`, `yAxisTitle`, `showWhen` |

**Note:** Charts take their data one of two ways:
- Record-backed charts: `data` (record type or `a!recordData()`) plus the chart type's own config function — `config: a!columnChartConfig(primaryGrouping: a!grouping(...), measures: a!measure(...))` (likewise `a!barChartConfig`, `a!lineChartConfig`, `a!areaChartConfig`, `a!pieChartConfig`). There is no generic `a!chartConfig`. Scatter charts take `primaryGrouping`/`xAxisMeasure`/`yAxisMeasure` on the field itself
- Local data charts: `categories` and `series` (list of `a!chartSeries()`), no `config`
- Styling: set `colorScheme` to a built-in name (`"CLASSIC"` default, `"OCEAN"`, `"SUNSET"`, …) or to `a!colorSchemeCustom(colors: {"#1F77B4", "#FF7F0E"})` (hex colors, up to 12), or set `color` on each `a!chartSeries()`. There is no `a!chartCustomColorScheme`, and `a!colorSchemeCustom` is only valid inside a chart's `colorScheme`
- Reference lines: Use `a!chartReferenceLine()` for thresholds

## Action Components

### a!buttonWidget

**See components/button-instructions.md for detailed guidance**

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Button text |
| `style` | Text | `"SOLID"`, `"OUTLINE"` (default), `"GHOST"`, `"LINK"` — **only these 4 are valid**; `"PRIMARY"`, `"SECONDARY"`, `"NORMAL"` do not exist |
| `color` | Text | `"ACCENT"`, `"SECONDARY"`, `"NEGATIVE"`, or hex `#RRGGBB` — use `"ACCENT"` for primary actions, `"NEGATIVE"` for destructive |
| `submit` | Boolean | Submit the form on click. Default: false |
| `validate` | Boolean | Trigger validation on click. Default: false, unless `submit` is true |
| `validationGroup` | Text | Only validate fields in this group |
| `value` | Any Type | Value to save |
| `saveInto` | Save | Where to save the value |
| `disabled` | Boolean | Disable the button. Default: false |
| `showWhen` | Boolean | Controls visibility |
| `confirmHeader` | Text | Confirmation dialog header |
| `confirmMessage` | Text | Confirmation dialog message |
| `confirmButtonLabel` | Text | Confirmation dialog confirm button text |
| `icon` | Text | Icon name to display on the button |
| `size` | Text | `"SMALL"`, `"STANDARD"` (default), `"LARGE"` |

### a!buttonLayout

| Parameter | Type | Description |
|---|---|---|
| `primaryButtons` | List | Primary action buttons (right-aligned) |
| `secondaryButtons` | List | Secondary action buttons (left-aligned) |
| `showWhen` | Boolean | Controls visibility |

### a!buttonArrayLayout

| Parameter | Type | Description |
|---|---|---|
| `buttons` | List | `a!buttonWidget()` items |
| `align` | Text | `"START"`, `"CENTER"`, `"END"` (default) |
| `showWhen` | Boolean | Controls visibility |

### Link Types

| Component | Description | Key Parameters |
|---|---|---|
| `a!recordLink()` | Navigate to a record view | `label`, `recordType`, `identifier` |
| `a!dynamicLink()` | In-page action (no navigation) | `label`, `saveInto`, `showWhen` |
| `a!startProcessLink()` | Start a process model | `label`, `processModel`, `processParameters`, `showWhen` |
| `a!safeLink()` | Open external URL | `label`, `uri`, `showWhen` |
| `a!documentDownloadLink()` | Download a document | `label`, `document`, `showWhen` |
| `a!userRecordLink()` | Link to a user record | `label`, `user`, `showWhen` |
| `a!reportLink()` | Link to a report | `label`, `report`, `showWhen` |
| `a!newsEntryLink()` | Link to a news entry | `label`, `entry`, `showWhen` |

## Record Action Components

Use these to surface configured record actions (LIST_ACTION / RELATED_ACTION) on an interface. Configuring an action on the record type does **not** make it appear — related actions shown outside a record view (e.g., grid rows), and list actions on custom grids, must be placed explicitly. See `references/record-types.md` for configuration and `references/appian-workflow-patterns.md` ("Surfacing Record Actions on Interfaces") for when to use each placement.

### a!recordActionField

| Parameter | Type | Description |
|---|---|---|
| `actions` | Any Type | List of record action items to display, configured with `a!recordActionItem()` |
| `style` | Text | How the actions are displayed. Valid: `"TOOLBAR"` (default), `"LINKS"`, `"CARDS"`, `"SIDEBAR"`, `"CALL_TO_ACTION"`, `"MENU"`, `"MENU_ICON"`, `"TOOLBAR_PRIMARY"`, `"SIDEBAR_PRIMARY"` |
| `display` | Text | How each action label is displayed. Valid: `"LABEL_AND_ICON"` (default), `"LABEL"`, `"ICON"` |
| `openActionsIn` | Text | How actions open. Valid: `"DIALOG"` (default), `"NEW_TAB"`, `"SAME_TAB"`. Does not apply to Appian Mobile |
| `align` | Text | Alignment of the action(s). Valid: `"START"`, `"CENTER"`, `"END"` |
| `accessibilityText` | Text | Additional text announced by screen readers; no visible change |
| `showWhen` | Boolean | Controls visibility. When `false`, hidden and not evaluated. Default: `true` |
| `securityOnDemand` | Boolean | When security is evaluated for `"MENU"`/`"MENU_ICON"` styles. Default `true` = on click; `false` = on interface load |

### a!recordActionItem

| Parameter | Type | Description |
|---|---|---|
| `action` | Record Action Reference | A record action reference via the `recordType!` domain, e.g., `'recordType!Case.actions.editCase'` (UUID-qualified when saved). Uses the display name, process model, icon, context, and visibility set in the record type's action config |
| `identifier` | Any Type | The record's identifier (typically the primary key value) — **required when `action` references a related action**: `rv!identifier` on a record view, `fv!identifier` in a grid column. For composite primary keys, provide all key field values. Not needed for a record list action |

> On a custom `a!gridField()`, list actions and related actions are surfaced via the grid's `recordActions` parameter (which also takes `a!recordActionItem()` items) — see `references/sail.md`.

## Wizard Components

### a!wizardLayout

| Parameter | Type | Description |
|---|---|---|
| `titleBar` | Text | Title displayed at the top of the wizard |
| `steps` | List | `a!wizardStep()` items |
| `primaryButtons` | List | `a!buttonWidget()` items. The Next button is added automatically and can't be configured |
| `secondaryButtons` | List | `a!buttonWidget()` items. The Back button is added automatically and can't be configured |
| `style` | Text | Step indicator: `"DOT_VERTICAL"` (default), `"DOT_HORIZONTAL"`, `"CHEVRON_VERTICAL"`, `"CHEVRON_HORIZONTAL"`, `"LINE_VERTICAL"`, `"LINE_HORIZONTAL"`, `"MINIMAL"` |
| `validations` | List of Text | Wizard-level validation messages |
| `showWhen` | Boolean | Controls visibility |

There is no `buttons` parameter and no `a!buttonLayout()` in a wizard. `fv!activeStepIndex`, `fv!isFirstStep` and `fv!isLastStep` are available in `primaryButtons` / `secondaryButtons` — not inside a step's `contents`, where they fail with "Could not find variable":

```
a!wizardLayout(
  titleBar: "New Case",
  steps: {
    a!wizardStep(label: "Details", contents: { /* fields */ }),
    a!wizardStep(label: "Review", contents: { /* summary */ })
  },
  primaryButtons: a!buttonWidget(
    label: "Submit",
    style: "SOLID",
    submit: true,
    showWhen: fv!isLastStep
  )
)
```

### a!wizardStep

| Parameter | Type | Description |
|---|---|---|
| `label` | Text | Step label shown in the step indicator |
| `contents` | Any Type | Components and layouts for this step |
| `showWhen` | Boolean | Controls visibility |
| `disableNextButton` | Boolean | Disable the automatic Next button on this step |
| `validations` | List of Text | Step-level validation messages |

## Common Patterns

### Label-Value Display (Summary View)

```
a!sideBySideLayout(
  items: {
    a!sideBySideItem(
      item: a!richTextDisplayField(
        value: a!richTextItem(text: "Status:", style: "STRONG")
      ),
      width: "MINIMIZE"
    ),
    a!sideBySideItem(
      item: a!richTextDisplayField(
        value: a!richTextItem(
          text: a!defaultValue(local!record['recordType!Case.relationships.status.fields.label'], "N/A")
        )
      )
    )
  }
)
```

### KPI Card

Put KPI cards in an `a!cardGroupLayout`, `cardWidth` by card count — `layouts/card-layout-instructions.md`;
more shapes in `patterns/kpis.md`.

```
a!cardLayout(
  contents: {
    a!stampField(
      icon: "briefcase",
      text: "Open Cases",
      backgroundColor: "ACCENT",
      size: "MEDIUM"
    ),
    a!richTextDisplayField(
      value: a!richTextItem(
        text: tostring(local!openCount),
        size: "EXTRA_LARGE",
        style: "STRONG"
      )
    )
  },
  padding: "STANDARD"
)
```

### Confirmation Dialog on Button

```
a!buttonWidget(
  label: "Delete",
  style: "SOLID",
  color: "NEGATIVE",
  confirmHeader: "Confirm Delete",
  confirmMessage: "Are you sure you want to delete this record? This action cannot be undone.",
  confirmButtonLabel: "Delete",
  value: true,
  saveInto: local!confirmDelete,
  submit: true
)
```
