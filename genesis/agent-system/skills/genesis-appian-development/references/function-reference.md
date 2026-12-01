# Appian Function Reference

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

Appian functions for expression rules and expressions: signatures, functions that do not exist, and working examples. Detailed patterns live in [null-safety-patterns.md](null-safety-patterns.md), [short-circuit-patterns.md](short-circuit-patterns.md), [array-patterns.md](array-patterns.md) (dot notation, `wherecontains()`, deriving data from IDs), [date-time-patterns.md](date-time-patterns.md) (Date vs DateTime, query filter compatibility), [match-foreach-patterns.md](match-foreach-patterns.md) (`a!match()`, `fv!` variables) and [query-record-type-patterns.md](query-record-type-patterns.md) (relationships, paging, sorting, filtering, aggregations).

## Contents

- [Functions and Parameters to Check First](#functions-and-parameters-to-check-first)
- [Preferred Functions](#preferred-functions)
- [Quick Function Reference by Category](#quick-function-reference-by-category)
- [Complete Function Reference](#complete-function-reference)
- [Looking Up a Function or Component Not Listed Here](#looking-up-a-function-or-component-not-listed-here)
- [JSON Functions](#json-functions)
- [Text Character Filtering: cleanwith() vs stripwith()](#text-character-filtering-cleanwith-vs-stripwith)
- [contains() Usage](#contains-usage)
- [Appian-Specific Gotchas](#appian-specific-gotchas)
- [Array Functions Detail](#array-functions-detail)
- [a!match() and a!forEach() Quick Reference](#amatch-and-aforeach-quick-reference)
- [Type Conversion Functions](#type-conversion-functions)
- [Boolean Functions and Literals](#boolean-functions-and-literals)
- [Mathematical & Random Functions](#mathematical--random-functions)
- [Null Checking Functions](#null-checking-functions)
- [Local Variables and State Management](#local-variables-and-state-management)
- [Query Functions (Record Data)](#query-functions-record-data)

---

## Functions and Parameters to Check First

### Functions That DO NOT Exist

These functions do not exist in Appian SAIL. Do not use them:

- `regex()` and built-in regular expressions - Appian has no regex function out of the box. `regexmatch()` and its relatives come from the Regular Expression Functions plug-in: they evaluate only on a site where that plug-in is installed, and a site without it answers "The function 'regexmatch' is unavailable". Unless you know the target site has the plug-in, use `like()` (wildcards `*`, `?`, `[chars]`), `split()`, `stripwith()`, `contains()`, `find()` (see null-safety-patterns.md for email validation)
- `a!dateTimeValue()` - Use `dateTime()` instead (see date-time-patterns.md)
- `totext()` - Use `tostring()` or `text(value, format)`
- `a!recordQuery()` - An undocumented internal, not a public function. Use `a!queryRecordType()` to query (or `a!recordData()` as a grid or chart source)
- `a!isPageLoad()` - No direct equivalent; SAIL validations evaluate automatically when fields have values
- `rest()` - Unavailable ("The function 'rest' is unavailable"). To drop the first item of a list use `ldrop(list, 1)`
- Reading a document's contents: no Appian function does it. `readtextfromfile()`, `readexcelsheet()`, `getpdftext()` and similar come from plug-ins, and a site without them answers "The function '...' is unavailable". See supporting-objects.md "Reading a Document's Contents" for which plug-in gives which function

### Parameters That Are Easy to Get Wrong

Each of these is refused at save or at evaluation, and is an easy mistake to make from memory:

- **`a!urlForRecord` requires `targetLocation`**; its other parameters are `recordType`, `identifier` and
  `view`. `targetLocation` is `"TEMPO"` or a site page, written
  `'site!{siteUuid}Site Name.pages.{pageUuid}web-address'` (UUIDs from `getSite`; the name-only form is
  unresolved);
  `identifier` is one or more primary keys (needed when targeting a site page); `view` is the record
  view URL stub (default `"summary"`). It has no `recordIds` or `targetRecordIds`; `recordIds` belongs to
  the older `urlforrecord_23r4`.
- **`a!urlForSite(sitePage, urlParameters)`** takes the same quoted site page reference:
  `a!urlForSite(sitePage: 'site!{siteUuid}Site Name.pages.{pageUuid}web-address', urlParameters: a!map(caseId: 5))`.
  `urlParameters` names must be URL parameters declared on that page; any other name is refused.
- **`user(username, property)`** properties: `firstName`, `middleName`, `lastName`, `displayName`,
  `username`, `email`, `titleName`, `supervisorName`, `status` (1 = active), `created`, `phoneOffice`,
  `phoneMobile`, `phoneHome`, `address1`, `city`, `state`, `zipCode`, `country`, `locale`, `timeZone`,
  `customField1`…. `active`, `isActive`, `isUserActive`, `title` and `nickname` are refused.
- **`a!update`'s `index` into a map or a dictionary is a field NAME** (Text, or a list of Text); into a
  record it is a field reference, or a list of them: `a!update(local!edit, 'recordType!Order.fields.notes',
  "x")`. A name on a record fails with "must be indexed by its corresponding record type fields or
  relationships", so don't convert a record to a map to update it. A list of integers indexes a list
  only: "Cannot update Map; invalid index provided of type: List of Number (Integer)". To change a field of the third row, update the row and then the list:
  `a!update(local!rows, 3, a!update(local!rows[3], "status", "Done"))`.
- **`a!messageBanner`'s `backgroundColor` is `"INFO"`, `"SUCCESS"`, `"WARN"`, `"ERROR"` or a hex
  color**, not `"POSITIVE"` or `"NEGATIVE"`, which are other components' color names.
- **`reject()`'s second argument is a list.** A single value fails with "Array is expected as second
  parameter, but received: 1". Wrap a value that may be a single item in braces: `reject(fn!isnull, {local!value})`.

### Functions That Exist But Should NOT Be Used

These functions exist but have better alternatives:

- `apply()` - Technically exists but DO NOT USE. Always use `a!forEach()` instead (better syntax, null handling, and component support)
- `sort()` - The site evaluates it, but it is a platform internal: Appian does not document it, and saving an
  expression that uses it is refused ("Contains Undocumented Function"). Sort rows in their query (the `sort` of
  `a!pagingInfo`), or sort a list of maps with
  `todatasubset(local!rows, a!pagingInfo(1, -1, a!sortInfo(field: "name", ascending: true))).data`
- `isnull()` - Use `a!isNullOrEmpty()` or `a!isNotNullOrEmpty()` instead (more comprehensive null checking)
- `choose()` - Use `a!match()` instead (better pattern matching)

### Functions to Use with Caution

These functions exist and work correctly but have caveats:

- `rand()` - Non-deterministic: the value changes every time the expression is evaluated. Avoid in expression rules unless randomness is explicitly required; if a random value must stay stable, store it once (for example in a local variable that does not refresh) rather than calling `rand()` again.
- `now()`, `today()` - Non-deterministic (returns current date/time). Safe for audit fields and real-time displays, but avoid in test data or when deterministic results needed.
- `loggedInUser()` - Context-dependent (returns current user). Safe for audit fields and security expressions, but avoid in test scenarios.
- `property(bean, nameOfProperty, valueIfMissing)` - Works on maps and dictionaries: `property(a!map(a: 1), "a", "none")` returns `1`, and a missing key returns `valueIfMissing`. Prefer the common idioms, which read the same way: dot or bracket notation (`local!map.a`, wrapped in `a!defaultValue()` if the key may be missing) or `index(local!map, "a", "none")`.

### Deprecated/Invalid Parameter Values

- `batchSize: -1` - Use `batchSize: 5000` (queries), `batchSize: 1` (single aggregations)

---

## Preferred Functions

- Use `and()`, `or()`, `not()`, not infix `&&`, `||` (Appian syntax).
- Use `append()` and `a!update()` for immutable array operations.

---

## Quick Function Reference by Category

| Category | Functions |
|----------|-----------|
| **Variables & State** | `a!localVariables()`, `a!save()` |
| **Map/Dictionary** | `a!map()`, `a!keys()` |
| **Array** | `a!flatten()`, `append()`, `index()`, `length()`, `where()`, `wherecontains()`, `intersection()`, `union()`, `difference()` |
| **Logical** | `and()`, `or()`, `not()`, `if()`, `a!match()` |
| **Boolean** | `true()`, `false()` (literals `true`, `false` preferred) |
| **Null Checking** | `a!isNullOrEmpty()`, `a!isNotNullOrEmpty()`, `a!defaultValue()` |
| **Looping** | `a!forEach()`, `filter()`, `reduce()`, `merge()` |
| **Text** | `concat()`, `find()`, `left()`, `right()`, `len()`, `substitute()`, `upper()`, `lower()`, `trim()`, `split()`, `cleanwith()`, `stripwith()`, `count()` |
| **Date/Time** | `today()`, `now()`, `dateTime()`, `date()`, `time()`, `todate()`, `todatetime()`, `a!addDateTime()`, `a!subtractDateTime()` |
| **JSON** | `a!toJson()`, `a!fromJson()`, `a!jsonPath()` |
| **User/System** | `loggedInUser()`, `user()`, `group()` |
| **Query** | `a!queryRecordType()`, `a!recordData()`, `a!queryFilter()`, `a!pagingInfo()`, `a!aggregationFields()`, `a!measure()`, `a!grouping()` |

---

## Complete Function Reference

Official signatures. A function's page is `https://docs.appian.com/suite/help/{VERSION}/{filename}`, where `{VERSION}` is the Appian version stated at the top of `SKILL.md` (currently 26.6) and `{filename}` is the Documentation column — e.g. `https://docs.appian.com/suite/help/26.6/fnc_date_and_time_adddatetime.html`. Fetch the page for complex functions (5+ parameters), return structures (`a!queryRecordType().data` vs `.totalCount`), and edge cases (parameter constraints, null handling, type coercion).

| Function | Signature | Returns | Documentation | Purpose |
|----------|-----------|---------|---------------|---------|
| a!addDateTime() | a!addDateTime(startDateTime, years, months, days, hours, minutes, seconds, useProcessCalendar, processCalendarName) | Date and Time | fnc_date_and_time_adddatetime.html | Adds the specified increments of time to the startDateTime and returns a date and time value |
| a!aggregationFields() | a!aggregationFields(groupings, measures) | Aggregation Fields | fnc_scripting_a_aggregationfields.html | Defines query aggregations against record data using groupings and measures within a!queryRecordType() |
| a!defaultValue() | a!defaultValue(value, default) | Any Type | fnc_informational_a_defaultvalue.html | Returns a default value when the specified value is null or empty |
| a!flatten() | a!flatten(array) | Any Type Array | fnc_array_a_flatten.html | Converts an array that contains other arrays into an array of single items |
| a!forEach() | a!forEach(items, expression) | Any Type Array | fnc_looping_a_foreach.html | Evaluates an expression for each item in a list and returns a new array of the results |
| a!fromJson() | a!fromJson(jsonText) | Dictionary/List | fnc_system_a_fromjson.html | Converts a JSON string into an Appian value with automatic casting to appropriate data types |
| a!grouping() | a!grouping(field, interval, alias, formatValue) | Grouping | Grouping_Component.html | Determines the fields to group by in a query or chart that uses a record type as the source |
| a!isNotNullOrEmpty() | a!isNotNullOrEmpty(value) | Boolean | fnc_informational_isnotnullorempty.html | Returns false if the value is null, an empty string, or an empty list; otherwise returns true |
| a!isNullOrEmpty() | a!isNullOrEmpty(value) | Boolean | fnc_informational_isnullorempty.html | Returns true if the value is null, an empty string, or an empty list; otherwise returns false |
| a!jsonPath() | a!jsonPath(value, expression) | Text | fnc_system_a_jsonpath.html | Finds and extracts information from a JSON string using JSONPath syntax to navigate through elements and attributes |
| a!keys() | a!keys(value) | List | fnc_informational_a_keys.html | Returns the keys of the provided map, dictionary, CDT, or record |
| a!localVariables() | a!localVariables(localVar1, localVarN, expression) | Any Type | fnc_evaluation_a_localvariables.html | Defines one or more local variables for use within an expression |
| a!map() | a!map(key1, keyN) | Map | fnc_system_map.html | Creates a map of values with each value stored at the corresponding string key |
| a!match() | a!match(value, equals, then, whenTrue, then, default) | Any Type | fnc_logical_match.html | Evaluates a value against multiple conditions and returns a result based on the first match found |
| a!measure() | a!measure(field, function, alias, label, filters, formatValue) | Measure | Measure_Component.html | Determines the numerical values to display on a query, chart, or KPI by performing calculations on record fields |
| a!pagingInfo() | a!pagingInfo(startIndex, batchSize, sort) | PagingInfo | fnc_system_a_paginginfo.html | Creates a PagingInfo value for controlling data pagination and sorting in grids, queries, and data subsets |
| a!queryFilter() | a!queryFilter(field, operator, value, applyWhen) | QueryFilter | fnc_system_a_queryfilter.html | Creates a QueryFilter value for filtering record data or data store entities in queries, grids, charts, and user filters |
| a!queryLogicalExpression() | a!queryLogicalExpression(operator, logicalExpressions, filters, ignoreFiltersWithEmptyValues) | LogicalExpression | fnc_system_a_querylogicalexpression.html | Creates a LogicalExpression that determines how multiple filter conditions are combined in a query using AND, OR, or AND_ALL operators |
| a!queryRecordByIdentifier() | a!queryRecordByIdentifier(recordType, identifier, fields, relatedRecordData) | Record Type | fnc_system_a_queryrecordbyidentifier.html | Executes a query on a specific record identifier and returns that record's data, including optional related record data |
| a!queryRecordType() | a!queryRecordType(recordType, fields, filters, pagingInfo, fetchTotalCount, relatedRecordData) | Map with fields: success (Boolean), data (List of Records or List of Maps), startIndex (Integer), batchSize (Integer), sort (List of SortInfo), totalCount (Integer), identifiers (List of Integer or List of Text), errorCode (Text) | fnc_system_queryrecordtype.html | Executes a query on a given record type and returns the result, supporting both selection and aggregation of record data |
| a!recordData() | a!recordData(recordType, filters, relatedRecordData, fields) | RecordData | fnc_system_recorddata.html | References a set of records from a record type and allows additional filtering in read-only grids, charts, or selection components |
| a!relatedRecordData() | a!relatedRecordData(relationship, limit, sort, filters) | List of RelatedRecordData | fnc_system_relatedrecorddata.html | References a one-to-many relationship on a record type and enables additional filtering, sorting, and limiting of the related record set |
| a!save() | a!save(target, value) | Save | fnc_evaluation_save.html | Updates a target variable with a given value within a component's saveInto parameter during user interface interactions |
| a!subtractDateTime() | a!subtractDateTime(startDateTime, years, months, days, hours, minutes, seconds, useProcessCalendar, processCalendarName) | Date and Time | fnc_date_and_time_subtractdatetime.html | Subtracts specified time increments from a starting date/time value and returns the resulting date and time |
| a!toJson() | a!toJson(value, removeNullOrEmptyFields) | Text | fnc_system_a_tojson.html | Converts a value into a JSON string, with optional removal of null or empty fields |
| a!update() | a!update(data, index, value) | Any Type | fnc_array_a_update.html | Inserts new values or replaces existing values at the specified index or field name and returns the resulting updated data |
| and() | and(value) | Boolean | fnc_logical_and.html | Returns true if all inputs are true; returns false if at least one input is false |
| append() | append(array, value) | Any Type Array | fnc_array_append.html | Appends a value or values to the given array and returns the resulting array |
| apply() | apply(function, list, context) | Any Type Array | fnc_looping_apply.html | Calls a rule or function for each item in a list and provides any contexts specified |
| choose() | choose(key, choice1, choiceN) | Any Type | fnc_logical_choose.html | Evaluates the choice argument at the given index and returns the result |
| cleanwith() | cleanwith(text, with) | Text | fnc_text_cleanwith.html | Returns the specified text minus any characters not in the list of valid characters |
| concat() | concat(text) | Text | fnc_text_concat.html | Concatenates the specified strings into one string without a separator |
| contains() | contains(array, value) | Boolean | fnc_set_contains.html | Checks whether an array contains the specified value |
| count() | count(value) | Number | fnc_statistical_count.html | Returns the number of items in all arrays passed to the function |
| date() | date(year, month, day) | Date | fnc_date_and_time_date.html | Converts year, month, and day integer values into a date data type |
| dateTime() | dateTime(year, month, day, hour, minute, second, millisecond) | Date and Time | fnc_date_and_time_datetime.html | Converts the given Date and Time into a serial number that holds the Date and Time data type |
| datevalue() | datevalue(value) | Date with Timezone | fnc_date_and_time_datevalue.html | Converts a value to a date |
| difference() | difference(array1, array2) | Any Type Array | fnc_set_difference.html | Returns the values in array1 and not in array2 |
| edate() | edate(starting_date, months) | Date | fnc_date_and_time_edate.html | Returns the date that is the specified number of months before or after a given starting date |
| eomonth() | eomonth(starting_date, months) | Date | fnc_date_and_time_eomonth.html | Returns the date for the last day of the month that is the number of months before or after the given starting date |
| false() | false() | Boolean | fnc_logical_false.html | Returns the Boolean value false |
| filter() | filter(predicate, list, context) | Any Type Array | fnc_looping_filter.html | Calls a predicate for each item in a list and returns any items for which the returned value is true |
| find() | find(search_text, within_text, start_num) | Number | fnc_text_find.html | Searches text for a substring and returns the positional index of the first character of the first match |
| group() | group(groupId, property) | Text | fnc_people_group.html | Returns information for a specified group based on the provided group ID and property parameter |
| if() | if(condition, valueIfTrue, valueIfFalse) | Any Type | fnc_logical_if.html | Returns valueIfTrue if the condition evaluates to true; otherwise returns valueIfFalse |
| index() | index(data, index, default) | Any Type | fnc_array_index.html | Returns data[index] if it is valid or else returns the default value |
| insert() | insert(array, value, index) | Any Type Array | fnc_array_insert.html | Inserts a value into the given array at a specified index and returns the resulting array |
| intersection() | intersection(array1, array2) | Any Type Array | fnc_set_intersection.html | Returns only those elements that appear in all of the given arrays |
| isnull() | isnull(value) | Boolean | fnc_informational_isnull.html | Returns true if value is null, false otherwise |
| left() | left(text, num_chars) | Text | fnc_text_left.html | Returns a specified number of characters from the beginning of a text string |
| len() | len(text) | Number | fnc_text_len.html | Returns the length in characters of the text |
| length() | length(array) | Integer | fnc_array_length.html | Returns the number of elements in an array, excluding null values in most cases |
| loggedInUser() | loggedInUser() | User | fnc_people_loggedinuser.html | Returns the current user logged in to the application |
| lower() | lower(text) | Text | fnc_text_lower.html | Converts all characters in the text into lowercase |
| max() | max(number) | Decimal | fnc_statistical_max.html | Returns the maximum of the specified number(s) |
| merge() | merge(list) | Any Type | fnc_looping_merge.html | Takes a variable number of lists and merges them into a single list that is the size of the largest list provided |
| min() | min(number) | Decimal | fnc_statistical_min.html | Returns the minimum value from the specified number(s) or array of numbers |
| not() | not(value) | Boolean | fnc_logical_not.html | Converts true into false, and false into true |
| now() | now() | Date and Time with Timezone | fnc_date_and_time_now.html | Returns the current date and time as a serial number |
| or() | or(value) | Boolean | fnc_logical_or.html | Returns true if any inputs are true; returns false if all inputs are false |
| property() | property(bean, nameOfProperty, valueIfMissing) | Any Type | fnc_scripting_property.html | Extracts a bean's property value using a specified key name, returning a default value if the property is not present |
| rand() | rand(count) | Decimal | fnc_mathematical_rand.html | Returns a random number between 0 and 1 based on an even probability distribution, which is seeded by the transaction time |
| reduce() | reduce(function, initial, list, context) | Any Type | fnc_looping_reduce.html | Calls a rule or function for each item in a list, passing the result of each call to the next one, and returns the value of the last computation |
| remove() | remove(array, index) | Any Type Array | fnc_array_remove.html | Removes the value at a given index from an array and returns the resulting array |
| right() | right(text, num_chars) | Text | fnc_text_right.html | Returns a specified number of characters from the text, starting from the last character |
| split() | split(text, separator) | Text Array | fnc_text_split.html | Splits text into a list of text elements, delimited by the text specified in the separator |
| stripwith() | stripwith(text, with) | Text | fnc_text_stripwith.html | Returns the provided text with any characters from the invalid characters list removed |
| substitute() | substitute(text, find, replace_with) | Text | fnc_text_substitute.html | Substitutes a specific part of a string with another string |
| text() | text(value, format) | Text | fnc_text_text.html | Converts Number, Date, Time, or Date and time values into formatted text strings |
| time() | time(hour, minute, second, millisecond) | Time | fnc_date_and_time_time.html | Converts the given time into an equivalent time value |
| todate() | todate(value) | Date with Timezone | fnc_conversion_todate.html | Converts a value to Date with Timezone |
| todatetime() | todatetime(value) | Date and Time with Timezone | fnc_conversion_todatetime.html | Converts a value to Date and Time with Timezone format |
| today() | today() | Date with Timezone | fnc_date_and_time_today.html | Returns the current day in Greenwich Mean Time (GMT) |
| tostring() | tostring(value) | Text | fnc_conversion_tostring.html | Converts a value to Text with array values concatenated into one string |
| touniformstring() | touniformstring(value) | Text | fnc_conversion_touniformstring.html | Converts a value or list to text, preserving the original scalar or array structure |
| trim() | trim(text) | Text | fnc_text_trim.html | Removes all unnecessary spaces from the text leaving only single spaces between words |
| true() | true() | Boolean | fnc_logical_true.html | Returns the Boolean value true |
| union() | union(array1, array2) | Any Type Array | fnc_set_union.html | Returns all unique elements from the given arrays |
| upper() | upper(text) | Text | fnc_text_upper.html | Converts all letters in the text into uppercase |
| user() | user(username, property) | Text | fnc_people_user.html | Returns information for a user based on their username and a specified property field |
| where() | where(booleanArray, default) | Integer Array | fnc_array_where.html | Returns the indexes where the values in the input array are true |
| wherecontains() | wherecontains(values, array) | Integer Array | fnc_array_wherecontains.html | Receives one or more values and returns an array of indexes that indicate the position of the values within the array |

---

## Looking Up a Function or Component Not Listed Here

`functions.json` maps every function and component Appian documents to its page. Keys are lowercase; components are in it too (`a!textfield` → `/suite/help/26.6/Text_Component.html`).

```bash
VERSION="26.6"   # the configured version
curl -sL "https://docs.appian.com/suite/help/$VERSION/functions.json" > /tmp/appian-functions-$VERSION.json
DOC_PATH=$(jq -r '.["a!queryrecordtype"]' /tmp/appian-functions-$VERSION.json)
[ "$DOC_PATH" != "null" ] && curl -sL "https://docs.appian.com$DOC_PATH"
```

- `null` is definitive: Appian does not document the name. It is a plug-in function at best (e.g. `regexmatch()`, which works only on a site with that plug-in) or an undocumented internal.
- `-L` follows version redirects (26.5 redirects to 26.6). If the configured version is missing, use 26.6.
- The documentation search tool, when available, answers recipes and "how do I" questions (semantic, cross-version; 300 requests/day, 60/minute). It cannot prove a function or component does not exist: searching "regexmatch" returns `like()`. Check any function or component a search result relies on in `functions.json` before using it. After an authentication error, stop using the tool for the session.
- If `functions.json` cannot be fetched, do not fall back to the search tool for an existence check — proceed from this file and tell the user what could not be verified.

---

## JSON Functions

```sail
/* Convert to JSON */
a!toJson(
  value: a!map(name: "John", age: 30),
  removeNullOrEmptyFields: true
)

/* Parse from JSON */
a!fromJson('{"name":"John","age":30}')

/* Extract with JSONPath */
a!jsonPath(value: local!json, expression: "$.employees[0].name")
/* Returns JSON text (e.g. "\"John\"" with the quotes); wrap in a!fromJson() for the plain value */
a!fromJson(a!jsonPath(value: local!json, expression: "$.employees[0].name"))  /* "John" */
```

`a!jsonPath`'s parameters are `value` and `expression`. There is no `json:` parameter: an unknown keyword is ignored, so `json: local!data` leaves `value` empty and the call fails with "The value parameter must not be null or empty".

---

## Text Character Filtering: cleanwith() vs stripwith()

These functions have opposite behavior.

| Function | Keeps | Example |
|---|---|---|
| `cleanwith(text, with)` | only the characters in `with` | `cleanwith("(555) 555-5555", "0123456789")` → `"5555555555"` |
| `stripwith(text, with)` | everything except the characters in `with` | `stripwith("Hello-World_123", "-_")` → `"HelloWorld123"` |

Use `cleanwith()` to extract allowed characters (digits from a phone number) and `stripwith()` to remove known characters or to detect invalid ones: what is left after stripping the allowed set is the invalid part.

```sail
/* ✅ Phone number: extract digits, check the count */
a!localVariables(
  local!digitCount: len(cleanwith(ri!phoneNumber, "0123456789")),
  and(local!digitCount >= 10, local!digitCount <= 15)
)

/* ✅ Only allowed characters: nothing left after stripping them */
a!isNullOrEmpty(stripwith(ri!email, "abcdefghijklmnopqrstuvwxyz0123456789@.-_+"))
stripwith("(555) 555-ABCD", "0123456789()-. +")  /* "ABCD": the invalid characters */

/* ❌ WRONG: stripwith() to extract digits REMOVES them */
stripwith("(555) 555-5555", "0123456789")  /* "() -" */
```

---

## contains() Usage

```sail
/* Simple array check */
contains({"id", "title"}, "title")  /* Returns true */

/* Check a field across a list of maps or records */
contains(local!items.name, "Alice")
contains(local!records['recordType!Employee.fields.firstName'], "Alice")
```

---

## Appian-Specific Gotchas

### find() - 1-indexed, Returns 0 (not -1)

```sail
/* ✅ CORRECT - Check for > 0 */
if(find("@", ri!email) > 0, "has @", "missing @")

/* ❌ WRONG - JavaScript habit (checking for -1) */
if(find("@", ri!email) <> -1, "has @", "missing @")  /* WRONG! Returns 0, not -1 */

/* Returns position (1-indexed) or 0 if not found */
find("@", "user@example.com")  /* Returns 5 */
find("z", "hello")  /* Returns 0 (NOT -1!) */
```

### union() - Validator Array Coercion Workaround

When passing list-type rule inputs to validators in expression rules, Appian's validator sometimes treats them as scalar 0, causing errors like "Cannot apply operator [IN] to field [id] when comparing to value [0]".

**Workaround:** Use `union(ri!listInput, ri!listInput)` to force array type:

```sail
a!queryRecordType(
  recordType: 'recordType!Case',
  fields: 'recordType!Case.fields.id',
  filters: a!queryFilter(
    field: 'recordType!Case.fields.id',
    operator: "in",
    value: union(ri!caseIds, ri!caseIds)  /* Forces array type for validator */
  ),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
)
```

This is specific to expression rule validators.

### Short-Circuit Evaluation - Put the Guard First

`and()` and `or()` short-circuit: they evaluate their arguments left to right, one at a time, and stop at the first `false` (`and`) or the first `true` (`or`). Null arguments are ignored. A guard placed first therefore protects the arguments after it; argument order matters.

```sail
/* ✅ CORRECT - guard first: on an empty list and() stops at false */
and(a!isNotNullOrEmpty(local!data), local!data.type = "Contract")

/* ✅ ALSO CORRECT - if() evaluates only the branch it takes */
if(a!isNotNullOrEmpty(local!data), local!data.type = "Contract", false)

/* ❌ WRONG - the risky argument runs before the guard */
and(local!data.type = "Contract", a!isNotNullOrEmpty(local!data))  /* errors on an empty list */
```

`and(false, {1}[5] = 1)` returns `false`; `and(true, {1}[5] = 1)` raises "Invalid index (5) for list".

For complete patterns and common scenarios, see [short-circuit-patterns.md](short-circuit-patterns.md).

---

## Array Functions Detail

### index()

**Signature:** `index(data, index, default)`

Returns value(s) at specified index/indices from array, dictionary, map, CDT, or record.

**Parameters:**
- `data` - Array, dictionary, map, CDT, or record
- `index` - Integer (for arrays), text (for dictionaries/maps/fields), or array of indices
- `default` - Optional. Value to return if index invalid (must match element type)

**Returns:** Value at index, or default if invalid

**Basic Usage:**
```sail
/* Array indexing (1-based) */
index({10, 20, 30}, 2, null)  /* Returns 20 */

/* Multiple indices */
index({10, 20, 30}, {1, 3}, null)  /* Returns {10, 30} */

/* Get property from array of maps */
index(local!items, "name", {})  /* All name values */

/* Safe access with wherecontains */
index(local!items, wherecontains(local!targetId, local!items.id), null)
```

**Important Gotchas:**

⚠️ **Dictionary behavior:** When data is a dictionary and index not found, the default is IGNORED and null is returned.

⚠️ **Cannot use in saveInto:** You cannot use `index()` to specify the index for a saveInto parameter. Use square brackets instead:
```sail
/* ❌ WRONG */
a!save(index(local!items, 2), newValue)

/* ✅ CORRECT */
a!save(local!items[2], newValue)
```

**Advanced Usage:**
```sail
/* Index into CDT with field name */
index(ri!customer, "firstName", "Unknown")

/* Index into record with field reference */
index(ri!record, 'recordType!Case.fields.statusId', null)

/* Dictionary with mixed key types requires string index */
index({1: "a", "2": "b"}, "1", null)  /* String index required */
```

**For detailed array manipulation patterns, see [array-patterns.md](array-patterns.md).**

### where()

**Signature:** `where(booleanArray, default)`

Returns the 1-based indices where values in the array are true.

**Parameters:**
- `booleanArray` - Array of boolean values to test
- `default` - Optional. Value to return if no true values found

**Returns:** Array of integers (indices where values are true)

**Behavior:**
```sail
/* Basic usage */
where({true, false, true})  /* Returns {1, 3} */

/* With default */
where({false, false}, 999)  /* Returns {999} */
where({false, false})  /* Returns {} (empty) */

/* Null handling */
where({true, false, null, true})  /* Returns {1, 4} (null treated as false) */

/* Common pattern with comparisons */
where(mod({13, 24, 35, 46}, 2) = 0)  /* Returns {2, 4} (even numbers) */

/* Combined with index() */
index(
  ri!employees.firstName,
  where(ri!employees.department = "Finance", -1),
  "None"
)  /* Returns Finance employee names, or "None" if none */
```

**For wherecontains() patterns and deriving data from ID arrays, see [array-patterns.md](array-patterns.md).**

---

## a!match() and a!forEach() Quick Reference

### a!match() - Pattern Matching

```sail
/* Colour by a status label (read through the status relationship) */
a!match(
  value: local!case['recordType!Case.relationships.status.fields.label'],
  equals: "Active", then: "#059669",
  equals: "Pending", then: "#D97706",
  default: "#6B7280"
)

/* With whenTrue for range-based conditions */
a!match(
  value: local!score,
  whenTrue: fv!value >= 90, then: "A",
  whenTrue: fv!value >= 80, then: "B",
  whenTrue: fv!value >= 70, then: "C",
  default: "F"
)
```

Every `equals:` or `whenTrue:` must be followed by a `then:` keyword. Writing `equals: "Active", "#059669"` fails with "Keywords must be used for parameters".

**For complete a!match() patterns (equals vs whenTrue, status lookups, range comparisons), see [match-foreach-patterns.md](match-foreach-patterns.md).**

### a!forEach() - Iteration

```sail
a!forEach(
  items: local!data,
  expression: a!map(
    id: fv!item.id,
    label: fv!item.name,
    isFirst: fv!isFirst,
    isLast: fv!isLast,
    position: fv!index,
    total: fv!itemCount
  )
)
```

**Available function variables:**
- `fv!item` - Current item
- `fv!index` - Current position (1-based)
- `fv!isFirst` - True if first item
- `fv!isLast` - True if last item
- `fv!itemCount` - Total number of items

**For complete fv! variable reference and iteration patterns, see [match-foreach-patterns.md](match-foreach-patterns.md).**

### a!map() - Create Dictionary/Map Structures

**Use for:** Creating key-value pair structures (maps/dictionaries)

**Signature:** `a!map(key1: value1, key2: value2, ...)`

**Returns:** Map (dictionary)

```sail
a!localVariables(
  local!user: a!map(
    firstName: "John",
    isActive: true,
    address: a!map(city: "Springfield")  /* maps nest */
  ),
  local!users: {a!map(id: 1, name: "Alice"), a!map(id: 2, name: "Bob")},  /* a list of maps */
  {
    local!user.firstName,          /* "John" — dot notation */
    local!user["address"].city,    /* "Springfield" — bracket notation */
    local!users.name               /* {"Alice", "Bob"} */
  }
)
```

**⚠️ NOT for looping:** `a!map()` creates data structures. Use `a!forEach()` to iterate over arrays.

---

## Type Conversion Functions

| Function | Returns | Use Case |
|----------|---------|----------|
| `tointeger(value)` | Integer | IDs, counts, interval-to-number; rounds decimals to the nearest integer |
| `todecimal(value)` | Decimal | Currency, percentages |
| `tostring(value)` | Text (single string) | Display text (merges arrays!) |
| `touniformstring(array)` | Text array | Preserve array structure |
| `toboolean(value)` | Boolean | Flag conversion |
| `todate(value)` | Date | Date casting |
| `todatetime(value)` | DateTime | DateTime casting |
| `totime(value)` | Time | Time casting |
| `touser(value)` | User | User reference from username text |
| `togroup(value)` | Group | Group reference |
| `cast(typeNumber, value)` | Varies | General-purpose cast using type number or `'type!{namespace}typeName'` |
| `typeof(value)` | Number | Get the type number of a value |
| `typename(typeNumber)` | Text | Get the type name from a type number |

**Key Considerations:**
- Some casts lose information: `tointeger()` rounds a Decimal to the nearest integer (`tointeger(123.45)` = `123`, `tointeger(123.56)` = `124`, `tointeger(1.5)` = `2`), but truncates when converting text (`tointeger("1.56")` = `1`). Use `floor()` when you need truncation
- Comparison operators auto-normalize types: Integer vs. Decimal promotes to Decimal; any type vs. Text promotes to Text
- `tostring({1, 2})` returns `"1; 2"` (single string). Use `touniformstring({1, 2})` to get `{"1", "2"}` (array)

**Examples:**
```sail
/* Basic conversions */
tointeger("123")  /* Returns 123 */
todecimal("123.45")  /* Returns 123.45 */
tointeger(123.45)  /* Returns 123 */
tointeger(123.56)  /* Returns 124 (rounds, does not truncate) */
tointeger("1.56")  /* Returns 1 (text is truncated) */

/* Array to string - GOTCHA */
tostring({1, 2, 3})  /* Returns "1; 2; 3" (single string) */
touniformstring({1, 2, 3})  /* Returns {"1", "2", "3"} (array) */

/* Type introspection */
typeof(123)  /* Returns type number for Integer */
typename(typeof(123))  /* Returns "Number (Integer)" */

/* General-purpose casting */
cast(typeof(a!map()), ri!record)  /* Cast record to map */
cast('recordType!Employee', ri!employeeMap)  /* Cast map to record */
```

**For array type initialization (empty arrays), see [array-patterns.md](array-patterns.md).**

**For date/time type compatibility in query filters, see [date-time-patterns.md](date-time-patterns.md).**

---

## Boolean Functions and Literals

Appian has both the literals `true`/`false` and the functions `true()`/`false()`, which return the same values. Prefer the literals: `local!isActive: true`, not `local!isActive: true()`.

---

## Mathematical & Random Functions

### rand()

**Syntax:**
- `rand()` - Returns a single decimal between 0 and 1 (e.g., 0.3483318)
- `rand(n)` - Returns an array of n decimals between 0 and 1

**Examples:**
```sail
rand()  /* Returns: 0.3483318 */
rand(5)  /* Returns: {0.1814373, 0.8513633, 0.9319652, 0.1100233, 0.5996339} */
tointeger(floor(rand() * 100)) + 1  /* Random integer 1-100 */
```

Use `floor()`, not a bare `tointeger()`, to scale: `tointeger()` rounds, so `tointeger(rand() * 100) + 1` gives 1-101 with the end values half as likely.

---

## Null Checking Functions

```sail
/* Check if null or empty */
a!isNullOrEmpty(value)  /* Returns true if null, "", or {} */

/* Check if has value */
a!isNotNullOrEmpty(value)  /* Returns true if has content */

/* Provide default for null */
a!defaultValue(value, fallback)  /* Returns fallback if value is null */
```

---

## Local Variables and State Management

### a!localVariables()

**Use for:** Declaring local variables within an expression to store intermediate values

**Signature:** `a!localVariables(local!var1: value1, local!var2: value2, ..., expression)`

**Returns:** Result of the final expression

Local variables are evaluated in order: a later variable can reference an earlier one, but not the reverse.

```sail
a!localVariables(
  local!x: 10,
  local!y: local!x + 5,  /* ✅ references local!x, defined earlier */
  local!x * local!y      /* the final argument is the result: 150 */
)
```

---

### a!save()

**Use for:** Updating variable values in interface interactions (button clicks, field changes)

**Signature:** `a!save(target, value)`

**Parameters:**
- `target` - Variable to update (local! or ri!)
- `value` - New value to assign

**Returns:** Null (used for side effect only)

```sail
a!buttonWidget(
  label: "Save",
  saveInto: {
    a!save(local!isModified, true),
    /* a conditional save: if() picks which a!save runs */
    if(
      local!isValid,
      a!save(local!saved, true),
      a!save(local!error, "Invalid input")
    )
  }
)

/* List updates */
a!save(local!items, append(local!items, ri!newItem))           /* append */
a!save(local!items[2], "New Value")                            /* one index */
a!save(local!items, remove(local!items, local!indexToRemove))  /* remove */
```

---

## Query Functions (Record Data)

Signatures are in the table above; query patterns (fields, paging, sorting, filters, relationships, aggregations) live in [query-record-type-patterns.md](query-record-type-patterns.md). `a!recordData()` is the source for a grid or chart; `a!queryRecordType()` returns `.data` for an expression.

```sail
a!queryRecordType(
  recordType: 'recordType!Order',
  fields: a!aggregationFields(
    groupings: a!grouping(
      field: 'recordType!Order.relationships.status.fields.label',
      alias: "statusLabel"
    ),
    measures: {
      a!measure(
        function: "COUNT",
        field: 'recordType!Order.fields.id',  /* field is REQUIRED even for COUNT */
        alias: "orderCount"
      ),
      a!measure(
        function: "SUM",
        field: 'recordType!Order.fields.amount',
        alias: "totalAmount"
      )
    }
  ),
  pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 100)
)
```

**Valid a!measure() functions:**
- `"COUNT"` - Count records
- `"SUM"` - Sum numeric field
- `"MIN"` - Minimum value
- `"MAX"` - Maximum value
- `"AVG"` - Average numeric field
- `"DISTINCT_COUNT"` - Count distinct values
