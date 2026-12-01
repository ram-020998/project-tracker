# SAIL Validation Checkpoint

`validateExpression` checks SAIL without saving it, so syntax and reference errors surface before an object exists. Validating first is optional: `createInterface`, `updateInterface`, `createExpressionRule` and `updateExpressionRule` also validate and refuse on error (see the next section). Use `validateExpression` to check a draft or a fragment cheaply.

---

## Rule Inputs: Declare Them as `bindings`

`validateExpression` takes `bindings` that declare the rule inputs an expression reads. With them, `ri!` references validate as written, and a misspelled `ri!` is reported. There is no need to swap `ri!` for `local!` to validate.

```json
{
  "expression": "<SAIL that reads ri!caseId>",
  "bindings": [{"name": "caseId", "domain": "ri", "type": "Number (Integer)"}],
  "isInterface": true
}
```

- Each binding takes `name`, `domain` and `type`. Declare every input the expression reads, with the same type you give the object's `inputs`.
- Set `isInterface: true` for a component tree (anything using `a!formLayout`, or reading `env!features`). Without it, an interface expression fails with "Could not find variable 'env!features'". Leave it false for an expression rule body.
- Without `bindings`, every `ri!` reference fails with "Unresolved reference(s): ri!x", even when the object declares the input.

---

## What createInterface / updateInterface Validate (and the Evaluation Blind Spot)

The `createInterface` and `updateInterface` MCP tools run three layers of validation. The first two cover the **entire** expression; the third does not.

1. **Parse** — parses the expression, catching syntax errors (unbalanced delimiters, malformed keywords) **anywhere** in the expression.
2. **Design guidance** — runs Appian's built-in design checks for issues like invalid keywords and non-existent functions, across the **whole** expression. In Appian's human UI these are only warnings; for agents the MCP tools are stricter and treat them as blocking. **Exception:** an interface may have pre-existing design warnings, so `updateInterface` blocks only when the change introduces **new** warnings.
3. **Evaluation** — actually evaluates the expression. By default the rule inputs are **null**, but you can pass `testInputs`, which are **stored as the interface's default inputs** (this is how you create an interface that is intentionally designed to error on null input). Evaluation catches runtime issues (null handling, type mismatches, **missing required parameters**, etc.) — **but only for the parts of the expression that are active under the inputs used.**

**The blind spot:** because evaluation only exercises the active branches, a runtime error that would occur *every single time* a branch renders — e.g., a component missing a required parameter — is **not caught** if that branch is inactive under the default inputs. Parse and design guidance won't catch it either (it's a valid-looking, existing component). It passes creation cleanly, then fails the first time a user triggers that branch.

**Common branches that stay inactive under default (null) inputs:**
- **Create vs. update forms** — one interface driven by an `isUpdate` flag; with null inputs only one branch (or neither) renders.
- **`showWhen` / `if()` gated sections** — shown only when a status, role, or record value is set.
- **Editable-mode toggles** — sections that switch to input components only when an "edit" flag is true.
- **Components fed by a record input** — a grid/dropdown whose data depends on `ri!record` being populated.

**Required follow-up: `testInterface` to exercise the inactive branches.**

After creating an interface with conditional rendering, call `testInterface` with inputs chosen to render the branches that the default inputs do **not** exercise, and inspect `diagnostics.error`:

```
Interface with `ri!isUpdate` (Boolean) and `ri!record`, default testInputs null:
  Creation evaluated the isUpdate=false path only.
  → testInterface(inputs: { isUpdate: true, record: <sample> })  exercises the update path.
  Check diagnostics.error (and the component tree) for that combination.
```

Repeat for each combination needed to cover every conditionally-rendered branch. An interface whose entire tree already renders under the default inputs needs no follow-up.

See `tools-mcp.md` for `testInterface` mechanics.

---

## Calling validateExpression

**Call `validateExpression` MCP tool:**

```json
{
  "expression": "<full SAIL expression string>",
  "bindings": null
}
```

Pass `bindings` (above) when the expression reads `ri!`.

**Expected responses:**

✅ **Success** (no errors):
```json
{
  "hasErrors": false,
  "hasWarnings": false,
  "errors": [],
  "warnings": []
}
```

❌ **Failure** (has errors):
```json
{
  "hasErrors": true,
  "hasWarnings": false,
  "errors": [
    {"source": "expression", "message": "Expression evaluation error : Unmatched open parenthesis (", "severity": "ERROR"}
  ],
  "warnings": []
}
```

### Example: an invalid `header` value

```json
{"source": "expression", "message": "at function a!headerContentLayout: A header content layout has an invalid value for \"header\". Header must be null, a billboard, a card, or a list of billboards or cards. Received MultiColumnLayout.", "severity": "ERROR"}
```

**Fix:** `header` accepts only `a!billboardLayout`, `a!cardLayout`, or a list of them, so wrap the `a!columnsLayout` in an `a!cardLayout` (or move the columns into `contents`). See layouts/header-content-layout-instructions.md "Header Parameter".

---

## Common Validation Errors and Fixes

| Error Type | Common Cause | Fix |
|------------|-------------|-----|
| Parse error: "unexpected token" | Missing/extra parentheses, brackets | Balance delimiters |
| Discovery error: "unknown variable ri!xyz" | Typo in rule input name (reported by `validateExpression` when the inputs are passed as `bindings`) | Match input parameter name exactly |
| Discovery error: "unknown function abc()" | Function doesn't exist | Check anti-hallucination list, use alternative |
| Eval error: "type mismatch" | Wrong type (Text vs Number) | Apply explicit casting (`tointeger()`, `todecimal()`, `tostring()`) |
| Parse error: "parameter 'x' expects Y" | Wrong parameter type | Check component-reference.md for correct type |
| "Missing Keyword Syntax ... rule!X" | A rule called with positional arguments: `rule!X(43, "Yes")` | Name every argument: `rule!X(score: 43, answer: "Yes")`. Applies to every `rule!` call, including calls in a test or scratch rule |
| "Unrecognized Keyword ... sort" (or any keyword) | A parameter the function does not have, e.g. `sort:` directly on `a!queryRecordType` | Check the signature in function-reference.md; `sort` goes inside `a!pagingInfo` |
| "Unused Local Variables" | A `local!` that nothing reads, often left behind by an edit | Delete the local, or use it |
| "Incorrectly Scoped Variable ... save!value" | `save!value` read outside an `a!save()` argument, e.g. in an `if()` that picks which save to run | Read `save!value` only inside `a!save(target, value)`. To branch, put the `if()` inside the value: `a!save(local!end, if(a!isNullOrEmpty(local!end), local!start + 21, local!end))` |
| "Contains Undocumented Function" | An internal function such as `sort()` | Use the documented alternative (function-reference.md "Functions That Exist But Should NOT Be Used") |
| "Unresolved reference(s): fv!x" | A function variable the function does not provide | Look up the function's `fv!` names; `a!writeRecords` gives `fv!recordsUpdated` and `fv!error` |
| Eval error at save: "a!queryFilter ... When the value of operator is \"=\" value must not be null" / "identifier ... cannot be null" | Saving evaluates the expression with every input null unless you pass `testInputs` | Give each variable filter `applyWhen: a!isNotNullOrEmpty(...)`, and guard `a!queryRecordByIdentifier` with `if(a!isNullOrEmpty(ri!id), null, ...)`. The guard is also correct at runtime |

---

## Notes

- `validateExpression` runs parse, discovery and evaluation passes; it doesn't verify business logic correctness
- Use `testRule` or `testInterface` for runtime/integration testing (separate step after creation)
