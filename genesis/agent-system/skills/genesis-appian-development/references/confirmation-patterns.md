# Confirmation Patterns Reference

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Table of Contents

- [Ask vs Proceed](#pattern-type-definitions)
- [Universal Workflow 1: Delete Confirmation](#universal-workflow-1-delete-confirmation)
  - [Per-Type Special Cases](#per-type-special-cases)
  - [Expression Rule Breaking Changes Special Case](#expression-rule-breaking-changes-special-case)
- [Universal Workflow 2: Name Collision Detection](#universal-workflow-2-name-collision-detection)
- [Universal Workflow 3: UUID Verification](#universal-workflow-3-uuid-verification)
- [Universal Workflow 4: Ambiguous Request Clarification](#universal-workflow-4-ambiguous-request-clarification)
- [Universal Workflow 5: Proactive Completion Patterns](#universal-workflow-5-proactive-completion-patterns)
- [Note on Renames](#note-on-renames)

---

<a name="pattern-type-definitions"></a>
## Ask vs Proceed

- **Interactive Confirmation** — the user makes a decision: destructive operations (deletes, overwrites), ambiguous requests (missing required information), name collisions, UUID verification before high-risk operations. Present options and wait.
- **Proactive Completion** — mandatory steps and house conventions (USER field → SYSTEM_RECORD_TYPE_USER relationship, FK field → MANY_TO_ONE + ONE_TO_MANY pair, anything the skill references mark MUST/MANDATORY). These are requirements, not choices: complete them without asking and tell the user what was done.
- Otherwise, proceed normally.

```
Is this a platform/skill MANDATORY requirement?
├─ YES → Proactive Completion (auto-complete, inform user)
└─ NO → Does this involve risk or choice?
    ├─ YES → Interactive Confirmation (ask user first)
    └─ NO → Proceed normally
```

---

<a name="universal-workflow-1-delete-confirmation"></a>
## Universal Workflow 1: Delete Confirmation

Applies before ANY delete — applications, record types, fields, relationships, views, actions, expression rules, interfaces, constants, process models, groups, folders, documents, sites, connected systems, Web APIs — and before removing a rule input or making another breaking change. Know what breaks before the user confirms.

### Steps

1. **Resolve the object.** The user may give a name, UUID, or description, explicitly ("delete X") or implicitly ("remove that"). Call the `get`/`list` operation to resolve a name to a UUID or verify a given UUID; if it is ambiguous, ask. Note name, type, key metadata (field/relationship counts) and application context.
2. **Check dependents with `getObjectDependents`.** Always call it first; use the manual fallback only if the call fails or errors — never because it returned zero dependents.
3. **Run the structural checks** for the object type (table below).
4. **Present the impact** grouped by type, with options (templates below). Show only the result — no step numbers, tool calls ("✓ getObjectDependents() →", "Calling getRecordType..."), or processing details ("Deduplicating...").
5. **Wait for explicit confirmation — even when nothing depends on the object.** The user may change their mind after seeing the analysis, and deletion is permanent. Ask for a typed confirmation, `Type 'DELETE [Name]' to confirm this operation.` (it must match the exact name), when:
   - the object is an **Application, Record Type or Process Model** — always, because their damage goes beyond the references `getObjectDependents` can see (record data becomes unreachable, process instances are affected); or
   - the object **has dependents** — anything that will break when it is gone (callers of a rule, references to a constant, sites using an interface).

   Otherwise — no dependents and not one of those three types — ask `Proceed with deletion? (yes/no)`. If the user declines: abort and say "Deletion cancelled."
6. **Delete**, then report `✅ Deleted [ObjectType] "[Name]"` (remind the user to update the N dependents if any existed) or `❌ Failed to delete [ObjectType] "[Name]"` with the tool's error message.

### Risk levels

| Risk | When | Confirmation |
|---|---|---|
| **CRITICAL** | Deleting an Application, Record Type or Process Model; deleting anything that has dependents; an Expression Rule breaking change (input removal, input/return type change) that has callers | Typed `DELETE [Name]` |
| **HIGH** | Deleting a single object with no dependents (e.g. a constant nothing references, a rule nothing calls), or a Field or Relationship the structural checks show is unused | Yes/no |
| **MEDIUM** | Deleting a View or Action | Yes/no |

A constant or rule with dependents is CRITICAL because deleting it breaks every `cons!NAME` reference or `rule!` call with no automatic update (a rename is safe — references are stored by UUID — but a delete leaves nothing to point at). The same holds for an expression rule breaking change: it breaks all callers with no automatic update.

### `getObjectDependents`

- Returns every design object referencing the target: dependent uuid, type, name, and a breadcrumb giving the exact location (line numbers). The same object appears once per reference location. Order is arbitrary (not by reference count). Under 2 seconds for 300+ dependents.
- Supported targets: constants, expression rules, interfaces, process models, Web APIs, connected systems (integrations appear as OUTBOUND_INTEGRATION dependents), record types, applications, sites. Validated for constants, expression rules, record types, connected systems; interface, process model and Web API results are not yet validated in testing.
- Covers: `cons!` references, `rule!` callers, `recordType!` references, record types used in process model nodes/variables, sites using interfaces as pages.
- **Cannot detect:**
  - **Field-level dependents.** Expressions store field references by field UUID (`recordType!{rtUuid}RT.fields.{fieldUuid}fieldName`), so a field rename is safe but a field delete breaks them; the tool reports dependents of the whole record type, not of a field. Use the field structural checks plus manual verification (see `record-types.md` for field deletion).
  - **Parameter-level dependents.** It shows "rule X calls rule Y", not which parameters are passed — removing a rule input needs the manual fallback.
  - **Hard-coded strings** — group names in text (`"PMS Administrators"`), status values (`"Open"`). These are data, not design-object references.
  - **Expressions inside integration properties**, and document/folder references in expressions (not validated as tracked).

**Grouping results:** group by `type` (APPLICATION, CONSTANT, FREEFORM_RULE, INTERFACE, OUTBOUND_INTEGRATION, PROCESS_MODEL, RECORD_TYPE, SITE, WEB_API); leave out the APPLICATION entry (the containing app); within a type, deduplicate by `uuid` to count unique objects and keep the first 5 breadcrumbs per object. Under 10 unique objects in a type: show all. 10+: show the first 10 returned and `...and N more (type 'details' for full list)`. On "details", show every object and every breadcrumb in the same layout.

**Manual fallback (only if the call fails):** tell the user the automatic check is unavailable; search expression rules for the object name or `cons!CONSTANT_NAME`, interfaces for hard-coded references, process models for script-task expressions, and Web APIs for request/response expressions; suggest Appian Designer's "Find Usages" on the object; run any structural checks; ask `Continue with manual verification? (yes/no)`.

### Checks by object type

| Deleting | Check |
|---|---|
| Constant, expression rule, interface, process model, Web API, connected system, site | `getObjectDependents` |
| Record type | `getObjectDependents` + relationships (`getRecordType(uuid).relationships`), views (`listRecordTypeViews`), actions (`listRecordTypeActions`), data (`listRecordData(uuid, limit=1)`) |
| Record type field | Relationships where the field is `sourceRecordTypeFieldUuid`/`targetRecordTypeFieldUuid` (in the record type's `getRecordType`), `titleExpression` referencing the field UUID, views displaying it (`listRecordTypeViews`) — see `record-types.md` |
| Group | Child groups (`listGroupMembers(uuid, memberType: "group")`), members (`listGroupMembers`), GROUP-type constants whose value is the group (`listConstants()`); then manual |
| Application | Contained objects (`listApplicationObjects`) |
| Rule input removal | Manual fallback (parameter-level not supported) |

### Resolution options to offer

- **Cascade**, where supported: delete a record type field together with its database column (`deleteRecordTypeField` with `updateTable: true`, the default, drops the column of a database-backed record type). `deleteGroup` has no cascade: it never deletes child groups (see `security-patterns.md` "Parent Group Deletion"), and `deleteRecordType` has no cascade: it never drops the table (Per-Type Special Cases below).
- **Refactor instead**: replace or repoint a constant rather than delete it; add a new input and deprecate the old one rather than remove it.
- **Manual updates**: name the objects that need changes, search patterns for finding references, and post-operation verification.

### Presentation template

List only the types the tool actually returned; if it returned none, say so with ✅ (e.g. "✅ No design objects reference this record type"). Do not add "Manual verification required" text or suggest checking types the tool did not return — it checks all design objects.

```
⚠️ [OPERATION] will impact N design objects

Design object dependencies:
❌ Interfaces: 13 unique (322 references) - will get "Unknown record type" errors
   - Interface Definition: Lines 19, 180, 186, 108, 109...
   ...and 3 more (type 'details' for full list)
❌ Expression Rules: 2 - will fail validation
   - Expression Rule Definition: Line 10
❌ Process Models: 1 - nodes will fail
   - Process Variable > "status" > Data Type
   - Node > "Write Records" > Condition > Line: 1

Structural dependencies:            [record types, groups, applications]
❌ 2 record types reference Status: PMS Project, PMS Task (relationship: status)
❌ 1 custom view: Status Grid
❌ 4 existing records

Impact: [what breaks, specifically, per type found]

Options:
1. Cancel (recommended - update N dependencies first)
2. Proceed (you fix N broken references)
3. Details (show full list)          [only if 10+ dependents]
4. [Alternative, if one exists]

[Typed or yes/no confirmation per risk level]
```

<a name="per-type-special-cases"></a>
### Per-Type Special Cases

<a name="record-type-delete-special-case"></a>
**Record type.** `deleteRecordType` removes the Appian metadata (definition, relationships, views, actions) but does NOT drop the database table. Add a database-impact block: the table [TABLE_NAME] is preserved; any existing records stay in the table but are no longer accessible via Appian; dropping the table needs manual database administration. Impact lines: interfaces break with "Unknown record type" errors, expression rules fail validation, process models have broken nodes/variables, relationships break, views fail to load, records become inaccessible (table preserved).

<a name="constant-delete-special-case"></a>
**Constant.** Show the constant's type (GROUP, TEXT, INTEGER, RECORD_TYPE, …), value, description and UUID. Every `cons![Name]` reference becomes an "Unknown constant" error (expression rules fail validation, interfaces error, Web APIs fail validation, process models have broken expressions); there is no automatic update, failures can surface only at runtime, and a constant controlling access has security implications. State what's preserved: the referenced object itself (e.g. the group or record type the value points to) is not deleted, and other constants are unaffected. Recommend the alternative: update the constant's value to reference a different object, which allows gradual migration instead of breaking everything at once.

<a name="expression-rule-delete-special-case"></a>
**Expression rule delete.** Show the rule's inputs, description and UUID. Every `rule![RuleName]` reference becomes an "Unknown rule" error: calling rules fail validation, interfaces error at runtime, Web APIs fail validation, process models have broken expressions; failures cascade through calling rules. Recommend the alternative: mark the rule DEPRECATED in name/description, create a replacement, migrate callers gradually, delete the old rule when migration is complete.

<a name="expression-rule-breaking-changes-special-case"></a>
### Expression Rule Breaking Changes Special Case

Removing an input, changing an input's type, or changing the return type breaks every caller (rules, interfaces, Web APIs, process models) with no automatic update: callers are not re-checked when the contract changes, and errors appear only at runtime. `getObjectDependents` lists the callers but not which parameters they pass, so verify affected calls manually.

```
⚠️ BREAKING CHANGE: Removing input "[inputName]" from [RuleName]

Current signature:  [RuleName]([input1], [input2], [inputName], ...)
Proposed signature: [RuleName]([input1], [input2], ...)

Design object dependencies:
❌ Expression Rules: N unique (M references) - ALL will break
❌ Interfaces: N unique (M references) - ALL will error
[up to 10 per type, with breadcrumbs]

❌ [TOTAL] objects calling rule![RuleName]([inputName]: ...) must be updated by hand

Alternatives:
1. Make [inputName] optional with a default (NON-BREAKING):
   a!defaultValue(ri![inputName], [defaultValue]) — existing callers keep working
2. Create [RuleName]_v2 with the new signature (NON-BREAKING); migrate
   callers gradually, then delete the old rule
3. Cancel (RECOMMENDED until verification is complete)

What would you like to do? (1/2/3)
```

- **Input type change** ([OldType] → [NewType]): callers passing [OldType] fail with a type mismatch; there is no automatic conversion.
- **Return type change**: callers expecting [OldType] break, interfaces displaying the value may error, process variables storing the result may have a type mismatch.

Same options as above.

---

<a name="universal-workflow-2-name-collision-detection"></a>
## Universal Workflow 2: Name Collision Detection

Applies before creating any named object.

### Collision scope

Applications group objects; they are not namespaces. `rule!` and `cons!` references resolve by a name that is unique in the whole environment.

- **Rule-namespace objects** (environment-wide, case-insensitive): expression rules, constants, interfaces, integrations, decisions, query rules. A same-named object in another application IS a collision — `CM_GetCase` in app A blocks `cm_getcase` in app B. This is why every name carries the application prefix.
- **Global objects** (environment-wide): applications, groups, folders (depending on parent), site web address identifiers, record type URL stubs.
- **Scoped to a parent**: fields, relationships, views and actions are unique within their record type; a relationship name also cannot match a field name on the same record type.
- **Record types and process models**: names need not be unique; check within the current application to avoid confusing duplicates.
- **Prefix-aware** (constants, expression rules, interfaces, groups): also check for similar names under the same prefix.

### List what exists first

| Creating... | Call first | Scope |
|---|---|---|
| Application | `listApplications()` | Global |
| Record Type | `listRecordTypes(appUuid)` | App (to avoid duplicates; not required unique) |
| Expression Rule | `listExpressionRules(appUuid: "", query: name)` | Environment-wide |
| Interface | `listInterfaces(appUuid: "", query: name)` | Environment-wide |
| Constant | `listConstants(appUuid: "", query: name)` | Environment-wide |
| Process Model | `listProcessModels(appUuid)` | App (to avoid duplicates; not required unique) |
| Group | `listGroups()` | Global |
| Site | `listSites(appUuid)` | App-scoped |

### Similarity

Compare the proposed name with existing names in the same scope:

1. Exact match ("PM Status" = "PM Status") → collision.
2. Case-insensitive match ("PM Status" vs "pm status") → collision.
3. Semantic similarity, same prefix + related purpose → potential collision: "PM Status" vs "PM Priority" (both lookups), "PM Case Status" vs "PM Status" (subset), "PM Case" vs "PM Task" (similar entities), "PM_GetCaseStatus" vs "PM_GetTaskStatus", "CM Managers" vs "CM Administrators" (both role groups).
4. Different prefix ("PM Status" vs "CM Status") → no collision; proceed without asking.

| Category | Examples | Flag when |
|---|---|---|
| Exact purpose | Status/Status, Priority/Priority | Always |
| Related lookups | Status/Priority, Type/Category | Same prefix |
| Entity variants | Case/Task, Customer/Client | Same prefix |
| Action variants | Create/Add, Update/Edit, Delete/Remove | Same prefix + same context |
| Subset names | CaseStatus/Status, TaskPriority/Priority | Same prefix |

### Ask

```
Found existing [ObjectType] with similar name:
- Existing: "[ExistingName]" (UUID: [uuid])
- Proposed: "[ProposedName]"

These are similar because: [same prefix + both lookup types / subset / etc.]

Options:
1. Create new "[ProposedName]" (will be separate object)
2. Use existing "[ExistingName]" instead
3. Choose a different name

What would you like to do? (1/2/3)
```

Option 1 → create; option 2 → use the existing UUID and skip the create; option 3 → get a new name and check again.

---

<a name="universal-workflow-3-uuid-verification"></a>
## Universal Workflow 3: UUID Verification

Applies before any operation that modifies or deletes an object by UUID (updates, deletes, adds that reference an existing object). Not needed for lists, creates, or name-based operations. A UUID from a previous session, documentation, or memory may be stale and point at the wrong object.

1. Call the `get` tool with the UUID (`getRecordType`, `getApplication`, `getInterface`, …); handle not-found and permission-denied.
2. Present the human-readable identity and ask:
   ```
   Found [ObjectType] "[Name]" (UUID: [uuid])
   Created: [date]
   Application: [appName]

   Is this the correct [ObjectType]? (yes/no)
   ```
3. Yes → continue; no → ask for the correct UUID or name. Remember the UUID-to-name mapping for the session so the same object is not re-verified.

If not found: `UUID [uuid] not found in the environment.` — it may have been deleted, come from a different environment, or be incorrect; ask for the object name or a verified UUID. If a UUID somehow matches multiple objects, list them and ask which one.

**Skip verification** when the UUID was created in this conversation within the last 5 exchanges, verified within the last 10, or the user says "use the UUID from X" where X is recent and unambiguous (e.g. create a record type, then "add a status field to that record type" → use its UUID directly).

---

<a name="universal-workflow-4-ambiguous-request-clarification"></a>
## Universal Workflow 4: Ambiguous Request Clarification

Applies when a request lacks required information:

| Pattern | Example | Missing |
|---|---|---|
| No name | "Create a record type" | What to name it |
| Unclear target | "Delete that field" | Which field (multiple candidates) |
| Ambiguous scope | "Update the status" | The field, a value, or the record type? |
| Incomplete parameters | "Add a relationship to User" | Relationship name; MANY_TO_ONE or ONE_TO_MANY? |
| Multiple candidates | "Show me the interface" | Which of the app's 5 interfaces |

Ask one specific question at a time, with context and suggestions — not "I need more information. What do you want to do?". Explain constraints (naming conventions, character limits), show examples from the current application, validate the answer (conventions, reserved words, name collision), then proceed or ask the next question.

- No name: "What would you like to name the record type? Use the application prefix and a singular noun in Title Case (CM Case, not CM Cases). Suggestion based on your description: 'CM Case'."
- Unclear target: "I found two fields with 'status' in the name: 1. 'status' 2. 'caseStatus'. Which do you want to delete?"
- Incomplete relationship: "Which user field should link Case → User — e.g. 'assignedTo', 'createdBy', 'reviewer'?" The relationship is then named for the field (`assignedToUser`).
- Multiple candidates: list them numbered with a short purpose each and ask "(1-5 or name)".
- Sample data after creating several record types (e.g. Customer and Address): ask which — Customer, Address, or both (Customer first, then Address).

**Don't ask when you can infer safely:** the name is obvious ("Create a Case record type" → "Case"; but "a record type for tracking project milestones" could be Milestone, ProjectMilestone or Project Milestone → ask); only one candidate exists; the user just created the object and says "add X to it". If the user says "add sample data" and only one recently created record type fits — including when it has an FK relationship whose target is empty — proceed directly to checking FK blocking rather than asking which table.

---

<a name="universal-workflow-5-proactive-completion-patterns"></a>
## Universal Workflow 5: Proactive Completion Patterns

When a skill reference marks a step MUST, MANDATORY, REQUIRED or ALWAYS, or describes a platform auto-generation or a step sequence (create a USER field → add its MANY_TO_ONE to SYSTEM_RECORD_TYPE_USER), complete every step without asking, then tell the user what was done and why. Don't ask "Should I add the relationship?", don't treat these as optional, and don't skip one to save a tool call.

<a name="proactive-completion-user-field-relationships"></a>
**USER fields** (`fieldType: "USER"`): add a MANY_TO_ONE relationship to SYSTEM_RECORD_TYPE_USER named `{fieldName}User`. Without it the record type can't reach the user's name or email — grids, filters and views that need them have nothing to traverse. The parameters are in `relationship-patterns.md` "USER Field Relationships to SYSTEM_RECORD_TYPE_USER".
```
addRecordTypeField(uuid: caseUuid, fieldName: "assignedTo", fieldType: "USER")
addRecordTypeRelationship(uuid: caseUuid, relationships: [{relationshipName: "assignedToUser",
  relationshipType: "MANY_TO_ONE", sourceRecordTypeFieldUuid: <assignedTo field uuid>,
  targetRecordTypeUuid: "SYSTEM_RECORD_TYPE_USER",
  targetRecordTypeFieldUuid: "SYSTEM_RECORD_TYPE_USER_FIELD_username"}])
→ "Added 'assignedTo' USER field. Also added the MANY_TO_ONE relationship 'assignedToUser' to
   SYSTEM_RECORD_TYPE_USER (so the record type can reach the user's name and email)."
```

<a name="proactive-completion-bidirectional-relationships"></a>
**Bidirectional relationships** (FK field or new MANY_TO_ONE): add the MANY_TO_ONE from the FK table and the ONE_TO_MANY from the referenced table, joined on the same two fields. This is our convention, not a platform requirement: a relationship is traversable only from the record type that declares it, so declaring both means Customer can reach its cases through `cases` (`relationship-patterns.md` "Bidirectional Relationship Rule").
```
addRecordTypeField(uuid: caseUuid, fieldName: "customerId", fieldType: "INTEGER")
addRecordTypeRelationship(uuid: caseUuid, relationships: [{relationshipName: "customer",
  relationshipType: "MANY_TO_ONE", sourceRecordTypeFieldUuid: <Case.customerId uuid>,
  targetRecordTypeUuid: customerUuid, targetRecordTypeFieldUuid: <Customer.id uuid>}])
addRecordTypeRelationship(uuid: customerUuid, relationships: [{relationshipName: "cases",
  relationshipType: "ONE_TO_MANY", sourceRecordTypeFieldUuid: <Customer.id uuid>,
  targetRecordTypeUuid: caseUuid, targetRecordTypeFieldUuid: <Case.customerId uuid>}])
→ "Added 'customerId' field and bidirectional relationships:
   - Case → Customer (MANY_TO_ONE) via 'customer'
   - Customer → Case (ONE_TO_MANY) via 'cases'"
```

**Application default objects:** after `createApplication`, call `getApplication` to get `defaultObjects`; keep the folder UUIDs (process model, rule, document folders) and group names (e.g. PM Users, PM Administrators) for later creates, and tell the user what was generated.

**Primary key:** a database-backed record type always gets an `id` field (INTEGER, primary key) in its fields array — don't ask. The name `id` is a house convention so every FK and relationship reads the same way; Appian requires only that a primary key exists (the system User record type is keyed on `username`). Tell the user it was auto-added.

**Ask only for a name you cannot infer** — a relationship name not obvious from the field (e.g. Case → custom Reviewer record type: suggest 'reviewer' or 'assignedReviewer'; it is used as `rv!record['recordType!Case.relationships.NAME']`), or a record action name. After getting it, add the reverse ONE_TO_MANY without asking for its name.

### Sample data (inform, don't ask)

Sample data is not mandatory and an empty record type is valid, so don't add it automatically and don't block on a question. After creating a database-backed record type, say:
```
✅ Created [RecordTypeName] record type with [N] fields.

Note: No sample data added. To add test records, you can say:
- "Add sample data" (uses intelligent defaults: 15-20 records with realistic distribution)
- "Add 15 test records" (specify exact quantity)
- "Add realistic data" (applies full distribution patterns across categories/time/users)
```
If the user asks: resolve which record type (Workflow 4), follow `record-types.md` (Sample Data Decision Rules), generate realistic data from the field types, insert with `insertRecordData`, and report `✅ Added [N] sample records`. A requested count is used as given; no response or "I'll add my own data" → no action.

---

<a name="note-on-renames"></a>
## Note on Renames

Renaming an Appian object keeps its references working. Expressions store references by UUID (integer ID for groups) and display the current name, so `rule!`, `cons!`, `recordType!` and record field references follow a rename — `rule!CM_GetCase()` shows as `rule!CM_GetCaseById()` after the rule is renamed. Record types and fields are stored as `recordType!{rtUuid}Name.fields.{fieldUuid}fieldName`. Group functions such as `a!isUserMemberOfGroup()` take Group objects (integer IDs), and constants store the Group object, not its name. Every object type is referenced this way.

Two kinds of reference do NOT follow a rename:
- **Text mentions of the old name** — in a string, a comment, or a hard-coded value.
- **Locked dependents** — objects open for editing by someone else when the rename runs (Designer lists these after a rename).

**Rename workflow:** resolve the object; check the new name is free (rule-namespace names are environment-wide and case-insensitive — Workflow 2); confirm with
```
Rename "[ObjectType]" from "[OldName]" to "[NewName]"?

✅ References to this object will continue working (internal identifiers
remain unchanged). Text that mentions "[OldName]" as a string is not updated.

Continue? (yes/no)
```
then call the `update` tool with the new name (e.g. `updateConstant(name: ...)`) — the UUID/ID is unchanged — and report `✅ Renamed "[ObjectType]" from "[OldName]" to "[NewName]"`.
