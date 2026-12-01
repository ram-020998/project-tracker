# Array Manipulation Patterns for Expression Rules

## Table of Contents

- [Accessing Properties Across Arrays - Dot Notation](#accessing-properties-across-arrays---dot-notation)
- [Accessing Properties on Individual Map Items](#accessing-properties-on-individual-map-items)
- [Deriving Full Data from ID Arrays](#deriving-full-data-from-id-arrays)
- [Finding a Single Matching Item by ID](#finding-a-single-matching-item-by-id)
- [Common Use Cases](#common-use-cases)
- [Using wherecontains() Correctly](#using-wherecontains-correctly)
- [Array Type Initialization](#array-type-initialization)
- [Array Modification Functions Reference](#array-modification-functions-reference)
- [Common Error Scenarios & Solutions](#common-error-scenarios--solutions)
- [When Type Initialization is NOT Needed](#when-type-initialization-is-not-needed)

This file documents array operations, property access, and data derivation patterns for expression rules.

---

## Accessing Properties Across Arrays - Dot Notation

**Use dot notation to access a property across all items in an array of maps.** `property()` and `index()` with a field name do the same job when you need a per-item default.

### Correct: Dot Notation

```sail
local!items: {
  a!map(id: 1, name: "Item A", price: 100),
  a!map(id: 2, name: "Item B", price: 200),
  a!map(id: 3, name: "Item C", price: 300)
},

/* Access a single property across all items */
local!allNames: local!items.name,
/* Returns: {"Item A", "Item B", "Item C"} */

local!allPrices: local!items.price,
/* Returns: {100, 200, 300} */

/* Use in calculations */
local!totalPrice: sum(local!items.price),
/* Returns: 600 */

/* Use in comparisons */
local!contractTypes: intersection(local!items.type, {"Contract"}),
/* Returns all "Contract" values found */
```

### Alternative: property() When Some Items Lack the Key

`property(bean, nameOfProperty, valueIfMissing)` is a real function. On a list of maps it returns one value per item and substitutes `valueIfMissing` for items that lack the key, where dot notation gives `null`:

```sail
local!rows: {a!map(name: "A"), a!map(id: 2)},

local!rows.name                    /* Returns: {"A", null} */
property(local!rows, "name", "N/A") /* Returns: {"A", "N/A"} */
index(local!rows, "name", "N/A")    /* Same per-item default via index() */
```

### Key Rules

- Use `array.propertyName` to extract property values across all items
- Works with any array of maps or records
- Returns an array of the property values in the same order
- **Errors on an empty list — it does not return `{}`.** `local!items.price` on `{}` fails with "Invalid index: Cannot index property 'price' of type String into type List of Variant", and `a!forEach()` over no items returns an empty list, so the same error follows. A typed empty list of scalars (`tointeger({})`) errors too; only an empty List of Map (such as `index()` with no matching positions) returns `{}`. Guard first: `if(a!isNullOrEmpty(local!selected), 0, sum(local!selected.price))`
- Returns `null` elements for items missing that property

---

## Accessing Properties on Individual Map Items

**When working with individual map items (in a!forEach, single map, etc.), both dot notation and index() work.**

### Prefer Dot Notation (Simpler)

```sail
/* ✅ PREFERRED - Dot notation is simpler and more readable */
a!forEach(
  items: ri!items,
  expression: fv!item.name
)

/* Single map access */
local!item: a!map(id: 1, name: "Item A"),
local!name: local!item.name
```

### Use index() When Needed (Dynamic Keys or Null Safety)

```sail
/* ✅ Use index() when property key is dynamic */
a!forEach(
  items: ri!items,
  expression: index(fv!item, ri!propertyName, null)
)

/* ✅ Use index() for explicit null fallback */
index(local!item, "name", "Unknown")

/* ✅ Use index() in nested lookups */
index(
  index(local!config, wherecontains("status", local!config.key), null),
  "icon",
  "default-icon"
)
```

**Rule of thumb:** Use dot notation when the property name is known and fixed. Use index() when the property is dynamic or you need explicit null handling.

---

## Deriving Full Data from ID Arrays

**Common Pattern:** You have an array of IDs and need to derive full objects from those IDs.

**Solution:** Use `a!forEach() + index() + wherecontains()` to derive full objects from ID array.

### The Pattern

```sail
/* Step 1: Source data (all available items) */
local!availableItems: {
  a!map(id: 1, name: "Item A", type: "Public", price: 100),
  a!map(id: 2, name: "Item B", type: "Contract", price: 200),
  a!map(id: 3, name: "Item C", type: "Public", price: 150)
},

/* Step 2: ID array (from selection, user input, etc.) */
local!selectedIds: {1, 3},

/* Step 3: Derive full data using forEach + index + wherecontains */
local!selectedItems: a!forEach(
  items: local!selectedIds,
  expression: index(
    local!availableItems,
    wherecontains(fv!item, local!availableItems.id),
    null
  )
),
/* Returns: {
  a!map(id: 1, name: "Item A", type: "Public", price: 100),
  a!map(id: 3, name: "Item C", type: "Public", price: 150)
} */

/* Step 4: Use derived data for business logic.
   Guard the empty selection: a!forEach over no IDs returns an empty
   list, and .price on an empty list is an error, not {} */
local!totalPrice: if(
  a!isNullOrEmpty(local!selectedItems),
  0,
  sum(local!selectedItems.price)
),
/* Returns: 250 */

local!hasContractType: and(
  a!isNotNullOrEmpty(local!selectedItems),
  length(intersection(local!selectedItems.type, {"Contract"})) > 0
)
/* Returns: false (no Contract items selected) */
```

### How It Works

1. **a!forEach(items: local!selectedIds, ...)** - Iterate over each selected ID
2. **fv!item** - Current ID being processed (e.g., 1, then 3)
3. **wherecontains(fv!item, local!availableItems.id)** - Find position of this ID in source array
   - Searches `{1, 2, 3}` (all IDs) for `fv!item` (current ID)
   - Returns array of positions: `{1}` or `{3}`
4. **index(local!availableItems, positions, null)** - Get full object at that position
   - Returns the complete `a!map(id: ..., name: ..., type: ..., price: ...)`
5. **null** - Default value if ID not found (defensive programming)

---

## Finding a Single Matching Item by ID

**Common Pattern:** You have a single ID and need to find the matching item from an array to access its fields.

### Correct: Use index() + wherecontains() + dot notation

```sail
/* Pattern: Find one item by ID and extract a field */
local!selectedOrgId: 5,
local!organizations: {
  a!map(id: 3, name: "Org A", type: "Nonprofit"),
  a!map(id: 5, name: "Org B", type: "Corporation"),
  a!map(id: 7, name: "Org C", type: "Government")
},

/* Get the organization type for the selected organization */
local!orgType: index(
  index(
    local!organizations,
    wherecontains(local!selectedOrgId, local!organizations.id),
    {}
  ).type,  /* Dot notation gives a list: {"Corporation"} */
  1,       /* Take element 1 to get a scalar */
  "None"   /* Fallback when the ID is not found */
)
/* Returns: "Corporation" (or "None" when no item has that ID)
Step by step: wherecontains(5, {3, 5, 7}) -> {2}; index(local!organizations, {2}, {}) -> a one-item list;
.type -> {"Corporation"}; index(..., 1, "None") -> "Corporation" */
```

### Wrong: Using a!forEach() creates array with nulls

```sail
/* DON'T DO THIS - Returns array like {null, "Corporation", null} */
local!orgType: a!defaultValue(
  index(
    a!forEach(
      items: local!organizations,
      expression: if(
        fv!item.id = local!selectedOrgId,
        fv!item.type,  /* Only ONE item matches */
        null  /* Everything else is null */
      )
    ),
    1,  /* ERROR: First element might be null! */
    null
  ),
  ""
)
```

**Why a!forEach() is wrong:**
- Creates an array where most elements are `null`
- `index(..., 1, null)` grabs the FIRST element, which could be `null`
- No guarantee the matching item is at position 1

### Key Rules

- Use `wherecontains(singleId, array.idField)` to find the position
- Use `index(array, positions, {})` to get the matching item — `wherecontains` returns a list of positions, so the result is a one-element list when found and an empty list when not
- Use dot notation `.fieldName` to extract the field (still a list)
- Wrap in `index(..., 1, default)` to get a scalar and handle the not-found case. `a!defaultValue()` around the list form covers not-found but still returns a one-element list when found

---

## Common Use Cases

The same `a!forEach() + index() + wherecontains()` derivation serves conditional logic on a selection (guard it with `and()` as in "The Pattern" above) and cart totals (`sum(local!cartItems.price)`). To count the items whose Boolean property is true, count the positions: `length(wherecontains(true, local!cartItems.isTaxable))`.

---

## Using wherecontains() Correctly

**Function Signature:** `wherecontains(valuesToFind, arrayToSearchIn)`
- **Returns:** Array of indices (1-based) where values are found
- **Always returns an array**, even if only one match

```sail
/* WRONG - wherecontains() only takes 2 parameters */
icon: wherecontains(value, statusArray, iconArray)  /* INVALID - 3 params */

/* RIGHT - nested index() around wherecontains(), as in "Finding a Single Matching Item by ID" */
local!icon: index(index(local!config, wherecontains(local!id, local!config.id), {}).icon, 1, "file")
```

### Common Pattern for Lookups

```sail
/* Find value from parallel arrays */
local!regions: {"North", "South", "East"},
local!colors: {"#059669", "#6B7280", "#F59E0B"},

/* ❌ WRONG - the default is never used */
local!color: index(
  local!colors,
  wherecontains("North", local!regions),
  "#000000"
)
/* Returns: {"#059669"} (a one-element list, not a scalar).
   Not found: wherecontains returns {}, and index() with an empty
   position list returns {} — "#000000" is NOT returned. The default
   only applies to an out-of-range scalar index: index({1,2,3}, 5, 0) = 0 */

/* ✅ CORRECT - take element 1 with the default */
local!color: index(
  index(local!colors, wherecontains("North", local!regions), {}),
  1,
  "#000000"  /* Default color */
)
/* Returns: "#059669" (scalar); "#000000" when the region is not found */
```

---

## Array Type Initialization

**Problem:** In Appian, `{}` returns a **List of Variant** (untyped array), which causes type mismatch errors.

**Impact:** Functions like `contains()`, `wherecontains()`, `union()`, `intersection()`, and `append()` require typed arrays.

### ✅ ALWAYS Initialize Arrays with Type Declaration

```sail
/* ❌ WRONG - Untyped arrays cause errors */
local!selectedIds: {},
local!names: {},
local!dates: {},
local!flags: {},

/* ✅ CORRECT - Type-initialized arrays */
local!selectedIds: tointeger({}),        /* List of Integer */
local!names: touniformstring({}),        /* List of Text */
local!dates: todate({}),                 /* List of Date */
local!flags: toboolean({}),              /* List of Boolean */
```

### Complete Type Initialization Reference

| Function | Returns | Use Case |
|----------|---------|----------|
| `tointeger({})` | Empty List of Integer | IDs, counts, numeric values |
| `touniformstring({})` | Empty List of Text | Names, labels, text values |
| `toboolean({})` | Empty List of Boolean | Flags, checkboxes, yes/no |
| `todate({})` | Empty List of Date | Date values (no time) |
| `todatetime({})` | Empty List of DateTime | Timestamps, date+time |
| `todecimal({})` | Empty List of Decimal | Currency, percentages, precise numbers |
| `totime({})` | Empty List of Time | Time values (no date) |
| `touser({})` | Empty List of User | User references |
| `togroup({})` | Empty List of Group | Group references |

### tostring() vs touniformstring()

**DO NOT use `tostring({})` for array initialization!**

```sail
/* ❌ WRONG - tostring() merges array to single text string */
tostring({1, 2})        /* Returns: "1; 2" (one string, NOT an array!) */
tostring({})            /* Returns: "" (empty string, NOT empty array!) */

/* ✅ CORRECT - touniformstring() preserves array structure */
touniformstring({1, 2}) /* Returns: {"1", "2"} (array of strings) */
touniformstring({})     /* Returns: Empty List of Text */
```

Use `tostring()` to merge a list into one display string; use `touniformstring()` for a list of text, including an empty one.

---

## Array Modification Functions Reference

| Function | Purpose | Example |
|----------|---------|---------|
| `append(array, value)` | Add to end | `append({1,2}, 3)` → `{1,2,3}` |
| `insert(array, value, index)` | Insert at position | `insert({1,3}, 2, 2)` → `{1,2,3}` |
| `remove(array, index)` | Remove at position | `remove({1,2,3}, 2)` → `{1,3}` |
| `a!update(data, index, value)` | Replace at position | `a!update({1,2,3}, 2, 5)` → `{1,5,3}` |
| `wherecontains(val, array)` | Find positions | `wherecontains(2, {1,2,3})` → `{2}` |
| `index(array, pos, default)` | Get at position | `index({1,2,3}, 2, 0)` → `2` |

---

## Common Error Scenarios & Solutions

### Error 1: contains() with Untyped Array

**❌ WRONG:**
```sail
local!selectedCourseIds: {},

/* Later in code... */
contains(local!selectedCourseIds, fv!item.id)  /* ERROR: Variant vs Integer */
```

**✅ CORRECT:**
```sail
local!selectedCourseIds: tointeger({}),

/* Later in code... */
contains(local!selectedCourseIds, fv!item.id)  /* ✓ Both Integer type */
```

### Error 2: wherecontains() with Untyped Array

**❌ WRONG:**
```sail
local!filterValues: {},

wherecontains(local!filterValues, local!dataArray)  /* ERROR: Type mismatch */
```

**✅ CORRECT:**
```sail
local!filterValues: touniformstring({}),

wherecontains(local!filterValues, local!dataArray)  /* ✓ Typed array */
```

### Error 3: Mixed-Type Append Creates List of Variant

**❌ WRONG:**
```sail
local!items: {},

/* Appending different types creates List of Variant */
a!save(local!items, append(local!items, "text"))
a!save(local!items, append(local!items, 123))  /* Now List of Variant! */
```

**✅ CORRECT:**
```sail
/* Use consistent types with type initialization */
local!items: touniformstring({}),
a!save(local!items, append(local!items, "text"))
a!save(local!items, append(local!items, tostring(123)))  /* Convert to text */
```

---

## When Type Initialization is NOT Needed

### Arrays Initialized with Data

```sail
/* ✅ Type inferred from source data */
local!courseIds: local!availableCourses.id,        /* Already List of Integer */
local!courseNames: local!availableCourses.name,    /* Already List of Text */

/* ✅ Type inferred from literal array */
local!regions: {"North", "South", "East"},        /* Already List of Text */
local!counts: {0, 5, 10, 15},                      /* Already List of Integer */
```

### Arrays That Will Be Fully Replaced

```sail
/* ✅ Acceptable if never used before replacement */
local!tempData: {},

/* Immediately replaced with typed data */
local!tempData: local!queryResult.data
```
