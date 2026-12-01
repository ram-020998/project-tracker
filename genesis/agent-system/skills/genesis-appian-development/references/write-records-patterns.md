# Write Records Patterns

Patterns for saving data from interfaces to record types: inline writes with `a!writeRecords()` vs
process-based updates with `a!startProcess()`.

**Contents:** [Decision Tree](#decision-tree-inline-vs-process) ·
[The Form Template](#the-form-template-inline-awriterecords) ·
[How the write behaves](#how-the-write-behaves) · [Creating a record](#creating-a-record) ·
[Writing several records](#writing-several-records-in-one-save) ·
[Submit without saveInto](#-submit-without-saveinto) ·
[One smart service per evaluation](#one-smart-service-per-evaluation) ·
[What a!writeRecords() cannot do](#what-awriterecords-cannot-do) ·
[Process-Based Updates](#process-based-updates-with-astartprocess)

Record references below use the short quoted form (`'recordType!Order.fields.id'`) for readability. An
expression sent to `createInterface` / `createExpressionRule` must use the UUID-qualified form
(`'recordType!{uuid}Order.fields.{uuid}id'`) with the real UUIDs from `getRecordType`; a name-only
reference is refused before it is saved, and placeholder text such as `{uuid}` saved as-is does not resolve.

---

## Decision Tree: Inline vs Process

```
Need to save form data to a record?
├─ Does an "Update" or "Modify" process model exist for this record type?
│  ├─ NO  → a!writeRecords() inline: simple CRUD, no workflow or approval,
│  │        immediate save on click (status updates, field edits)
│  └─ YES → a!startProcess(): approval, notifications, multi-step logic,
│           integrations; the process does the Write Records node
└─ Creating NEW records? Same logic: look for a "Create" process; if none, write inline.
```

**Finding the process:** call `listProcessModels(appUuid: "<app-uuid>", query: "Update")` and look for
names containing "Update", "Modify", "Edit" or "Save". Check that its parameters take the record id plus
the fields to update, and that it is NOT a "Create" process with a start form (those are for new records).

---

## The Form Template (inline `a!writeRecords()`)

```sail
a!localVariables(
  /* Query the record and the status lookup — see query-record-type-patterns.md */
  local!order: a!queryRecordByIdentifier(
    recordType: 'recordType!Order',
    identifier: ri!orderId,
    fields: {
      'recordType!Order.fields.id',
      'recordType!Order.fields.customerName',
      'recordType!Order.fields.totalAmount',
      'recordType!Order.fields.statusId',
      'recordType!Order.fields.notes'
    }
  ),
  local!statuses: a!queryRecordType(
    recordType: 'recordType!Order Status',
    fields: {
      'recordType!Order Status.fields.id',
      'recordType!Order Status.fields.label'
    },
    filters: a!queryFilter(
      field: 'recordType!Order Status.fields.isActive',
      operator: "=",
      value: true
    ),
    pagingInfo: a!pagingInfo(
      startIndex: 1,
      batchSize: 100,
      sort: a!sortInfo(field: 'recordType!Order Status.fields.sortOrder', ascending: true)
    )
  ).data,

  /* The form edits ONE copy of the row; local!order stays as queried */
  local!edit: local!order,
  local!saveSuccess: false,
  local!saveError: null,

  a!formLayout(
    titleBar: "Edit Order",
    contents: {
      a!messageBanner(
        primaryText: "Order updated.",
        backgroundColor: "SUCCESS",
        highlightColor: "POSITIVE",
        announceBehavior: "DISPLAY_AND_ANNOUNCE",
        showWhen: local!saveSuccess
      ),
      a!messageBanner(
        primaryText: "The order was not saved.",
        secondaryText: local!saveError,
        backgroundColor: "ERROR",
        highlightColor: "NEGATIVE",
        announceBehavior: "DISPLAY_AND_ANNOUNCE",
        showWhen: a!isNotNullOrEmpty(local!saveError)
      ),
      a!sectionLayout(
        label: "Order Details",
        contents: {
          a!textField(
            label: "Customer Name",
            value: local!edit['recordType!Order.fields.customerName'],
            saveInto: local!edit['recordType!Order.fields.customerName'],
            required: true
          ),
          a!floatingPointField(
            label: "Total Amount",
            value: local!edit['recordType!Order.fields.totalAmount'],
            saveInto: local!edit['recordType!Order.fields.totalAmount'],
            required: true
          ),
          a!dropdownField(
            label: "Status",
            placeholder: "Select a status",
            choiceLabels: local!statuses['recordType!Order Status.fields.label'],
            choiceValues: local!statuses['recordType!Order Status.fields.id'],
            value: local!edit['recordType!Order.fields.statusId'],
            saveInto: local!edit['recordType!Order.fields.statusId'],
            required: true
          ),
          a!paragraphField(
            label: "Notes",
            value: local!edit['recordType!Order.fields.notes'],
            saveInto: local!edit['recordType!Order.fields.notes']
          )
        }
      )
    },
    buttons: a!buttonLayout(
      primaryButtons: a!buttonWidget(
        label: "Save",
        style: "SOLID",
        submit: true,
        saveInto: a!writeRecords(
          records: local!edit,  /* the queried id makes this an update */
          onSuccess: {
            a!save(local!saveSuccess, true),
            a!save(local!saveError, null)
          },
          onError: {
            a!save(local!saveSuccess, false),
            a!save(local!saveError, fv!error)
          }
        )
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
)
```

### How the write behaves

- **Edit one copy of the row, and write the copy.** Each field reads `value: local!edit[<field>]` and
  saves to `saveInto: local!edit[<field>]`. The other way, a local for each field
  (`local!customerName: local!order['recordType!Order.fields.customerName']`, then
  `'recordType!Order'('recordType!Order.fields.customerName': local!customerName, …)` at save), touches
  every field in three places, and a field missed in the rebuild shows on the form and is never saved. A
  rule input of the record type (`ri!order`) is edited the same way.
- **The record constructor** (`'recordType!Order'(...)`) takes field references as keys. Include only the
  fields to change; omitted fields stay unchanged.
- **The primary key is required for an update.** For a record type with a single primary key, a record
  without it is an insert: a new row is created with a generated id, the existing record is left
  unchanged, and no error is raised.
- **`onSuccess` / `onError`.** `onSuccess` gets `fv!recordsUpdated` (the written records, including new
  ids) and nothing else; `fv!newRecords` does not exist and fails at save with "Unresolved reference(s):
  fv!newRecords". `onError` gets `fv!error`. Always handle `onError`, or the user never sees a failure.
- **`submit` and `validate`.** `a!writeRecords()` in `saveInto` runs when the button is clicked, and its
  `onSuccess`/`onError` run from the write itself, with or without `submit`. `submit: true` submits the
  form after the saves run; in a task or start form this completes the task or starts the process.
  `validate` defaults to `true` when `submit` is `true` (and `false` otherwise), so `validate: true`
  beside `submit: true` adds nothing.

### Creating a record

Omit the primary key (Appian generates it; don't send `id: 0`), set the audit fields yourself, and read
the new id from `fv!recordsUpdated`:

```sail
/* local!edit: 'recordType!Order'() — an empty record for the form's fields to save into */
a!writeRecords(
  records: a!update(
    local!edit,
    {
      'recordType!Order.fields.statusId',
      'recordType!Order.fields.createdBy',
      'recordType!Order.fields.createdAt'
    },
    {cons!PREFIX_ORDER_STATUS_PENDING_ID, loggedInUser(), now()}
  ),
  onSuccess: {
    a!save(local!newOrderId, fv!recordsUpdated[1]['recordType!Order.fields.id']),
    a!save(local!saveSuccess, true)
  },
  onError: a!save(local!saveError, fv!error)
)
```

### Writing several records in one save

`records` takes a list, so one `a!writeRecords()` can update a primary record and a related record
together, or apply a batch update (e.g. a bulk status change):

```sail
a!writeRecords(
  records: {
    'recordType!Order'(
      'recordType!Order.fields.id': ri!orderId,
      'recordType!Order.fields.statusId': local!statusId
    ),
    'recordType!Customer'(
      'recordType!Customer.fields.id': local!customerId,
      'recordType!Customer.fields.loyaltyPoints': local!updatedPoints
    )
  },
  onSuccess: a!save(local!saveSuccess, true),
  onError: a!save(local!saveError, fv!error)
)
```

The upserts of one `a!writeRecords` call run in a single database transaction: if any record fails, the whole write rolls back, nothing is saved, and `onError` runs. To make several *separate* writes all-or-nothing, put them in one process (below).

### ❌ Submit without saveInto

```sail
/* ❌ WRONG when the interface must write the record: submit: true with no saveInto
   validates and submits the form (a task or start form completes) but writes nothing.
   That is only right when the process writes the record from the form's outputs. */
a!buttonWidget(label: "Save", submit: true)

/* ✅ CORRECT */
a!buttonWidget(label: "Save", saveInto: a!writeRecords(...), submit: true)
```

### One smart service per evaluation

**A click runs at most one smart service.** `a!writeRecords()`, `a!deleteRecords()` and `a!startProcess()` share a single slot per save. A second one in the same `saveInto`, in either order, fails the click with HTTP 500: "Attempted to run a second smart service, but only one smart service can be run per expression evaluation." The slot is used by the call, not by its success, so this holds even when the first call failed or wrote nothing. An `a!save()` beside the one smart service is fine.

Don't count on the click having done nothing. In the 2026-10-14 bench, two forms that failed this way still kept what their first write saved: an assessment showed as Submitted with its comment stored, but without its rating changes, and a cycle closed. Nothing catches this before a click, because `createInterface` and `testInterface` never run a button's `saveInto`.

```sail
/* ❌ WRONG - two writes in one saveInto: the second one fails, the first one stays */
saveInto: {
  a!writeRecords(records: local!assessment),
  a!writeRecords(records: local!answers)
}

/* ✅ CORRECT - one smart service: the parent write carries its children
   through the one-to-many relationship */
saveInto: a!writeRecords(
  records: 'recordType!Assessment'(
    'recordType!Assessment.fields.id': ri!assessmentId,
    'recordType!Assessment.fields.statusId': cons!PREFIX_ASSESSMENT_STATUS_SUBMITTED_ID,
    'recordType!Assessment.relationships.answers': local!answers
  ),
  onSuccess: a!save(local!saveSuccess, true),
  onError: a!save(local!saveError, fv!error)
)
```

Choose one of these:
- **The records are related** (a parent and its children): write the parent once and set the children through the relationship, as above.
- **Anything else** (unrelated record types, a write and then an email, several writes that must succeed or fail together): use one `a!startProcess()` (next section) and do the writes in the process.

To find these before a user does, click each submit button on the real form. See `site-testing.md`.

### What `a!writeRecords()` cannot do

Write record events (use the Write Records node in a process model), run business logic beyond
required-field validation, send notifications, start approval workflows, update related records with
conditional logic, or call integrations. For any of these, use `a!startProcess()`.

---

## Process-Based Updates with `a!startProcess()`

Use when an Update/Modify process model exists, or the save needs workflow, multi-step logic or
integrations. The form is the template above; only the Save button's `saveInto` changes:

```sail
a!buttonWidget(
  label: "Save",
  style: "SOLID",
  submit: true,
  saveInto: a!startProcess(
    processModel: cons!PREFIX_UPDATE_ORDER_PROCESS,
    processParameters: a!map(order: local!edit),  /* the record, not a parameter per field */
    onSuccess: a!save(local!saveSuccess, true),
    onError: a!save(local!saveError, "The update could not be started. Try again.")
  )
)
```

- **`processModel`**: reference the process model through a constant named
  `PREFIX_UPDATE_<RECORDTYPE>_PROCESS` or `PREFIX_MODIFY_<RECORDTYPE>_PROCESS`. It must be an Update or
  Modify process, not a Create process with a start form.
- **`onError` gets no `fv!error`** (only `a!writeRecords` and `a!deleteRecords` provide it); save a
  message of your own. `onSuccess` gets `fv!processInfo`.
- **`processParameters`**: the names must match the process model's parameter variable names. Pass the
  record whole: the parameter `order` is a process variable whose `type` is the record type's
  `typeReference` (`process-models.md` "Process Variables"), and the Write Records node writes `pv!order`.
- **A process with no parameters takes `a!map()` or no `processParameters` at all, never `{}`.** Braces
  with names inside are a dictionary, which the smart service accepts. Empty braces are an empty list,
  which it refuses, so the process does not start and the click runs `onError`.
- If no Update process exists, write inline instead; create a process later if the logic grows.
