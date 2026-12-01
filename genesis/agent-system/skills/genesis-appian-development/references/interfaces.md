# Interfaces

Which interface type to build (dashboard, summary view, form, record action form, wizard) and the
anti-patterns: `appian-workflow-patterns.md`. Dashboard, summary and form layout skeletons:
`ui-patterns.md`. This file covers writing the interface object.

Record references below use the short quoted form (`'recordType!Case.fields.title'`); a saved expression
must use the UUID-qualified form (`'recordType!{uuid}Case.fields.{uuid}title'`).

## Contents

- [Create JSON Schema](#create-json-schema)
- [Naming Conventions](#naming-conventions)
- [Input Patterns](#input-patterns)
- [Create/Update Form](#createupdate-form)
- [Showing and Editing One Record](#showing-and-editing-one-record)
- [Field Type to Component Mapping](#field-type-to-component-mapping)
- [Operation Sequence](#operation-sequence)
- [Conventions](#conventions)
- [Common Pitfalls](#common-pitfalls)
- [Test Cases](#test-cases)

## Create JSON Schema

```json
{
  "name": "CM_CaseForm",
  "description": "Create and update form for Case records",
  "inputs": [
    {"name": "record", "type": "record-type-reference-here"},
    {"name": "isUpdate", "type": "Boolean"},
    {"name": "cancel", "type": "Boolean"}
  ],
  "expression": "a!formLayout(titleBar: if(ri!isUpdate, \"Edit Case\", \"New Case\"), ...)"
}
```

## Naming Conventions

- **Prefix**: Application prefix + underscore (e.g., `CM_`)
- **Pattern**: `PREFIX_InterfacePurpose` in PascalCase, no spaces
- **Examples**:
  - `CM_Dashboard` — main application dashboard
  - `CM_CaseSummary` — summary view for a Case record
  - `CM_CaseForm` — create/update form for Cases
  - `CM_CaseActionReassign` — record action form
  - `CM_CaseGrid` — reusable grid component

## Input Patterns

### Standard Form Inputs

| Input | Type | Purpose |
|---|---|---|
| `record` | Record Type | The record data being created/edited |
| `isUpdate` | Boolean | `true` for edit, `false` for create |
| `cancel` | Boolean | Set by Cancel button for process flow control |

### Summary View Inputs

| Input | Type | Purpose |
|---|---|---|
| `record` | Record Type | The record to display |
| `identifier` | Integer | Record ID (alternative to full record) |

### Record Action Form Inputs

| Input | Type | Purpose |
|---|---|---|
| `record` | Record Type | The record being acted on |
| `cancel` | Boolean | Cancel flow control |

No `isUpdate` — record actions always operate on existing records.

### Dashboard Inputs

Usually none. Dashboards query their own data.

### Input Type References

For built-in types, use the friendly name: `Text`, `Number (Integer)`, `Number (Decimal)`, `Boolean`, `Date`, `Date and Time`, `Time`, `User`, `Group`, `Document`, `Folder`, `Encrypted Text`, `Map`

For record type inputs, use the `typeReference` string from the record type's details (get the record type to find it).

## Create/Update Form

ONE form creates and updates a record; the process model passes `isUpdate: false` for the create action
and `true` for the update action.

```sail
a!formLayout(
  titleBar: if(ri!isUpdate, "Edit Case", "New Case"),  /* a!formLayout has no label parameter; label: is silently dropped */
  contents: {
    a!sectionLayout(
      label: "Case Details",
      contents: {
        a!textField(
          label: "Title",
          value: ri!record['recordType!Case.fields.title'],
          saveInto: ri!record['recordType!Case.fields.title'],
          required: true
        ),
        a!dropdownField(
          label: "Priority",
          placeholder: "Select a priority",
          data: a!recordData(
            recordType: 'recordType!Priority',
            filters: a!queryFilter(field: 'recordType!Priority.fields.isActive', operator: "=", value: true)
          ),
          choiceLabels: 'recordType!Priority.fields.label',
          choiceValues: 'recordType!Priority.fields.id',
          value: ri!record['recordType!Case.fields.priorityId'],
          saveInto: ri!record['recordType!Case.fields.priorityId'],
          required: true
        ),
        a!pickerFieldUsers(
          label: "Assigned To",
          maxSelections: 1,
          value: ri!record['recordType!Case.fields.assignedTo'],
          saveInto: ri!record['recordType!Case.fields.assignedTo']
        )
      }
    )
  },
  buttons: a!buttonLayout(
    primaryButtons: a!buttonWidget(
      label: if(ri!isUpdate, "Save Changes", "Create Case"),
      style: "SOLID",
      submit: true
    ),
    secondaryButtons: a!buttonWidget(
      label: "Cancel",
      style: "OUTLINE",
      value: true,
      saveInto: ri!cancel,
      submit: true,
      validate: false
    )
  )
)
```

- **The primary key is never an input.** It is generated on create; show it, if at all, as display text
  in update mode. Fields such as the created date are read-only in update mode.
- `submit: true` closes the form and returns control to the process model. Validation runs before submit
  by default; Cancel sets `validate: false` — with validation on, empty required fields would block
  cancelling.
- Cancel saves `true` into `ri!cancel` so the process model can skip the record write.
- The primary button carries the action ("Create Case", "Save Changes"), not "Submit".
- Button styles are only `"SOLID"`, `"OUTLINE"`, `"GHOST"`, `"LINK"` — `components/button-instructions.md`.
- Choices for a lookup field come from its record type, never a hard-coded list — `dropdown-patterns.md`.
- A form that writes records itself (no process) instead of submitting: `write-records-patterns.md`.

## Showing and Editing One Record

Show the record in a **read-only summary view** built from display components — headings, rich text, tags,
card layouts — and let a **record action** open the create/update form above with `isUpdate: true`. Do not
show values in input fields set to `readOnly` or `disabled`: they look editable, still validate, and cost
performance.

```sail
a!localVariables(
  local!case: a!queryRecordByIdentifier(
    recordType: 'recordType!Case',
    identifier: ri!identifier,
    fields: {
      'recordType!Case.fields.title',
      'recordType!Case.fields.createdAt',
      'recordType!Case.relationships.status.fields.label',
      'recordType!Case.relationships.priority.fields.label',
      'recordType!Case.relationships.assignedToUser.fields.firstName',
      'recordType!Case.relationships.assignedToUser.fields.lastName'
    }
  ),
  a!headerContentLayout(
    header: a!cardLayout(
      contents: {
        a!headingField(text: local!case['recordType!Case.fields.title'], size: "LARGE", headingTag: "H1"),
        a!tagField(
          label: "Status",
          labelPosition: "COLLAPSED",
          tags: a!tagItem(
            text: a!defaultValue(local!case['recordType!Case.relationships.status.fields.label'], "N/A"),
            backgroundColor: "ACCENT"
          )
        )
      }
    ),
    contents: {
      a!sectionLayout(
        label: "Details",
        contents: {
          a!richTextDisplayField(
            label: "Priority",
            labelPosition: "ADJACENT",
            value: a!defaultValue(local!case['recordType!Case.relationships.priority.fields.label'], "N/A")
          ),
          a!richTextDisplayField(
            label: "Assigned To",
            labelPosition: "ADJACENT",
            value: if(
              a!isNullOrEmpty(local!case['recordType!Case.relationships.assignedToUser.fields.firstName']),
              "N/A",
              local!case['recordType!Case.relationships.assignedToUser.fields.firstName'] & " " &
                local!case['recordType!Case.relationships.assignedToUser.fields.lastName']
            )
          ),
          a!richTextDisplayField(
            label: "Created",
            labelPosition: "ADJACENT",
            value: if(
              a!isNullOrEmpty(local!case['recordType!Case.fields.createdAt']),
              "N/A",
              text(local!case['recordType!Case.fields.createdAt'], "MMM d, yyyy h:mm a")
            )
          )
        }
      )
    }
  )
)
```

- The "Edit Case" record action is usually a `relatedActionShortcuts` entry on the record view (no SAIL);
  placement options: `appian-workflow-patterns.md` "Surfacing Record Actions on Interfaces".
- Show lookup values through the relationship's `label`, a USER field's name through its `{fieldName}User`
  relationship, and `"N/A"` for an empty value.
- Related child records go in grids below the details — `ui-patterns.md` "Summary View Pattern".

### Alternative: edit in place

Only when the user must edit in place, use ONE component per field and toggle it — don't swap display and
input components with `if()`:

```sail
/* local!isEditing: false; local!title: a!defaultValue(local!case['recordType!Case.fields.title'], "") */
a!textField(label: "Title", value: local!title, saveInto: local!title, readOnly: not(local!isEditing)),
a!buttonLayout(
  primaryButtons: {
    a!buttonWidget(label: "Edit", style: "SOLID", saveInto: a!save(local!isEditing, true), showWhen: not(local!isEditing)),
    a!buttonWidget(
      label: "Save",
      style: "SOLID",
      saveInto: { a!writeRecords(...), a!save(local!isEditing, false) },
      showWhen: local!isEditing
    )
  },
  secondaryButtons: a!buttonWidget(
    label: "Cancel",
    style: "OUTLINE",
    /* reset every editable copy to the record's value */
    saveInto: { a!save(local!title, a!defaultValue(local!case['recordType!Case.fields.title'], "")), a!save(local!isEditing, false) },
    showWhen: local!isEditing
  )
)
```

Toggle `a!dropdownField` and `a!checkboxField` with `disabled: not(local!isEditing)` — they have no
`readOnly`. `a!writeRecords` details: `write-records-patterns.md`.

## Field Type to Component Mapping

| Field type | Input (form) | Display (summary view) |
|---|---|---|
| **TEXT** | `a!textField`; `a!paragraphField` for long text (>255 chars) | The value in `a!richTextDisplayField` |
| **INTEGER** | `a!integerField` | `tostring()` |
| **DECIMAL** | `a!floatingPointField` | `fixed()` or `dollar()` |
| **BOOLEAN** | `a!checkboxField` (no `readOnly` — use `disabled`) | `if(x, "Yes", "No")` — the raw value shows "true"/"false" |
| **DATE** | `a!dateField` | `text(date, "MMM d, yyyy")` |
| **DATETIME** | `a!dateTimeField` | `text(datetime, "MMM d, yyyy h:mm a")` → "Jul 1, 2026 8:34 AM" in the viewer's time zone. Unformatted, it shows the viewer's locale default with the zone: "7/1/2026 8:34 AM EDT" |
| **TIME** | No time input component exists; use `a!textField` | `text(time, "h:mm a")`, or `a!timeDisplayField` |
| **USER** | `a!pickerFieldUsers` with `maxSelections: 1` | The name through the `{fieldName}User` relationship (`firstName`, `lastName`), or `user(x, "firstName") & " " & user(x, "lastName")` |
| **Lookup FK** (`priorityId`, `statusId`) | `a!dropdownField` querying the lookup record type (no `readOnly` — use `disabled`); `dropdown-patterns.md` | The related `label` (`'recordType!Case.relationships.priority.fields.label'`) |

**USER fields:** never collect a username in an `a!textField`.

❌ `a!textField(label: "Assigned To (username)", value: local!assignedTo, saveInto: local!assignedTo, helpTooltip: "Enter username")`

✅ `a!pickerFieldUsers(label: "Assigned To", value: local!assignedTo, saveInto: local!assignedTo, maxSelections: 1)`

The picker validates that the user exists, offers type-ahead search, shows the full name and prevents
typos. A User value shown as text — in a text field or rich text — is the raw username ("john.smith"); a
read-only `a!pickerFieldUsers` shows the display name ("John Smith") with an avatar, so in the edit-in-place
pattern the same picker serves both modes.

## Operation Sequence

**Creating with inputs and expression:**
1. Generate the SAIL expression (no leading `=`).
2. Optionally call `validateExpression` first; declare the rule inputs in `bindings` so `ri!` references
   validate and a misspelled `ri!` is reported:
   `bindings: [{name: "record", domain: "ri", type: "..."}, {name: "isUpdate", domain: "ri", type: "Boolean"}]`.
   Details: `validation-checkpoint.md` "Rule Inputs: Declare Them as `bindings`".
3. Call `createInterface` with the `inputs` array and the `expression`; the expression references inputs
   via `ri!` names that match the input names. `createInterface` validates too and refuses on error.

**Updating an existing interface:**
1. Get the interface to see current state.
2. Modify inputs or expression as needed.
3. Call `updateInterface` with the modified payload (it validates and refuses on error; `validateExpression`
   with `bindings` beforehand is optional).

## Conventions

- One interface per purpose (don't combine unrelated views)
- Create separate interfaces for: dashboard, each summary view, each form, each record action
- Forms with Cancel need the cancel button to save `true` into `ri!cancel`
- Required fields before optional within sections
- Group fields by business meaning, not by data type

## Common Pitfalls

- **Setting expression before inputs** — expression fails if it references `ri!` variables that don't exist yet; provide both together or add inputs first
- **Mismatched `ri!` names** — expression references must exactly match input names
- **Wrong top-level layout** — `a!formLayout()` for forms, `a!headerContentLayout()` for dashboards/summaries
- **Plain-text record type names in a saved expression** — save the UUID-qualified form: `'recordType!{uuid}Name.fields.{fieldUuid}fieldName'`
- **Forgetting Cancel button on forms** — process model forms need Cancel to save into `ri!cancel`
- **Overloading a single interface** — keep dashboard, summary, and form separate

## Test Cases

Test cases save a set of input values against an interface so the platform can re-render it with those inputs and verify no rendering errors occur. Interface test cases always use NO_ERRORS assertion mode — they pass if the interface renders cleanly, fail if it throws a runtime error.

Create test cases after the interface expression is set, covering each meaningful input combination (e.g. different modes or states the interface can be in).

### Flow

1. Create test cases for the interface after the expression is saved
2. Run all test cases and check for rendering errors
3. If any fail, fix the expression or the test case inputs, then re-run
