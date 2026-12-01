# Interface Generation Pre-Implementation Checklist

Facts to check before writing interface SAIL. Record references below use the short quoted form; a saved
expression must be UUID-qualified (`'recordType!{uuid}Case.fields.{uuid}title'`).

---

## Data Source and Charts

Interfaces show record data: grids `data: 'recordType!Case'` or `a!recordData(...)` with `a!gridColumn`
columns; queries through `a!recordData()` / `a!queryRecordType()`. Chart details:
`components/chart-instructions.md`.

- **Record-backed chart:** `data` (record type or `a!recordData(...)`) plus the chart type's own config
  (`a!columnChartConfig`, `a!barChartConfig`, `a!lineChartConfig`, `a!pieChartConfig`, ...; there is no
  generic `a!chartConfig`). Group by Text/Date fields (NOT Integer IDs); measure fields are numeric and use
  valid aggregation functions.
- **Chart with literal data** (a static chart's categories and series): column/bar/line/area take
  `categories` (array of labels) + `series` of `a!chartSeries(label, data, color)`, each `data` an array
  matching the categories' length. A pie takes `series` ONLY (no `categories`): one `a!chartSeries` per
  slice with a SINGLE number as `data`, or `series: a!forEach(items: ..., expression: a!chartSeries(label: fv!item..., data: fv!item...))`
  with `colorScheme` for automatic colors.
- **⚠️ Do NOT mix approaches** — never `config` with `categories`/`series`.
- Every chart has a `label` (hide it with `labelPosition: "COLLAPSED"` if needed).

## Layout Hierarchy Validation

- **Top-level layout chosen** (`component-reference.md` "Top-Level Layouts"):
  - `a!headerContentLayout()` - dashboards, landing pages, summary views
  - `a!formLayout()` - forms with submission buttons (title in `titleBar`)
  - `a!wizardLayout()` - multi-step forms
  - `a!paneLayout()` - two or three independently scrolling panes

- **Content layouts nested correctly:**
  - Cards inside cardGroupLayout
  - Components inside cardLayout or columnLayout
  - No layout orphans (every component has a parent layout)

- **Width parameters correct:**
  - `a!sideBySideItem` widths: "AUTO", "MINIMIZE", "1X" to "10X" (NOT "NARROW", "MEDIUM")
  - `a!columnLayout` widths: "AUTO", "NARROW", "MEDIUM", "WIDE", etc.
  - Don't confuse sideBySide widths with column widths

- **KPI rows and side-by-side charts use `a!cardGroupLayout`** with `cardWidth` chosen by card count —
  `layouts/card-layout-instructions.md` "Choosing cardWidth Based on Card Count" (4 KPIs → `"NARROW"`;
  2 charts → `"MEDIUM_PLUS"`; `"NARROW_PLUS"` for 4 cards wraps to 2 rows)

## Component Parameter Validation

- **All parameters exist for this component:**
  - No fabricated parameters (e.g., `values` doesn't exist for a!chartSeries)

- **Required parameters present:**
  - Charts need either (categories + series) OR (data + config)
  - Forms need `contents` parameter
  - Grids need either `data` parameter OR `data` + `columns`

- **Color values valid:**
  - Hex codes start with "#": "#3B82F6" (not "3B82F6"); 6 digits is conventional, and 3-digit "#3B8" is also accepted
  - Semantic colors (rich text, tags, stamps): "STANDARD", "ACCENT", "POSITIVE", "NEGATIVE", "WARN", "SECONDARY" — the set varies by parameter, so check the component's own list
  - NOT using CSS color names: "RED", "BLUE", "GREEN" are rejected with an error (chart series colors are the exception — they have their own named palette, see chart-instructions.md)

- **Icon names valid:**
  - From Appian icon library (folder-open, check-circle, exclamation-triangle)
  - Check rich-text-icon-aliases.md if unsure

## Accessibility Basics Applied

- Every input has a `label`, including inputs in editable grid rows (hide it with
  `labelPosition: "COLLAPSED"`, never omit it)
- Icon-only buttons have `accessibilityText`; icon-only links have `altText` or `caption`
- Every chart has a `label`; headings are `a!headingField`
- The full rule set is for audits: `accessibility-reference.md`, `component-checks.md`

## Null Safety Applied

- **All data access wrapped in null checks:**
  ```sail
  if(a!isNullOrEmpty(local!data), {}, /* safe operation */)
  ```

- **Index operations protected:**
  ```sail
  if(a!isNullOrEmpty(local!items), null, index(local!items, 1, null))
  ```

- **Array operations safe:**
  - Use `{}` for empty array defaults
  - Use `null` for missing single values
  - Don't assume arrays have length > 0

## Function Variable Usage (fv!item, fv!index)

- **fv!item only used inside a!forEach:**
  - Not used outside forEach context
  - Correctly references current iteration item

- **fv!index used correctly:**
  - 1-based index (first item = 1, not 0)
  - Only used inside forEach/apply contexts

- **Local variables use local! prefix:**
  - All variables: `local!varName`
  - No bare variable names

## Record Data Queries (if using record data)

- **Query structure correct:**
  ```sail
  a!recordData(
    recordType: 'recordType!Case',
    filters: a!queryFilter(...)  /* optional */
  )
  ```
  `a!recordData` takes only `recordType`, `filters`, `relatedRecordData` and `fields` — there is no `pagingInfo`. Set paging and sorting on the grid: `a!gridField(data: a!recordData(...), pageSize: 25, initialSorts: a!sortInfo(field: ..., ascending: false), ...)`.

- **Relationship navigation correct:**
  - One path in dot notation: `'recordType!Case.relationships.assignedToUser.fields.firstName'`
  - Relationship must exist in record type definition

- **Query filters valid:**
  - Field exists in record type
  - Operator valid for field type (e.g., "=" for Text, "between" for Date)
  - Filter values match field type

- **Date filtering correct:**
  - Use `a!subtractDateTime()` for past dates (NOT negative days)
  - Use `a!addDateTime()` for future dates only
  - Always use named parameters: `startDateTime:`, `days:`, `hours:`, etc.
  - Example: `a!subtractDateTime(startDateTime: today(), days: 7)` for 7 days ago

- **Aggregation queries sorted correctly:**
  - When using `a!aggregationFields()` with `a!grouping()`, sort by **alias** (text string)
  - NOT by field reference
  - Example: `sort: a!sortInfo(field: "myAlias", ascending: true)`

## Expression Rule Extraction Plan (if complex logic)

- **Identify logic to extract:**
  - Calculations longer than 3 lines
  - Reusable transformations
  - Complex validations
  - Data formatting

- **Plan to create expression rules:**
  - Note rule name, inputs, outputs
  - Create rule after interface if needed
  - Document in comments for now

## Form Submission Validation (if form has Save button)

- **Save button persists the data:**
  - Check if Update/Modify process model exists for this record type
  - If YES → use `a!startProcess()` with process model constant
  - If NO → use `a!writeRecords()` with record constructor
  - `submit: true` without `saveInto` is valid on a process form (start or task form): it validates, then completes the form and hands the rule-input values back to the process. It writes nothing itself, so either the process writes the record from the form's outputs or the button's `saveInto` does the write. On a site page or record view there is no process to submit to, so the button must do the write in `saveInto`

- **Record constructor correct (for a!writeRecords):**
  - Updating existing record? → Include primary key field (`id`)
  - Creating new record? → Omit primary key field (auto-generated)
  - Use full field references: `'recordType!Case.fields.title'` (UUID-qualified when saved)

- **Process parameters correct (for a!startProcess):**
  - Process model referenced via constant (e.g., `cons!UPDATE_ORDER_PROCESS`)
  - Parameter names match process model variable names
  - All required parameters passed (typically: record ID + fields to update)

- **Success/error handling included:**
  - `local!saveSuccess` variable exists (tracks successful save)
  - `local!saveError` variable exists (tracks error message)
  - `onSuccess` handler updates `local!saveSuccess` to `true`
  - `onError` handler captures `fv!error` into `local!saveError`

- **User feedback displayed** with `a!messageBanner` (not a tinted card or coloured rich text), with
  `announceBehavior: "DISPLAY_AND_ANNOUNCE"` because it appears after an action:
  - Success banner shown when `local!saveSuccess = true`
  - Error banner shown when `local!saveError` is not null

- **Button configuration correct:**
  - `submit: true` - Triggers form submission
  - `validate: true` - Runs validations before save
  - `style: "SOLID"` - Primary action styling

## Platform Feature Duplication Avoided

- No custom user-identification UI, language selector, or site-level navigation chrome (app header, site
  menus, breadcrumbs, "Back to Dashboard" links); tabs, wizard steps and process routing are fine —
  `appian-workflow-patterns.md` "Platform-Provided Features".

## Common Anti-Patterns Avoided

- **NOT using these non-existent functions:**
  - `a!dateTimeValue()` - use `datetime(year, month, day, hour, minute, second)`

- **NOT relying on plug-in functions:**
  - `regexmatch()` and the other regex functions come from the Regular Expression Functions plug-in, not the base platform — they work only where it is installed. Otherwise use `like()`, `search()` or text functions

(`property(map, "field", default)` and `a!multipleDropdownField()` both exist — `property()` behaves like `index()` with a default, and `a!multipleDropdownField` is the multi-select dropdown whose `value` is a list.)

- **NOT using these non-existent components:**
  - `a!richTextEditor` - use `a!paragraphField`, `a!styledTextEditorField` (formatted input) or `a!richTextDisplayField` (display)
  - `a!textAreaField` - use `a!paragraphField`

- **NOT mixing data approaches:**
  - Don't use `categories` + `config` together
  - Don't use `data` (array) + `values` together (values doesn't exist)
