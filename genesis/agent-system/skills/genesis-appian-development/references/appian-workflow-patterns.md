# Appian Interface Workflow Patterns

**Purpose:** Choose the interface type for each job, see how the types connect, and avoid the
anti-patterns. This file is the home for interface-type selection; `interfaces.md` covers writing the
interface (inputs, the create/update form, showing and editing one record).

---

## Standard User Workflow

```
Dashboard (high-level view)
  ├─ Create action → Form (create mode, isUpdate=false)
  └─ Click record → Summary View (read-only, shows ONE record + related records)
      └─ Record actions → Form (update mode, isUpdate=true) or Record Action Form
```

1. The user starts at a **Dashboard** (lists multiple records).
2. Clicking a record opens its **Summary View** (read-only details).
3. A record action ("Edit", "Close Case") launches a **Form** through its process model.

- An interface triggered FROM a Summary View is most likely a Form or Record Action Form.
- An interface that is a persona's entry point is most likely a Dashboard.

---

## Interface Types

| Type | Top-level layout | Purpose | Where it is used | Editability |
|---|---|---|---|---|
| **Dashboard** (landing page) | `a!headerContentLayout()` | Overview across many records: KPIs, report sections, grids, create actions | Site page (interface type) | Read-only (display components) |
| **Summary View** (record view) | `a!headerContentLayout()` | ONE record plus its related (1-to-many) records, with record actions | The record type's view config; reached by record links | **Read-only** (display components) |
| **Form** | `a!formLayout()` | Create OR update a record — one form for both, `isUpdate` picks the mode | Process model start form or task form | **Editable** (input fields) |
| **Record Action Form** | `a!formLayout()` | One operation on an existing record (reassign, close, approve): read-only context + action fields + comments, action-specific button label | Start form of the record action's process model | Editable (input fields) |
| **Wizard** | `a!wizardLayout()` | Multi-step data entry with validation between steps | Process model start form | Editable (input fields) |
| **Reusable Component** | None | Fragment embedded in other interfaces | Called from other interfaces | Varies |

- A record type can have **several record views** (Summary, Audit Trail, …); most applications only need
  the Summary View. See `record-summary-views.md` for which record types get one and when to add
  related-record views.
- **Record List is not an interface type.** Embed a custom `a!gridField()` in a Dashboard instead; a native
  Record List site page is rare.
- **If uncertain:** Summary View for viewing, Form for editing.

### Dashboard

**Contains:** KPIs, reports (as sections), grids with records. **Actions:** create new records (not tied
to a specific record). **NOT for:** record-specific details (use a Summary View).

Example: "Case Manager Dashboard displays open cases grid, overdue cases count, cases by status chart",
with a "Create Case" record action that launches the Case Form in create mode.

### Summary View

Shows one record's details and related records (Notes for this Case, Audit Trail for this Order) with
display components — `a!richTextDisplayField()`, `a!headingField()`, `a!tagField()` (with `a!tagItem()`),
`a!stampField()`, `a!cardLayout()` — never input fields set to `readOnly`/`disabled`. Record-specific
actions (Update, Delete, Approve, Reject, Certify) are record actions; an "Update" action opens the
create/update Form with `isUpdate: true`. Building it: `interfaces.md` "Showing and Editing One Record".

### Form

One form handles create (from the Dashboard's create action, `isUpdate=false`) and update (from the
Summary View's action, `isUpdate=true`). It is linked to a process model as its start form, uses input
fields, and has Submit + Cancel buttons. The full pattern and its inputs: `interfaces.md` "Create/Update
Form".

### Reports Are Sections, Not Standalone Interfaces

- A report on persona-relevant data → a section in the Dashboard.
- A report on record-specific data → a section in the Summary View.
- Create a standalone report interface only if the requirements name it as a separate interface. A
  standalone report is formatted for printing/exporting (PDF/Excel) and is used as a site page of Report
  type or embedded.

❌ "Order Revenue Report" as a standalone interface. ✅ A Revenue Report section in the "Order Dashboard".
✅ Standalone OK: "Monthly Sales Report interface allows managers to view aggregated sales data" names it.

---

## Surfacing Record Actions on Interfaces

**Configuring a record action on a record type is only half the job — the action will not appear to users until it is placed where they can reach it.** After creating a `LIST_ACTION` or `RELATED_ACTION` (see `record-types.md`), surface it on the appropriate interface(s). How depends on the action type and where records are displayed.

### List actions

`LIST_ACTION`s are **not tied to a specific record** — they are most often used for **Create** operations ("New Case", "New Order").

- List actions automatically appear above Appian's **built-in record list**. However, the built-in record list is now **rarely used** — most modern applications display lists of records with a custom `a!gridField()` on a Dashboard or landing page instead.
- **On a custom `a!gridField()`, list actions do NOT appear automatically.** Surface them with the grid's `recordActions` parameter, or users will never see them. `recordActions` is only allowed when `data` is a record type or `a!recordData()`.

```sail
a!gridField(
  label: "Cases",
  data: a!recordData(recordType: 'recordType!Case'),
  columns: { ... },
  recordActions: {
    a!recordActionItem(action: 'recordType!Case.actions.createCase')
  }
)
```

### Related actions

`RELATED_ACTION`s operate on a **specific record** (Edit, Delete, Approve, status transitions). On a **record view** (Summary View), there are **three** ways a related action can appear:

1. **Automatic related-actions view (tab).** If the record type's `hideRelatedActionsView` is set to `false`, Appian generates a separate tab listing all related actions. **Modern applications almost always set `hideRelatedActionsView: true`** — the separate tab is a clumsy UX and is generally avoided.

2. **Related action shortcut on the view** (`relatedActionShortcuts`). This is the **most common** way to configure related actions on a record view — the action is surfaced as a shortcut on the view itself, no SAIL required.

3. **Explicit `a!recordActionField()` in the interface.** On record views this is used mainly on **complex interfaces**, to position a related action **immediately next to the page content it relates to** (rather than in a shortcut bar). Reserve it for that purpose on views — prefer shortcuts (#2) for standard placement.

```sail
a!recordActionField(
  actions: {
    a!recordActionItem(
      action: 'recordType!Case.actions.editCase',
      /* identifier is REQUIRED for related actions — the record's primary key.
         On a record view use rv!record[...id]; in a grid column use fv!identifier. */
      identifier: rv!record['recordType!Case.fields.id']
    )
  },
  style: "TOOLBAR"
)
```

### Related actions outside a record view

When records are shown **outside a record view** — most notably **grid rows** on a Dashboard or landing page — related actions **do NOT appear automatically**. Surface them explicitly, either via:

- the grid's `recordActions` parameter (renders above the grid; for a related action set `identifier: fv!identifier` and configure grid selection — `fv!row` is not available there, since it is outside any column), or
- `a!recordActionField(actions: a!recordActionItem(action: ..., identifier: fv!identifier))` as a column's value, for a per-row action, or elsewhere in the interface.

**Rule of thumb:** if you configure a `RELATED_ACTION` and expect users to reach it from a custom grid, you must wire it up — it will not surface on its own.

> `component-reference.md` has the `a!recordActionField()` / `a!recordActionItem()` parameters. Record
> references here use the short quoted form; saved expressions must be UUID-qualified (see SKILL.md).

---

## Common Anti-Patterns

### ANTI-PATTERN #1: A Form for a "Details" Page

❌ User wants to view case details → "Case Details Form" with `a!formLayout()` and input fields set to
`readOnly: true`. Fields look editable but don't save; validation still runs; the UX is confusing.

✅ "Case Summary View" (record view) with `a!headerContentLayout()` and display components, plus an
"Edit Case" record action that launches the Case Form.

**How to identify:** the request says "view", "details", "summary", "display record"; the purpose is to
**view** ONE record. → Summary View, not Form.

### ANTI-PATTERN #2: Separate Forms for Create and Update

❌ "Create Case Form" (new cases) and "Edit Case Form" (updates) — duplicate logic, inconsistent
validation, maintenance burden.

✅ ONE "Case Form" with an `isUpdate` (Boolean) input: dynamic title
`titleBar: if(ri!isUpdate, "Edit Case", "New Case")`; the process model sets `isUpdate: false` for the
create action and `true` for the update action; some fields are read-only in update mode (created date)
and the primary key is never an input. Example: `interfaces.md` "Create/Update Form".

**How to identify:** two interfaces with the same fields and logic in different modes → consolidate into
one with parameters.

### ANTI-PATTERN #3: Input Fields in a Summary View

❌ The Summary View shows values in `a!textField()` / `a!dropdownField()` with `readOnly: true` (or
`disabled: true`). They look editable, validation still runs, and it costs performance.

✅ Display components:

| Context | Components |
|---|---|
| **Summary View (read-only)** | `a!richTextDisplayField()` / `a!richTextItem()`, `a!headingField()`, `a!tagField()` (with `a!tagItem()`), `a!stampField()`, `a!cardLayout()` |
| **Form (editable)** | `a!textField()`, `a!dropdownField()`, `a!integerField()`, `a!dateField()` |

For a status badge use `a!tagField(label: "Status", labelPosition: "COLLAPSED", tags: a!tagItem(text: "Open", backgroundColor: "POSITIVE"))`.
There is no `a!tag()` component — a call to it raises no error but evaluates to null, so nothing renders.

### ANTI-PATTERN #4: A Functional Requirement ≠ a Dedicated Interface

Functional requirements describe WHAT the system does; interface requirements describe HOW users interact
through a specific UI.

❌ (functionality only — embed in an existing Dashboard/Summary View):
- "System displays revenue calculations" → do NOT create "Revenue Report"
- "System provides comparison of data" → do NOT create "Comparison Report"
- "System calculates totals" → do NOT create "Calculator Interface"
- "System tracks order fulfillment" → do NOT create "Order Tracker Dashboard"; embed a section in the Order Dashboard
- "System displays audit trail" → do NOT create "Audit Trail Report"; it is record-specific, so embed a section in the Summary View

✅ (names the interface — create it):
- "**Revenue Report** displays system calculations" → create the Report
- "**Comparison Dashboard** shows month-over-month changes" → create the Dashboard
- "User accesses **Historical Data Viewer** to compare periods" → create the Viewer
- "**Order Tracker Dashboard** displays fulfillment status by customer" → create the Dashboard

**Test before creating an interface:**
1. Does the requirement name the interface? ("Order Report", "Case Dashboard")
2. Does it use interface keywords? (dashboard, form, report, interface, screen, page)
3. Can the functionality be embedded in an existing interface as a section?

If NO to 1-2 and YES to 3: embed it as a section in a Dashboard/Summary View.

### ANTI-PATTERN #5: Inline Features ≠ a Separate Interface

Instructions, help and validations are inline features (field-level help, tooltips, validation rules), not
interfaces. ❌ "Provide in-app instructions" → "Instructions Interface"; ❌ "Validate email format" →
"Validation Interface". ✅ Document the inline help/validation requirements in the form's description.

---

## Platform-Provided Features

Appian's platform provides these; do not custom-build them:

- **User context display** — username, full name, profile photo and role are in Appian's standard header.
  Don't add sections or fields for them; if the requirements say "show logged-in user", explain that the
  platform provides it.
- **Language selection** — multi-language switching is in user preferences. Don't build a language/locale
  switcher; if the requirements ask for one, explain it is in the user's profile settings.
- **Site-level navigation** — application header, site menus, page-to-page breadcrumbs and "Back to
  Dashboard" links are platform chrome. If the requirements mention a "site menu" or "app header", explain
  the platform provides it.
- **Authentication/login** — built in (SSO, LDAP).
- **User management** and **role/permission management** — native user/group administration and security
  groups (unless the requirements explicitly request custom screens).
- **Document management** — use Appian's native document storage; don't design custom file storage
  interfaces.

**Allowed:** within-interface navigation (wizard steps, tabs, accordions, collapsing sections with
`a!wizardLayout()`, `a!sectionLayout()`, `a!columnsLayout()`) when the requirements specify it, and process
routing ("Cancel returns to dashboard" is process-model routing, not navigation chrome).
