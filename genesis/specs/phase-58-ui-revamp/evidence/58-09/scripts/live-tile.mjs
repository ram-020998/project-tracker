// 58-09: where is the Home tile-7 that axe flags in dark mode? Read-only.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("genesis.palette", "indigo"); localStorage.setItem("genesis.theme", "dark"); });
const page = await ctx.newPage();
await page.goto("http://127.0.0.1:8792/applications", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const r = await page.evaluate(() => [...document.querySelectorAll(".bg-tile-7")].map((el) => {
  const chain = []; let p = el; while (p && chain.length < 8) { chain.push(`${p.tagName.toLowerCase()}.${String(p.className).slice(0, 50)}`); p = p.parentElement; }
  const cs = getComputedStyle(el); const b = el.getBoundingClientRect();
  return { box: [b.left, b.top, b.width, b.height], bg: cs.backgroundColor, fg: cs.color, opacity: cs.opacity, scoped: !!el.closest(".theme-light, [data-theme-scope]"), chain };
}));
console.log(JSON.stringify(r, null, 1));
await page.screenshot({ path: "/tmp/genesis-review/58-09/live/contrast/home-indigo-dark.png" });
await browser.close();
