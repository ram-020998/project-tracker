import { expect } from '@playwright/test';
import { appianOf } from './lib';

export const checks = {
  "Option Two is checked": async (page) => { const a = appianOf(page); await expect.poll(async () => a.checkbox("Option Two").isChecked()).toBe(true); },
  "Options has exactly Option Two checked": async (page) => { const a = appianOf(page); for (const [o, c] of [["Option One", false], ["Option Two", true]] as [string, boolean][]) await expect.poll(async () => a.checkbox(o).isChecked()).toBe(c); },
  "Is active is checked": async (page) => { const a = appianOf(page); await expect.poll(async () => a.checkbox("Is active").isChecked()).toBe(true); },
  "Overview is the selected tab": async (page) => { const a = appianOf(page); await expect.poll(async () => a.tabs().isTabSelected("Overview")).toBe(true); },
  "Details is a tab that is not selected": async (page) => { const a = appianOf(page); await expect.poll(async () => a.tabs().isTabSelected("Details")).toBe(false); },
  "Notes is empty": async (page) => { const a = appianOf(page); await expect.poll(async () => a.richTextEditor("Notes").isEmpty()).toBe(true); },
  "Start Time is empty": async (page) => { const a = appianOf(page); await expect.poll(async () => a.timeField("Start Time").getValue()).toBe(""); },
  "Line Items has 2 rows": async (page) => { const a = appianOf(page); await expect.poll(async () => a.editableGrid("Line Items").getRowCount()).toBe(2); },
  "Products has rows": async (page) => { const a = appianOf(page); await expect.poll(async () => a.grid("Products").isEmpty()).toBe(false); },
  "Tags is exactly Alpha, Gamma": async (page) => { const a = appianOf(page); await expect.poll(async () => a.dropdown("Tags").getSelected()).toBe("Alpha, Gamma"); },
};
void expect;
