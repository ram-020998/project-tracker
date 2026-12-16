// 58-09 A6/A7: Home's "needs you" strip, its drawer and the rail's Runs badge on the copy while a real gate and a real
// failed run wait. Read-only (opens the drawer, closes it with Escape).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const tag = process.argv[2] ?? "before";
const OUT = "/tmp/genesis-review/58-09/live/needs-you";
await import("node:fs").then((fs) => fs.mkdirSync(OUT, { recursive: true }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:8792/applications", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const rail = await page.getByRole("link", { name: /^Runs/ }).first().getAttribute("aria-label");
const strip = await page.locator("main").innerText().then((t) => t.split("\n").filter((l) => /need|gate|failed|caught up/i.test(l)).slice(0, 6));
await page.screenshot({ path: `${OUT}/home-${tag}.png` });
let drawer = null;
const open = page.getByRole("button", { name: /review|needs you|open/i }).first();
if (await open.count()) {
  await open.click();
  await page.waitForTimeout(600);
  const d = page.locator('[role="dialog"]').first();
  if (await d.count()) {
    drawer = (await d.innerText()).replace(/\s+/g, " ").slice(0, 400);
    await page.screenshot({ path: `${OUT}/drawer-${tag}.png` });
    await page.keyboard.press("Escape");
  }
}
console.log(JSON.stringify({ tag, rail_runs_label: rail, strip, drawer }, null, 1));
await browser.close();
