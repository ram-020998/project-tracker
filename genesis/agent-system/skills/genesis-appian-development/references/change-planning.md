
## Environment Discovery

Before creating or modifying anything, discover what already exists. Scope discovery to what the current task needs — don't exhaustively catalog the entire environment.

### What to Discover

- **Applications** — list applications to find the target application and its `appUuid`. If the task references an existing application by name, search for it. If no application exists and the task requires one, plan to create it.
- **Objects within the application** — list record types, interfaces, expression rules, process models, sites, web APIs, constants, groups, and folders scoped to the application's `appUuid`. Only list the object types relevant to the current task.
- **Existing configuration** — when modifying an existing object, retrieve its current state before planning changes. For record types, get the source configuration to see existing fields and the data source details (`dataSourceUuid`, `schema`). For interfaces, list inputs and get the current SAIL expression. For process models, get current nodes and variables.
- **Reusable configuration** — when creating new record types, discover `dataSourceUuid` and `schema` from an existing record type in the same application rather than guessing or hardcoding these values.
- **Folders** — discover existing folders (rule folders, document folders, process model folders) before creating new ones. Applications auto-generate default folders at creation time.
- **Groups** — discover existing groups before creating new ones. Applications auto-generate Administrators and Users groups at creation time.

### Discovery Scope Rules

- **Single-field fix**: retrieve the one object being modified — no broader discovery needed
- **Adding a field to a record type**: retrieve the record type and its source configuration
- **Adding a new record type**: list existing record types (to discover data source config and avoid duplicates), list groups (for security), list folders (for organization)
- **New interface referencing record types**: list record types (to get field UUIDs for data binding), list expression rules (to find reusable logic), list existing interfaces (to avoid duplicates)
- **Full application build**: list everything in the application to understand the current state before planning additions

## Scope Determination

Match the plan's scope to the request. Don't over-plan a small change; don't under-plan a large one.

### Sizing the Plan

- **Single-object change** (add a field, fix a label, update an expression): plan the one change directly. No dependency ordering needed. Discover the object, make the change.
- **Multi-object change** (add a record type with a form and process model): plan the objects in dependency order. Identify which objects need to be created and which already exist.
- **Full application** (greenfield build from requirements): plan all layers — data model, security, interfaces, workflows, site. Use the full dependency ordering below.

### What a Plan Should Include

1. **Objects to create** — listed in dependency order, with enough detail to execute (names, key configuration)
2. **Objects to modify** — what changes and why
3. **Objects that already exist** — confirmed via discovery, no action needed
4. **Manual steps** — anything the tooling can't automate (see untooled object types below)
5. **Dependencies between steps** — which steps must complete before others can start

### What a Plan Should NOT Include

- Exhaustive discovery of objects unrelated to the task
- Speculative objects "in case we need them later"
- Detailed SAIL expressions or process model node configurations — those belong in execution, not planning
- Duplicating guidance that lives in domain skills — the plan identifies *what* to build; domain skills guide *how*

## Dependency Ordering

When a change involves multiple object types, create them in the order in SKILL.md "Dependency Order" so that references resolve. A single-object change skips this entirely; a multi-object change uses only the relevant subset. What each step means for planning:

- **Application** creates the default groups (Administrators, Users) and default folders (rules, documents, process model), so plan groups and folders only beyond those.
- **Groups and folders**: add role-based groups only when the task requires role-specific security, and sub-folders only when it requires document or rule organization.
- **Constants**: group references, configuration values, and the reference-table ids that code compares against (`cons!PREFIX_STATUS_OPEN_ID`); they must exist before any `cons!` reference.
- **Record types, then relationships**: create every record type before adding relationships between them. This skill's convention declares both sides of each relationship (`relationship-patterns.md`).
- **Interfaces**: add inputs before the SAIL expression that references them.
- **Process models** reference interfaces (start forms, User Input Tasks), expression rules, record types (Write Records nodes) and constants.
- **Record type actions, views and user filters** come after the process models and interfaces they point at.
- **Sites** reference interfaces as page targets, and page visibility may reference group constants. **Web APIs** reference record types, rules and constants. **Documents** are rarely referenced by other objects during creation.

### Key Ordering Rules

- Groups and constants must exist before visibility expressions or security configurations that reference them
- Process model folders must exist before process models can be created in them
- The interface must exist before a process model references it as a start form or User Input Task
- When requirements mention "filtering", "search and filter", or "filterable record list", plan user filters on the record type — add them after fields and relationships exist (see `references/record-type-user-filters.md`)

## Application Inventory Management

Every object created for an application should be associated with that application.

- **Pass `appUuid` on creation** — when creating any object (record type, interface, expression rule, process model, constant, group, folder, document, site, web API), include the application's `appUuid`. This automatically adds the object to the application's inventory and applies the application's default security.
- **Add pre-existing objects** — if an object was created without `appUuid` or needs to be associated with a different application, use the tool that adds objects to an application by providing the object's UUID and type.
- **Verify inventory** — after creating objects, you can list objects scoped to the application to confirm they appear in the inventory.

### Object Type Identifiers

When adding objects to an application inventory, each object needs a type identifier:

| Object | Type Identifier |
|---|---|
| Constant | `CONSTANT` |
| Interface | `INTERFACE` |
| Process Model | `PROCESS_MODEL` |
| Expression Rule | `EXPRESSION_RULE` |
| Record Type | `RECORD_TYPE` |
| Site | `SITE` |
| Group | `GROUP` |
| Data Type | `DATA_TYPE` |

## Adversarial Self-Review

After producing a plan, review it before presenting it to the developer. Scale the review to the change size.

### Quick Sanity Check (single-object or small changes)

- Does the plan modify the right object?
- Are there any prerequisites missing (e.g., modifying a field on a record type that doesn't exist yet)?
- Will the change break any existing references?

### Standard Review (multi-object changes)

- Are objects listed in correct dependency order?
- Are all required objects included? (e.g., if creating a form, is there a process model to use it? If creating a site page, does the interface exist?)
- Are there any circular dependencies?
- Do naming conventions follow the application's prefix pattern?
- Are both sides of every relationship declared?
- Are group constants created for every group that will be referenced in expressions?

### Layered Review (full application builds)

Perform the standard review, then additionally:

- **Data model review** — are entities properly normalized? Are junction tables included for many-to-many relationships? Do all entities have primary keys and appropriate audit fields?
- **Security review** — are the right groups defined for the roles in the requirements? Are visibility expressions planned for admin-only pages?
- **Interface review** — is there a dashboard, summary view, and form for each record type that needs user interaction? Do forms handle both create and update modes?
- **Workflow review** — does every form have a backing process model? Do process models handle cancel flows?
- **Site review** — are all user-facing interfaces included as site pages? Is page ordering logical (dashboard first, admin last)?
- **Completeness check** — walk through the user's requirements point by point and confirm each one maps to at least one planned object

## Handling Untooled Object Types

The current tool surface covers a subset of Appian's full design object model. When a task requires object types that can't be automated, include them in the plan and mark them as manual steps.

### Object Types Outside SKILL.md's Order

SKILL.md's order covers the common objects. The others slot in as follows:

| Object type | Tools | Place in the order |
|---|---|---|
| Connected systems, then integrations | `createConnectedSystem`, `createIntegration` | after constants, before the record types, rules and process models that use them |
| Custom data types, then the data store that persists them | `createCustomDataType`, `createDataStore` | after constants; only for CDT-based storage, since a database-backed record type needs no data store |
| Decision objects (business rules, decision tables) | none — **manual** | before the expression rules that call them |
| AI skills (document/email classification, extraction) | read-only (`listAiSkills`, `getAiSkill`) — configuring one is **manual** | before the process models whose nodes use them |
| Portals (public-facing, separate from sites) | `createPortal`, `publishPortal` | with sites, after the interfaces they show |

### How to Handle Manual Steps

When the plan includes untooled object types:

1. **Include them in the plan** at the correct position in the dependency order
2. **Mark them clearly as manual** — the developer needs to know which steps require their intervention
3. **Continue with automatable steps** — don't block the entire plan because one step is manual
4. **Document what the manual step needs** — provide enough detail (name, purpose, configuration requirements) for the developer to complete it
5. **Note downstream dependencies** — if an automatable object depends on a manual one (e.g., an expression rule that calls a decision), flag that the automated step may need adjustment after the manual step is complete

