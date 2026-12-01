# Record Summary Views

## Purpose
Record summary views display detailed information about a single record instance. They are accessed via links from record lists or custom grids, not as standalone site pages. Where a summary view fits among the interface types: `appian-workflow-patterns.md`; building one (display components, a record action opening the create/update form): `interfaces.md` "Showing and Editing One Record".

## Scope
Define summary views **only for primary entity record types** that require detail views:
- ✅ **Include:** Case, Application, Request, Customer, Project - entities users navigate to and view details
- ❌ **Exclude:** Status, Priority, Category, Type - reference/lookup record types that don't need dedicated views

## Design Guidelines

1. **Separate from Forms:** Create a dedicated summary view interface rather than reusing the create/update form in read-only mode. Summary views often show information a form doesn't (related records, audit history).
2. **Include Related Records:** A summary view typically displays the parent record plus grids of related child records (e.g., Case details + Case Notes grid + Attachments grid).

## Order: Summary Views Before Record Links

`a!recordLink(recordType: X, ...)` is refused at save when X has no summary view yet: "a!recordLink references record type X, which has no summary view. Record links will not work until the record type has a summary view." Summary interfaces often link to each other (an Assessment's view links to its Employee, and the Employee's view lists Assessments), so creating them one by one runs into this.

Create the summary views in two passes:
1. For every record type that any interface will link to, `createInterface` a placeholder summary interface (a single `a!richTextDisplayField`) and point the record type's summary view at it (`updateRecordTypeView` on its `summary` view, or `addRecordTypeView` if it has none).
2. Write the real summary interfaces and update the placeholders. Every link now has a target.

## Related Record Views

Related record views display data from separate record types that are related to the primary record.

**When to Create Related Record Views:**
- Requirements explicitly mention viewing related record type data
- Related data is a separate record type (not embedded attributes)
- Related data is NOT core to the primary entity (e.g., Case History is separate, but Case Notes are core)

**Examples:**
- ✅ Customer record → Customer Contracts view (separate CONTRACT record type)
- ✅ Case record → Case History view (separate AUDIT_LOG record type)
- ❌ Case record → Case Notes (Notes are core attributes of CASE, not separate record type)

**Note:** Most applications only need Summary View. Create related views only when requirements explicitly describe viewing related record type data.
