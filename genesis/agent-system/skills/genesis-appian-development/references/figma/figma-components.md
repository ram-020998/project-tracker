# Figma Components to SAIL Components

Which SAIL component a Figma library component becomes, which parameters to check on each
instance, and the structural patterns that have no Figma component. It covers component properties
and variants, which come from the layer names and `get_code_connect_suggestions`. Values bound to
variables and styles are in [figma-mapping.md](figma-mapping.md). Parameter lists are in
[component-reference.md](../component-reference.md).

## One Figma component, one SAIL component

Every component instance maps to exactly one real SAIL component. A Pane Layout is
`a!paneLayout`, a Stamp is `a!stampField`. Do not assemble "a card and some columns" because it
looks similar.

- **Match the layout type.** Pane, Columns, Side By Side and Box layouts are different
  components even when two would render alike for the same children.
- **Do not add a wrapper the design does not have.** A plain auto-layout frame is not an
  `a!cardLayout`. A `drop-shadow` class in the code export does not prove a real Card instance;
  a styled frame can carry the same class. If you cannot tell whether something is a styled frame
  or a library component, ask.
- **Use the library name, not the instance name.** Designers rename instances ("Status Filter",
  "Reassign Button"). Group instances by node ID: one node ID under several names is one
  component. For an unclear node ID, search the design system and read the library component
  name. Two instances named "Status Filter" and "Priority Filter" can both be the library's
  Record Grid Filter, which means a records-powered grid with user filters and not custom
  dropdowns.
- **Run a purpose-built component check before composing from generic parts.** For any
  multi-part UI (a feed, a filter bar, tabs, milestones, a grid with paging, KPI cards, an
  upload area), search the Appian documentation at least three ways before falling back:
  the visual name ("timeline"), the library component name ("Record Grid Filter"), and the
  Figma property names ("Show Timezone", "Has Comment"), which usually mirror real parameters.
- **Two cases have no Figma component by design.** `a!headingField` exists only as a
  `Heading/*` text style. `a!sideBySideLayout` has none. Recognize both by their shape.

## Library component to SAIL lookup

Use the library component name. If a component is not listed, run the purpose-built check above.

| Library component or property | SAIL |
|---|---|
| Record Grid Filter (with Grid, Clear Filters) | user filters defined on the record type (`a!recordFilterList`, `a!recordFilterListOption`), attached with `a!gridField(userFilters: ...)` |
| Grid (Shade Alternate, paging) | `a!gridField` with `data: a!recordData(...)`, `shadeAlternateRows`, built-in paging |
| Activity Row (Show Timezone, Has Comment, Collapse/Expand Details, Is Last) | `a!eventHistoryListField` with `a!eventData` (needs record events) |
| Tabs / Case Tabs / any `Tabs` frame with `Tab` children | `a!tabLayout` with one `a!tabItem` per `Tab`, in the same order, each with its own `contents` (`highlightColor`, `contentsPadding`). Use it, and not rich text links over one filtered grid, even when every tab shows similar content, because the design contains a Tabs component. |
| Tag (`Order Type Tags`, `To Go Tag`) | `a!tagField` with `a!tagItem`; set `backgroundColor` and `textColor` together, plus `link` and `tooltip` if the design has them. A tag is display only. A badge-shaped number on a card is a tag or stamp only if the instance says so, and a chip-like control that filters or selects, on an instance that is not a Button, Choice or Filter component, needs a question to the user |
| Milestones (Chevron or Dot, Horizontal or Vertical) | `a!milestoneField` (`stepStyle: "CHEVRON"` or `"DOT"`, `orientation`, `active`). Confirm the base of `active` against the render |
| Dropdown with `Multiselect: true` | `a!multipleDropdownField` |
| Progress Bar (Thin or Thick, Show Percentage) | `a!progressBarField` (`style`, `showPercentage`, `color`) |
| Section (Label Size, Divider Line, Is Collapsible) | `a!sectionLayout` (`labelSize`, `labelColor`, `divider`, `labelHeadingTag`) |
| Header Content Layout (Card or Billboard header) | `a!headerContentLayout` (`header`, `backgroundColor`, `contentsPadding`) |
| Form Layout and Title Bar (Full, Image, Simple) | `a!formLayout(titleBar: a!headerTemplateFull / Image / Simple)`, `showTitleBarDivider`, `showButtonDivider`, `contentsWidth`. |
| Pane Layout, Pane | `a!paneLayout`, `a!pane` (`width`, `padding`, `backgroundColor`) |
| File Upload (Compact or Expanded) | `a!fileUploadField(dropZoneStyle: "COMPACT" or "EXPANDED")`; also `buttonDisplay` (`"LABEL"`, `"ICON"`, `"LABEL_AND_ICON"`), `buttonSize`, `buttonStyle`, `buttonColor` (26.8 and later, with the `"OUTLINE"`, `"GHOST"`, `"LINK"`, `"SOLID"` styles), `showBorder`, `uploadMethods`, `placeholder`. An icon-only upload button is `buttonDisplay: "ICON"` |
| Date and Time input | `a!dateTimeField` |
| Message Banner | `a!messageBanner`; set `backgroundColor`, `highlightColor` and `icon` together, and check `shape` and `showDecorativeBar` ([Message banners](figma-mapping.md#message-banners)) |
| Button | `a!buttonWidget`: `style` and `color` from the bound variables ([Buttons](figma-mapping.md#buttons)), plus `size`, `icon`, `iconPosition`, `width` |

## Figma property to SAIL parameter

Properties on an instance usually mirror real parameters. Treat them as clues and check each
instance.

| Figma property | SAIL parameter |
|---|---|
| Show Timezone | `formatTimestamp: "DATE_TIME_TIMEZONE"` (event history list) |
| Shade Alternate | `shadeAlternateRows` |
| Initial Upload, Style (Compact, Expanded) | `dropZoneStyle` |
| Choice Layout (Stacked, Compact) | `choiceLayout` |
| Choice Style (Standard, Card) | `choiceStyle` (`"STANDARD"`, `"CARDS"`) |
| Choice Position (Start, End) | `choicePosition` |
| Show Percentage | `showPercentage` |
| Show Title Divider, Show Button Divider | `showTitleBarDivider`, `showButtonDivider` on `a!formLayout` |
| Show Pane Dividers | `showPaneDividers` |
| Show Decorative Bar (Message Banner) | `showDecorativeBar` |
| Label Position (Above, Adjacent, Justified) | `labelPosition` (`"ABOVE"`, `"ADJACENT"`, `"JUSTIFIED"`; `"COLLAPSED"` hides it) |
| Multiselect | choose `a!multipleDropdownField` instead of `a!dropdownField` |
| Image size on a title bar image | `imageSize` on `a!headerTemplateImage`; verify against the image |
| Subtitle color on a title bar | `secondaryTextColor`; default `"STANDARD"`, `"#DDDDDD"` only if visibly dimmer than the title. Title: `titleColor: "STANDARD"` |
| Show Icon, Show Label (Button) | `icon` and `label` on `a!buttonWidget`. `buttonDisplay` belongs to `a!fileUploadField`, not to buttons |

## Visual clues in the screenshot

Compare every input and choice component with the screenshot, not only its label and value.

- A radio or checkbox indicator on the right edge of each option: `choicePosition: "END"`
  (`"START"` for the left).
- Options drawn as boxes or cards: `choiceStyle: "CARDS"`. Options in one row:
  `choiceLayout: "COMPACT"`.
- A required asterisk next to a label: `required: true`.
- A help icon next to a label: a `helpTooltip` is expected.
- A dashed drop area, an icon-only upload button, or placeholder text: check `dropZoneStyle`,
  `buttonDisplay` and `placeholder`.
- A divider line under a title bar or above the buttons: `showTitleBarDivider`,
  `showButtonDivider`.
- A circle versus a rounded square (stamps, avatars): a 40px stamp with `"ROUNDED"` (8px) is a
  soft square. `"MORE_ROUNDED"`, which a full circle needs, is rejected by validation. Use `"ROUNDED"` and
  flag the difference.

## Parameters to check on every instance

This covers each instance of a Figma component in the design, and the SAIL parameters it becomes.
Figma returns one sampled set of properties per component type, not one per instance. Two Stamps or
three Cards can carry different shapes, sizes and colors on purpose, so re-check each instance from
its own node (`get_variable_defs` scoped to that node, its code export, or a screenshot). When one
property is wrong on an instance, check all of its other properties too.

**Card (`a!cardLayout`).** Check these together, not one at a time. The background is easy to
get right and the rest are easy to skip.

| Parameter | What it controls | Where to find it |
|---|---|---|
| `shape` | corner rounding | the rendered corners, cross-checked with `get_variable_defs` |
| `style` | background | background variant or fill |
| `showBorder`, `borderColor` | border and its color | a visible stroke and its bound variable |
| `showShadow` | drop shadow | the `Elevation/Card Shadow` effect |
| `padding` | inner spacing | the bound Card Padding variable |
| `height` | height | a height variant, or `"AUTO"` when it should size to its content |
| `marginAbove`, `marginBelow` | gap to siblings | the gap, not the card's own padding |
| `decorativeBarPosition`, `decorativeBarColor` | an accent bar on one edge | a colored stripe on one side, which is not the border |
| `link` | whether the whole card is clickable | a prototype link, or a card that behaves like a clickable row |

Values: `shape` Shape ([figma-mapping.md#shape](figma-mapping.md#shape)), `style` and border Cards
([figma-mapping.md#cards](figma-mapping.md#cards)), `showShadow` Effects
([figma-mapping.md#effects](figma-mapping.md#effects)), `padding` Padding
([figma-mapping.md#padding](figma-mapping.md#padding)), `height` Height
([figma-mapping.md#height](figma-mapping.md#height)).

Text inside a card is a separate checklist from the card container. Getting the container right
does not mean its text is done.

## Structural patterns

Recognize these by the shape of the design, whether or not a named Figma component exists.

### Site chrome and sidebars

The site renders its own navigation, so decide by the library component, not by how the region
looks.

- **Skip** an instance of the library's `Site Navigation Bar`. It shows the site display name,
  the site's `Page` and `Group` items and the signed-in user, which the site supplies from its
  own pages and groups. See "Platform-Provided Features" in
  [appian-workflow-patterns.md](../appian-workflow-patterns.md). List it as not built, and tell
  the user the destinations belong on site pages.
- **Build** a sidebar made of generic components, for example `Sidebar Column`, `Sidebar Card`
  and `Nav Card` instances with a profile row and links. These are columns and cards, so the
  region is interface content even when it looks like a menu. Use `a!columnLayout` or `a!pane`
  with `a!cardLayout` rows. Nothing in the design says where the nav cards go, so leave them
  unwired and report that.
- Do not skip a region only because it resembles navigation. List in the report the instance
  names that led you to skip or build it.

### Fixed row of option or action cards

A small, fixed, non-repeating row of uniform cards (three action cards, a fixed set of options)
is `a!cardGroupLayout` with a literal `cards` array. Set `cardWidth`, `spacing`,
`fillContainer` and `cardHeight` to match the design (`fillContainer` stretches within a configurable limit from 26.7). The group handles the spacing and wrapping
that a manual columns layout would redo by hand.

Appian's own "Cards as Buttons" pattern builds the same row with `a!columnsLayout`,
`a!forEach` and `a!cardLayout`. Both are accepted. Prefer `a!cardGroupLayout`, and do not call
the other one wrong. To center a short row, keep the card group and put it in one column with a
fixed width between two empty columns. One column per card only to center loses the group's
spacing and wrapping.

### Variable-length list of cards

Cards that represent records, where the count and content change with the data (search results,
submissions), are a list rule input with `a!forEach` building the cards. They are not
`a!cardGroupLayout`. Ask: would the number of cards change if the data changed? A fixed action
row would not. A list of submissions would.

### Hug-content element next to text

A small fixed-size element (an icon, a stamp) tightly paired with text and vertically centered
with it is an `a!sideBySideLayout` with `a!sideBySideItem(item: ..., width: "MINIMIZE")` for
the small element, a plain item for the text, and `alignVertical: "MIDDLE"`. `item` takes a
list, so a case number, title and tags stack as `item: { first, second, third }`. A group of
buttons at the far end is another `"MINIMIZE"` item holding an `a!buttonArrayLayout`. Column
widths like `"1X"` and `"7X"` only approximate this, and drift when the text length changes.
Consider `stackWhen` when the design is responsive.

### Grid with filters

A Grid with a Record Grid Filter and a "Clear Filters" button is one thing: a records-powered
grid with user filters. Define the filters once on the record type
(`a!recordFilterList`, `a!recordFilterListOption`; list the existing ones first with
`listRecordTypeUserFilters`) and attach them with `a!gridField(userFilters: ...)`. "Clear
Filters" belongs to the filter component, not to a custom button. Building dropdowns and a
hand-written filter expression is the fallback only when the data is not record-backed. Look
for a search box, export button and row actions in the design before building any of them by
hand.

### Activity feed

A dated feed with a user, an event title and a comment count (Activity Row) is
`a!eventHistoryListField` with `a!eventData`, not rows of rich text. It reads an Event History
record type, plus an event type lookup and reply and subscriber record types for comments.
Check `getRecordEventsConfig` on the base record type before configuring anything.
Style and timestamp values are in [record-events.md](../record-events.md). `displayUser`
(`NONE`, `INITIALS` or `IMAGE`) controls avatars only. Leave `recordTypeForTag` and `recordIdentifier`
out unless the design shows the record tag, because they add a tag to every event.
