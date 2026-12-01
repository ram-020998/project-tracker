# Process Models

## Table of Contents

- [Update JSON Schema](#update-json-schema)
- [Naming Conventions](#naming-conventions)
- [Required Configuration](#required-configuration)
- [Process Variables](#process-variables)
- [Start Forms](#start-forms)
- [Nodes and Flow](#nodes-and-flow)
- [Custom Inputs and Outputs](#custom-inputs-and-outputs)
- [Node Configuration Patterns](#node-configuration-patterns)
- [Flow Patterns](#flow-patterns)
- [Security](#security)
- [Updating Process Models](#updating-process-models)
- [Common Pitfalls](#common-pitfalls)

## Update JSON Schema

This payload shape (`processVariables`, `nodes`, `lanes`, `startForm`) is accepted by both `createProcessModel` and `updateProcessModel`: create the complete model in one `createProcessModel` call.

A record create/update model: the start form collects the record, an XOR checks cancel, and Write Records saves.

```json
{
  "description": "Creates a new case record from the submitted form",
  "processVariables": [
    {"name": "record", "type": "<typeReference from record type details>", "isParameter": true, "isRequired": false},
    {"name": "isUpdate", "type": "Boolean", "isParameter": true},
    {"name": "cancel", "type": "Boolean", "isParameter": true}
  ],
  "nodes": [
    {"id": 1, "type": "core.0", "name": "Start", "coordinates": [50, 200], "connections": [{"targetNodeId": 3, "activityChained": false}]},
    {"id": 3, "type": "core.4", "name": "Was Cancelled?", "coordinates": [250, 200], "connections": [{"targetNodeId": 4, "activityChained": false}, {"targetNodeId": 2, "activityChained": false}]},
    {"id": 4, "type": "internal3.write_records_to_source_23r3", "name": "Write Case", "coordinates": [450, 100], "connections": [{"targetNodeId": 2, "activityChained": false}]},
    {"id": 2, "type": "core.1", "name": "End", "coordinates": [650, 200], "connections": [], "eventProducers": [{"type": "TERMINATE"}]}
  ],
  "startForm": {
    "interfaceUuid": "<interface-uuid>",
    "inputMap": {"record": "record", "isUpdate": "isUpdate", "cancel": "cancel"}
  }
}
```

## Naming Conventions

- **Prefix**: Application prefix + space (e.g., `CM `)
- **Pattern**: `PREFIX ActionName` in Title Case
- **Name describes the business action**
- **Examples**:
  - `CM Create Case`
  - `CM Reassign Case`
  - `CM Close Case`
  - `CM Send Notification`

## Required Configuration

Every process model needs:
- `name` — follows naming conventions
- `description` — what it does and when it runs
- `parentFolderUuid` — a process model folder (not a regular folder). Discover from the application's `defaultObjects.processModelFolderUuid`.
- `errorAlertGroupUuid` — UUID of the group that receives error alerts (typically the app's administrators group from `getApplication` `defaultObjects.administratorsGroupUuid`)

## Process Variables

Each variable:
- `name` — camelCase (`caseRecord`, `isApproved`)
- `type` — built-in: Text, Number (Integer), Number (Decimal), Boolean, Date, Time, Date and Time, User, Group, Document, Folder. For record types: use the `typeReference` string from the record type's details
- `isParameter` (optional) — `true` = visible to callers
- `isRequired` (optional) — callers must provide
- `multiple` (optional) — holds a list

### Common Variable Patterns

**Record create/update:**
- `record` (type: typeReference from record type details, isParameter: true)
- `isUpdate` (Boolean, isParameter: true)
- `cancel` (Boolean, isParameter: true)

**Notification:**
- `recipientUser` (User, isParameter: true, isRequired: true)
- `messageBody` (Text, isParameter: true)
- `subject` (Text, isParameter: true)

Type names are case-insensitive (`BOOLEAN` also works); this skill writes the display names above.

## Start Forms

Connect an interface as a start form with `startForm` — `interfaceUuid` plus `inputMap`, as in the schema at the top.

`inputMap` keys = interface input names (without `ri!`), values = process variable names (without `pv!`).

## Nodes and Flow

### Node Fields

Every node has:
- `id` — unique integer within the PM. `createProcessModel` without `nodes` makes Start as 1 and End as 2, so number your own nodes from 3 if you add to that default; nodes you pass to `createProcessModel` replace the default, and you choose the ids
- `type` — schema ID
- `name` — display label
- `coordinates` — `[x, y]` canvas position
- `connections` — list of `{"targetNodeId": N, "activityChained": false}` objects (empty for End Event). `activityChained` is required on every connection: `true` only where the next attended node should open for the same user straight after a form submit

Activity nodes also require:
- `assignment` — `{"attended": true}` or `{"attended": false}`. Required on all activity nodes.
- `data` — inputs and outputs (schema-defined and custom)
- `forms` — interface config (for attended nodes only)

Gateway nodes support:
- `decision` — conditions and default path

### Common Schema IDs

| Schema ID | Name | Purpose |
|---|---|---|
| `core.0` | Start Event | Entry point (exactly one) |
| `core.1` | End Event | Termination (connections must be `[]`) |
| `core.4` | XOR Gateway | Conditional branching |
| `internal.16` | Script Task | Execute expressions, assign variables |
| `internal.17` | User Input Task | Present form, collect input |
| `internal3.write_records_to_source_23r3` | Write Records | Write record to data source |
| `internal3.sendemail3` | Send E-Mail | Send email |
| `internal3.integration` | Call Integration | Invoke an integration |

### Discovering Node Type Schemas

Use the node type discovery tools to list all available node types and get the input/output schema for a specific type. When working with attended nodes, provide the form interface UUID to discover form inputs. When working with integrations or subprocesses, provide the reference UUID for schema enrichment.

Discover exact input names and required fields before configuring unfamiliar node types. The schema ID table above covers common types — use the node type listing tool for the full catalog.

## Custom Inputs and Outputs

A node's `data` has four lists, and which one an entry goes in depends on whether the node type declares it:

| List | Holds | Each entry |
|---|---|---|
| `inputs` | inputs the node type's schema declares (`getProcessModelNodeTypeSchema`) | `name` from the schema + `value` or `expression` |
| `customInputs` | ACPs you add (task-form data, extra smart-service parameters) | your own `name` + `expression`, optional `saveInto` |
| `outputs` | outputs the node type's schema declares (e.g. Write Records' `RecordsUpdated`) | `name` from the schema + `saveInto` |
| `customOutputs` | expressions you add, evaluated when the node completes | `expression` + `saveInto`, **no `name`** |

A name the schema does not declare is refused in `inputs`/`outputs` ("Unknown input 'x' — use customInputs", "Unknown output 'null' — use customOutputs"). A Script Task (`internal.16`) declares nothing, so everything it computes goes in `customOutputs`.

These conventions apply to the expression-bearing entries (`customInputs`, `customOutputs`, and schema inputs given an `expression`):

**Expression values:** The `expression` field on customInputs and outputs is evaluated as an expression — do not prefix it with `=`. A leading `=` is stored literally and is unnecessary.
- ✅ `"expression": "pv!status"` → evaluates the process variable
- ❌ `"expression": "=pv!status"` → the `=` is stored literally

**`saveInto`:** Use on any customInput whose value the user will modify and that must flow back to a process variable after node completion. Read-only inputs only need `expression`. The value is a bare PV name (e.g. `"pv!decision"`).

**`inputMap` on forms:** Maps interface inputs to their data sources. Keys are always interface input names (without `ri!` prefix). Values depend on context:
- Start forms: PV names (without `pv!` prefix)
- Task forms: ACP names (from `customInputs`)
- Existing configurations may use expressions as values (e.g. `"requestId": "pv!requestId"`) — these are valid for backward compatibility but prefer the ACP pattern when creating new nodes.

## Node Configuration Patterns

### Gateway pattern: `decision`

XOR (`core.4`) uses the `decision` field for conditional branching:

```json
{
  "id": 4, "type": "core.4", "name": "Was Cancelled?",
  "coordinates": [450, 200], "connections": [{"targetNodeId": 5, "activityChained": false}, {"targetNodeId": 2, "activityChained": false}],
  "decision": {
    "conditions": [
      {"expression": "pv!cancel", "targetNodeId": 2}
    ],
    "defaultPath": 5
  }
}
```

### Unattended activity pattern: `assignment` + `data.customOutputs`

Script Task (`internal.16`) — its schema declares no inputs or outputs, so put each computed value in `data.customOutputs` with `expression`/`saveInto` (no `name`):

```json
{
  "id": 3, "type": "internal.16", "name": "Set Defaults",
  "coordinates": [250, 200], "connections": [{"targetNodeId": 4, "activityChained": false}],
  "assignment": {"attended": false},
  "data": {
    "customOutputs": [
      {"expression": "cons!CM_STATUS_OPEN_ID", "saveInto": "pv!statusId"},
      {"expression": "today()", "saveInto": "pv!createdDate"}
    ]
  }
}
```

### Attended activity pattern: `assignment` + `data.customInputs` + `forms`

User Input Task (`internal.17`) — uses ACPs (customInputs) to bridge process variables into the form, and `forms.inputMap` to wire ACPs to interface inputs.

**Always use ACPs for attended tasks** — consistent, extensible (add `saveInto` later without restructuring), matches Designer UI behavior.

```json
{
  "id": 3, "type": "internal.17", "name": "Approval Task",
  "coordinates": [250, 200], "connections": [{"targetNodeId": 4, "activityChained": false}],
  "assignment": {"attended": true, "assignTo": "pp!initiator"},
  "data": {
    "customInputs": [
      {"name": "requestId", "expression": "pv!requestId"},
      {"name": "decision", "expression": "pv!decision", "saveInto": "pv!decision"},
      {"name": "comment", "expression": "pv!comment", "saveInto": "pv!comment"}
    ]
  },
  "forms": {
    "interfaceUuid": "<interface-uuid>",
    "inputMap": {
      "requestId": "requestId",
      "decision": "decision",
      "comment": "comment"
    }
  }
}
```

Start forms do NOT need ACPs — they map PV names directly because at process start, PVs are directly accessible without an intermediate activity scope.

### Schema-defined inputs pattern: `assignment` + `data.inputs`

Write Records (`internal3.write_records_to_source_23r3`) — inputs discovered via the node type schema:

```json
{
  "id": 5, "type": "internal3.write_records_to_source_23r3", "name": "Write Case",
  "coordinates": [650, 200], "connections": [{"targetNodeId": 2, "activityChained": false}],
  "assignment": {"attended": false},
  "data": {
    "inputs": [
      {"name": "Records", "expression": "{pv!record}"},
      {"name": "Version", "value": 6},
      {"name": "CaptureEvents", "value": false}
    ]
  }
}
```

Note: `Records` wraps in curly braces to create a list. Discover input names with the node type schema tool.

## Flow Patterns

**Linear** (Start → Task → End):
```
Start(1) → Script(3) → End(2)
```

**Start form with write** (Start → Write → End):
When `startForm` is configured, the form is presented at process initiation and populates process variables directly. The process is unattended after that — no User Input Task needed.
```
Start(1) → WriteRecords(3) → End(2)
```

**Start form with cancel** (Start → XOR → Write/End):
```
Start(1) → XOR(3) → WriteRecords(4) → End(2)
                   → End(2)  [cancel path]
```

**Mid-process form** (attended task within a running process):
Use User Input Task when collecting input mid-process from an assigned user.
```
Start(1) → Script(3) → UserInput(4) → WriteRecords(5) → End(2)
```

### Canvas Layout

- Left to right for main flow
- Start at `[50, 200]`
- ~200px horizontal spacing
- XOR branches: offset vertically (upper y=100, lower y=300)

## Security

- `errorAlertGroupUuid` required at creation — the group notified when an instance errors,
  not a permission grant
- Six roles, not three: administrator, editor, manager, viewer, initiator, deny. `initiator`
  is who may start the process; set it through the security update operation (`security.md` "Process Models")

## Updating Process Models

**Always get before update** — node/variable lists replace entirely. Get the current state, modify what you need, then update with the full payload.

**Node ids keep their type.** Without `nodes`, `createProcessModel` makes a Start node (id 1) and an End node (id 2). An update may not change the type of an existing id ("Node 2: node type cannot be changed on update"), so keep 1 as Start and 2 as End and number your own nodes from 3.

## Common Pitfalls

- **XOR without conditions** — needs `decision.conditions` for branching logic
- **The index of a multiple node instance is `tp!instanceIndex`** — e.g. `index(pv!recipients, tp!instanceIndex)` in a Send E-Mail spawned once per recipient. `pp!index`, `pp!loopindex` and `pp!instanceindex` don't exist.
- **Mismatched interface input names in inputMap** — `inputMap` keys must match interface input names exactly
- **Interface must exist before referencing** — create interface before PM references it
- **Forgetting cancel handling** — forms with Cancel need XOR after User Input to check cancel variable
- **Plain-text record type names in expressions** — use UUID-qualified format
- **A required input left empty on an unattended node** — an unattended node has no user to fill a gap, so every input the schema marks `required` needs a value. Send E-Mail's `From` is the usual one: "Non-nullable input ACP(s) for unattended node(s) must not be null: From"
- **A test run that never ends** — `testProcessModel` starts a real instance. A model that loops on a timer (a daily job) keeps running after the test and acts on live data. Give such a model an exit you can test (a parameter that skips the wait), then check `listProcessInstances` for that model after the test. To stop one that is still running, run a Cancel Process node (`appian.system.smart-services.cancel-process-2`) on its process id
