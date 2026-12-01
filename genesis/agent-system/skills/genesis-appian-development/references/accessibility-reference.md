# Appian SAIL Accessibility Reference

This is the home for accessibility rules on Appian SAIL interfaces, derived from the Appian
accessibility checklist and WCAG 2.2. Each rule that can be checked from SAIL parameters (in the
source or in the component tree `testInterface` returns) has a Rule ID; use the ID in audit
findings. Rules marked "flag for review" can only be suspected from the tree — report them for a
person to confirm. Rows with "—" in the Rule ID column need manual testing. The audit workflow is
in `accessibility-audit.md`.

## Contents
- [Building vs auditing](#building-vs-auditing)
- [Form Inputs](#form-inputs)
- [Validations and Instructions](#validations-and-instructions)
- [Forms and Dialogs](#forms-and-dialogs)
- [Grids](#grids)
- [Headings and Lists](#headings-and-lists)
- [Section and Box Layouts](#section-and-box-layouts)
- [Tab Layout](#tab-layout)
- [Pane Layout](#pane-layout)
- [Cards](#cards)
- [Links and Rich Text](#links-and-rich-text)
- [Icons](#icons)
- [Other Components](#other-components)
- [Date and Time Input (audits only)](#date-and-time-input-audits-only)
- [Dynamic Content](#dynamic-content)
- [Simulated Grids](#simulated-grids)
- [Manual Testing: Color, Magnification, Keyboard](#manual-testing-color-magnification-keyboard)
- [Design Patterns](#design-patterns)

---

## Building vs auditing

**While building any interface, always apply these** — they cost nothing and the skill's examples
follow them:
- A `label` on every input, including inputs in editable grid rows. Where the label shouldn't
  show, keep it and set `labelPosition: "COLLAPSED"` (INPUT-LABEL, INPUT-LABEL-MATCH).
- A text alternative on icon-only buttons and links: `accessibilityText` (or `tooltip`) on the
  button; `altText` or `caption` on the icon in a link (ICON-BUTTON-STANDALONE,
  ICON-LINK-STANDALONE).
- A `label` on every chart (CHART-LABEL).

**The full rule set below is for accessibility audits and fixes** — apply it when the user asks
for an audit or for an interface to be made accessible.

---

## Form Inputs

Input components: `a!textField`, `a!paragraphField`, `a!integerField`, `a!floatingPointField`,
`a!dateField`, `a!dropdownField`, `a!multipleDropdownField`, `a!pickerFieldCustom`,
`a!pickerFieldUsers`, `a!pickerFieldGroups`, `a!pickerFieldRecords`, `a!encryptedTextField`.

| Rule ID | Criterion | Rule |
|---|---|---|
| INPUT-LABEL | Every input must have a label | Set `label` on all inputs (enabled and disabled). The label must describe the input's purpose. |
| INPUT-LABEL-MATCH | Accessible name matches visible label | The `label` value must contain at least the same text as the visible label. With `labelPosition: "COLLAPSED"`, `label` must still have a value. |
| — | Labels must be persistently visible | Use `labelPosition` values other than `COLLAPSED` unless accessibility text provides the equivalent. |
| — | Placeholder text is not a substitute | Placeholder text alone must not convey important information (formats, ranges, lengths). |
| INPUT-DUPLICATES | Duplicated controls need context | When several controls share the same `label`, distinguish them with `accessibilityText`, icon `altText`, or by placing each repeated section inside a labeled `a!sectionLayout` or `a!boxLayout`. |
| CHECKBOX-CHOICE-LABELS | Checkbox/radio choice labels | `choiceLabels` on `a!checkboxField` / `a!radioButtonField` has no null values. |
| CHECKBOX-GROUP-LABEL | Checkbox/radio group label | When more than one option exists, the component `label` is set. |
| INPUT-PURPOSE | Personal info autocomplete | An `a!textField` taking personal information (name, email, phone, address) sets `inputPurpose`. Do not set it if the interface is used on public devices. |
| TOGGLE-LABEL | Toggle label | `a!toggleField` has a non-null `choiceLabel`. |

---

## Validations and Instructions

| Rule ID | Criterion | Rule |
|---|---|---|
| REQUIRED-PARAM | Required inputs | Set `required: true` on required inputs. |
| VALIDATION-OOTB | Use OOTB validation | All error messaging uses the `validations` (text or `a!validationMessage()`), `validationGroup` and `validationMessage` parameters — not custom rich text. |
| VALIDATION-INCLUDES-NAME | Include input name in error | Error text includes the input's `label`: "[input name] requires a value." or similar. |
| INPUT-INSTRUCTIONS | Use the instructions parameter | Visible instructions, expected formats, valid ranges and length guidance use the input's `instructions` parameter — not separate rich text. |

---

## Forms and Dialogs

| Rule ID | Criterion | Rule |
|---|---|---|
| FORM-REQUIRED-LEGEND | Required field legend | If any input has `required: true`, a visible legend appears before the first input: "Required fields are marked with an asterisk (*)". |
| FORM-FOCUS | Focus management | Set `focusOnFirstInput: false` on the `a!formLayout` when important information precedes the first input — on a page or in a dialog. |
| — | Auto-populate re-entered info | Information a user must re-enter across form steps is auto-populated or available for selection. |

---

## Grids

| Rule ID | Criterion | Rule |
|---|---|---|
| GRID-LABEL | Grid label | `a!gridField` has a `label` that summarizes its content. `labelPosition: "COLLAPSED"` is fine if a visible heading precedes it. |
| GRID-COLUMN-HEADER | Column headers | Every `a!gridColumn` containing data has a non-null `label`. Exception: columns of several controls whose purpose is self-evident. |
| GRID-EMPTY-COLUMNS | No empty spacing columns | Every `a!gridColumn` has a valid `label` and `value`. |
| GRID-ROW-HEADER | Row header | `rowHeader` is the position of the column whose content uniquely identifies each row. |
| GRID-INSTRUCTIONS | Grid instructions | Use the `instructions` parameter, and say "table", not "grid", in the text. |
| GRID-SELECTION-A11Y | Row-selection controls warning | When controls above the grid enable on row selection, `accessibilityText` on the grid warns users ("table", not "grid"). |
| — | Row ordering links target size | Links that move rows meet the 24×24px target size or are spaced apart (3 spaces between links, or use buttons). |
| — | Drag-and-drop alternative | Provide single-click row reordering (up/down links) as an alternative to drag-and-drop. |

---

## Headings and Lists

| Rule ID | Criterion | Rule |
|---|---|---|
| HEADING-SEMANTIC | Use semantic headings | Text acting as a heading uses `a!headingField` or the `labelHeadingTag` of `a!sectionLayout` / `a!boxLayout` (no other layout has it) — never styled rich text. |
| HEADING-LEVEL | Appropriate heading levels | `headingTag` (on `a!headingField`) or `labelHeadingTag` (on section/box layouts) reflects the hierarchy (H1–H6). |
| LIST-SEMANTIC | Semantic list markup | Visual lists use `a!richTextBulletedList` or `a!richTextNumberedList` — not manual bullet characters or icon lists. |

---

## Section and Box Layouts

| Rule ID | Criterion | Rule |
|---|---|---|
| SECTION-LABEL | Expandable section label | An expandable `a!sectionLayout` (`isCollapsible: true`) sets `label`, and `labelHeadingTag` (HEADING-LEVEL). |
| BOX-LABEL | Expandable box label | An expandable `a!boxLayout` (`isCollapsible: true`) sets `label`, and `labelHeadingTag` (HEADING-LEVEL). |

---

## Tab Layout

| Rule ID | Criterion | Rule |
|---|---|---|
| TAB-LABEL | Tab labels | Each `a!tabItem` has a non-null `label`. |

---

## Pane Layout

| Rule ID | Criterion | Rule |
|---|---|---|
| PANE-A11Y-TEXT | Pane accessibility text | Each `a!pane` sets `accessibilityText`. It must NOT contain these reserved words: pane, main, navigation, section, form, search, header, footer, article, region. |

---

## Cards

| Rule ID | Criterion | Rule |
|---|---|---|
| CARD-LINK-NO-CONTROLS | Linked card — no nested controls | If `link` is set on `a!cardLayout`, no child component uses links, buttons or inputs. |
| CARD-LINK-NO-LABEL | Linked card — no link label | If `link` is set on a card, the link's `label` is null. |
| CARD-SELECTED | Selection indicator | When colour or a decorative bar marks the selected card, that card sets `accessibilityText: "Selected"`; remove it when deselected. |
| CARD-CHOICE-LABEL | Card choice group label | `a!cardChoiceField` has a `label` when more than one card exists. |
| CARD-GROUP-LABEL | Card group layout label | `a!cardGroupLayout` has a `label` when more than one card exists. |

---

## Links and Rich Text

| Rule ID | Criterion | Rule |
|---|---|---|
| LINK-INLINE-STYLE | Inline link differentiation | Links embedded in text use `linkStyle: "INLINE"` or other visual differentiation (underline, font change, 3:1 contrast with surrounding text). |
| — | Rich text link selection state | When styling marks a link as selected, use `accessibilityText: "Selected"` only if the rich text has no other content conveying the same thing. |
| BREADCRUMB-A11Y | Breadcrumb identification | `accessibilityText` on the breadcrumb `a!richTextDisplayField` identifies it as a breadcrumb and names the current (last) page, e.g. "Breadcrumbs, Corporate is the current page". |
| PAGINATION-INACTIVE-SILENT | Inactive pagination | Inactive or non-applicable pagination links (`a!richTextIcon` / icon links) have null `accessibilityText`, `altText` and `caption`, so assistive technology ignores them. |

---

## Icons

Applies to `a!richTextIcon` and icons in links and buttons.

| Rule ID | Criterion | Rule |
|---|---|---|
| ICON-LINK-STANDALONE | Standalone icon in a link | Set `altText` or `caption` (not both) to describe the icon's meaning. |
| ICON-LINK-WITH-TEXT | Icon with text in a link | Set `altText`/`caption` only if the link text doesn't already convey the icon's meaning. |
| ICON-BUTTON-STANDALONE | Standalone icon in a button | Set `accessibilityText` or `tooltip` on the button. |
| ICON-BUTTON-WITH-TEXT | Icon with text in a button | Set `accessibilityText` only if the button label doesn't already convey the icon's meaning. |
| ICON-STANDALONE-INFO | Standalone informational icon | Set `altText`, `caption`, or `accessibilityText` to describe the icon. |
| ICON-DECORATIVE | Decorative/redundant icon | Both `altText` and `caption` are null. |

---

## Other Components

| Rule ID | Component | Rule |
|---|---|---|
| PROGRESS-LABEL | `a!progressBarField` | `label` is set. |
| FILE-UPLOAD-LABEL | `a!fileUploadField` | `label` is set. |
| FILE-UPLOAD-INSTRUCTIONS | `a!fileUploadField` | `instructions` is set. |
| CHART-LABEL | `a!barChartField`, `a!columnChartField`, `a!lineChartField`, `a!pieChartField`, `a!scatterChartField`, `a!areaChartField` | `label` is set. `labelPosition: "COLLAPSED"` is fine if a descriptive heading precedes the chart. |
| STAMP-NO-TOOLTIP | `a!stampField` | `tooltip` and `helpTooltip` are null or absent — they must not carry important information. |
| SIGNATURE-ALTERNATIVE | `a!signatureField` | A keyboard-accessible alternative (checkbox, dropdown, etc.) is provided alongside it (flag for review). |
| IMAGE-OF-TEXT | `a!imageField`, `a!documentImage` | Images contain no embedded text unless they are logos or use fonts a browser cannot render (flag for review). |

---

## Date and Time Input (audits only)

| Rule ID | Criterion | Rule |
|---|---|---|
| NO-DATETIME-FIELD | No Date & Time component | In an accessibility audit, report any `a!dateTimeField`. The fix is an `a!dateField` for the date and a separate control for the time (e.g. an `a!dropdownField` of times) — there is no `a!timeField`. |

This rule applies when auditing or when the user asks for an accessible interface. In an ordinary
build, `a!dateTimeField` is the component for a Date and Time field.

---

## Dynamic Content

| Rule ID | Criterion | Rule |
|---|---|---|
| DYNAMIC-CONTENT-ORDER | Dynamically added content | Content revealed dynamically (e.g. via `showWhen`) appears in tab order after the control that triggered it, OR the trigger's `accessibilityText` warns users beforehand, OR an `a!messageBanner` notifies them afterwards (flag for review). |
| DYNAMIC-MESSAGE | Dynamic status messages | Use `a!messageBanner` with `announceBehavior` set appropriately for live status announcements (see `patterns/messages.md`). |

---

## Simulated Grids

| Rule ID | Criterion | Rule |
|---|---|---|
| SIMULATED-GRID-A11Y | Fake grid cells need context | Data laid out as a grid without `a!gridField` (columnsLayout / sideBySideLayout mimicking a table) has `accessibilityText` on each cell naming the column header and row header text (flag for review). |

---

## Manual Testing: Color, Magnification, Keyboard

These cannot be checked from SAIL parameters but are part of the full checklist.

| Area | Criterion | Requirement |
|---|---|---|
| Contrast | Regular text | 4.5:1 minimum between text and background. |
| Contrast | Large text | 3:1 minimum (18pt, or 14pt bold). |
| Contrast | Icons/images | 3:1 minimum for informational graphics. |
| Contrast | Selection state | 3:1 between selected and unselected element colours. |
| Contrast | Colour not sole identifier | Colour alone is never the only means of identification. |
| Magnification | 200% zoom | All text readable, functional, no overlap. |
| Magnification | 400% zoom (1280px width) | No loss of content or functionality, no two-axis scrolling. Grids and complex images exempt. |
| Keyboard | Link focus visibility | Rich text links show a visual focus indicator (underline colour change, focus ring). |
| Keyboard | Custom pagination spacing | Adjacent active pagination links meet the 24×24px target size, or don't overlap when 24px circles are centred on each. |

---

## Design Patterns

### Cards Pattern
- Use `a!cardGroupLayout` with `label` when displaying multiple related cards
- Avoid cards within cards (creates confusing border nesting)
- Use `padding: "STANDARD"` for breathing room
- For empty states within cards, provide clear messaging and a forward-flow action

### Grids Pattern
- Always set `label` and `rowHeader` on `a!gridField`
- Column headers required on all data columns
- Use `instructions` parameter for guidance text (say "table", not "grid")
- Provide keyboard alternatives for drag-and-drop row ordering

### Forms Pattern
- Group related inputs in labeled `a!sectionLayout` with appropriate `labelHeadingTag`
- Use `a!columnsLayout` for multi-column forms with `stackWhen` for responsive behavior
- Set `required: true` and use OOTB validation
- Include legend text for asterisk-marked fields

### Headings Pattern
- Use `a!headingField` with appropriate `headingTag` for standalone headings
- Use `labelHeadingTag` on `a!sectionLayout` and `a!boxLayout` for section headings
- Maintain proper hierarchy (H1 → H2 → H3, no skipped levels)
