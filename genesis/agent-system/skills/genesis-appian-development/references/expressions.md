# Expressions and Expression Rule Design

How to write SAIL expressions (operators, types, references) and how to design expression rules: when
to extract one, naming, inputs, outputs, testing and breaking changes. This file is the home for
expression-rule design; `expression-rules.md` covers the create call and test cases.

Examples use the short quoted form `'recordType!Case.fields.status'` for readability. An expression you
save uses the UUID-qualified form — see [Record Type References](#record-type-references--uuid-qualified-format).

## Table of Contents

- [Writing Expressions](#writing-expressions)
- [Type System](#type-system)
- [Object Reference Patterns](#object-reference-patterns)
- [Expression Rule Design](#expression-rule-design)
  - [Inline Expression or Rule](#inline-expression-or-rule)
  - [Naming](#naming)
  - [Gathering Requirements](#gathering-requirements)
  - [Before Writing Custom Logic](#before-writing-custom-logic)
  - [Inputs](#inputs)
  - [Outputs and Descriptions](#outputs-and-descriptions)
  - [Create and Update Workflow](#create-and-update-workflow)
  - [Testing](#testing)
  - [Changing a Rule: Breaking Changes](#changing-a-rule-breaking-changes)
- [Common Patterns](#common-patterns)
- [Pitfalls](#pitfalls)

---

## Writing Expressions

Within expressions (`a!localVariables()`, interface component properties, process model script tasks),
assignments use colon syntax: `local!name: value` or `paramName: value`. Expressions are strongly typed
and use function-call syntax: `functionName(param1, param2)`. Comments are `/* comment */`; there is no
line-comment syntax.

### Operators

- Arithmetic: `+`, `-`, `*`, `/` (division returns Decimal)
- Comparison: `=`, `<>`, `<`, `>`, `<=`, `>=`
- String concatenation: `&` (converts non-text operands to text)
- Logical: `and()`, `or()`, `not()` — functions, not operators
- Negation: `-` (unary minus)
- List construction: `{item1, item2, item3}`; indexing `myList[1]` (1-based)
- Field access: `record['recordType!Case.fields.title']`

### Null Handling

A bare (untyped) null cannot take part in arithmetic or comparison: `null + 1` raises "Cannot add
incompatible operands of type Null and type Number (Integer)". A typed null — `tointeger(null)`, or an
empty Integer rule input or record field — propagates instead: `tointeger(null) + 1` returns null, not
`1`. Default the value first (`a!defaultValue(x, 0) + 1`) when you want a number.

- `a!isNullOrEmpty(value)` tests for null, empty text or an empty list; `a!isNotNullOrEmpty(value)` is
  the inverse.
- `a!defaultValue(value, default)` returns the fallback when the value is null or empty text.

More in `null-safety-patterns.md`.

---

## Type System

Appian is strongly typed. The platform auto-casts between compatible types where it can (Integer to
Decimal in comparisons); otherwise cast explicitly.

**Primitive types:** `Text`, `Number (Integer)`, `Number (Decimal)`, `Boolean`, `Date`, `Time`,
`Date and Time`, `User`, `Group`, `Document`, `Folder`

### Casting Functions

- `tointeger(value)` — rounds a Decimal to the nearest integer: `tointeger(2.7)` is `3`; use `floor()` to
  truncate
- `todecimal`, `tostring`, `toboolean`, `todate`, `todatetime`, `totime`
- `touser(value)` — from username text; `togroup(value)` — to Group
- `cast(typeNumber, value)` — general cast by type number or `'type!{namespace}typeName'`
- `typeof(value)` — type number of a value; `typename(typeNumber)` — its name

Some casts lose information (Decimal 123.45 → Integer 123). Comparison operators normalize types:
Integer vs. Decimal promotes to Decimal; any type vs. Text promotes to Text.

### Record Types as Types

Record types are first-class types. Construct a record with field syntax:

```
'recordType!Employee'(
  'recordType!Employee.fields.firstName': "Jane",
  'recordType!Employee.fields.lastName': "Doe"
)
```

Cast between records and maps: `cast(typeof(a!map()), myRecord)` or `cast('recordType!Employee', myMap)`.

---

## Object Reference Patterns

| Prefix | What It References | Example |
|---|---|---|
| `recordType!` | Record type and its fields/relationships | `'recordType!Case.fields.statusId'` |
| `cons!` | Application constant | `cons!CM_STATUS_OPEN_ID` |
| `rule!` | Expression rule or decision (a decision is called like a rule, with its inputs as parameters; there is no `dp!` prefix) | `rule!CM_GetFullName(firstName: "Jane", lastName: "Doe")`, `rule!CM_DetermineRisk(score: 80)` |
| `ri!` | Rule input of the current expression rule or interface | `ri!caseRecord` |
| `pv!` | Process variable (process model context) | `pv!isUpdate` |
| `rv!` | Record variable (record action/view context) | `rv!record` |
| `fv!` | Function variable (`a!forEach`, grids, `a!match`) | `fv!item` |
| `fn!` | System function (rarely needed — most functions are called directly) | `fn!if(true, "yes", "no")` |
| `a!` | Appian function (components, utilities) | `a!localVariables()`, `a!forEach()` |

Each context has its own prefixes: `ri!` in rules and interfaces, `pv!` in process models, `rv!` in
record views and actions. An `ri!` name must exactly match the input defined on the rule or interface.

### Record Type References — UUID-Qualified Format

Every expression you save — interface expressions, process model expressions (script task outputs, XOR
conditions, start forms), record view interfaces, record action context and visibility expressions,
and expression rule bodies — must reference record types in the UUID-qualified form. The parser cannot
resolve plain names; it needs the UUID in curly braces before each name.

**Format**: `'recordType!{recordTypeUuid}Display Name.fields.{fieldUuid}fieldName'`

The whole reference is wrapped in single quotes, so that the parser treats it (spaces and special
characters included) as one token.

```
'recordType!{7819d7d4-b730-442b-b27a-0408f61b29c3}Case.fields.{18248306-71fa-406f-be57-718e1ed5c6a2}statusId'

/* A relationship, then a field on the related type */
'recordType!{7819d7d4-b730-442b-b27a-0408f61b29c3}Case.relationships.{rel-uuid}customer.fields.{field-uuid}name'

/* In a SAIL expression */
local!record['recordType!{7819d7d4-b730-442b-b27a-0408f61b29c3}Case.fields.{18248306-71fa-406f-be57-718e1ed5c6a2}statusId']
```

Take the record type UUID from the create or get response, and field UUIDs from the fields list or the
create response. The short form `'recordType!Case.fields.statusId'` in this skill's examples stands
for the UUID-qualified reference; substitute it when you write a real expression.

### Field Access

```
rv!record['recordType!Case.fields.statusId']
rv!record['recordType!Case.fields.assignedTo']

/* A related (many-to-one) field: one path through the relationship */
rv!record['recordType!Case.relationships.customer.fields.name']
```

In record action security expressions and record views, `rv!record` is the current record; in process
models `pv!caseRecord`, `pv!isUpdate`, `pv!cancel`; in rules and interfaces `ri!caseRecord`,
`ri!searchText`.

---

## Expression Rule Design

### Inline Expression or Rule

- **Keep inline** simple, one-off logic: XOR conditions, script task assignments, visibility
  conditions, a field access (`rv!record['recordType!Case.fields.statusId']`), a one-off conditional
  (`if(ri!isUpdate, "Updated", "Created")`).
- **Create a rule** when the logic is reused across objects (2+ places), is complex enough to deserve a
  descriptive name, is business logic that may change, or needs independent testing. Typical rules
  encapsulate a calculation, transformation, validation or query.
- **Compose small rules** instead of duplicating logic: `CM_FormatUserDisplay` calls
  `rule!CM_GetFullName(...)` rather than repeating the concatenation.
- Rules are callable from interfaces, other rules, process model script tasks and XOR conditions, with
  `rule!` and named inputs. Rule A calling rule B calling rule A is a runtime error.

### Naming

`PREFIX_PascalCase`, with the application prefix (`CM_`), naming what the rule returns or does:
`CM_GetFullName`, `CM_IsEligibleForEscalation` (Boolean), `CM_FormatCaseReference`,
`CM_CalculateRiskScore`, `CM_GetOpenCaseCount`. Names are unique across the whole environment, so an
unprefixed rule collides with other applications'.

### Gathering Requirements

Clarify **behavior** that the request leaves open; apply **conventions** without asking.

- **Ask when missing:** the inputs (names, types, required or optional), the output (type, format),
  the business rules, edge cases (null, empty, invalid data), and depth (a basic check or
  production-grade validation). For a query: which fields, which filters, the sort.
- **Apply silently:** the prefix and PascalCase name, camelCase inputs, null safety, `a!defaultValue()`
  for optional inputs, trimming text before validating, the batch sizes in
  `query-record-type-patterns.md`, `id` + `label` for related lookups, and a validation rule's return
  shape ([Validation Rules](#validation-rules)).

Standard patterns are applied after the requirements are known, not instead of them.

### Before Writing Custom Logic

Check for a built-in function first — distance, hashing/encryption, working-day arithmetic, JSON/XML
conversion, string parsing, math. Search the keys of Appian's `functions.json`:

```bash
VERSION="26.6"   # the configured version
if [ ! -f /tmp/appian-functions-$VERSION.json ]; then
  curl -s "https://docs.appian.com/suite/help/$VERSION/functions.json" \
    > /tmp/appian-functions-$VERSION.json
fi
jq -r 'keys[] | select(test("distance|encrypt|workday"; "i"))' \
  /tmp/appian-functions-$VERSION.json
```

To fetch a match's page, see `function-reference.md` "Looking Up a Function or Component Not Listed
Here". Example: distance between coordinates is one line,
`a!distanceBetween(startLatitude: ..., startLongitude: ..., endLatitude: ..., endLongitude: ...) / 1609.344`
(the result is in metres; divide for miles), against ~40 lines of a hand-written Haversine formula.

### Inputs

- **camelCase** names: `firstName`, `caseRecord`, `includeArchived`. Each becomes an `ri!` reference.
- **Booleans** read as a question: `isUpdate`, `includeArchived`, `shouldNotify`.
- **Record inputs** to a rule are named for the entity with a `Record` suffix (`caseRecord`,
  `customerRecord`); their type is the record type's `typeReference` (see `expression-rules.md`).
- **Lists** are plural: `cases`, `usernames`, `priorityIds`.
- **Order:** required inputs first, optional ones last, the most used first within each group.
- **Optional inputs carry their default in the body**, which keeps adding one non-breaking:

```
/* CM_GetFullName — firstName, lastName (required); includeMiddle (Boolean), middleName (optional) */
if(
  a!defaultValue(ri!includeMiddle, false),
  ri!firstName & " " & a!defaultValue(ri!middleName, "") & " " & ri!lastName,
  ri!firstName & " " & ri!lastName
)
```

### Outputs and Descriptions

- **Return one type**, and say which: `Number (Integer)` between 0 and 100; a record
  (`'recordType!Customer'('recordType!Customer.fields.name': ri!name, ...)`); a list.
- **Say when the rule can return null**, and avoid it with `a!defaultValue()` where you can. For an
  empty list result, return a typed empty list (`tointeger({})`), not `{}` — an untyped `{}` breaks
  `wherecontains` and `union` (see `array-patterns.md`).
- **The description states what the rule returns**, including its constraints: "Returns the risk score
  (0-100) from the credit score. Returns 0 if creditScore is null or negative." Not "Gets the score".
- **Comment non-obvious business logic** in the body
  (`/* Scores above 80 get a 20% bonus, capped at 100 */`), and hold intermediate values in
  `a!localVariables` so each can be read and tested on its own.

### Create and Update Workflow

`createExpressionRule` and `updateExpressionRule` validate the body and refuse on error, so validating
first is optional. To check a body before saving, call `validateExpression` with the rule's inputs
declared as `bindings` — `bindings: [{name: "caseId", domain: "ri", type: "Number (Integer)"}]` — so
`ri!` references validate and a misspelled one is reported. There is no need to swap `ri!` for
`local!`. Common errors: syntax, unknown `ri!` names, type mismatches. See `validation-checkpoint.md`.

### Testing

- **Unit:** `testRule` with sample inputs; cover the happy path, null inputs, empty lists, boundary
  values (0, negatives, very large), and invalid data if the rule validates.
- **Saved test cases:** `createExpressionRuleTestCase` for rules with non-trivial logic (see
  `expression-rules.md` "Test Cases").
- **In context:** a test interface calling the rule with real record data, checked with
  `testInterface`.

```
CM_GetFullName
✓ firstName="Jane", lastName="Doe" → "Jane Doe"
✓ firstName="",     lastName="Doe" → " Doe" (or an error if validation is added)
✓ firstName=null,   lastName="Doe" → " Doe" (`&` treats null as empty text; "Doe" if trimmed)
✓ firstName="Jane", lastName=null  → "Jane " (or "Jane" if trimmed)
```

### Changing a Rule: Breaking Changes

**Update the rule in place** to fix a bug, improve performance without changing behavior, clarify
names, or add a new **optional** input with a default — existing callers keep working.

**A change is breaking** when it removes an input, changes a required input, changes the return type,
or changes the behavior callers rely on. Then:

1. Prefer making the change non-breaking (a new optional input, defaulted in the body).
2. Otherwise create a new rule — `CM_GetFullName_v2`, or a descriptive name
   (`CM_GetFullNameWithMiddle`) when both should coexist. Migrate callers, note the deprecation in the
   old rule's description ("[v2 - 2025-01-15] Added optional includeMiddle"), and delete the old rule
   once nothing calls it.

**Confirm before destructive changes** (all in `confirmation-patterns.md`):
- **Delete:** Universal Workflow 1. Callers can be other rules, interfaces and process models (script
  tasks, XOR conditions); all of them fail once the rule is deleted.
- **Name collision:** Universal Workflow 2 — list the existing rules, check for an exact match and for
  similar names.
- **Input removal:** the [Expression Rule Breaking Changes Special Case](confirmation-patterns.md#expression-rule-breaking-changes-special-case);
  offer to make the input optional, to create a `_v2` rule, or to cancel.

---

## Common Patterns

### Security, Script Task and XOR Expressions

```
/* Record action visibility: role + status (see security.md "Security Expression Functions") */
and(
  a!isUserMemberOfGroup(loggedInUser(), cons!CM_CASE_MANAGER_GROUP),
  contains(
    {cons!CM_STATUS_OPEN_ID, cons!CM_STATUS_IN_PROGRESS_ID},
    rv!record['recordType!Case.fields.statusId']
  )
)

/* Script task output */
if(pv!isUpdate, "Updated", "Created")
pv!caseRecord['recordType!Case.fields.assignedTo']

/* XOR conditions: Booleans; the first true one picks the path */
pv!isUpdate = true
pv!caseRecord['recordType!Case.fields.priorityId'] = cons!CM_PRIORITY_HIGH_ID
```

Reference groups through Group constants: a group name string where a Group is expected returns
`false` for everyone (see security-patterns.md "Group Constants").

### Local Variables

```
a!localVariables(
  local!fullName: ri!firstName & " " & ri!lastName,
  local!isValid: and(a!isNotNullOrEmpty(ri!firstName), a!isNotNullOrEmpty(ri!lastName)),
  if(local!isValid, local!fullName, "N/A")
)
```

**A save cannot be held in a local variable.** In an interface, `local!submit: { a!save(...),
a!writeRecords(...) }` renders, and then the first click fails with "A value of type "Reaction Tree"
was stored in the variable … but values of this type cannot be stored in SAIL context variables". To
reuse a list of saves, write it where it is used (in the `saveInto` or `onSuccess` itself), or return it
from an expression rule called there.

### Lists

`a!forEach()` exposes `fv!item`, `fv!index` (1-based), `fv!isFirst`, `fv!isLast` and `fv!itemCount`.

```
/* Extract one field from each record */
a!forEach(items: ri!cases, expression: fv!item['recordType!Case.fields.title'])

/* Filter: where() returns POSITIONS, so index the list with them.
   where()'s optional second argument is what it returns when nothing is true, not the list to filter */
index(
  ri!cases,
  where(
    a!forEach(
      items: ri!cases,
      expression: fv!item['recordType!Case.fields.statusId'] = cons!CM_STATUS_OPEN_ID
    )
  ),
  {}
)

/* A list constructor already flattens list arguments: {ri!list1, ri!list2} is one list.
   An a!forEach returning a list per item gives a list of lists; flatten it with a!flatten()
   (bare flatten() is unavailable) */
a!flatten(a!forEach(items: ri!orders, expression: fv!item.lineIds))

/* Remove duplicates */
union(ri!listWithDuplicates, ri!listWithDuplicates)

/* Join text; don't concatenate in a loop */
joinarray(ri!names, ", ")
```

Records and maps convert with `cast(typeof(a!map()), ri!caseRecord)` and
`cast('recordType!Case', ri!caseMap)`.

### Queries

See `query-record-type-patterns.md` — fields, filters, `applyWhen`, relationships, paging, sorting,
aggregations and `fetchTotalCount`.

<a name="validation-rules"></a>
### Validation Rules

A validation rule returns `a!map(isValid: <Boolean>, errors: {<Text>...})`. Each check adds a message or
null to one list:

```
a!localVariables(
  local!errors: reject(
    fn!isnull,
    {
      if(a!isNullOrEmpty(ri!firstName), "First name is required", null),
      if(a!isNullOrEmpty(ri!email), "Email is required", null),
      if(rule!CM_IsValidEmail(email: ri!email), null, "Invalid email format"),
      if(or(ri!score < 0, ri!score > 100), "Score must be between 0 and 100", null),
      if(ri!endDate > ri!startDate, null, "End date must be after start date")
    }
  ),
  a!map(isValid: a!isNullOrEmpty(local!errors), errors: local!errors)
)
```

For email, build `CM_IsValidEmail` from the text-function pattern in
[null-safety-patterns.md](null-safety-patterns.md#email-validation-pattern) (`split()`, `stripwith()`,
`len()`, `contains()`). Appian has no regex functions built in: `regexmatch()`, `regex()` and the other
regex functions exist only where the Regular Expression Functions plug-in is installed. If a function in
these patterns doesn't work (e.g., a validation error), tell the user and ask for guidance rather than
improvising a replacement.

### Calculated Values

```
/* Days between two Date and Time values: subtracting gives an Interval (Day to Second),
   tointeger() turns it into whole days. There is no daysbetween() */
a!defaultValue(
  tointeger(
    ri!caseRecord['recordType!Case.fields.closedAt'] - ri!caseRecord['recordType!Case.fields.createdAt']
  ),
  0
)

/* Count and sum related records */
count(ri!projectRecord['recordType!Project.relationships.tasks'])
sum(
  a!forEach(
    items: ri!projectRecord['recordType!Project.relationships.expenses'],
    expression: fv!item['recordType!Expense.fields.amount']
  )
)

/* Thresholds: a!match with whenTrue, not nested if() */
a!match(
  value: ri!caseRecord['recordType!Case.fields.riskScore'],
  whenTrue: fv!value >= 80, then: "HIGH",
  whenTrue: fv!value >= 50, then: "MEDIUM",
  default: "LOW"
)

/* Stamp/tag colour from the status label: semantic names or hex, not "BLUE"/"GREEN" */
a!match(
  value: rv!record['recordType!Case.relationships.status.fields.label'],
  equals: "Open", then: "ACCENT",
  equals: "In Progress", then: "WARN",
  equals: "Closed", then: "POSITIVE",
  default: "SECONDARY"
)
```

### Defensive Patterns

```
/* Fallback for a missing value */
a!defaultValue(ri!caseRecord['recordType!Case.fields.assignedTo'], "N/A")

/* First non-empty value */
a!defaultValue(ri!customName, a!defaultValue(ri!defaultName, "Unnamed"))

/* Division by zero */
if(
  or(a!isNullOrEmpty(ri!totalCount), ri!totalCount = 0),
  0,
  ri!successCount / ri!totalCount * 100
)

/* A position that may not exist: index() with a default */
index(ri!items, ri!selectedIndex, null)

/* Cast only a number */
if(isnumber(ri!inputValue), tointeger(ri!inputValue), null)
```

---

## Pitfalls

### References

- **Plain-text record type names** — `recordType!Board Committee Submission.fields.status` fails: the
  parser cannot resolve names (with spaces or without) without UUIDs. Use
  `'recordType!{uuid}Name.fields.{fieldUuid}fieldName'`, with single quotes around the whole reference.
- **Missing `ri!`** — `firstName` instead of `ri!firstName` is an undefined variable.
- **Mismatched `ri!` names** — define `firstName`, reference `ri!fistName` → error. Renaming an input
  without updating the body breaks the same way.
- **Wrong prefix for the context** — `ri!` in a process model should be `pv!`.

### Nulls

- **`=` against null** — `null = null` is `true`, but comparing a typed value with a bare null raises:
  `tointeger(null) = null` fails with "Cannot compare incompatible operands of type Number (Integer) and
  type Null", so `ri!value = null` breaks for a typed input. Use `a!isNullOrEmpty(ri!value)`, which also
  catches empty text and empty lists.
- **Null in arithmetic** — an untyped `null + 1` raises; a typed null (`tointeger(null) + 1`) returns
  `null`, not `1`. Guard with `a!defaultValue()` or `a!isNullOrEmpty()` first.
- **`a!forEach()` over null does not fail** — `a!forEach(items: null, ...)` evaluates zero times and
  returns `{}`. Guard what you do with the result: property access on an empty list errors (see
  [short-circuit-patterns.md](short-circuit-patterns.md)).
- **Index out of bounds** — `{}[1]` fails with "Invalid index (1) for list: valid range is empty";
  `index({}, 1, null)` returns the default.
- **`sum()` over null** — `sum({})` is `0` (a Decimal `0.0`), but `sum(null)` raises "A null parameter has
  been passed". Default first: `sum(a!defaultValue(ri!values, {}))`.

### Types

- **`/` always returns Decimal** — `10 / 2` is `5.0`, not `5`. Use `tointeger()` if needed.
- **`+` is not concatenation** — `5 + " items"` raises no error; it returns a null Decimal, so the label
  silently comes out blank. Use `&`: `ri!count & " items"`.
- **Decimal vs. Text** promotes to Text: `1.5 = "1.5"` is `true`. Cast explicitly.
- **Typed variables** — assigning Text to an Integer process variable or rule input is an error.

### Lists

- **1-based** — `myList[0]` raises "Invalid index (0) for list".
- **`a!forEach()` returns a list**, even for one item: `{value}`, not `value`. Use
  `index(result, 1, null)`.
- **Nested lists** — `a!forEach(items: {1, 2}, expression: {fv!item, fv!item})` is `{{1, 1}, {2, 2}}`;
  `a!flatten()` gives `{1, 1, 2, 2}`.
- **`length()`, `count()`, `len()`** — `length()` and `count()` count items (`length({1, 2, 3})` is `3`);
  `len()` is text length, per item (`len({1, 2, 3})` is `{1, 1, 1}`). On null, `count(null)` is `1` while
  `length(null)` raises "A null parameter has been passed". Default a possibly-null list to `{}` before
  counting it.

### Logic and Performance

- **The guard after the risky argument** — `and()` stops at the first `false`, `or()` at the first
  `true`, so a guard protects only the arguments after it (see
  [short-circuit-patterns.md](short-circuit-patterns.md)):
  ```
  /* ❌ .type is read before the guard - errors on an empty list */
  and(local!items.type = "Contract", a!isNotNullOrEmpty(local!items))

  /* ✅ guard first - and() stops at false, so .type is never read */
  and(a!isNotNullOrEmpty(local!items), contains(local!items.type, "Contract"))
  ```
- **Deeply nested `if()`** — use `a!match()` (`equals:` for values, `whenTrue:` for conditions):
  ```
  /* Avoid */
  if(x = 1, "one", if(x = 2, "two", "other"))

  /* Better */
  a!match(value: x, equals: 1, then: "one", equals: 2, then: "two", default: "other")
  ```
- **Querying inside a loop or twice** — never call `a!queryRecordType()` inside `a!forEach()` (one
  query per item); query once with `operator: "in"`. Hold a query in a `local!` and read `.data` and
  `.totalCount` from it (`.totalCount` needs `fetchTotalCount: true`) rather than querying again, and
  derive subsets (open vs closed) from one result with `where()`. See `query-record-type-patterns.md`.
- **Nested `a!forEach()`** multiplies the work (O(n²)); build the list once and `a!flatten()` it.
