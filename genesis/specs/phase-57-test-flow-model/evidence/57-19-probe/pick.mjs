// 57-19 QA probe, phase 1 (L-117): on GAM Test as the contracting officer, mark each screen with apwt's real recorder
// toolbar (the proof build, D-123) and pick every kind the Evaluation app shows. Nothing is saved on QA: the create
// form is cancelled, the dialog closed. Writes picks.json ({arrival: {url, picks}}), never a credential.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createAppianPage } from 'playwright-appian';
import { SITE, installToolbar, markAndPick } from './toolbar-drive.mjs';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: process.argv[2], viewport: { width: 1400, height: 1000 } });
const tb = await installToolbar(context);
const page = await context.newPage();
const a = createAppianPage(page);
const out = {};
const settle = async () => {
  await a.waitForAppian();
  await page.waitForTimeout(1200);
};
const field = (label, cls) =>
  page.locator('.FieldLayout---field_layout', { has: page.getByText(label, { exact: true }) }).locator(cls).first();
try {
  // 1. the site home (my-activities)
  await page.goto(SITE);
  await settle();
  out.home = { url: page.url(), picks: await markAndPick(page, tb, 'home', [
    page.getByRole('button', { name: /^Create new evaluation/ }).first(),
    page.getByRole('button', { name: /^Mark Complete/ }).first(),
    page.getByRole('link', { name: 'Evaluations', exact: true }).first(),
    page.getByRole('table', { name: 'My Tasks' }).locator('thead'),
    page.getByRole('combobox', { name: 'Task Type', exact: true }),
    page.getByRole('combobox', { name: 'Assignee', exact: true }),
    page.getByRole('heading', { name: 'Active Evaluations', exact: true }),
    page.locator('.CardLayout---linked_card').first(),
  ]) };

  // 2. the create form, filled (then cancelled: nothing is created)
  await a.button('Create new evaluation').click();
  await settle();
  const options = await a.dropdown('Instrument Type').getOptions();
  const instrument = options.find((o) => o && !/select/i.test(o)) ?? options[0];
  await a.textField('Solicitation PIID').fill(`P57-19-${Date.now().toString(36)}`);
  await a.textField('Title').fill('Probe 57-19 arrival one');
  await a.textField('Description').fill('Probe description one');
  await a.dateField('Start Date').fill('12/10/2026');
  await a.dropdown('Instrument Type').select(instrument);
  await settle();
  out.form = { url: page.url(), instrument, options, picks: await markAndPick(page, tb, 'filled', [
    page.getByRole('textbox', { name: 'Title', exact: true }),
    page.getByRole('textbox', { name: 'Description', exact: true }),
    page.getByRole('textbox', { name: 'Start Date', exact: true }),
    page.getByRole('textbox', { name: 'Due Date', exact: true }),
    page.getByRole('radiogroup', { name: 'Evaluation Method' }),
    page.getByRole('radiogroup', { name: 'Mask Evaluators during Evaluation' }),
    page.getByRole('combobox', { name: 'Instrument Type', exact: true }),
    field('Contracting Officer', '.PickerWidget---picker'),
    field('Contract Specialist', '.PickerWidget---picker'),
    field('Reference Documents', '.MultipleFileUploadWidget---upload_field'),
    page.getByRole('button', { name: /^Create(\s|$)/ }).first(),
    page.getByRole('heading', { name: 'Details', exact: true }),
    page.getByRole('heading', { name: 'Create Evaluation', exact: true }),
  ]) };
  await a.button('Cancel').click();
  await settle();

  // 3. the evaluations list
  await a.link('Evaluations').click();
  await settle();
  out.list = { url: page.url(), picks: await markAndPick(page, tb, 'list', [
    page.getByRole('table', { name: 'Evaluations' }).locator('thead'),
    page.getByRole('combobox', { name: 'Status', exact: true }),
  ]) };

  // 4. an evaluation record (row 1) and its Update Details dialog (closed, nothing saved)
  await a.grid('Evaluations').row(1).link().click();
  await settle();
  out.record = { url: page.url(), picks: await markAndPick(page, tb, 'record', [
    page.getByRole('heading').first(),
    page.getByRole('link', { name: 'Update Details', exact: true }),
    page.getByRole('heading', { name: 'Details', exact: true }).first(),
    page.locator('.CardLayout---linked_card').first(),
  ]) };
  await a.link('Update Details').click();
  await settle();
  const dlg = page.getByRole('dialog').first();
  const box = await dlg.boundingBox();
  out.dialog = { url: page.url(), name: await dlg.getAttribute('aria-label') };
  const frame = page.locator('[role="dialog"]').first();
  out.dialog.picks = await markAndPick(page, tb, 'dialog', [frame, dlg.getByRole('textbox').first()]);
  out.dialog.box = box;
  await a.dialog().close().catch(() => {});
  await settle();
} finally {
  writeFileSync('/tmp/57-19/probe/picks.json', JSON.stringify(out, null, 2));
  await browser.close();
}
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, (v.picks || []).map((p) => `${p.kind}:${p.label ?? p.text}`)])));
