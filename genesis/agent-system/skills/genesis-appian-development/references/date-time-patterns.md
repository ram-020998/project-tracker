# Date/Time Handling Patterns for Expression Rules

## Table of Contents

- [Correct Date/Time Functions](#correct-datetime-functions)
- [Date vs DateTime: Critical Distinction](#date-vs-datetime-critical-distinction)
- [Date/DateTime Arithmetic](#datedatetime-arithmetic)
- [Type Compatibility for Query Filters](#type-compatibility-for-query-filters)
- [Function Return Types Quick Reference](#function-return-types-quick-reference)
- [Type Matching in Expression Rules](#type-matching-in-expression-rules)
- [text() Function with Date/Time Values](#text-function-with-datetime-values)
- [Complete Type Matching Reference](#complete-type-matching-reference)
- [Date Function Corrections](#date-function-corrections)
- [min()/max() Return Type Casting](#minmax-return-type-casting)
- [Common Patterns](#common-patterns)

This file documents date and time type handling patterns for expression rules, focusing on type compatibility and correct function usage.

---

## Correct Date/Time Functions

```sail
/* ✅ CORRECT - Use dateTime() for specific date/time creation */
dateTime(year(today()), month(today()), 1, 0, 0, 0)  /* Month to Date */

/* ❌ WRONG - a!dateTimeValue() does NOT exist in Appian */
a!dateTimeValue(year: year(today()), month: month(today()), day: 1)
```

**Rule:** Use `dateTime()` (lowercase T), NOT `a!dateTimeValue()` which does not exist.

**Time zone:** `dateTime()` and `todatetime()` read their components as GMT/UTC. For a New York user, `dateTime(2026, 3, 1, 0, 0, 0)` is 7:00 PM EST on Feb 28. When you mean midnight (or any clock time) in the user's own time zone, use `userdatetime(y, m, d, h, min, s)`:

```sail
userdatetime(year(today()), month(today()), 1, 0, 0, 0)  /* Midnight on the 1st, user's time zone */
```

---

## Date vs DateTime: Critical Distinction

**Date and DateTime are DIFFERENT types in Appian. They are NOT interchangeable.**

### Date Type
- **Represents:** Calendar date only (no time component)
- **Functions:** `today()`, `todate()`, `date()`, `datevalue()`, `eomonth()`, `edate()`
- **Arithmetic:** `today() + 30`, `today() - 7`
- **Use for:** Due dates, birth dates, start dates, any date-only field

### DateTime Type
- **Represents:** Date AND time (timestamp)
- **Functions:** `now()`, `todatetime()`, `dateTime()`, `a!addDateTime()`, `a!subtractDateTime()`, `userdatetime()`
- **Arithmetic:** `now() + 30` / `now() - 7` add or subtract days (a number is days; fractions are fractional days). Use `a!addDateTime()` / `a!subtractDateTime()` for months, years, hours, minutes, seconds or a process calendar
- **Use for:** Created timestamps, modified timestamps, event times

---

## Date/DateTime Arithmetic

### Date Arithmetic (Simple Addition/Subtraction)

```sail
/* ✅ Date fields - use + and - */
today() + 30              /* Returns: Date (30 days from today) */
today() - 7               /* Returns: Date (7 days ago) */
local!dueDate + 14        /* Returns: Date (14 days from due date) */

/* ✅ Use in calculations */
if(
  a!isNotNullOrEmpty(local!startDate),
  todate(local!startDate + 365),
  null
)
```

### DateTime Arithmetic (+/- Days, or a!addDateTime/a!subtractDateTime)

```sail
/* ✅ A number added to a DateTime is days; the result is a DateTime */
now() + 30                /* 30 days from now, same time */
now() - 7                 /* 7 days ago */
now() + 1.5               /* 36 hours from now */

/* ✅ Use the keyword functions for other units or a process calendar */
a!addDateTime(startDateTime: now(), days: 30)       /* Same instant as now() + 30 */
a!addDateTime(startDateTime: now(), months: 1, hours: 4)
a!subtractDateTime(startDateTime: now(), days: 7)   /* 7 days ago */
```

Only DateTime minus DateTime returns an Interval (see below).

### Interval Return Type

**Subtracting dates or datetimes returns an Interval type, not a Number:**

```sail
/* Date subtraction returns Interval (Day to Second) */
today() - local!startDate  /* Returns: Interval */

/* DateTime subtraction returns Interval (Day to Second) */
now() - local!timestamp  /* Returns: Interval */

/* ❌ WRONG - Cannot compare Interval directly to Number */
if(now() - local!timestamp < 1, ...)  /* ERROR */

/* ✅ CORRECT - Convert Interval to Integer first */
if(tointeger(now() - local!timestamp) < 1, ...)  /* ✓ Works */
```

---

## Type Compatibility for Query Filters

**When used in query filters (a!queryFilter), field type and value type MUST match exactly.** (Record references are shown in short form; a saved expression needs the UUID-qualified form — see SKILL.md.)

### Common Mismatches

```sail
/* ❌ WRONG - Date arithmetic with DateTime field */
a!queryFilter(
  field: 'recordType!Case.fields.createdAt',  /* DateTime field */
  operator: ">=",
  value: today() - 30  /* Date value - TYPE MISMATCH */
)

/* ✅ CORRECT - Use DateTime functions for DateTime fields */
a!queryFilter(
  field: 'recordType!Case.fields.createdAt',  /* DateTime field */
  operator: ">=",
  value: a!subtractDateTime(startDateTime: now(), days: 30)  /* DateTime value */
)

/* ✅ CORRECT - Date field with Date value */
a!queryFilter(
  field: 'recordType!Case.fields.dueDate',  /* Date field */
  operator: ">=",
  value: today() - 30  /* Date value */
)
```

### Type Conversion Between Date and DateTime

```sail
/* Convert Date to DateTime */
todatetime(today())  /* Today at midnight GMT/UTC — 8:00 PM EDT / 7:00 PM EST
                        the previous evening for a New York user */
userdatetime(year(today()), month(today()), day(today()), 0, 0, 0)
                     /* Today at midnight in the user's time zone */

/* Convert DateTime to Date */
todate(now())  /* The GMT/UTC calendar date (drops time). 10:30 PM EST on
                  Mar 1 is 03:30 GMT on Mar 2, so todate() gives Mar 2 */

/* Example: Using Date value with DateTime field */
a!queryFilter(
  field: 'recordType!Case.fields.createdAt',  /* DateTime field */
  operator: ">=",
  value: todatetime(today() - 30)  /* Convert Date to DateTime */
)

/* Example: Using DateTime value with Date field */
a!queryFilter(
  field: 'recordType!Case.fields.dueDate',  /* Date field */
  operator: ">=",
  value: todate(now())  /* Convert DateTime to Date */
)
```

---

## Function Return Types Quick Reference

### Date Functions

| Function | Returns | Use For |
|----------|---------|---------|
| `today()` | Date | Current date only |
| `todate(...)` | Date | Convert value to Date |
| `date(y, m, d)` | Date | Create specific Date |
| `datevalue(text)` | Date | Parse text in the user's locale format (`"3/1/2026"` in US English). An ISO `"2026-03-01"` string silently becomes an out-of-range date with no error — `todate()` does the same. Build ISO dates from parts: `date(tointeger(left(s, 4)), tointeger(mid(s, 6, 2)), tointeger(right(s, 2)))` |
| `eomonth(startDate, months)` | Date | Last day of month N months from startDate |
| `edate(startDate, months)` | Date | Same day N months from startDate |
| `today() + N` / `today() - N` | Date | Date arithmetic |

### DateTime Functions

| Function | Returns | Use For |
|----------|---------|---------|
| `now()` | DateTime | Current date and time |
| `now() + N` / `now() - N` | DateTime | Add or subtract N days |
| `todatetime(...)` | DateTime | Convert value to DateTime |
| `dateTime(y, m, d, h, m, s)` | DateTime | Create specific DateTime |
| `a!subtractDateTime(...)` | DateTime | Past DateTime calculation |
| `a!addDateTime(...)` | DateTime | Future DateTime calculation |
| `userdatetime(y, m, d, h, m, s)` | DateTime | Create DateTime from components in the user's time zone and preferred calendar (`dateTime()` reads them as GMT) |

### Other Type Functions

| Function | Returns | Use For |
|----------|---------|---------|
| `tointeger(...)` | Integer | Convert to whole number |
| `todecimal(...)` | Decimal | Convert to decimal number |
| `tostring(...)` | Text | Convert to text |
| `true()` / `false()` | Boolean | Boolean literals |
| `loggedInUser()` | User | Current user |
| `touser(...)` | User | Convert username/value to User |
| `togroup(...)` | Group | Convert group ID/value to Group |

### Formatting (Returns Text, not Date/DateTime)

| Function | Returns | Use For |
|----------|---------|---------|
| `text(value, format)` | Text | Format Date or DateTime as text string |

---

## Type Matching in Expression Rules

When passing date/time values in expression rules, the types must match the parameter definitions:

```sail
/* Expression rule with Date parameter */
rule!PREFIX_CalculateDueDate(
  startDate: today(),           /* ✅ Date type */
  daysToAdd: 30
)

/* Expression rule with DateTime parameter */
rule!PREFIX_CalculateTimestamp(
  startDateTime: now(),         /* ✅ DateTime type */
  daysToAdd: 30
)

/* ❌ WRONG - Type mismatch */
rule!PREFIX_CalculateDueDate(
  startDate: now(),             /* ❌ DateTime passed to Date parameter */
  daysToAdd: 30
)

/* ✅ CORRECT - Convert type */
rule!PREFIX_CalculateDueDate(
  startDate: todate(now()),     /* ✅ Convert DateTime to Date */
  daysToAdd: 30
)
```

---

## text() Function with Date/Time Values

`text()` cannot accept null: check for null first and return `"N/A"`, as in null-safety-patterns.md "3. text() Function with Date/DateTime Values".

---

## Complete Type Matching Reference

### Type Compatibility Matrix

| Field/Param Type | Compatible Value Types | Incompatible (Will Fail) |
|-----------------|----------------------|--------------------------|
| **Text** | Text literals, text variables, `tostring()`, `concat()` | Integer, Boolean, Date, DateTime, User |
| **Number (Integer)** | Integer literals, integer variables, `tointeger()`, Decimal | Text, Boolean, Date, DateTime |
| **Number (Decimal)** | Decimal literals, decimal variables, `todecimal()`, Integer | Text, Boolean, Date, DateTime |
| **Date** | `today()`, `todate()`, `date()`, `datevalue()`, `eomonth()`, `edate()`, date arithmetic, Date variables | DateTime, `now()`, `a!subtractDateTime()`, `a!addDateTime()`, `userdatetime()`, Text, Integer |
| **DateTime** | `now()`, `todatetime()`, `dateTime()`, `a!subtractDateTime()`, `a!addDateTime()`, `userdatetime()`, DateTime variables | Date, `today()`, `todate()`, `datevalue()`, `eomonth()`, `edate()`, Text, Integer |
| **Boolean** | `true()`, `false()`, Boolean variables | Text (`"true"`), Integer (`1`, `0`) |
| **User** | `loggedInUser()`, `touser()`, User variables | Text (username string without `touser()`) |
| **Group** | `togroup()`, Group variables | Integer (group ID without `togroup()`), Text |

**Note:** Integer and Decimal are the ONLY interchangeable types. All other combinations require exact match or explicit conversion.

---

## Date Function Corrections

```sail
/* ❌ WRONG - addDateTime rejects negative values */
value: a!addDateTime(startDateTime: today(), days: -30)

/* ✅ CORRECT - Use subtractDateTime for past dates */
value: a!subtractDateTime(startDateTime: now(), days: 30)

/* ✅ ALSO CORRECT - a number subtracted from a DateTime is days */
value: now() - 30
```

---

## min()/max() Return Type Casting

**The min() and max() functions return variant types that may need explicit casting for comparisons:**

```sail
/* ❌ WRONG - min() result used directly without type casting */
local!startDates: local!courses.startDate,  /* Array of Date values */
local!earliestStart: min(local!startDates),  /* Returns variant */
local!isUrgent: local!earliestStart < today() + 30  /* May cause type error */

/* ✅ CORRECT - Cast min() result to proper type */
local!startDates: local!courses.startDate,  /* Array of Date values */
local!earliestStart: todate(min(local!startDates)),  /* Explicit Date type */
local!isUrgent: local!earliestStart < today() + 30  /* Date comparison works */
```

### Rules:
- **Date arrays**: Wrap with `todate(min(...))` or `todate(max(...))`
- **DateTime arrays**: Wrap with `todatetime(min(...))` or `todatetime(max(...))`
- **Number arrays**: Wrap with `tointeger(...)` or `todecimal(...)` if specific type needed
- **Always cast** when using the result in comparisons or calculations

---

## Common Patterns

### Pattern 1: Date Range Calculation

```sail
/* Calculate date range (Date type) */
local!startDate: today(),
local!endDate: today() + 30,
local!daysBetween: tointeger(local!endDate - local!startDate)
/* Returns: 30 */
```

### Pattern 2: DateTime Range Calculation

```sail
/* Calculate datetime range (DateTime type) */
local!startTime: now(),
local!endTime: a!addDateTime(startDateTime: now(), hours: 2),
local!hoursBetween: tointeger(
  round(todecimal(local!endTime - local!startTime) * 24, 0)
)
/* Returns: 2. An Interval converts to a number of DAYS, so multiply
   by 24 for hours (dividing by 3600 gives 0). Convert with todecimal()
   and round(): an Interval * 24 is still an Interval (1.99999... days),
   and tointeger() of an Interval truncates it to 1 */
```

### Pattern 3: Age Calculation from Birth Date

```sail
/* Calculate age from birth date */
local!birthDate: date(1990, 5, 15),
local!age: year(today()) - year(local!birthDate) - if(
  or(
    month(today()) < month(local!birthDate),
    and(
      month(today()) = month(local!birthDate),
      day(today()) < day(local!birthDate)
    )
  ),
  1,  /* Birthday not reached yet this year */
  0
)
/* Returns: Current age in years. year(today()) - year(birthDate)
   alone overstates the age by 1 until the birthday each year */
```

### Pattern 4: Business Days Calculation

```sail
/* Add business days (excluding weekends) */
rule!PREFIX_AddBusinessDays(
  startDate: today(),
  businessDays: 5
)
/* Returns: Date 5 business days from today */
```

### Pattern 5: Month-End Calculations

```sail
/* Get last day of current month */
local!lastDayOfMonth: eomonth(today(), 0)

/* Get last day of next month */
local!lastDayNextMonth: eomonth(today(), 1)

/* Get last day of previous month */
local!lastDayPrevMonth: eomonth(today(), -1)
```
