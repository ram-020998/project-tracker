# Build, hand-off and report

## 1. Build
```bash
python3 {{GENESIS_HOME}}/skills/genesis-appian-js-site/scripts/build_site.py build --src <project>/site --url-stub <stub>
```
(`--out <dir>` is optional; the default is `<project>/build`.)

What it does:
1. Reads `<project>/site/` (hidden files skipped) and replaces `__SITE_BASE__` with `/suite/sites/<stub>` in every
   text file.
2. Renames every asset under `assets/` (JS, CSS, fonts, images, JSON, SVG) to `<name>.<10-hex sha256>.<ext>` and
   rewrites every `/suite/sites/<stub>/assets/...` reference to the new name, in dependency order (fonts and images
   first, then the CSS that names them, then the JS). `index.html` and licence `.txt` files keep their names.
3. Runs the checks (below). Any ERROR: nothing is written, exit 1.
4. Writes `<project>/build/<stub>/` (the unpacked site, safe to delete) and `<project>/build/<stub>-site.zip`
   (`index.html` first, at the ZIP root; fixed timestamps, so the same sources give the same bytes) and prints the
   ZIP's sha256.

`build_site.py check --zip <file> --url-stub <stub>` runs the same checks on any ZIP (for example the front end
inside an application export). The reference application's ZIP passes with no warning.

### The checks
| Kind | Rule |
|---|---|
| ERROR | `index.html` missing from the ZIP root; no `<base href="/suite/sites/<stub>/">` |
| ERROR | inline `<script>`, a `<style>` element, a `style=` or `on…=` attribute in `index.html` |
| ERROR | an external script, stylesheet, image, font, `@import` or `url()`; `fetch`/`import` of an external URL |
| ERROR | `innerHTML`/`outerHTML`/`insertAdjacentHTML`, `document.write`, `eval`, `new Function`, string timers, `setAttribute("style")`, `.cssText`, `javascript:` URLs |
| ERROR | a `/suite/sites/<stub>/assets/...` reference to a file not in the ZIP; a reference to another site's stub; `__SITE_BASE__` left over |
| ERROR | a JavaScript syntax error (`node --check`, when node is installed) |
| WARNING | `element.style.…` (prefer classes); `fetch` without `credentials: "include"`; writes without the CSRF header; a URL string (fine as a link, not as a load); a source map |

Fix every error at the source (`<project>/site/`), never in `build/`. Read every warning and either fix it or say
in the report why it stays.

## 2. Hand-off to the user (the manual site step)
Give the user this checklist, filled in:
1. **ZIP**: `<project>/build/<stub>-site.zip` (sha256 `<…>`, `<n>` files, `<size>`).
2. **Create or open the site** in the application (Site Designer): type **Web Application**, URL stub `<stub>`,
   display name `<…>`.
3. **Front end**: upload the ZIP (it becomes a document; suggest the folder `<application artifacts folder>`), or
   replace the existing ZIP document's content for an update, and make sure the site uses it.
4. **Web APIs**: attach every one of these (from the `API` map in `app.js`; a missing one fails at runtime):
   | Web API name | Method | URL alias | UUID |
   |---|---|---|---|
5. **Security**: site Viewer for `<persona groups>`, Administrator for `<admin group>`; the same on the ZIP document
   if it is not inherited from its folder.
6. **Try it**: open `<regular base URL>/suite/sites/<stub>/` as each persona: the session call works, each page
   loads, a create/edit saves, Sign out goes back to Appian.
7. **Export the application** (download it): sandboxes can be taken down.

## 3. The report (end of every task)
- Objects created or changed: type, name, UUID (web APIs with method and alias).
- The contract file path; the ZIP path, sha256 and file count; the build's warnings and why any remain.
- The hand-off checklist above.
- Verified: which rules were run with `testRule` and with what; which web APIs were read back.
- **Not verified**: the site itself (no site testing yet); any endpoint used only through its rule; anything from
  `references/how-js-sites-work.md` §5 you relied on; the `a!writeRecords` variant if you used it.
