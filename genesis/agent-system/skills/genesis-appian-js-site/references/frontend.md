# The front end of a JS site

Start from `templates/site/` (copy it to `<project>/site/`): it is a working single-page app with the API client,
router, guards, header with Sign out, toasts, a confirm dialog, a list page with search/sort/paging, a detail page
and a create/edit form with client and server validation. Replace the `PREFIX`, `APP_TITLE` and "item" names.

## 1. Structure and technology
```
<project>/
  api-contract.md            the endpoints (references/web-apis.md §1)
  site/                      the sources -> build_site.py --src <project>/site
    index.html
    assets/js/app.js         one file, one IIFE, "use strict"
    assets/css/tokens.css    design tokens (colours, fonts, spacing) as CSS variables
    assets/css/app.css       component classes, only var(--token) values
    assets/fonts/  assets/font-awesome-4.7/  assets/brand/   bundled files only, with their LICENSE files
  build/                     written by build_site.py: <stub>/ and <stub>-site.zip
```
- **Plain JavaScript (ES2017+), no framework, no npm, no build tool** other than `build_site.py`. That is what
  the reference site does and what passes the CSP without surprises. If the user asks for a framework, its build
  output must still pass `build_site.py check` (no `eval`, no inline style injection, everything bundled).
- Split `app.js` into several files only when it passes about 2,000 lines; load each with its own
  `<script src=... defer>` in dependency order. No ES-module imports of URLs outside the site.
- Text files are UTF-8. No source maps in the ZIP.

## 2. index.html
Keep the template's shape: `<base href="__SITE_BASE__/">`; one `<link>` per CSS file and one deferred `<script>`
per JS file, each `__SITE_BASE__/assets/...`; a skip link; `<header id="shell-header">`, `<main id="main"
tabindex="-1">`, `<div id="toasts" role="status" aria-live="polite">`; a `<noscript>` message. Nothing else is
rendered in HTML: the JS draws the header and pages.

## 3. The API client (`api()` in the template)
- `api(alias, {params})` → `GET /suite/webapi/<alias>?<params>`; empty, null and undefined params are left out.
- `api(alias, {method: "POST", body})` → JSON body, `Content-Type: application/json`, `X-APPIAN-CSRF-TOKEN` from the
  `__appianCsrfToken` cookie.
- Always `credentials: "include"`, `cache: "no-store"`, `Accept: application/json`.
- It resolves with the parsed JSON, or rejects with `ApiError {status, data, message}`; a network failure is status 0.
  Show `err.message` (the server's sentence) to the user; never show raw responses.
- Put every alias in the `API` map at the top of `app.js`, so the list of web APIs to attach is in one place.

## 4. Session, roles, routing
- `start()` calls the session endpoint once and stores it in `state.session`; on failure it shows "Please sign in"
  (401), "no access" (403) or the message. Nothing else renders before the session arrives.
- `ROUTES`: `{re, page, nav, guard}`. Paths are relative to the site, extensionless, with ids matched by
  `(\d{1,9})` and usernames by a strict character class. The home route sends each persona to its first page with
  `navigate(path, true)` (replace, so Back does not loop).
- Links are `link(path, attrs, ...)` (an `<a href>` with `data-link`); one document click handler turns them into
  `history.pushState` + `render()`, leaving modified clicks (Ctrl/Cmd/Shift, middle button) to the browser.
  `popstate` re-renders. Never use `#` routes or full page reloads for in-site navigation.
- `render()`: stop timers, close menus, draw the header with the active nav item, run the guard (a "no access"
  page, not a redirect), then the page. A page returns nodes or a Promise of nodes; `state.navSeq` drops a slow
  answer for a page already left. A rejected page Promise shows Not found (404), No access (403), Please sign in
  (401) or Something went wrong.
- `NAV` lists the header items, each with a `show` predicate from the roles. Guards and `show` only hide things.

## 5. Pages
- **Every page** starts with `titleBlock({title, subtitle, back, actions})`: one `<h1 class="page-title">`. After
  rendering, `focusTitle()` focuses it and sets `document.title` to "<title> · <app name>".
- **Lists**: the server pages, sorts and filters (send `startIndex`, `batchSize`, `sort`, `dir`, filters); the JS
  never loads everything to page locally. Redraw only the table region on a change, keep the filter inputs (focus
  stays put). Debounce text search (300 ms). Sortable headers are buttons inside `<th>` with `aria-sort`. A
  `<caption>` (visually hidden) names the table. An empty result shows an empty state, not an empty table. A list
  that must stay fresh polls with `setInterval` pushed to `state.timers` (cleared on navigation), never faster than
  30 s, and only redraws when the data changed.
- **Detail pages**: one GET; show labels, not ids; actions only when the item's `can<Action>` flag is true.
- **Exports** (CSV/Excel) are built in the browser from a dedicated large-batch call, as a Blob and an `<a download>`;
  prefix cells starting with `= + - @` with `'` (formula injection).

## 6. Forms
- One `<form novalidate>` per page; each input has a `<label for>`, `aria-required` when required, help text and an
  error `<p>` joined by `aria-describedby`; an invalid input gets `aria-invalid="true"`.
- `validate(values)` in the JS mirrors the server's `PREFIX_validate<Entity>` (same rules, same messages, same keys)
  for fast feedback. On submit with errors: an error summary at the top (`role="alert"`, focused) with one link per
  error that focuses its field.
- On submit without errors: disable the submit button (one write per click), POST, then on success toast the
  server's message and navigate (to the record if the response has its `id`, else back to the list). On failure:
  re-enable the button, put `err.data.errors[]` messages under their fields, and show a banner with `err.message`
  (focused).
- Dates use `<input type="date">` (value `YYYY-MM-DD`, matching the API). Dropdowns come from `session.lookups`.
  Send ids as numbers, empty optional text as "".
- Confirm destructive or irreversible actions with `confirmDialog()` (a native `<dialog>`, focus on Cancel).

## 7. Accessibility (the house standard; check each page)
- Landmarks: header, `nav aria-label="Main"`, main; a skip link to `#main`.
- Every control reachable and usable by keyboard; menus are disclosure buttons with `aria-expanded` and
  `aria-controls`, closed by Escape (focus returns to the button) and by an outside click.
- Focus moves to the page title on every navigation and to the error summary or banner after a failed submit.
- Icons are decorative (`aria-hidden="true"`) next to text; an icon-only button has an `aria-label`.
- Status is never colour alone: pills carry text ("Pending approval").
- `aria-live="polite"` for toasts and for regions that update after a filter change.
- Colour contrast at least 4.5:1 for text; visible `:focus-visible` outline (in `app.css`).

## 8. Styling
- `tokens.css` holds every colour, font, size and spacing value as a CSS variable; `app.css` uses only those.
  To match a design guide, change the tokens first.
- Fonts: bundled `.woff2` files declared with `@font-face` in a CSS file, `src: url("__SITE_BASE__/assets/fonts/...")`,
  with the font's licence file next to it; or the system font stack. Never Google Fonts or a CDN.
- Icons: Font Awesome 4.7 bundled (the woff2 and its LICENSE), glyphs set with `data-g` + `.i::before
  { content: attr(data-g) }` (no icon `<i class>` markup is needed).
- Images: under `assets/brand/` or `assets/img/`, referenced as `__SITE_BASE__/assets/...` from CSS or JS.
- Responsive: the layout works from 360 px wide (stacked) up; tables scroll horizontally inside `.table-scroll`.

## 9. Formatting and data rules
- Dates (`YYYY-MM-DD`) are formatted by splitting the text, never `new Date("YYYY-MM-DD")` (that is UTC midnight
  and shows the previous day west of UTC). Date-times (ISO UTC) are formatted with `Intl.DateTimeFormat` in the
  user's zone. "Today" for limits (`max` on a date input) comes from `session.today`, the server's date.
- Show "–" for an empty value. Numbers with `toLocaleString()`.
- Never insert server text as HTML; `textContent` only (the `h()` helper does this for `text:`).
