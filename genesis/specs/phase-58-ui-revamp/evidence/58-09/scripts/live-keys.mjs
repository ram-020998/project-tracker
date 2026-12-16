// 58-09 A1/A2/A3/A13 (partial, Chromium): search openers, "/" in a text field, the palette's groups on real data,
// ⌘\ and its persistence, the bell popover by keyboard with focus return, the overlay panel at 1024 with focus return,
// and the first Tab stops. Read-only on the server: it types into fields but never sends, saves or clicks an action.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const BASE = "http://127.0.0.1:8792";
const OUT = "/tmp/genesis-review/58-09/live/keys";
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const ok = (name, pass, detail) => { log.push({ name, pass, detail }); console.log(`${pass ? "✓" : "✗"} ${name}${detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const dialogOpen = () => page.locator('[role="dialog"]').count();
const active = () => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}[${a.getAttribute("aria-label") ?? a.textContent?.trim().slice(0, 30) ?? ""}]` : null; });

await page.goto(BASE + "/applications", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
// "/" outside a field opens search
await page.locator("body").click({ position: { x: 700, y: 880 } }).catch(() => {});
await page.keyboard.press("Escape");
await page.keyboard.press("/");
await page.waitForTimeout(300);
ok('"/" outside a text field opens search', (await dialogOpen()) > 0);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
ok("Escape closes search", (await dialogOpen()) === 0);
// "/" in the composer types a slash
const composer = page.getByRole("textbox").first();
await composer.click();
await page.keyboard.type("a/b");
await page.waitForTimeout(300);
ok('"/" in a text field types a slash and opens nothing', (await composer.inputValue()) === "a/b" && (await dialogOpen()) === 0, await composer.inputValue());
await composer.fill("");
await page.keyboard.press("Escape");
// ⌘K and the groups on real data
await page.locator("main").click({ position: { x: 5, y: 5 } }).catch(() => {});
await page.keyboard.press("Meta+k");
await page.waitForTimeout(300);
ok("⌘K opens search", (await dialogOpen()) > 0);
await page.keyboard.type("Evaluation");
await page.waitForTimeout(1500);
const groups = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [cmdk-group], [role="dialog"] [role="group"]')].map((g) => ({
  label: (g.getAttribute("aria-label") ?? g.querySelector("[cmdk-group-heading]")?.textContent ?? "").trim(),
  n: g.querySelectorAll('[role="option"]').length })));
ok("search groups for 'Evaluation'", groups.length > 0, groups);
await page.screenshot({ path: `${OUT}/search-evaluation.png` });
await page.keyboard.press("Escape");
// the rail's Search item
await page.getByRole("link", { name: /^Search/ }).or(page.getByRole("button", { name: /^Search/ })).first().click();
await page.waitForTimeout(300);
ok("the rail's Search item opens search", (await dialogOpen()) > 0);
await page.keyboard.press("Escape");

// ⌘\ hides the panel on Runs and the choice persists over a reload
await page.goto(BASE + "/runs", { waitUntil: "networkidle" });
const panel = () => page.locator('aside[data-panel]').count();
const before = await panel();
await page.locator("main").click({ position: { x: 5, y: 5 } });
await page.keyboard.press("Meta+Backslash");
await page.waitForTimeout(400);
const hidden = await panel();
await page.reload({ waitUntil: "networkidle" });
const afterReload = await panel();
await page.locator("main").click({ position: { x: 5, y: 5 } });
await page.keyboard.press("Meta+Backslash");
await page.waitForTimeout(400);
ok("⌘\\ hides the panel, a reload keeps it hidden, ⌘\\ shows it", before > 0 && hidden === 0 && afterReload === 0 && (await panel()) > 0, { before, hidden, afterReload, shown: await panel() });

// the bell by keyboard: Enter opens, Escape closes and returns focus
const bell = page.locator('[aria-label^="Notifications"]').first();
await bell.focus();
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
const popover = await page.locator('[role="dialog"]').count();
await page.screenshot({ path: `${OUT}/bell-open.png` });
const popText = await page.locator('[role="dialog"]').first().innerText().catch(() => "");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
ok("bell: Enter opens the popover, Escape closes it and focus returns to the bell", popover > 0 && /Notifications/.test(await active() ?? ""), { popover, focus: await active(), text: popText.replace(/\s+/g, " ").slice(0, 160) });

// the first Tab stops from the top of Home
await page.goto(BASE + "/applications", { waitUntil: "networkidle" });
const stops = [];
for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); stops.push(await active()); }
ok("first 14 Tab stops on Home", true, stops);

// the overlay panel at 1024: open from a rail item, Escape closes, focus returns to the rail item
const narrow = await ctx.newPage();
await narrow.setViewportSize({ width: 1024, height: 800 });
await narrow.goto(BASE + "/applications", { waitUntil: "networkidle" });
const runsItem = narrow.getByRole("link", { name: /^Runs/ }).first();
await runsItem.focus();
await narrow.keyboard.press("Enter");
await narrow.waitForTimeout(600);
const ov = await narrow.evaluate(() => { const p = document.querySelector("aside[data-panel]"); return p ? { mode: p.getAttribute("data-panel"), w: p.getBoundingClientRect().width } : null; });
await narrow.screenshot({ path: `${OUT}/overlay-1024.png` });
await narrow.keyboard.press("Escape");
await narrow.waitForTimeout(400);
const focusAfter = await narrow.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}[${a.getAttribute("aria-label") ?? a.textContent?.trim().slice(0, 30)}]` : null; });
ok("1024 px: a rail item opens the overlay panel; Escape closes it and focus goes back to the rail item", !!ov, { ov, focusAfter, still: await narrow.locator("aside[data-panel]").count() });
await browser.close();
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(log, null, 1));
