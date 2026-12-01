# Supporting Objects: Constants, Groups, Folders, Documents

These utility objects support all other Appian design objects. They are created early in the dependency order.

---

## Constants

### Create JSON

```json
{
  "name": "CM_ADMIN_GROUP",
  "type": "GROUP",
  "value": "CM Administrators",
  "appUuid": "<app-uuid>",
  "description": "Reference to the admin group for visibility expressions"
}
```

A GROUP constant's `value` is the group's name; USER takes a username; FOLDER, DOCUMENT, PROCESS_MODEL, RECORD_TYPE and other object types take the object's UUID. A list constant needs `multiple: true` and a JSON array `value`. Pass `appUuid` (or `parentFolderUuid`) so it lands in the app's Rules and Constants folder.

### Types

| Type | Typical Use |
|---|---|
| TEXT | Config strings, emails |
| NUMBER | Thresholds, rates |
| INTEGER | Counts, limits, SLA days, reference-table row ids |
| BOOLEAN | Feature flags |
| DATE / DATETIME / TIME | Cutoff dates, schedules |
| USER | System accounts, default assignees |
| GROUP | Group references for security expressions |
| FOLDER | Target folders for uploads |
| DOCUMENT | Template documents |

### Naming
- `PREFIX_DESCRIPTIVE_NAME` in UPPER_SNAKE_CASE
- Examples: `CM_ADMIN_GROUP`, `CM_STATUS_OPEN_ID`, `CM_MAX_ATTACHMENTS`

### Common Use Cases

**Group references** — store group IDs so security expressions are readable (see `security-patterns.md` "Group Constants"):
```
cons!CM_ADMIN_GROUP
cons!CM_CASE_MANAGER_GROUP
```

**Reference-table ids** — a status or other managed value lives in a reference table (see `data-modeling.md` "Status and Other Managed Value Sets"); an INTEGER constant holds the id of a row the logic depends on, so expressions don't hardcode the number:
```
cons!CM_STATUS_OPEN_ID      /* INTEGER: id of the Open row */
cons!CM_STATUS_CLOSED_ID
```

**Configuration** — values that may change:
```
cons!CM_MAX_ATTACHMENTS     /* INTEGER: 10 */
cons!CM_DEFAULT_SLA_DAYS    /* INTEGER: 5 */
```

---

## Groups

The auto-generated PREFIX Administrators and PREFIX Users groups, when to add role groups, `createGroup` with `parentGroupUuid`, and the matching GROUP constants are in `security-patterns.md` "Group Hierarchy".

---

## Folders

### Folder Types
- **Rule folders** — expression rules, interfaces, constants
- **Knowledge centers and the document folders inside them** — a document goes in a folder, not directly in the knowledge center
- **Process model folders** — process models only

### Application Defaults

App creation auto-generates:
- Rules folder (for rules, interfaces, constants)
- Document folder / Knowledge Center
- Process model folder

Discover them by listing folders scoped to the application.

### When to Create Additional Folders
- Sub-folders under the knowledge center (Templates, Reports, Attachments). Create one before uploading the first document if the knowledge center has none
- Sub-folders under rules folder for large applications

Every folder requires `parentFolderUuid` — no top-level creation without a parent.

---

## Documents

### Upload Requirements
- `name` — include extension (e.g., `report.pdf`, max 255 chars)
- `parentFolderUuid` — must be a document folder *inside* a knowledge center, never the knowledge center itself. The site refuses a document whose parent is a knowledge center, a community, a rules folder or a process model folder ("Parent UUID is not a folder")
- `filePath` — absolute path to the local file to upload. Supports any file type including binary formats (ZIP, PDF, etc.). If you are generating content rather than uploading an existing file, write it to a temporary file first and pass that path.

### Generating content to upload
If the file content is built in memory (e.g. a string or bytes), write it to a temp file before calling `uploadDocument`:
```python
with open('/tmp/myfile.txt', 'w') as f:
    f.write(text_content)   # text
with open('/tmp/myfile.zip', 'wb') as f:
    f.write(bytes_content)  # binary
# then pass filePath='/tmp/myfile.zip'
```

### Naming
- Include file extension: `case-template.xlsx`, `welcome-email.html`
- For templates: `PREFIX Template Name.ext`

### Reading a Document's Contents

Appian has **no built-in expression function or smart service that returns the text or rows of a document**. An uploaded CSV or Excel file can be stored, linked, downloaded and passed around as a Document, but an expression cannot read what is inside it.

**Common App Market plug-ins do it, and many sites have them:**

| Plug-in | Gives you |
|---|---|
| Excel Tools | `readexcelsheet`, `readexcelsheetpaging`, `readexcelbyheaders`, `excelreadcellsbyname` / `bynumber`, `previewcsvforimport`, `validatedocumentheaders`; smart services Import CSV to Database, Import Excel to Database, Convert Excel to CSV |
| Text File Utilities | `readtextfromfile`: a text or CSV file's contents as text |
| PDF Tools | `getpdftext`, `findpageswithtext`, `getpdffields` |
| JSON Tools | `fromjsondocumenttocustommap` and other JSON-document readers |

Check once, then decide. Don't keep hunting:
1. `validateExpression` on the plug-in function you would use, e.g. `readtextfromfile(null)` or `readexcelsheet(null, 0, 0)`. "The function '...' is unavailable" means the plug-in is not installed.
2. `listProcessModelNodeTypes` shows any import smart service a plug-in adds.

If neither exists, the site cannot parse an uploaded file. These do not work around that:
- **A Web API that echoes the file, called through a connected system** on the same site. An integration's call reaches the Web API without the user's session, so it is refused with 401 unless the connected system has its own credentials (a service account or API key) and the Web API grants that account access. Set that up only if the requirements allow a service account.
- **Doc extraction** (`Start Doc Extraction`, `a!docExtractionResult`) is AI processing for forms and PDFs. It does not read the rows of a CSV.

What to do instead: let the user paste the file's text into a paragraph field and parse it with `split()`, or ask for the plug-in. Record the limit in the decisions and in the final report. Requirements that say "upload a file and validate its columns" cannot be fully met without it.

---

## Dependency Position

Groups, folders and constants come right after the application, and documents last (SKILL.md "Dependency Order"). Groups, folders, and constants must exist before objects that reference them.
