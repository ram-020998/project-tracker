// 58-09 round 4 (A3): the bell follows Chat's composer as it grows and as the window resizes. Types into the
// composer only (never sends), on the :8792 store copy.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const BASE = "http://127.0.0.1:8792";
const URL = "/chat/c-0b8d74d2caec";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
await page.goto(BASE + URL, { waitUntil: "networkidle" });
await page.locator("[data-corner-bell] button").waitFor();
await page.waitForTimeout(800);
const measure = () => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const bell = document.querySelector("[data-corner-bell] button");
  const bar = document.querySelector("[data-bottom-bar]");
  const ctrls = [...bar.querySelectorAll("button, textarea, a[href], input, [role=button]")].filter((e) => e.getBoundingClientRect().width > 0);
  const b = bell.getBoundingClientRect();
  const hits = ctrls.filter((e) => { const r = e.getBoundingClientRect(); return Math.min(b.right, r.right) > Math.max(b.left, r.left) && Math.min(b.bottom, r.bottom) > Math.max(b.top, r.top); })
    .map((e) => e.getAttribute("aria-label") || e.tagName);
  return { vw: innerWidth, bell: box(bell), composerTop: Math.round(bar.getBoundingClientRect().top), gap: Math.round(bar.getBoundingClientRect().top - b.bottom), hits };
});
const out = [];
out.push(["at rest", await measure()]);
const ta = page.locator("[data-bottom-bar] textarea").first();
await ta.click();
for (let i = 0; i < 8; i++) { await page.keyboard.type(`line ${i + 1}`); await page.keyboard.press("Shift+Enter"); }
await page.waitForTimeout(400);
out.push(["8 lines typed", await measure()]);
// the resize handle drag (resize-y up to max-h-48 = 192 px), as a user would grow it
await page.evaluate(() => { document.querySelector("[data-bottom-bar] textarea").style.height = "192px"; });
await page.waitForTimeout(400);
out.push(["dragged to 192px", await measure()]);
await page.setViewportSize({ width: 1024, height: 700 });
await page.waitForTimeout(400);
out.push(["resized 1024x700", await measure()]);
await page.keyboard.press("ControlOrMeta+a");
await page.keyboard.press("Backspace");
await page.waitForTimeout(400);
out.push(["cleared", await measure()]);
await page.screenshot({ path: "/tmp/genesis-review/58-12-r4/bell-grow-cleared.png" });
for (const [k, v] of out) console.log(k.padEnd(18), JSON.stringify(v));
const bad = out.filter(([, v]) => v.hits.length || v.gap < 0);
console.log(bad.length ? `PROBLEMS: ${bad.map(([k]) => k).join(", ")}` : "no problems");
await browser.close();
