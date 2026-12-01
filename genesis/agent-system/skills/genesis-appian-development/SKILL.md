---
name: "genesis-appian-development"
description: "Domain knowledge for building Appian applications with the Appian MCP tools (createApplication, createRecordType, addRecordTypeRelationship, createInterface, createExpressionRule, createProcessModel, createSite, ...): SAIL expressions and components, record types and relationships, queries and writes, process models, sites, security, testing, and the platform gotchas that tool schemas don't describe. Use whenever you call Appian MCP tools or write SAIL."
---

# Appian

This skill holds what the Appian MCP tool schemas can't tell you: how the platform behaves, the
mistakes that only show up at save time or at a user's click, and this skill's conventions for naming
and structure.

**How to use it.** You don't need to read anything before your first call. When you start a piece of
work, load the reference for it from the [map](#reference-map) — record types before you create one, the
query patterns before you write a query — and keep it for that work. The [gotchas](#gotchas) below are
the facts most often gotten wrong from memory; each points to where the detail lives.

Appian version: **26.6**. Documentation URLs use `https://docs.appian.com/suite/help/26.6/`.

## Rules That Always Apply

- **List before create, get before update.** Updates replace the lists you send (fields, nodes,
  variables, members) entirely, so send the full current state with your change.
- **Never invent a UUID.** Take every UUID from a list or get response; store the ones you will reuse.
- **Expressions you save use UUID-qualified references**:
  `'recordType!{uuid}Name.fields.{fieldUuid}fieldName'`. A name-only `recordType!Name` is refused.
- **Design object names are unique across the whole environment**, case-insensitive (rules, constants,
  interfaces, integrations, decisions), not per application. Search with the list tools before
  creating.
- **Before deleting anything**, check what depends on it (`getObjectDependents` plus the structural
  checks for its type), show the user what will break, and wait for explicit confirmation — even when
  nothing depends on it. See `references/confirmation-patterns.md`.
- **A save-time refusal names the fix.** Read the message and correct that line; the common ones are in
  `references/validation-checkpoint.md`. Creating or updating a rule or interface validates it anyway, so
  `validateExpression` first is optional; to use it on an expression with rule inputs, declare them as
  `bindings` (`{name: "caseId", domain: "ri", type: "Number (Integer)"}`).
- **Give a new rule or interface `testInputs`.** Without them the save evaluates every input as null and
  can refuse an expression that is fine with real values. Each value is an expression, so text is quoted:
  `{name: "email", value: "\"a@b.com\""}`.
- **Test before you report done.** Saving evaluates only the branches the default inputs reach;
  `testInterface` renders but never clicks. Render each branch, and click each form's Submit on the site
  with the SAIL CLI. See `references/site-testing.md`.

## This Skill's Conventions

Appian doesn't require these; this skill uses them so applications come out consistent. Detail is in the
reference for each topic.

- **Names:** record types `PREFIX Entity` (singular); rules and interfaces `PREFIX_PascalCase`; constants
  `PREFIX_UPPER_SNAKE`; fields camelCase, primary key `id`, foreign keys `[entity]Id`; USER fields named
  for the role (`assignedTo`, `createdBy`) with relationship `{fieldName}User`. (`data-modeling.md`)
- **Value sets** such as status live in a reference table (`id`, `label`, `sortOrder`, `isActive`) with an
  integer FK and relationship; compare on the id through a constant (`cons!PREFIX_STATUS_OPEN_ID`). This
  holds in a small application too: it is what lets the app later gain reports by status, add or retire
  statuses (`isActive` is a soft delete) and rename labels without migrating data or editing every
  expression. If a value set must stay text, give each value a constant and never compare the literal.
  (`data-modeling.md` "Status and Other Managed Value Sets")
- **Relationships:** declare both sides by default. (`relationship-patterns.md`)
- **One record:** a read-only summary view built from display components, whose record action opens the
  create/update form. (`appian-workflow-patterns.md`, `interfaces.md`)
- **Messages** use `a!messageBanner`; empty values display as `"N/A"`; inputs always have a label and
  icon-only buttons and links a text alternative. (`patterns/messages.md`, `accessibility-reference.md`)
- **Sample data:** don't add it unasked; say what was or wasn't added. (`record-types.md`)

## Gotchas

Each of these has been verified on a live Appian server, and each is commonly gotten wrong.

**Expressions**
- **An unknown keyword parameter is silently ignored** at runtime — a misspelled or invented parameter
  does nothing and raises no error. A wrong **enum value** is an error. Check names and values in
  `component-reference.md` / `function-reference.md` rather than from memory.
- **An untyped null can't be compared or added**: `null = 1`, `null + 1`, and `local!flag = false` while
  `local!flag` is still null all raise "incompatible operands". Default first (`a!defaultValue(x, 0)`).
  `not()`, `text()`, `length()`, `sum()`, `left()`, `right()` and `find()` also raise on null.
  (`null-safety-patterns.md`)
- **An untyped `{}` is a List of Variant**: `wherecontains`, `union` and `intersection` on it fail.
  Initialise a typed empty list, e.g. `tointeger({})`. (`array-patterns.md`)
- **`x[i]` on a single value fails** ("Cannot index type Number (Integer) into type Number (Integer)"), and
  `index(5, 1, 0)` returns the default 0, not 5. When a value may be one item or a list, wrap it: `{x}[i]`.
- **`and()` and `or()` short-circuit** left to right, so put the guard first:
  `and(a!isNotNullOrEmpty(local!list), local!list[1] = "x")`. They skip null arguments, so a blank
  Boolean passes `and()`. (`short-circuit-patterns.md`)
- **`tointeger()` rounds** (2.7 → 3); use `floor()` to truncate. **`where()` returns positions**, so
  `index(list, where(...), {})` gets the items. **`a!match` needs `then:`** on every branch and a
  `default:`. (`function-reference.md`)
- **Saves and strings**: `save!value` can be read only inside an `a!save()` argument; to branch, put the
  `if()` inside the value. Saving refuses a local variable that is never used. `sort()` is undocumented
  and refused at save; sort in `a!pagingInfo` or with `todatasubset()`. A quote inside a string is
  doubled, `"He said ""hi"""`, not `\"`. (`validation-checkpoint.md`, `function-reference.md`)
- **Dates**: `today()` is the GMT date; `dateTime()` and `todatetime(date)` are GMT midnight;
  `datevalue()`/`todate()` parse the locale format, and an ISO string silently becomes a bad date.
  (`date-time-patterns.md`)

**Queries and writes**
- **`a!queryRecordType` returns only the primary key unless you list `fields`.** `pagingInfo` is
  required; `sort` goes inside it. `.totalCount` is -1 unless you set `fetchTotalCount: true`.
  `a!selectionFields(...)` must be the whole `fields` value; add related fields through its
  `selectFields`, not beside it. A nested `a!queryLogicalExpression` goes in `logicalExpressions`; inside
  `filters` it fails with a NullPointerException (`FilterOperator.getCategory()`).
  (`query-record-type-patterns.md`)
- **One smart service per click.** Two of `a!writeRecords`, `a!deleteRecords`, `a!startProcess` in one
  `saveInto` fail the click with HTTP 500, and what the first wrote can stay written. `onSuccess` gets
  `fv!recordsUpdated`. A save can't be held in a local variable. (`write-records-patterns.md`)
- **`a!writeRecords` writes no record events**; use a Write Records node with event capture.
  (`record-events.md`)

**Interfaces**
- **`a!formLayout`'s title is `titleBar`** (`label` is silently dropped); it has no `instructions` or
  `titleBarSubtitle`, so put instructions in rich text at the top of `contents`. A text or paragraph
  field's limit is `characterLimit`; no component has `maxLength`. Button `style` is `SOLID`,
  `OUTLINE`, `GHOST` or `LINK`. Rich text, stamp and tag colours are semantic names (`ACCENT`,
  `POSITIVE`, `NEGATIVE`, `WARN`, `SECONDARY`, ...) or hex; chart series colours are chart names (`RED`,
  `GREEN`, ...) or hex.
- **Real names**: `a!tagField` (not `a!tag`), `a!wizardStep`, `a!floatingPointField`,
  `a!styledTextEditorField`, `a!colorSchemeCustom`; `a!tabLayout` uses `selectedTab`. Icons are Font
  Awesome 4 names — look them up in `rich-text-icon-aliases.md`.
- **Grid search, refresh, record actions and user filters need record data**; with a local list,
  setting them (even to `false`) is an error. Write each `a!gridColumn` inside `a!gridField(columns: ...)`;
  one held in a local fails with "Unresolved reference(s): grid!gridLabel, fv!currentPage".
  (`components/grid-field-instructions.md`)
- **`a!headerContentLayout`'s `header` takes only `a!billboardLayout` or `a!cardLayout`** (or a list of
  them); a heading or rich text there is refused. Put a page title in a card.
- **`a!sideBySideItem` holds components, not layouts** (no cards, sections, columns or tabs inside).
  `a!paneLayout` takes two or three `a!pane()` and goes at the top level (or as the contents of a form or
  header-content layout). (`layouts/`)
- **`a!recordLink` to a record type needs that type's summary view to exist first.** `a!urlForRecord`
  requires `targetLocation` (a site page or `"TEMPO"`). A site page reference is UUID-qualified and quoted,
  `'site!{siteUuid}Site Name.pages.{pageUuid}web-address'`; the name-only form is unresolved.
  (`record-summary-views.md`, `function-reference.md`)
- **`align` values differ by component**: rich text takes `"LEFT"`, `"CENTER"`, `"RIGHT"`; button
  arrays, grid columns and record action fields take `"START"`, `"CENTER"`, `"END"`. (`component-reference.md`)

**Records, processes and security**
- **A relationship is traversable only from the record type that declares it.** A USER field needs a
  MANY_TO_ONE relationship to `SYSTEM_RECORD_TYPE_USER` to reach the user's name and email.
  (`record-types.md`)
- **Pass a Group, never a group name**: `a!isUserMemberOfGroup(loggedInUser(), "Managers")` is false for
  everyone. Use a Group constant. (`security-patterns.md`)
- **Runtime access**: users need Viewer on the record types their pages query, Initiator on the process
  models they start, and Viewer on the site. Rules, interfaces and constants need no runtime grant.
  (`security.md`)
- **An unattended node must fill every required input** — Send E-Mail's `From` is the usual miss.
  (`process-models.md`)
- **No built-in function reads a document's contents**; only plug-ins do. Check once, then decide.
  (`supporting-objects.md`)

## Reference Map

Load the file for the work you are starting. Paths are relative to this skill.

| Work | Reference |
|---|---|
| Using the MCP tools: UUIDs, update semantics, non-obvious tool behaviour | `references/tools-mcp.md` |
| Planning a multi-object build, dependency order and scope | `references/change-planning.md` |
| Deleting or renaming anything; name collisions; when to ask vs proceed | `references/confirmation-patterns.md` |
| Creating or managing an application | `references/applications.md` |
| Designing the data model; entities, lookups, keys | `references/data-modeling.md` |
| Creating or changing record types, fields, views, actions, custom fields | `references/record-types.md`, `references/field-types.md` |
| Relationships between record types | `references/relationship-patterns.md` |
| Record list user filters | `references/record-type-user-filters.md` |
| Record events, event history, Process HQ | `references/record-events.md` |
| Writing any expression: functions, operators, type conversion | `references/function-reference.md`, `references/null-safety-patterns.md` |
| Guard order and evaluation traps | `references/short-circuit-patterns.md` |
| Lists, dates and times, `a!match` / `a!forEach` | `references/array-patterns.md`, `references/date-time-patterns.md`, `references/match-foreach-patterns.md` |
| Expression rules: when to extract, inputs, test cases | `references/expressions.md`, `references/expression-rules.md` |
| Decision tables and decision rules (the decision designer's objects, `rule!` calls) | `references/decisions.md` |
| Querying records: filters, sorting, relationships, aggregations, paging | `references/query-record-type-patterns.md` |
| Forms that save: inline writes vs starting a process | `references/write-records-patterns.md` |
| Choosing the interface type (dashboard, summary view, form) | `references/appian-workflow-patterns.md`, `references/record-summary-views.md` |
| Writing an interface | `references/interfaces.md`, `references/sail.md`, `references/component-reference.md` |
| Final check before saving an interface | `references/interface-generation-checklist.md` |
| Building an interface from a Figma design or reference | `references/figma/figma-to-sail.md` |
| A component's parameters and rules | `references/component-reference.md`; detail in `references/components/` and `references/layouts/`; existence in `registry/components-registry.json` |
| Dashboards, KPI cards, card lists, banners, tabs | `references/ui-patterns.md`, `references/patterns/` |
| Dropdowns from lookup tables | `references/dropdown-patterns.md` |
| Icon names | `references/rich-text-icon-aliases.md` |
| Process models: nodes, ACPs, start forms, gateways | `references/process-models.md` |
| Sites and pages | `references/sites.md` |
| Constants, groups, folders, documents | `references/supporting-objects.md` |
| Security: role maps, record-level security, groups | `references/security.md`, `references/security-patterns.md` |
| Save-time refusals and what saving validates | `references/validation-checkpoint.md` |
| Verifying a finished change | `references/change-review.md` |
| Testing forms, submits and roles on the site; the SAIL CLI | `references/site-testing.md` |
| Accessibility audits and fixes | `references/accessibility-audit.md`, `references/component-checks.md`, `references/accessibility-reference.md` |

## Dependency Order

Create objects in this order; later ones reference earlier ones:

1. Application (creates default groups and folders)
2. Groups
3. Folders
4. Constants
5. Record types (with fields)
6. Record type relationships (all record types must exist)
7. Expression rules
8. Interfaces (create placeholder summary views before interfaces that link to a record type)
9. Process models
10. Record type actions, views, filters
11. Sites
12. Web APIs
13. Documents

## Looking Up a Function or Component

Not in `references/function-reference.md` or `references/component-reference.md`? Check
`registry/components-registry.json` for components (an `exists: false` entry names the alternative), then
Appian's `functions.json`:

```bash
curl -sL https://docs.appian.com/suite/help/26.6/functions.json | jq -r '.["a!queryrecordtype"]'
```

The key is the lower-cased name; fetch `https://docs.appian.com<path>` for the page. `null` means not a
documented core function (a plug-in or an internal); `validateExpression` on a small call shows whether
this site has it. Details: `function-reference.md` "Looking Up a Function or Component Not Listed Here".
