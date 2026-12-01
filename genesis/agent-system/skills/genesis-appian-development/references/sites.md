# Sites

## Create JSON Schema

```json
{
  "name": "CM Case Management",
  "displayName": "Case Management",
  "webAddressIdentifier": "case-management",
  "description": "Case management application site",
  "pages": [
    {"name": "Dashboard", "targetUuid": "<dashboard-interface-uuid>", "iconId": "f015"},
    {"name": "Cases", "targetUuid": "<cases-interface-uuid>", "iconId": "f03a"},
    {"name": "Admin", "targetUuid": "<admin-interface-uuid>", "iconId": "f013", "visibilityExpr": "a!isUserMemberOfGroup(loggedInUser(), cons!CM_ADMIN_GROUP)"}
  ]
}
```

## Naming Conventions

Three name-related fields:
- `name` — internal object name in Appian Designer: `PREFIX DisplayName` (e.g., `CM Case Management`, `CM Employee Management`)
- `displayName` — user-facing, navigation menu: `Case Management`
- `webAddressIdentifier` — URL slug: `case-management` (produces `/sites/case-management`)

### Web Address Rules
- Lowercase kebab-case
- Short and descriptive
- Unique across environment
- Does not auto-update if display name changes

## Required Parameters

- `name`, `displayName`, `webAddressIdentifier`, `pages` (at least one)

## Page Configuration

Each page needs:
- `name` — tab title in navigation bar
- `targetUuid` — interface UUID to render

Optional:
- `description`
- `iconId` — icon hex code (e.g., `f015` for home, `f03a` for list, `f080` for analytics, `f013` for settings, `f0c0` for users)
- `visibilityExpr` — SAIL expression returning true/false for current user

## Typical Structure

1. **Dashboard** — KPIs, charts, key indicators (first = default landing)
2. **Record list pages** — lists of records users work with
3. **Action pages** — initiate processes
4. **Admin page** — restricted via visibility expression (last)

## Page Ordering

Pages appear in the `pages` array order. First page = default landing page.

## Visibility Expressions

A page's `visibilityExpr` returns a Boolean for the current user; omit it to show the page to everyone who can access the site. Use a Group constant, as in the Admin page above (`a!isUserMemberOfGroup` already returns a Boolean — no `if(..., true, false)` wrapper). For several roles, `or()` the checks — see `security.md` "Role-Based Access Patterns".

Groups and group constants must exist before site creation (the expressions reference them).

## Updating Sites

**Pages array is full replacement** — always include all existing pages when updating. Get the current site, add/modify pages in the array, then update with the complete pages list.

## Branding

Branding is the Branding section of the Site Designer. Set it with `branding` on `createSite` or
`updateSite`; `getSite` reads it back in the same shape; `listSites` leaves it out, so call `getSite` to see a site's branding. On update only the properties you include
change. The navigation bar style is the site's `style`, not part of branding.

Colors (`accentColor`, `headerBackgroundColor`, `selectedTabBackgroundColor`, `loadingBarColor`) take
`{"type": "static", "value": "#0F203A"}`, an `expression` that returns a color, or `{"type": "default"}`
to return to the product default. The header and selected-tab defaults depend on the style: Mercury is
`#0F203A` / `#3FA7CE`, Oxygen `#343A40` / `#F6AE2D`, Sidebar `#2A3445` / `#546686`. Pick a header color
the page-name text stays readable on; the selected-tab color is the highlight.

`logo` and `favicon` take one of: `default`, `none`, `document` (the UUID of an image document),
`webAddress` (an http or https URL), `expression`, or `upload`. Prefer `upload` when you have the
image: it creates the document and sets it in one call, from `name` (a logo ends in `.png`, `.jpeg`, `.jpg`, `.gif` or `.bmp`; a favicon in `.ico`), base64 `fileContent`, the `parentFolderUuid` of a document folder, and the `appUuid` of the application
the new document joins (it takes that application's default security, and an application export then
carries the image). `appUuid` is required for an upload, as the application picker is in the Designer's
add-a-document dialog. An existing document you name with `document` is not added to any application.
It reads back as `document`. A `document` reference must carry the same extension, so a PDF or a `.png` favicon is refused. Always give the logo `logoAltText`, which is read aloud by screen readers.

```json
{"branding": {
  "headerBackgroundColor": {"type": "static", "value": "#12355B"},
  "accentColor": {"type": "static", "value": "#E4572E"},
  "logo": {"type": "upload", "name": "acme-logo.png", "fileContent": "<base64>", "parentFolderUuid": "<folder-uuid>", "appUuid": "<app-uuid>"},
  "logoAltText": {"type": "static", "value": "Acme"},
  "buttonShape": "SEMI_ROUNDED"
}}
```

Shapes (`buttonShape`, `dialogShape`: `SQUARED`, `SEMI_ROUNDED`, `ROUNDED`; `inputShape`: `SQUARED`,
`SEMI_ROUNDED`) and cases (`buttonLabelCase`, `pageNameCase`: `UPPERCASE` or `MATCH_LABEL_PARAM`, which
shows text as written) take plain strings. `showUserProfile`, `showUserSettings`, `showUserMenu` are
booleans; `showNavigationMenu` is `ALWAYS`, `NEVER` or `MOBILE_ONLY`.

Expressions in branding are checked like any other expression: a syntax error or a function that does
not exist is refused, and quality findings are reported with the write.

## Dependency Position

Sites come late — after interfaces (SKILL.md "Dependency Order"). Interfaces referenced by `targetUuid` must exist first.

## Common Pitfalls

- **Not associating with application** — always scope to application for default security
