# Security Patterns Reference

## Table of Contents

- [Group Hierarchy](#group-hierarchy)
- [Per-Object-Type Permission Levels](#per-object-type-permission-levels)
- [Group Management Confirmation Patterns](#group-management-confirmation-patterns)

Security design — default security propagation, process model roles, record-level security, and the security expression patterns (role checks, page visibility, record action visibility) — is in `security.md`. This file holds the group hierarchy, the permission tables, and group operations.

## Group Hierarchy

Groups map business roles to platform permissions. They are referenced by process models, sites, folders and security expressions throughout the application, so create them early — right after the application (see SKILL.md "Dependency Order").

### Auto-Generated Groups (created with the application)

| Group | Naming Pattern | Members | Purpose |
|---|---|---|---|
| PREFIX Users | `{prefix} Users` | PREFIX Administrators + creator | All end users of the application |
| PREFIX Administrators | `{prefix} Administrators` | Creator | Developers and admins who manage design objects |

Properties for both auto-generated groups:
- Group Type: Custom
- Visibility: Restricted
- Membership: Closed
- Privacy Policy: Low
- Parent: None

These two are the application's default security groups: every object created with the application's `appUuid` gets PREFIX Administrators as Administrator and PREFIX Users as Viewer (see `security.md` "Default Security Propagation"). Their UUIDs are in `getApplication`'s `defaultObjects` (`administratorsGroupUuid`, `usersGroupUuid`).

### When to Create Additional Groups

Do not create groups speculatively. Start with the auto-generated pair and add a role group only when a concrete security requirement demands it:
- Different users need different record-level access (e.g., managers see all cases, agents see only assigned cases)
- Site pages should be visible only to certain roles
- Process model actions are restricted to specific roles
- Record actions (create, update, delete) are role-gated

### Extended Hierarchy for Role-Based Applications

```
PREFIX Users (auto-generated)
├── PREFIX Administrators (auto-generated, member of Users)
├── PREFIX Managers (custom, member of Users)
├── PREFIX Case Workers (custom, member of Users)
└── PREFIX Reviewers (custom, member of Users)
```

- Create each role group with `createGroup`: `name` in the form `PREFIX RoleName`, Title Case (`CM Case Managers`, `CM Supervisors`), `appUuid`, optional `description`, and `parentGroupUuid` set to the PREFIX Users group UUID. `parentGroupUuid` makes the new group a member of that parent, so its users inherit the base access granted to PREFIX Users.
- Keep the hierarchy shallow — one level of role groups under PREFIX Users.
- After creating the groups, create a GROUP constant for each group a security expression will reference.

### Group Constants

| Constant Name | Type | Value | Purpose |
|---|---|---|---|
| `PREFIX_ADMIN_GROUP` | GROUP | PREFIX Administrators group | Admin role checks |
| `PREFIX_ALL_USERS_GROUP` | GROUP | PREFIX Users group | Base user role checks |
| `PREFIX_MANAGER_GROUP` | GROUP | PREFIX Managers group | Manager role checks |
| `PREFIX_CASE_WORKER_GROUP` | GROUP | PREFIX Case Workers group | Case worker role checks |

Name them `PREFIX_ROLE_GROUP`, singular (`CM_SUPERVISOR_GROUP`, not `CM_SUPERVISORS_GROUP`). `createConstant` takes the group's name as a GROUP constant's `value`; the constant stores the group itself.

Always reference groups through Group constants, never a name or ID typed into an expression. A Group constant holds the group's ID, so it survives renames and lets the reference be changed in one place. A name string does not work at all where a Group is expected: `a!isUserMemberOfGroup(loggedInUser(), "CM Supervisors")` casts the text to Group, which does not resolve (`togroup("CM Supervisors")` is null), so the check returns `false` for everyone with no error.

```
/* ❌ WRONG - a name string never matches; always false, no error */
a!isUserMemberOfGroup(loggedInUser(), "CM Supervisors")

/* ✅ CORRECT - Group constant holds the group's ID and survives renames */
a!isUserMemberOfGroup(loggedInUser(), cons!CM_SUPERVISOR_GROUP)
```

## Per-Object-Type Permission Levels

### Applications

| Permission Level | Can Do |
|---|---|
| Administrator | Full control: update security, delete app, import/export, manage contents |
| Editor | Update properties/contents, import, delete app, view security |
| Viewer | View properties/contents, export, create/manage own packages |
| Deny | No access |

Application security controls who can manage the application itself. It does not control access to objects inside the application — each object has its own role map.

### Process Models

| Permission Level | Can Do |
|---|---|
| Administrator | Full control over the process model definition |
| Manager | Manage running process instances |
| Editor | Edit the process model |
| Initiator | Start new process instances |
| Viewer | View the process model and running instances |
| Deny | No access |

All six roles are readable and writable through the security update operation; who may start the process is the `initiator` role. Choosing the initiator group and the write-replaces-everything rule: `security.md` "Process Models".

### Sites

| Configuration | How It Works |
|---|---|
| No `visibilityExpr` | Page visible to all users who can access the site |
| `visibilityExpr` set | Page visible only when expression evaluates to `true` for the user |

Site-level security comes from the application role map; page-level security is the page's `visibilityExpr` (examples: `security.md` "Role-Based Access Patterns").

### Folders

Auto-generated folders receive this security:

| Role | Permission |
|---|---|
| Default (All Other Users) | No Access |
| PREFIX Administrators | Administrator |
| PREFIX Users | Viewer |

Auto-generated folders:
- PREFIX Process Models (process model folder)
- PREFIX Rules & Constants (rule folder)
- PREFIX Knowledge Center (document knowledge center)
- PREFIX Artifacts (document folder, child of Knowledge Center)
- PREFIX Application Documentation (document folder, child of Knowledge Center)

Additional folders created with `appUuid` inherit the application's default security role map. Documents inherit their parent folder's security.

### Record Types

1. **Object-level** (role map via `appUuid`):

| Permission Level | Can Do |
|---|---|
| Administrator | Full control over record type definition |
| Editor | Edit record type configuration |
| Viewer | View records and use in queries |
| Deny | No access |

2. **Record-level** (row-level filtering): configured separately on the record type, controls which individual records each user can see, and applies automatically to all queries against the record type — see `security.md` "Record-Level Security".

### Expression Rules, Interfaces, Constants

These objects use only the application default security role map, and have no object-specific security parameters. The role map governs design-time access in Designer, not runtime use (see `security.md` "Expression Rules, Interfaces, Constants"):

| Permission Level | Can Do |
|---|---|
| Administrator | Full control (edit, delete, manage security) |
| Editor | Edit the object (also needed to update a constant's value from a process model) |
| Viewer | View the object in Designer |
| Deny | No access |

### Groups

| Permission Level | Can Do |
|---|---|
| Administrator | Manage group membership and properties |
| Editor | Edit group properties |
| Viewer | View group and its members |
| Deny | No access |

---

## Group Management Confirmation Patterns

The general delete workflow is in `confirmation-patterns.md`. Group-specific facts:

- **Group tools take the group's UUID** (`getGroup`, `deleteGroup`, `updateGroup`, `listGroupMembers`, `removeGroupMember`). Names are not unique across applications ("Administrators" exists in every app), so resolve the name with `listGroups(appUuid, query)` and confirm with the user which group is meant before acting.
- **Child groups** are the group's members of type group: `listGroupMembers(uuid, memberType: "group")`.

### Group Deletion

**Risk level:** CRITICAL if the group has child groups (typed confirmation: `DELETE [GroupName]`), HIGH otherwise (yes/no).

Before deleting, check:
1. **Child groups** — deleting the parent leaves them without it (see Parent Group Deletion).
2. **Direct members** — `listGroupMembers(uuid, directOnly: true)`; they lose the permissions this group grants.
3. **GROUP constants referencing the group** (`PREFIX_ADMIN_GROUP`, `PREFIX_MANAGER_GROUP`) — not detected automatically; they will point to a group that no longer exists.
4. **Security expressions** using the group (record types, interfaces, process models) — not detected automatically; they will break. Manual verification via Appian Designer.

Show the user the child groups, the direct member count and both manual-verification warnings. If child groups exist, recommend handling them first (below). The delete cannot be undone.

### Parent Group Deletion

**Risk level:** CRITICAL (affects hierarchy structure). `deleteGroup` never deletes child groups: they still exist, but they lose the parent relationship, the hierarchy flattens to top level, and they no longer inherit the parent's permissions — each needs its permissions granted directly.

List the child groups and ask the user to choose one, or cancel:
- **A: Delete the hierarchy top-down** — delete the children first, then the parent.
- **B: Reassign the children** — add each child to the new parent (`addGroupMembers` on the new parent with the child as a group member), remove it from the old one (`removeGroupMember`, `memberType: "group"`), then delete the original parent. `updateGroup` changes only name and description; it cannot move a group.
- **C: Preserve the children** — delete only the parent; the children become top-level groups and need their permissions granted manually.

### Group Rename

**Risk level:** LOW. Groups are stored by ID internally, so a rename (`updateGroup`) keeps working:
- ✅ GROUP constants — they store the group's ID, not its name
- ✅ Group memberships and the parent-child hierarchy
- ✅ The group UUID — never changes

Only **text that compares or displays the old name** needs updating, e.g. `group(cons!PREFIX_MANAGER_GROUP, "groupName") = "OldName"`, or the name in labels and messages. Tell the user to search interfaces, expression rules and process models for the old name as text (not detectable automatically). A name passed to `a!isUserMemberOfGroup` never worked — replace it with a Group constant (see "Group Constants"). Confirm yes/no, listing what keeps working and what needs manual updates, and repeat the reminder after the rename.

### Member Removal

**Risk level:** MEDIUM (affects a single user's permissions).

- Member operations are asymmetric: `addGroupMembers` adds a batch; `removeGroupMember` removes one member per call. To remove several, call it sequentially (not in parallel).
- `removeGroupMember` removes **direct members only**. A user who is a member through a child group keeps access — check with `listGroupMembers(uuid, directOnly: true)` first; if the user isn't listed, they are an indirect member.
- Check for critical roles: is this the last administrator, or a role required for production operations? If the user is the last member of an Administrators group, warn that removing them leaves no one with administrator permissions.
- Confirm yes/no, noting that only direct membership is removed.
