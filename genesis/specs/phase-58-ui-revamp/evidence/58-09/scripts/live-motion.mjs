// 58-09 A12: reduced motion. On Home, the bell and a page fade, count running CSS animations/transitions with and
// without prefers-reduced-motion (the "no-preference" run is the positive control). Read-only.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const browser = await chromium.launch();
for (const reducedMotion of ["no-preference", "reduce"]) {
  for (const url of ["/applications", "/runs", "/schedules"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion });
    await page.goto("http://127.0.0.1:8792" + url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    const early = await page.evaluate(() => document.getAnimations().map((a) => a.animationName ?? a.transitionProperty ?? a.constructor.name));
    await page.waitForTimeout(2500);
    const late = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running")
      .map((a) => `${a.animationName ?? a.transitionProperty}@${(a.effect?.target?.className?.baseVal ?? a.effect?.target?.className ?? "").toString().slice(0, 40)}`));
    // the bell ring: open nothing; read the bell's computed animation
    const bell = await page.evaluate(() => { const b = document.querySelector('[aria-label^="Notifications"]'); const s = b && getComputedStyle(b.querySelector("svg") ?? b); return s ? `${s.animationName} ${s.animationDuration}` : null; });
    console.log(`${reducedMotion.padEnd(13)} ${url.padEnd(14)} first 0.3 s: ${early.length} [${[...new Set(early)].join(",")}]  running at 2.8 s: ${late.length} [${[...new Set(late)].join(" ")}]  bell svg: ${bell}`);
    await page.close();
  }
}
await browser.close();
