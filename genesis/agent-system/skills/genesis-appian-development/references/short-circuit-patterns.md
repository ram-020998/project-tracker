# Short-Circuit Evaluation Patterns

This file documents how `and()`, `or()`, `if()` and `a!match()` decide which arguments to evaluate, and the traps that still crash a guarded expression: a guard in the wrong place, a list where a single Boolean was expected, and a guard that a list of nulls passes.

---

## What Short-Circuits

| Function | Short-circuits? | What is evaluated |
|----------|----------------|-------------------|
| `and()` | ✅ Yes | Arguments left to right, one at a time; stops at the first `false` |
| `or()` | ✅ Yes | Arguments left to right, one at a time; stops at the first `true` |
| `if()` | ✅ Yes | The condition, then only the branch it takes |
| `a!match()` | ✅ Yes | Only the `then:` of the branch that matches |

```sail
and(false, error("boom"))   /* false - error() is never evaluated */
and(true, error("boom"))    /* raises "boom" */
or(true, error("boom"))     /* true */
if(true, 1, error("boom"))  /* 1 */
```

So a guard written first protects everything after it. Both of these are safe on an empty list:

```sail
/* ✅ and() stops at false, so .type is never read when local!data is empty */
and(a!isNotNullOrEmpty(local!data), local!data.type = "Contract")

/* ✅ if() evaluates only the branch it takes */
if(a!isNotNullOrEmpty(local!data), local!data.type = "Contract", false)
```

Use whichever reads better. A nested `if(if(...), ...)` adds nothing that `and()` with the guard first does not already give you.

---

## What Actually Fails

### Property access on an empty list

Dot-property access on an empty list raises an error; on a null it returns null:

```sail
a!localVariables(local!items: {}, local!items.price > 100)
/* ERROR: Invalid index: Cannot index property 'price' of type String into type List of Variant */

a!localVariables(local!item: null, local!item.type)
/* null - no error */
```

Empty lists are common in computed variables: an `a!forEach` over no selected ids, a query that returned nothing, a filter that matched nothing. Guard before the property access.

### Trap 1: The guard placed after the failing argument

`and()` and `or()` evaluate in order, so the guard must come first:

```sail
/* ❌ WRONG - .type is read before the guard; errors on an empty list */
and(
  local!data.type = "Contract",
  a!isNotNullOrEmpty(local!data)
)

/* ✅ RIGHT - guard first */
and(
  a!isNotNullOrEmpty(local!data),
  local!data.type = "Contract"
)

/* ✅ RIGHT - or() with the reversed guard first */
or(
  a!isNullOrEmpty(local!data),
  local!data.field <> "value"
)
```

The same applies to any argument that can raise: an index past the end (`{1}[5]`), a division by a value that can be zero, a function that rejects null.

### Trap 2: A list where a single Boolean was expected

Property access on a list of maps returns a list, so a comparison returns a list of Booleans. Each function handles that list differently:

```sail
local!items: {a!map(price: 50), a!map(price: 150)}

local!items.price > 100                       /* {false, true} */
and(local!items.price > 100)                  /* false - true only if EVERY item matches */
or(local!items.price > 100)                   /* true - true if ANY item matches */
length(where(local!items.price > 100)) > 0    /* true - any item matches */
if(local!items.price > 100, "y", "n")         /* {"n", "y"} - a LIST, one result per item */
```

- Decide whether you mean "every item" or "any item", and say so: `and(list)` for every, `or(list)` or `length(where(list)) > 0` for any.
- Don't pass a list to `if()` as its condition. It returns a list instead of one branch, and on an empty list it returns `{}`. Reduce the list to one Boolean first.
- `and({})` is `true` and `or({})` is `false`, so `and()` over an empty list of comparisons passes. Keep the emptiness guard in front of it when "no items" must not count as a match.
- `wherecontains()` returns positions, not a Boolean. Test membership with `contains(local!users.role, "ADMIN")`, or `length(wherecontains("ADMIN", local!users.role)) > 0`.

```sail
/* ✅ "any selected item is a Contract", false when nothing is selected */
and(
  a!isNotNullOrEmpty(local!selectedItems),
  contains(local!selectedItems.type, "Contract")
)
```

### Trap 3: A list of nulls passes the emptiness guard

An `a!forEach` that returns `null` for the items it rejects produces a list of nulls, not an empty list. That list is not empty, so the guard passes, and property access on it errors:

```sail
local!activeUsers: a!forEach(
  items: local!allUsers,
  expression: if(a!defaultValue(fv!item.isActive, false), fv!item, null)
),
/* With no active users this is {null, null, ...} */

a!isNotNullOrEmpty(local!activeUsers)   /* true - the guard passes */
local!activeUsers.role                  /* ERROR: Invalid index: Cannot index property 'role' of type Text into ... */
```

Remove the nulls when you build the list, then guard:

```sail
/* ✅ RIGHT */
local!activeUsers: reject(
  fn!isnull,
  a!forEach(
    items: local!allUsers,
    expression: if(a!defaultValue(fv!item.isActive, false), fv!item, null)
  )
),

and(
  a!isNotNullOrEmpty(local!activeUsers),
  contains(local!activeUsers.role, "ADMIN")
)
```

When you only need the answer, test the source list directly instead of building the derived one: `contains(local!allUsers.role, "ADMIN")` combined with the `isActive` check you need.

### Trap 4: An a!forEach whose expression can error

`a!forEach` evaluates its expression for every item, and one failing item fails the whole call ("Error in a!forEach() expression during iteration 2: ..."). A guard outside the loop cannot protect an individual item. Put the guard inside the expression:

```sail
/* ❌ WRONG - fails on the item whose quantity is 0 */
a!forEach(
  items: local!lines,
  expression: fv!item.total / fv!item.quantity
)

/* ✅ RIGHT - guard each item */
a!forEach(
  items: local!lines,
  expression: if(
    a!defaultValue(fv!item.quantity, 0) = 0,
    null,
    fv!item.total / fv!item.quantity
  )
)
```

### Trap 5: A null Boolean argument is ignored by and() and or()

`and()` and `or()` skip null arguments: `and(null)` is `true`, `and(null, true)` is `true`, `or(null, false)` is `false`. An unanswered Yes/No input therefore does not make `and()` false:

```sail
/* ❌ WRONG - true when ri!isApproved is still blank */
showWhen: and(ri!isApproved, ri!amount > 0)

/* ✅ RIGHT - a blank answer counts as "not approved" */
showWhen: and(a!defaultValue(ri!isApproved, false), ri!amount > 0)
```

`if(null, ...)` takes the else branch, so `if()` and `and()` disagree about a blank Boolean. Default it explicitly so the behaviour is the one you chose.

---

## a!match()

`a!match()` evaluates only the matched branch, so a `then:` that would fail for other values is safe:

```sail
a!match(
  value: local!variable,
  equals: null, then: "No data",
  equals: "Contract", then: "Show contract fields",
  default: "Show standard fields"
)
```

