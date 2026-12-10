// 57-19 QA probe, phase 3 (L-117): replay every picked check on a SECOND arrival with different data (it must pass),
// and on a negative control (a state that differs in what the check proves: it must fail). Nothing is saved on QA.
import { writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { createAppianPage } from 'playwright-appian';
import { checks } from './checks';

const QA = 'https://<qa-host>';
const SITE = `${QA}/suite/sites/source-selection`;
type Row = { screen: string; arrival: string; label: string; expect: 'pass' | 'fail'; got: 'pass' | 'fail'; error?: string };
const rows: Row[] = [];

async function run(page: Page, screen: keyof typeof checks, arrival: string, expectFail: string[] = [],
                   data: Record<string, unknown> = {}): Promise<void> {
  for (const [label, check] of Object.entries(checks[screen])) {
    const want = expectFail.includes(label) || expectFail.includes('*') ? 'fail' : 'pass';
    try {
      await (check as (p: Page, d?: Record<string, unknown>) => Promise<void>)(page, data);
      rows.push({ screen, arrival, label, expect: want, got: 'pass' });
    } catch (e) {
      rows.push({ screen, arrival, label, expect: want, got: 'fail', error: String(e).split('\n')[0].slice(0, 200) });
    }
  }
}

test.use({ storageState: process.env.P57_STATE, viewport: { width: 1400, height: 1000 } });
test.setTimeout(900_000);

test('second arrivals and negative controls', async ({ page, context }) => {
  await context.route('**/*', (r) =>
    r.request().isNavigationRequest() && new URL(r.request().url()).host !== new URL(QA).host ? r.abort() : r.continue());
  const a = createAppianPage(page);
  const settle = async () => {
    await a.waitForAppian();
    await page.waitForTimeout(1200);
  };
  const picks = JSON.parse((await import('node:fs')).readFileSync('picks.json', 'utf8'));
  try {
    // home, second arrival: a fresh load of the site home
    await page.goto(SITE);
    await settle();
    await run(page, 'home', 'second');
    // the record's checks on the home: a negative control for a link, a section, a card and a bound text
    await run(page, 'record', 'negative (the home)', ['*'], { solicitationPiid: 'none', title: 'none' });

    // the form, second arrival: other text and dates, the same choices
    await a.button('Create new evaluation').click();
    await settle();
    await a.textField('Solicitation PIID').fill(`P57-19-${Date.now().toString(36)}b`);
    await a.textField('Title').fill('Probe 57-19 arrival two');
    await a.textField('Description').fill('A second description');
    await a.dateField('Start Date').fill('12/11/2026');
    await a.dropdown('Instrument Type').select(picks.form.instrument);
    await settle();
    await run(page, 'form', 'second');
    // the home checks on the form: a negative control (only the navigation link is on both)
    // (the navigation link is on every page, so it passes here too)
    await run(page, 'home', 'negative (the form)', Object.keys(checks.home).filter((l) => l !== 'Evaluations is shown'));
    await a.button('Cancel').click();
    await settle();

    // the form, negative control: empty text, the other method and instrument type, no contracting officer
    await a.button('Create new evaluation').click();
    await settle();
    const other = picks.form.options.find((o: string) => o && o !== picks.form.instrument && !/select/i.test(o));
    await a.radioGroup('Evaluation Method').select('Lowest Price Technically Acceptable');
    await a.dropdown('Instrument Type').select(other);
    await a.picker('Contracting Officer').clearAll();
    await settle();
    await run(page, 'form', 'negative', ['Title has a value', 'Description has a value', 'Start Date has a value',
      'Evaluation Method is Best Value', `Instrument Type is ${picks.form.instrument}`, 'Contracting Officer has a value']);
    await a.button('Cancel').click();
    await settle();

    // the list, second arrival; then a Status filter chosen: a negative control for "has no value"
    await a.link('Evaluations').click();
    await settle();
    await run(page, 'list', 'second');
    const statuses = await a.dropdown('Status').getOptions();
    await a.dropdown('Status').selectMultiple([statuses.find((s: string) => s && !/select/i.test(s)) ?? statuses[0]]);
    await settle();
    await run(page, 'list', 'negative (a status chosen)', ['Status has no value']);

    // another evaluation's record (row 2): different data; the literal heading must fail, the bound one pass
    await page.goto(`${SITE}/page/evaluations`);
    await settle();
    await a.grid('Evaluations').row(2).link().click();
    await settle();
    const heading = (await page.getByRole('heading').first().textContent())?.trim() ?? '';
    const [piid, title] = heading.split(' | ');
    const recordFail = Object.keys(checks.record).filter((l) => l.startsWith("shows '") && !l.endsWith('[bound]'));
    await run(page, 'record', 'second (another record)', recordFail, { solicitationPiid: piid, title });
    await a.link('Update Details').click();
    await settle();
    await run(page, 'dialog', 'second (another record)');
    await a.dialog().close().catch(() => {});
    await settle();
  } finally {
    writeFileSync('results.json', JSON.stringify(rows, null, 2));
  }
});
