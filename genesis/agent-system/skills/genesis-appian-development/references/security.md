# Security

Groups — the auto-generated pair, when to add role groups, the hierarchy, group constants — are in `security-patterns.md` "Group Hierarchy", which also holds the permission table for each object type. Expression examples here use the short form `'recordType!Case.fields.assignedTo'`; a saved expression must be UUID-qualified.

## Default Security Propagation

When you pass `appUuid` to any object creation operation, Appian automatically:

1. Adds the new object to the application
2. Applies the application's default security role map to the object

This means objects created with `appUuid` inherit the PREFIX Administrators (Administrator permission) and PREFIX Users (Viewer permission) role map without any additional configuration.

Always pass `appUuid` when creating objects that belong to an application. This ensures consistent baseline security across all objects and avoids orphaned objects with no security.

### What Propagation Does NOT Do

- It does not set object-specific security parameters (like `initiator` on process models or `visibilityExpr` on site pages)
- It does not configure record-level security on record types
- It does not override security you explicitly set — it provides the baseline

You still need to configure object-specific security where the object type supports it.

## Object-Level Security Patterns

### Process Models

A process model has six roles, not the usual three: administrator, editor, **manager**,
viewer, **initiator** and **deny**. Manager governs running process instances, initiator
decides who may start the process, and deny revokes access outright — on a process model
it overrides every other role, including administrator, and only a system administrator
gets past it.

Set them with the security update operation, the same way as any other object. Who may
start the process is the `initiator` role:

```
roles:
  - roleName: administrator
    groupUuids: ["<CM Administrators UUID>"]
  - roleName: initiator
    groupUuids: ["<CM Case Managers UUID>"]
```

A write replaces the whole role map, so read the object's security first and send back
every role you mean to keep — a role you omit is cleared.

The `errorAlertGroupUuid` parameter required at creation time is *not* a security setting:
it names the group notified when a process instance errors. It grants no permissions.

Choose the initiator group based on who should be able to start the process:
- General processes (e.g., submit a case): use PREFIX Users
- Role-restricted processes (e.g., approve a case): use the specific role group
- Admin-only processes (e.g., bulk data operations): use PREFIX Administrators

### Sites and Page Visibility

Sites control access at the page level using `visibilityExpr` — a SAIL expression that evaluates to Boolean for each user. Pages without a visibility expression are visible to all users who can access the site. Examples are under "Role-Based Access Patterns" below.

Use visibility expressions when:
- A site has pages for different roles (e.g., admin dashboard vs. user dashboard)
- Certain pages should only appear for managers or supervisors
- You need to hide configuration or reporting pages from end users

### Folders and Documents

Folders inherit security from the application's default role map when created with `appUuid`; the auto-generated folders and their roles are listed in `security-patterns.md` "Folders". Adjust folder security only when you need to restrict developer access to specific folders.

Documents inherit security from their parent folder. Upload documents to the appropriate folder and the folder's security applies automatically. No additional document-level security configuration is typically needed.

### Expression Rules, Interfaces, Constants

These objects rely entirely on the application's default security role map (applied via `appUuid`). They don't have object-specific security parameters. The role map determines who can view, edit, and administer each object in Designer. It does not gate runtime use: any user can run an expression rule or interface, or read a constant, used by a page, record view, process or interface they can access. Control end-user access at the site, page, record type, process model and record-level security instead.

### Record Types

Record types have two layers of security:
1. **Object-level security** — who can see the record type definition (controlled by the role map, applied via `appUuid`)
2. **Record-level security** — who can see which individual records (configured separately, see below)

## Record-Level Security

By default, any user with Viewer permission to a record type can see all records. Record-level security adds row-level filtering so different users see different subsets of data.

### When to Configure Record-Level Security

Configure it when:
- Different roles should see different records (e.g., agents see only their assigned cases)
- Sensitive data should be restricted to specific groups
- Users should only see records related to their department, region, or team

Skip it when all users with access to the record type should see all records.

### Security Expressions

Use `a!queryFilter()` or `a!queryLogicalExpression()` to define filter conditions. These filters are automatically applied everywhere the record type is queried — grids, reports, record lists, related records.

```
/* Owner-based: users see only records assigned to them */
a!queryFilter(
  field: 'recordType!Case.fields.assignedTo',
  operator: "=",
  value: loggedInUser()
)

/* Users see records assigned to them OR records they manage */
a!queryLogicalExpression(
  operator: "OR",
  filters: {
    a!queryFilter(
      field: 'recordType!Case.fields.assignedTo',
      operator: "=",
      value: loggedInUser()
    ),
    a!queryFilter(
      field: 'recordType!Case.relationships.employee.fields.manager',
      operator: "=",
      value: loggedInUser()
    )
  }
)

/* Status-based: hide archived records */
a!queryFilter(
  field: 'recordType!Case.fields.statusId',
  operator: "<>",
  value: cons!CM_STATUS_ARCHIVED_ID
)
```

### Security Rules vs. Security Expressions

Appian offers two approaches to record-level security:
- **Security rules** — a guided, no-code configuration experience. Preferred for most use cases. Supports inheritance from related record types.
- **Security expressions** — expression-based filter conditions for complex logic. Cannot be combined with security rules on the same record type.

Use security rules when possible. Use security expressions when the logic requires complex joins or conditions that the guided experience doesn't support.

### Common Record-Level Security Patterns

- **Owner-based**: users see only records where they are the owner/assignee (`field = loggedInUser()`)
- **Group-based**: members of a group see all records, others see only their own (combine group check with owner filter using OR)
- **Status-based**: restrict visibility based on record status (e.g., draft records visible only to creator)
- **Hierarchy-based**: managers see their direct reports' records (use relationship fields)

## Role-Based Access Patterns

Map business roles to Appian groups, then use those groups consistently across all security touchpoints. Reference each group through its Group constant — a group name string never matches (see `security-patterns.md` "Group Constants").

### Security Expression Functions

Use these in page visibility, record action visibility and interface conditional logic. `a!isUserMemberOfGroup` already returns a Boolean, so don't wrap it in `if(..., true, false)`.

```
/* Role check — e.g. an admin-only site page's visibilityExpr */
a!isUserMemberOfGroup(loggedInUser(), cons!CM_ADMIN_GROUP)

/* Any of several roles */
or(
  a!isUserMemberOfGroup(loggedInUser(), cons!CM_ADMIN_GROUP),
  a!isUserMemberOfGroup(loggedInUser(), cons!CM_SUPERVISOR_GROUP)
)

/* Role + data condition — e.g. a record action's visibilityExpr: case managers can edit open or in-progress cases */
and(
  a!isUserMemberOfGroup(loggedInUser(), cons!CM_CASE_MANAGER_GROUP),
  contains(
    {cons!CM_STATUS_OPEN_ID, cons!CM_STATUS_IN_PROGRESS_ID},
    rv!record['recordType!Case.fields.statusId']
  )
)
```

For all authenticated users, omit `visibilityExpr` entirely.

### Interface Conditional Visibility

```
a!sectionLayout(
  label: "Admin Controls",
  showWhen: a!isUserMemberOfGroup(loggedInUser(), cons!CM_ADMIN_GROUP),
  contents: {
    a!buttonArrayLayout(
      buttons: a!buttonWidget(
        label: "Edit",
        style: "OUTLINE",
        showWhen: local!record['recordType!Case.fields.statusId'] = cons!CM_STATUS_OPEN_ID
      )
    )
  }
)
```

### Where Role Checks Apply

- **Site page visibility** — `visibilityExpr` on site pages
- **Interface conditional visibility** — `showWhen` on components and sections
- **Record action security** — expressions controlling who can execute record actions
- **Process model security** — the `initiator` role for process initiation
- **XOR gateway conditions** — routing process flow based on the initiator's role

## Least-Privilege Principles

- Start with the auto-generated Administrators and Users groups — don't over-engineer the group hierarchy upfront
- Grant Viewer permissions by default; escalate to Editor or Administrator only when needed
- Use the Deny permission level sparingly — it overrides all other permissions for that group, which can cause confusing behavior
- Restrict process model initiation to the narrowest appropriate group
- Configure record-level security to show users only the data they need
- Use site page visibility to hide admin-only pages from regular users
- When in doubt, restrict access and widen it later — it's easier to grant access than to revoke it

## Pitfalls

- Forgetting to pass `appUuid` when creating objects — the object gets no default security and may be inaccessible or overly accessible
- Using user-specific security instead of group-based security — Appian recommends always using groups in role maps, never individual users
- Assigning a role to a group that doesn't exist — the write will fail
- Confusing application security with object security — the application's role map controls who can manage the application itself, not the objects inside it. Each object has its own role map.
- Forgetting that users in multiple groups get the highest permission — if a user is in both a Viewer group and an Administrator group, they get Administrator access. Deny is the exception, and it does not work the same way everywhere: on a process model a denied group wins no matter what else the user holds, while on a content object a permission granted to the user *individually* outranks a deny on one of their groups at that same level. Don't rely on the difference — assume a deny takes effect
