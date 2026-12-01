# Pattern Matching and Iteration Patterns

## Table of Contents

- [a!match() Pattern Matching](#amatch-pattern-matching)
- [When to Use a!match() vs if()](#when-to-use-amatch-vs-if)
- [Pattern: equals for Exact Value Matching](#pattern-equals-for-exact-value-matching)
- [Pattern: whenTrue for Range-Based Comparisons](#pattern-whentrue-for-range-based-comparisons)
- [a!forEach() Iteration](#aforeach-iteration)
- [fv!item - Accessing Current Item](#fvitem---accessing-current-item)
- [fv!index - Current Position (1-Based)](#fvindex---current-position-1-based)
- [fv!isFirst - First Iteration Detection](#fvisfirst---first-iteration-detection)
- [fv!isLast - Last Iteration Detection](#fvislast---last-iteration-detection)
- [fv!itemCount - Total Item Count](#fvitemcount---total-item-count)
- [Combining Multiple Variables](#combining-multiple-variables)
- [Common Mistakes](#common-mistakes)

This file documents `a!match()` for pattern matching and `a!forEach()` for iteration, including the fv! variables each provides.

---

## a!match() Pattern Matching

### equals Compares the WHOLE Value — a List Is Not "Any Of"

**`equals` compares `value` against the whole `equals` value. A list in `equals` only matches an identical list, so a scalar `value` never matches it — no error, the match silently falls through to `default`.**

```sail
/* ❌ COMMON MISTAKE - Using arrays */
a!match(
  value: local!specialty,
  equals: {1, 4, 2},  /* Never matches a scalar: value 4 returns default */
  then: {
    {...},  /* First result */
    {...},  /* Second result */
    {...}   /* Third result */
  },
  default: {}
)

/* ✅ CORRECT PATTERN - Multiple equals/then pairs */
a!match(
  value: local!specialty,
  equals: 1, then: {...},  /* First condition and result */
  equals: 4, then: {...},  /* Second condition and result */
  equals: 2, then: {...},  /* Third condition and result */
  default: {}
)
```

**Key principle:** Each `equals` matches ONE value and returns ONE result via `then`. For multiple conditions, chain multiple `equals, then` pairs. To send several values to the same result, use `whenTrue` with `contains()`:

```sail
a!match(
  value: local!specialty,
  whenTrue: contains({1, 4, 2}, fv!value), then: "Specialist",
  default: "General"
)
```

---

## When to Use a!match() vs if()

**When you have a single value to compare against 3+ options, use `a!match()` instead of nested `if()`.** It gives a flat value→result mapping that is easy to extend, and it short-circuits like `if()`: only the matched `then:` is evaluated (see short-circuit-patterns.md).

Keep `if()` for binary decisions, for conditions over several different variables, and for complex Boolean expressions that are not a comparison of one value:

```sail
showWhen: and(
  local!userRole = "Manager",
  local!department = "Sales",
  local!salesAmount > 10000
)
```

---

## Pattern: equals for Exact Value Matching

Use `equals` for discrete values: ids, codes, categories. A managed value set such as a status is matched on its reference-table id, through constants:

```sail
/* ❌ OLD PATTERN - Nested if() (hard to read) */
backgroundColor: if(
  local!statusId = cons!PREFIX_STATUS_APPROVED_ID,
  "POSITIVE",
  if(
    or(
      local!statusId = cons!PREFIX_STATUS_SUBMITTED_ID,
      local!statusId = cons!PREFIX_STATUS_VALIDATED_ID
    ),
    "ACCENT",
    if(local!statusId = cons!PREFIX_STATUS_DRAFT_ID, "#F59E0B", "SECONDARY")
  )
)

/* ✅ NEW PATTERN - a!match() */
backgroundColor: a!match(
  value: local!statusId,
  equals: cons!PREFIX_STATUS_APPROVED_ID, then: "POSITIVE",
  equals: cons!PREFIX_STATUS_SUBMITTED_ID, then: "ACCENT",
  equals: cons!PREFIX_STATUS_VALIDATED_ID, then: "ACCENT",
  equals: cons!PREFIX_STATUS_DRAFT_ID, then: "#F59E0B",
  default: "SECONDARY"
)
```

The same shape maps any discrete value to an icon, a label or a colour (`value: local!categoryCode, equals: "HW", then: "desktop", …`).

---

## Pattern: whenTrue for Range-Based Comparisons

Use `whenTrue` for numeric ranges, elapsed time, thresholds and any comparison operator (`<`, `>`, `<=`, `>=`, `<>`):

```sail
/* ❌ AVOID - Nested if() for ranges */
backgroundColor: if(
  fv!row.performance >= 110,
  "#059669",
  if(fv!row.performance >= 90, "#FCD34D", "#DC2626")
)

/* ✅ PREFER - a!match() with whenTrue */
backgroundColor: a!match(
  value: fv!row.performance,
  whenTrue: fv!value >= 110, then: "#059669",
  whenTrue: fv!value >= 90, then: "#FCD34D",
  default: "#DC2626"
)
```

The same descending-threshold shape covers days elapsed (`value: tointeger(today() - local!submittedDate)`, `whenTrue: fv!value <= 30, then: "Less than 30 days"`, …), percentage colours (`>= 100` → `"POSITIVE"`, `>= 75` → `"ACCENT"`, default `"NEGATIVE"`) and amount tiers (`>= 10000` → `"Platinum"`, `>= 5000` → `"Gold"`, default `"Bronze"`).

### Pattern: Mixed equals + whenTrue

```sail
/* Combine equals (exact matches) and whenTrue (ranges) */
a!match(
  value: local!itemCount,
  equals: 0, then: "Empty cart",
  equals: 1, then: "1 item in cart",
  whenTrue: fv!value > 1, then: fv!value & " items in cart",
  default: "Unknown"
)
```

### Key Rules for whenTrue

1. **`fv!value`** references the `value` parameter in `whenTrue`, `then`, and `default`
2. **Order matters** - conditions evaluate top-to-bottom, first match wins
3. **No upper bounds needed** when using descending order (>= 110, >= 90, default)
4. **Keywords required** - always use `equals:`, `whenTrue:`, `then:`, `default:`
5. **Can mix patterns** - combine `equals` and `whenTrue` in same expression

---

## a!forEach() Iteration

### Available Function Variables

When using `a!forEach()`, Appian automatically provides these function variables within the `expression` parameter:

| Variable | Type | Description | Common Use Cases |
|----------|------|-------------|------------------|
| `fv!item` | Any | Current item value from the array | Accessing properties, creating UI components, data transformations |
| `fv!index` | Integer | Current iteration position (1-based) | Array manipulation, numbering, position-based logic |
| `fv!isFirst` | Boolean | `true` only on first iteration | Special formatting for first item, conditional headers |
| `fv!isLast` | Boolean | `true` only on last iteration | Special formatting for last item, conditional footers |
| `fv!itemCount` | Integer | Total number of items in array | Progress indicators, conditional logic based on total |

These variables are **ONLY** available inside `a!forEach()` expressions. They do NOT exist in other contexts. `a!match()` has its own `fv!value` (in `whenTrue`, `then` and `default`), and grid columns use `fv!row` (and `a!gridField` `validations` alone get `fv!currentPage`), NOT the a!forEach() variables.

---

## fv!item - Accessing Current Item

**Purpose:** Access the current item's value or properties during iteration

**SAIL-Specific Syntax:**
- **Map properties:** Use dot notation: `fv!item.title`
- **Scalar values:** Use `fv!item` directly

```sail
/* Map data with dot notation */
a!forEach(
  items: {
    a!map(title: "Overview", icon: "info-circle"),
    a!map(title: "Details", icon: "list")
  },
  expression: a!map(
    label: fv!item.title,  /* Dot notation for maps */
    icon: fv!item.icon
  )
)
```

---

## fv!index - Current Position (1-Based)

**Purpose:** Get the current iteration position for array manipulation or position-based logic

Appian uses 1-based indexing. First item is index 1, not 0.

### Common Pattern: Removing Items from Arrays

```sail
/* Remove button for dynamic lists */
a!forEach(
  items: local!items,
  expression: a!cardLayout(
    contents: {
      a!textField(
        label: "Item " & fv!index,  /* Use for labeling */
        value: fv!item.text,
        saveInto: fv!item.text
      )
    },
    link: a!dynamicLink(
      label: "Remove",
      value: fv!index,  /* Pass index to identify which item to remove */
      saveInto: {
        a!save(
          local!items,
          remove(
            local!items,
            fv!index  /* Remove at this position */
          )
        )
      }
    )
  )
)
```

### Parallel Array Lookups

```sail
/* Map icons, colours and descriptions to steps by position */
local!steps: {"Draft", "Review", "Publish"},
local!icons: {"pencil", "eye", "paper-plane"},
local!colors: {"#EF4444", "#F59E0B", "#10B981"},

a!forEach(
  items: local!steps,
  expression: a!stampField(
    icon: index(local!icons, fv!index, "file"),      /* Match by position */
    backgroundColor: index(local!colors, fv!index, "#6B7280"),
    contentColor: "#FFFFFF",
    size: "MEDIUM",
    accessibilityText: fv!item  /* The stamp shows only an icon */
  )
)
```

---

## fv!isFirst - First Iteration Detection

**Purpose:** Detect the first iteration for conditional headers or skipping separators

```sail
a!forEach(
  items: local!sections,
  expression: {
    /* Add divider before all items EXCEPT the first */
    if(
      fv!isFirst,
      {},  /* No divider for first item */
      a!columnsLayout(
        columns: {a!columnLayout(contents: {}, width: "FILL")},
        marginBelow: "STANDARD"
      )
    ),
    /* Then show the content */
    a!cardLayout(
      contents: {
        a!richTextDisplayField(value: fv!item.content)
      }
    )
  }
)
```

---

## fv!isLast - Last Iteration Detection

**Purpose:** Detect the last iteration for conditional footers, "Add" buttons, or skipping separators

```sail
/* Add button or total only after last item */
a!forEach(
  items: local!invoiceItems,
  expression: {
    /* Show each line item */
    a!columnsLayout(
      columns: {
        a!columnLayout(
          contents: {a!richTextDisplayField(value: fv!item.description)}
        ),
        a!columnLayout(
          contents: {a!richTextDisplayField(value: "$" & fv!item.amount)},
          width: "NARROW"
        )
      }
    ),
    /* Show total only after last item */
    if(
      fv!isLast,
      a!richTextDisplayField(
        value: a!richTextItem(
          text: "Total: $" & sum(local!invoiceItems.amount),
          size: "LARGE",
          style: "STRONG"
        )
      ),
      {}
    )
  }
)
```

---

## fv!itemCount - Total Item Count

**Purpose:** Access the total number of items for progress indicators or conditional logic

```sail
/* Progress indicator pattern */
a!forEach(
  items: local!uploadQueue,
  expression: a!cardLayout(
    contents: {
      a!richTextDisplayField(
        labelPosition: "COLLAPSED",
        value: {
          a!richTextItem(
            text: "Processing " & fv!index & " of " & fv!itemCount & ": ",
            style: "STRONG"
          ),
          fv!item.filename
        }
      )
    }
  )
)
```

---

## Combining Multiple Variables

```sail
/* Dynamic remove button logic with fv!itemCount and fv!isLast */
a!forEach(
  items: local!lineItems,
  expression: a!cardLayout(
    contents: {
      a!textField(
        label: "Item " & fv!index,
        value: fv!item.name
      )
    },
    link: if(
      and(
        fv!itemCount > 1,  /* Only show remove if more than 1 item */
        not(fv!isLast)     /* Keep at least the last item */
      ),
      a!dynamicLink(
        label: "Remove",
        value: fv!index,
        saveInto: a!save(local!lineItems, remove(local!lineItems, fv!index))
      ),
      {}
    )
  )
)
```

---

## Common Mistakes

### ❌ MISTAKE 1: Accessing properties on scalar values

```sail
/* ❌ WRONG - fv!item is a string, not an object */
a!forEach(
  items: {"North", "South"},
  expression: fv!item.region  /* ❌ ERROR */
)

/* ✅ RIGHT */
a!forEach(
  items: {"North", "South"},
  expression: fv!item  /* ✅ fv!item IS the value */
)
```

### ❌ MISTAKE 2: Using 0-based indexing

```sail
/* ❌ WRONG - Appian is 1-based */
a!forEach(
  items: local!items,
  expression: if(fv!index = 0, ...)  /* First item is 1, not 0! */
)

/* ✅ RIGHT */
a!forEach(
  items: local!items,
  expression: if(fv!index = 1, ...)  /* First item is 1 */
)
```

### ❌ MISTAKE 3: Using fv! variables outside a!forEach()

```sail
/* ❌ WRONG - fv! variables don't exist outside forEach */
local!displayValue: fv!item.name  /* ERROR: fv! not in scope */

/* ✅ RIGHT - Use fv! only inside forEach expression */
a!forEach(
  items: local!items,
  expression: fv!item.name  /* ✓ Works inside forEach */
)
```
