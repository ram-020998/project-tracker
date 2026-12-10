// 57-19 probe: the harness kinds' checks replayed on the filled copy (a second arrival) and the unfilled copy.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test, type Page } from '@playwright/test';
import { checks } from './harness-checks';

const DOM = '<playwright-appian>/tests/fixtures/dom';
test.setTimeout(300_000);
test('harness kinds', async ({ page }) => {
  const pages: Record<string, string> = { '/filled': readFileSync(`${DOM}/snapshot-filled.html`, 'utf8'), '/page': readFileSync(`${DOM}/snapshot-page.html`, 'utf8') };
  const server = createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(pages[req.url ?? ''] ?? ''); });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const rows: unknown[] = [];
  for (const arrival of ['/filled', '/page']) {
    await page.goto(origin + arrival);
    for (const [label, check] of Object.entries(checks)) {
      try { await (check as (p: Page) => Promise<void>)(page); rows.push({ arrival, label, got: 'pass' }); }
      catch (e) { rows.push({ arrival, label, got: 'fail', error: String(e).split('\n')[0].slice(0, 160) }); }
    }
  }
  writeFileSync('harness-results.json', JSON.stringify(rows, null, 2));
  server.close();
});
