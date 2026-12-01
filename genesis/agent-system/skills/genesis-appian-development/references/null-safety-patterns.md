# Null Safety Patterns for Expression Rules

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Table of Contents

- [Defaulting Direct References](#defaulting-direct-references)
- [Functions That Reject Null](#functions-that-reject-null)
- [Critical Patterns by Function](#critical-patterns-by-function)
- [Standard Null Safety Patterns](#standard-null-safety-patterns)
- [Null Safety for Computed Variables](#null-safety-for-computed-variables)
- [Email Validation Pattern](#email-validation-pattern)
- [Fallback Value Rules](#fallback-value-rules)
- [Quick Reference Table](#quick-reference-table)

This file documents null handling patterns specifically for expression rules. These patterns prevent runtime errors caused by null or empty values.

---

## Defaulting Direct References

### For Variables:
- ✅ `a!defaultValue(local!variable, "")`
- ✅ `a!defaultValue(local!variable, null)`
- ✅ `a!defaultValue(local!array, {})`
- ❌ `local!variable` (naked variable reference without null safety)

### For Record Fields (when used in interfaces):
- ✅ `a!defaultValue(ri!record['recordType!Example.fields.field'], "")`
- ✅ `a!defaultValue(ri!record['recordType!Example.fields.field'], null)`
- ✅ `a!defaultValue(ri!record['recordType!Example.relationships.rel'], {})`
- ❌ `ri!record['recordType!Example.fields.field']` (naked field reference)

---

## Functions That Reject Null

**Some functions fail even with `a!defaultValue()` and require `if()` checks BEFORE calling:**

### Null-Rejecting Functions:

| Function Category | Functions | Why They Fail |
|-------------------|-----------|---------------|
| **User/Group** | `user(userId, property)`, `group(groupId, property)` | Cannot accept null ID |
| **Formatting** | `text(value, format)` | Cannot format null dates/numbers |
| **String manipulation** | `left()`, `right()`, `find()` | Fail on null text input |
| **Logical** | `not()` | Cannot accept null value |

### Required Pattern:

```sail
/* ✅ CORRECT - Check for null BEFORE calling function */
if(
  a!isNotNullOrEmpty(a!defaultValue(fieldValue, null)),
  functionThatRejectsNull(fieldValue, otherParams),
  fallbackValue
)

/* ❌ WRONG - a!defaultValue() wrapper doesn't prevent the error */
functionThatRejectsNull(a!defaultValue(fieldValue, null), otherParams)
```

**Rule**: When a function operates ON a value (transforms/formats it), check for null BEFORE calling. The `a!defaultValue()` wrapper alone is insufficient.

---

## Critical Patterns by Function

### 1. user() Function

**The user() function CANNOT accept null as the first parameter. Check for null BEFORE calling:**

```sail
/* ✅ CORRECT - Check for null BEFORE calling user() */
if(
  a!isNotNullOrEmpty(a!defaultValue(userIdField, null)),
  trim(
    user(userIdField, "firstName") & " " & user(userIdField, "lastName")
  ),
  "N/A"
)

/* ❌ WRONG - Checking null INSIDE user() call - user() will fail if passed null */
trim(
  user(a!defaultValue(userIdField, null), "firstName") & " " &
  user(a!defaultValue(userIdField, null), "lastName")
)
```

**Note on User Display Names:**
- Use `user(userId, "firstName") & " " & user(userId, "lastName")` instead of `displayName`
- The `displayName` field is actually a nickname and is not always populated
- Wrap in `trim()` to clean up any extra whitespace
- Use "N/A" as the fallback for a null/empty user, as for any other empty display value

### 2. not() Function

**The `not()` function cannot accept null. When using `not()` with variables or rule inputs that might be null, use `a!defaultValue()` to provide a fallback:**

```sail
/* ❌ WRONG - Direct use of not() with potentially null value */
readOnly: not(ri!isEditable)  /* Fails if ri!isEditable is null */
disabled: not(local!allowEdits)  /* Fails if local!allowEdits is null */

/* ✅ CORRECT - Use a!defaultValue() to provide fallback */
readOnly: not(a!defaultValue(ri!isEditable, false()))  /* Returns true if null */
disabled: not(a!defaultValue(local!allowEdits, false()))  /* Returns true if null */

/* ✅ ALTERNATIVE - Use if() to check for null first */
readOnly: if(
  a!isNullOrEmpty(ri!isEditable),
  true(),  /* Default to read-only if null */
  not(ri!isEditable)
)
```

The same applies to `showWhen: not(local!isHidden)` → `not(a!defaultValue(local!isHidden, false()))`.

**Best Practice**: Always wrap rule inputs and variables in `a!defaultValue()` before passing to `not()`. Choose the default value (`true()` or `false()`) based on the desired behavior when the value is null.

### Comparing a Blank Boolean with `= false`

A Yes/No question that has not been answered yet holds null, not `false`. For example, a radio button bound to `local!useStandard: null`. That null is untyped, so comparing it with `= false` or `= true` in a `showWhen` or `if()` crashes the form while the question is still unanswered (see "Comparing a Null" below). Default it first, choosing the value that matches what the form should do before the user answers:

```sail
/* ❌ WRONG - crashes until the user picks Yes or No */
showWhen: local!useStandard = false

/* ✅ CORRECT - hidden until the user answers "No" */
showWhen: not(a!defaultValue(local!useStandard, true))
```

Saving the interface does not always catch this, so check every Boolean that drives `showWhen` or `if()` for a blank state.

### 3. text() Function with Date/DateTime Values

**The text() function CANNOT accept null values. Always check for null before calling text():**

```sail
/* ❌ WRONG - Passing null to text() causes errors */
text(a!defaultValue(local!dateField, null), "MMM d, yyyy")

/* ✅ CORRECT - Check for null BEFORE calling text() */
if(
  a!isNullOrEmpty(a!defaultValue(local!dateField, null)),
  "N/A",
  text(local!dateField, "MMM d, yyyy")
)

/* ✅ CORRECT - Alternative pattern with defaultValue as fallback string */
if(
  a!isNullOrEmpty(a!defaultValue(local!dueDate, null)),
  "No due date",
  text(local!dueDate, "MM/DD/YYYY")
)
```

**Rule**: When formatting dates with text(), ALWAYS wrap in a null check that returns a fallback string (`"N/A"`, or a message such as "No due date"), NOT null.

### 4. String Manipulation Functions

`left()`, `right()` and `find()` raise "A null parameter has been passed" when their text argument is null. `upper()` and `lower()` do not: they return null.

```sail
/* ❌ WRONG - fails if local!code is null */
left(local!code, 3)

/* ✅ CORRECT - Check for null first */
if(
  a!isNotNullOrEmpty(local!code),
  left(local!code, 3),
  ""
)

/* ✅ ALTERNATIVE - Use a!defaultValue() for simple cases */
left(a!defaultValue(local!code, ""), 3)

/* ✅ No guard needed - upper(null) returns null */
upper(local!status)
```

---

## Standard Null Safety Patterns

### Display Patterns (Read-Only)

Guard the value and show `"N/A"` when it is empty; the pattern for each data type is in the Quick Reference Table at the end of this file.

### Concatenation Patterns

#### Choosing Between & and concat()

**Use `&` operator** (simpler, more readable):
- When joining a few values with literals or spaces
- When readability matters (most common cases)
- Examples: `"Dear " & pv!name & ","` or `field1 & " " & field2`

**Use `concat()` function** (handles arrays):
- When concatenating arrays of text
- When joining many dynamic values without separators
- Example: `concat({"a","b","c"}, {"d","e","f"})` returns `"abcdef"`

Both treat a null as empty text, so neither errors nor returns null: `null & " " & "Doe"` and `concat(null, " ", "Doe")` both return `" Doe"`. No `a!defaultValue()` wrapper is needed. Wrap the result in `trim()` when a missing part would leave a stray space:

```sail
/* ✅ Using & operator (simpler for few values) */
trim(field1 & " " & field2)

/* ✅ Using concat() function (better for arrays) */
trim(concat(field1, " ", field2))

/* Concat with formatting */
"PREFIX-" & if(a!isNotNullOrEmpty(field), field, "N/A")
```

### Array Operations

```sail
/* Protect array references */
length(a!defaultValue(local!items, {}))

/* Array property access - guard first; and() stops at the first false */
and(
  a!isNotNullOrEmpty(local!items),
  contains(local!items.type, "Contract")
)
```

### Comparing a Null: `=`, `<`, `>`, `<=`, `>=`

**An untyped null cannot be compared with a number, a date, a Boolean or a user.** `null = 1` and `null > 0`
are not false. Both raise "Cannot compare incompatible operands of type Null and type Number (Integer)".
So does any value that turns out to be an untyped null, such as `index(…, null)`'s default when the key
or position is not there, or a local initialised to `null`. A null that carries its type, such as
`tointeger(null)` or an empty Integer rule input, compares without raising. Give the untyped case a
default of the right type before comparing:

```sail
index(local!row, "score", 0) > 0
a!defaultValue(local!match.count, 0) >= ri!threshold
```

Don't index an empty list with `[1]` either: `local!items[1]` on `{}` raises, while
`index(local!items, 1, null)` answers the default.

---

## Null Safety for Computed Variables

**Dot-property access on an empty list raises "Invalid index: Cannot index property ...", so guard computed lists before reading a property from them.** On a null, property access returns null without error. Computed variables are often empty: an `a!forEach` over no selected ids, or a filter that matched nothing.

`and()`, `or()` and `if()` short-circuit, so a guard written first protects the property access after it. See [short-circuit-patterns.md](short-circuit-patterns.md) for the traps that remain: the guard in the wrong place, a list of Booleans used as one, a list of nulls.

### Pattern for Null-Safe Property Access on Computed Variables

```sail
/* ✅ and() stops at false, so .propertyName is never read when the list is empty */
and(
  a!isNotNullOrEmpty(local!variable),
  contains(local!variable.propertyName, "expectedValue")
)

/* ❌ WRONG - the property access runs before the guard */
and(
  contains(local!variable.propertyName, "expectedValue"),
  a!isNotNullOrEmpty(local!variable)
)
```

### Common Scenarios

**1. Computed variables from selections:**

```sail
local!selectedItemIds: {},
local!selectedItems: a!forEach(
  items: local!selectedItemIds,
  expression: index(local!allItems, wherecontains(fv!item, local!allItems.id), null)
),

/* ✅ Accessing properties */
showWhen: and(
  a!isNotNullOrEmpty(local!selectedItems),
  length(intersection(local!selectedItems.type, {"Contract"})) > 0
)
```

**2. Filtered or derived arrays:** an `a!forEach` that returns `null` for rejected items produces a list of nulls, which passes `a!isNotNullOrEmpty` and still errors on property access. Remove the nulls with `reject(fn!isnull, …)` when you build it — see short-circuit-patterns.md "Trap 3: A list of nulls passes the emptiness guard".

---

## Email Validation Pattern

Appian has no built-in regex function (`regexmatch()` exists only where the Regular Expression Functions plug-in is installed), so use this pattern for robust email validation:

```sail
/* Returns true if valid, false if invalid */
a!localVariables(
  local!trimmed: trim(ri!email),
  if(
    or(
      a!isNullOrEmpty(local!trimmed),
      len(local!trimmed) > 255,
      length(split(local!trimmed, " ")) > 1,
      count(split(local!trimmed, "@")) <> 2
    ),
    false(),
    a!localVariables(
      local!localPart: split(local!trimmed, "@")[1],
      local!domainPart: split(local!trimmed, "@")[2],
      if(
        or(
          length(split(local!domainPart, ".")) < 2,
          contains(split(local!localPart, "."), ""),
          contains(split(local!domainPart, "."), ""),
          not(isnull(stripwith(lower(local!domainPart), "abcdefghijklmnopqrstuvwxyz1234567890-."))),
          not(isnull(stripwith(lower(local!localPart), "abcdefghijklmnopqrstuvwxyz1234567890-._+'&%")))
        ),
        false(),
        true()
      )
    )
  )
)
```

**What it validates:**
- Not null, max 255 chars, no spaces, exactly one `@`
- Domain has at least one `.`, no empty segments (catches `..` or leading/trailing dots)
- Valid characters only (alphanumeric + allowed special chars)

**Usage:** save it as a Boolean expression rule (`PREFIX_IsValidEmail`, input `email`). A validation rule built on it returns the skill's validation shape:
```sail
a!localVariables(
  local!isValid: rule!PREFIX_IsValidEmail(email: ri!email),
  a!map(
    isValid: local!isValid,
    errors: if(local!isValid, {}, {"Enter a valid email address"})
  )
)
```

**For other format validations (phone, SSN, zip code, etc.):**
- Use this email pattern as a reference example
- Replace `regexmatch()` thinking with SAIL string functions: `split()`, `stripwith()`, `contains()`, `find()`, `len()`, `count()`
- Break format rules into checkable conditions (length, character sets, required segments)

---

## Fallback Value Rules

| **Context** | **Fallback** | **Reason** |
|------------|-------------|-----------|
| Display text, including users | `"N/A"` | One placeholder for every empty display value |
| Boolean logic (not, showWhen) | `false()` | Safe default for boolean context |
| Array operations | `{}` | Empty array prevents crashes |

---

## Quick Reference Table

| **Scenario** | **Protected Pattern** | **Fallback** |
|-------------|----------------------|-------------|
| **Display - Integer, Decimal, Text** | `if(a!isNotNullOrEmpty(field), field, "N/A")` | "N/A" |
| **Display - Date** | `if(a!isNotNullOrEmpty(field), text(todate(field), "MMM d, yyyy"), "N/A")` | "N/A" |
| **Display - DateTime** | `if(a!isNotNullOrEmpty(field), text(field, "MMM d, yyyy h:mm a"), "N/A")` | "N/A" |
| **Display - Time** | `if(a!isNotNullOrEmpty(field), text(field, "h:mm a"), "N/A")` | "N/A" |
| **user() function** | `if(a!isNotNullOrEmpty(userId), trim(user(userId, "firstName") & " " & user(userId, "lastName")), "N/A")` | "N/A" |
| **Concat - with field** | `"PREFIX-" & if(a!isNotNullOrEmpty(field), field, "N/A")` | "N/A" |
| **Concat - without formatting** | `trim(field1 & " " & field2)` (`&` treats null as "") | "" |
| **not() function** | `not(a!defaultValue(var, false()))` | false() |
| **Array length** | `length(a!defaultValue(array, {}))` | {} |
| **Property access** | `and(a!isNotNullOrEmpty(list), contains(list.field, value))` - guard first (see short-circuit-patterns.md) | false |
