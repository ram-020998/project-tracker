# Testing on the Site

How to test a built application, and what each kind of test can and cannot show.

## What Each Tool Exercises

| Tool | Runs as | Exercises | Does not exercise |
|---|---|---|---|
| `validateExpression`, `createInterface`, `createExpressionRule` | you | parse, design guidance, evaluation of the branches the default (null) inputs reach | other branches, any click |
| `testRule` | you | an expression rule with the inputs you give | — |
| `testInterface` | you | one render of an interface with the `inputs` you give | button `saveInto`, submit, smart services, the start-form or task-form context, record actions |
| `testProcessModel` | you | a real process instance, start to finish | the start form a user fills in |
| `sail` (SAIL CLI) | the account it is logged in as | the real site page: typing, clicking, Submit, `saveInto`, smart services, record actions and their start forms, file upload | other users' permissions, unless it is logged in as them |

Every row except `sail` evaluates the expression as **you**, the builder. You administer every object you
created, and the builder account is often a system administrator as well, so object security never stops
you. A page that works for you can still fail for every business user.

## Driving the Real UI with the SAIL CLI

`sail` drives a site's pages over the same protocol the browser uses. It loads a page, sets fields and clicks
buttons, and prints what is on screen and what you can do next. Check whether it is installed with
`command -v sail`. `sail --help` and `sail <command> --help` cover all of its use. Read them once instead of
guessing flags.

Log in once per server. When the MCP tools signed in through the browser (a session is saved under
`~/.appian-devmcp/<host>/`), import that session to act as the same account, with no password needed:

```bash
sail login <host> --from-devmcp        # e.g. sail login acme.appian-sites.net --from-devmcp
```

To act as a different local account, set `SAIL_USERNAME` and `SAIL_PASSWORD` and run `sail login <host>`.

The usual loop:

```bash
sail pages <site>                         # the site's pages
sail load <site> <page>                   # load a page and list what can be done on it
sail navigate <site> "<record action>"    # follow a record link or start a record action
sail interact <site> "Name" "Q4 Cycle" "Start Date" 2026-11-01   # set fields: label/value pairs
sail interact <site> "Submit"             # click a button (a button takes no value)
sail show <site>                          # re-read the current page without contacting the server
```

Each command ends with the validation messages currently blocking the form, what changed, and the
components you can act on, quoted exactly as they must be passed. Pass a dropdown, radio or checkbox value
as the 1-based index of its choice, not its text. Pass a file upload as a local file path.

Prefer `sail` to `testInterface` for any form a user submits. Its output is a short list of what is on
screen, not the whole component tree, so a round of clicks costs less context than one large
`testInterface` payload. One page is loaded at a time per data directory. Give each concurrent run (for
example each subagent) its own `--data-dir`.

## A Submit Path Is Untested Until It Is Clicked

A button's `saveInto`, a form's submission and the record action around it run only when a user clicks.
No save-time check and no `testInterface` call runs them. These are the failures that only a click shows:

- **Two smart services in one `saveInto`** (`a!writeRecords`, `a!deleteRecords`, `a!startProcess`, in
  any combination) fail with HTTP 500: "only one smart service can be run per expression evaluation".
  What the first one wrote can stay written. See `write-records-patterns.md` "One smart service per
  evaluation".
- **`a!submitUploadedFiles()` in a start form or task form** fails with "a!submitUploadedFiles() cannot
  be evaluated in this environment". A start form or task form submits its uploads itself when the form
  is submitted, so leave this function out of those forms. Use it only in an interface that saves files
  without a process, such as one whose button calls `a!writeRecords`.
- **The process behind a record action**: its process variables, the gateways it takes, and what it
  writes.
- **Validations** that block Submit, and `validate: false` buttons that skip them.

For every form that writes data, use `sail` to open it the way a user would (`sail navigate` the record
action or button), fill it in, and click Submit. Then read back what was written with `listRecordData`, or a
`testRule` on a query. Do the same for every button that writes, not only the main one: Save Draft, Close
Cycle, Reassign.

## Testing Roles Without the Personas' Passwords

Often you cannot log in as the people the app is for. A common substitute is to point a persona's data at
your own account (map your email onto their employee row) and add yourself to their groups. Be clear
about what that proves.

**It proves** the app's own role logic: rules that check group membership, filters that pick "my" records
by email, which actions and pages show for which groups.

**It does not prove** anything that depends on who is logged in. It still runs as you, with your
permissions:
- object security on what the persona's pages use at runtime: Viewer on each record type their pages
  query or link to, Initiator on each process model they start, and Viewer on the site. (Interfaces,
  expression rules and constants don't need a grant to run; their role maps govern design access.) A
  query a user may not run can surface as an evaluation error in the rule that runs it, which names the
  rule rather than the permission;
- record-level security, as that user;
- the persona's own user properties, such as `user(loggedInUser(), "email")`;
- whether their start forms and tasks open for them.

To close the gap, in order of preference:
1. **Log in as a test account per role.** Ask for local accounts in each role's groups and drive them
   with `sail` (`SAIL_USERNAME` and `SAIL_PASSWORD`). This is the only full test.
2. **Check the security configuration directly.** For every record type, process model and site a role
   uses, read its role map with `getObjectSecurity` and confirm a group the role's users belong to holds
   the permission it needs (Viewer, or Initiator for a process model). Check each record type's
   record-level security rules against that role.
3. **Report the gap.** If neither is possible, say in the final report that persona behavior was simulated
   as the builder, list what was not verified (the items above), and don't report those scenarios as
   passed.

## Cleaning Up After Tests

- **Undo temporary group memberships** you added to simulate a persona, and restore any data you pointed
  at your own account. Left in place, they change what everyone sees.
- **Check for live process instances** after `testProcessModel` on anything that waits: a timer, a
  loop, a task. Look with `listProcessInstances`. A daily job started by a test keeps running and acts on
  real data. See `process-models.md` "Common Pitfalls" for designing a model that can be tested and for
  stopping a leftover instance.
- **Delete scratch objects** (diagnostic rules, temporary process models) before reporting done, and say
  which test data you left on the site.
