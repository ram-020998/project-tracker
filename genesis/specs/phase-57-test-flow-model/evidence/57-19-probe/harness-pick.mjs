// 57-19 probe, the kinds QA's Evaluation app does not show: picked with the real toolbar on apwt's static copies of
// its live harness (tests/fixtures/dom: snapshot-filled.html), written by Genesis's table (map-harness.py), then
// replayed by harness.spec.ts on the filled copy (a second arrival) and on the unfilled one (the negative control).
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { installToolbar, markAndPick } from './toolbar-drive.mjs';

const DOM = '<playwright-appian>/tests/fixtures/dom';
const pages = { '/filled': readFileSync(`${DOM}/snapshot-filled.html`, 'utf8'), '/page': readFileSync(`${DOM}/snapshot-page.html`, 'utf8') };
const server = createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(pages[req.url] ?? ''); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
await context.unroute('**/*').catch(() => {});
const tb = await installToolbar(context);
await context.unrouteAll({ behavior: 'ignoreErrors' });
const page = await context.newPage();
await page.goto(`${origin}/filled`);
const picks = await markAndPick(page, tb, 'harness', [
  page.locator('label', { hasText: /^Option Two$/ }),
  page.locator('.FieldLayout---field_label', { hasText: /^Options$/ }),
  page.locator('label', { hasText: /^Is active$/ }),
  page.getByRole('tab', { name: 'Overview' }),
  page.getByRole('tab', { name: 'Details' }),
  page.locator('.StyledTextEditor---wrapper').first(),
  page.locator('.TimeWidget---dropdown').first(),
  page.getByRole('table', { name: 'Line Items' }).locator('thead'),
  page.getByRole('table', { name: 'Products' }).locator('thead'),
  page.getByRole('combobox', { name: 'Tags', exact: true }),
]);
writeFileSync('/tmp/57-19/probe/harness-picks.json', JSON.stringify({ origin: '<local>', picks }, null, 2));
console.log(picks.map((p) => `${p.kind}:${p.label} ${JSON.stringify(p.value ?? p.state ?? null)}`));
await browser.close();
server.close();
