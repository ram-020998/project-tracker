# Expression Rules: Creating Them and Their Test Cases

The `createExpressionRule` call and saved test cases. Rule design — when to extract a rule, naming,
inputs, outputs, testing, breaking changes and pitfalls — is in `expressions.md`
"Expression Rule Design".

## Create JSON Schema

```json
{
  "name": "CM_GetFullName",
  "description": "Returns full name by concatenating first and last name with a space.",
  "inputs": [
    {"name": "firstName", "type": "Text", "description": "Person's first name"},
    {"name": "lastName", "type": "Text", "description": "Person's last name"}
  ],
  "expression": "ri!firstName & \" \" & ri!lastName"
}
```

- `name` (required) — `PREFIX_PascalCase` (see `expressions.md` "Naming")
- `description` (optional but recommended) — what the rule returns
- `inputs` (optional) — rule input parameters
- `expression` (optional) — the expression body, with no leading `=`

## Rule Inputs

Each input needs:
- `name` — camelCase; it becomes the `ri!` reference in the body
- `type` — an Appian type name: `Text`, `Number (Integer)`, `Number (Decimal)`, `Boolean`, `Date`,
  `Date and Time`, `Time`, `User`, `Group`
- `description` (optional)

For a record type input, use the `typeReference` string from the record type's details (get the record
type to find it).

## Expression Body

- Reference inputs with `ri!` and the exact input name.
- Call other rules with named inputs: `rule!CM_GetFullName(firstName: "Jane", lastName: "Doe")`,
  `rule!CM_IsEligibleForEscalation(caseRecord: rv!record)`.
- Reference constants: `cons!CM_STATUS_OPEN_ID`.
- Reference record types in the UUID-qualified form (`expressions.md` "Record Type References").

## Test Cases

Test cases save a set of inputs (and optionally expected outputs) against an expression rule so the
platform can re-run them to verify the rule behaves correctly. Create them after saving a rule with
non-trivial logic; skip them for trivial one-liners.

### Assertion Types

There are three modes — choose based on how much you want to verify:

- **NO_ERRORS** (default) — passes if the rule evaluates without throwing. Use when you just want to confirm the rule runs cleanly with a given set of inputs.
- **EXPECTED_OUTPUT** — passes if the rule's return value matches an expected value. Use when you know the exact output for a given input.
- **RESULT_ASSERTIONS** — passes if a custom SAIL expression over the result returns true. Use for range checks, contains checks, or other conditions that can't be expressed as a single equality.
