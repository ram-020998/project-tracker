# Applications

## Create JSON Schema

```json
{
  "name": "Case Management",
  "prefix": "CM",
  "description": "What the application is for"
}
```

- `name` (required) — application display name
- `prefix` (optional) — naming prefix for objects (e.g., "CM"). Auto-generated from name if omitted.
- `description` (required, non-blank, at most 2000 characters) — what the application is for

## What Creation Produces

Creating an application auto-generates:
- **PREFIX Administrators** and **PREFIX Users** groups (see `security-patterns.md` "Group Hierarchy")
- Default rule folder, document folder (Knowledge Center), and process model folder

Capture the application UUID from the create response for use in subsequent operations.

## Auto-Generated Objects Discovery

Immediately after `createApplication`, call `getApplication(uuid)` without asking — this is automatic discovery, not optional. Its `defaultObjects` holds the UUIDs later creates need:

- `administratorsGroupUuid`
- `usersGroupUuid`
- `rulesAndConstantsFolderUuid`
- `knowledgeCenterUuid`
- `artifactsFolderUuid`
- `artifactsFolderConstantUuid`
- `documentationFolderUuid`
- `processModelFolderUuid`

Keep them, and tell the user what was generated: `✅ Created application "[Name]" (prefix: [PREFIX])`, followed by each auto-generated group and folder with its UUID.

## Application Prefix Convention

The prefix propagates to all objects in the application:
- Record types: `CM Case`, `CM Customer` (prefix + Title Case singular; plural name has no prefix)
- Tables: `CM_CASE`, `CM_CASE_STATUS`
- Interfaces: `CM_Dashboard`, `CM_CaseForm`
- Expression rules: `CM_GetFullName`, `CM_IsEligible`
- Process models: `CM Create Case`, `CM Reassign Case`
- Constants: `CM_ADMIN_GROUP`, `CM_STATUS_OPEN_ID`
- Groups: `CM Administrators`, `CM Case Managers`
- Sites: `CM Case Management` (object name), `Case Management` (display name)

---

## Application Creation Workflow

Follow SKILL.md "Dependency Order". For an application with several user roles:

1. **`createApplication`**, then `getApplication` for `defaultObjects`.
2. **Role groups, only where a security requirement needs them** — `createGroup` with `parentGroupUuid` set to the PREFIX Users group UUID, then a GROUP constant for each group a security expression references (`security-patterns.md` "Group Hierarchy"). Many apps need only the auto-generated pair.
3. **Data model** (`record-types.md`, `relationship-patterns.md`): reference tables (Status, Priority), then entity tables, then relationships (both sides). Don't add sample data unless asked — tell the user none was added (`record-types.md` "Sample Data").
4. **Interfaces, process models, sites**, using the group constants in security expressions.

---

## Reverse Workflow: Finding an Application for an Existing Object

**When:** You have a design object uuid (expression rule, interface, constant, record type) but don't know which application it belongs to.

**Call `getObjectDependents(objectUuid)`**:
   - Returns the owning application UUID in the `dependents` array
   - Filter for `type === "APPLICATION"` and extract `uuid`

---

## Confirmation Patterns

### Application Deletion

**Risk level:** CRITICAL (typed confirmation). Follow `confirmation-patterns.md` → Universal Workflow 1 (Delete Confirmation), with these facts:

`deleteApplication` removes the **application container only** — its metadata (name, description, prefix, urlIdentifier) and container definition. It does NOT delete the design objects in it. Preserved: all record types, interfaces, expression rules, process models, constants and sites, plus the auto-generated groups (Administrators, Users) and folders (Rules and Constants, Artifacts, etc.). Afterwards the design objects are **unassociated** (no parent application): they keep working but lose application context and become harder to manage, the auto-generated groups and folders may be orphaned, and prefix conventions are no longer enforced.

List the contained objects with `listApplicationObjects(uuid)` (counts and lists by type) and show, per type, the count that will be preserved but unassociated, and the group and folder names. Recommend: to remove all the objects, delete them individually first, then delete the application container. The delete cannot be undone.

### Name and Prefix Collision

Follow `confirmation-patterns.md` → Universal Workflow 2. Applications are **global objects**: call `listApplications()` before `createApplication` and check the whole environment for two kinds of collision:

1. **Name** — exact ("Case Management"), case-insensitive ("case management"), or similar ("Case Management System"). Application names must be unique.
2. **Prefix** — exact ("CM"), case-insensitive ("cm"), or similar in the same domain ("CMS"). Two applications sharing a prefix make constants, expression rules and interfaces ambiguous: `CM_ADMIN_GROUP` (which app?), `CM_GetCaseList` vs `CM_GetCustomerList`, `CM_CaseForm` vs `CM_CustomerForm`.

On a collision, show the existing and proposed name and prefix and offer: (1) use the existing application, (2) create with a different name/prefix — suggest one, e.g. "CUST" or "CUSTMGMT" for "Customer Management" when "CM" is taken, (3) proceed anyway (a separate application, with prefix conflicts possible).
