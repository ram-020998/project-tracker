// 58-09 A3/A16: does the corner bell cover any control? On the acceptance server (:8792), read-only. For each page ×
// width, scroll to the bottom and list every visible interactive element (button, a, input, textarea, [role=button],
// [tabindex]) whose box intersects the bell's box, and the element that the bell covers at the control's centre.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const OUT = "/tmp/genesis-review/58-09/live/bell";
fs.mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8792";
const APP = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
const pages = [
  ["home", "/applications"], ["runs", "/runs"], ["run-detail", "/runs/r-fa4ef03797bf"], ["schedules", "/schedules"],
  ["schedule-new", "/schedules/new"], ["catalog", "/catalog"], ["board", `/workbench/${APP}`], ["chat", "/chat/c-0b8d74d2caec"],
  ["documents", "/documents"], ["memory", "/memory"], ["settings-mcp", "/settings/mcp/appian-dev"],
  ["settings-environments", "/settings/environments"], ["settings-collaboration", "/settings/collaboration"],
  ["app-overview", `/applications/${APP}?tab=overview`], ["app-library", `/applications/${APP}?tab=library`],
  ["app-executions", `/applications/${APP}?tab=executions`], ["app-syncs", `/applications/${APP}?tab=syncs`],
  ["app-flow-map", `/applications/${APP}/testing/flow-map`], ["capture", `/applications/${APP}/testing/captures/9`],
  ["feature", `/applications/${APP}/features/6`], ["scenario", `/applications/${APP}/test-scenarios/TS-000001`],
];
const browser = await chromium.launch();
const out = [];
for (const width of [1024, 1280, 1440, 1920]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  for (const [name, url] of pages) {
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        // scroll every scroller to its end so a page's last control is in view
        for (const el of [document.scrollingElement, ...document.querySelectorAll("main, main *")]) {
          if (el && el.scrollHeight > el.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
        }
        window.scrollTo(0, document.body.scrollHeight);
        const bell = document.querySelector('[aria-label^="Notifications"]');
        if (!bell) return { bell: null };
        const b = bell.getBoundingClientRect();
        const hits = [];
        for (const el of document.querySelectorAll('button, a[href], input, textarea, select, [role=button], [role=link], [tabindex]:not([tabindex="-1"])')) {
          if (el === bell || bell.contains(el) || el.contains(bell)) continue;
          const e = el.getBoundingClientRect();
          if (e.width === 0 || e.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === "hidden" || cs.display === "none") continue;
          const ix = Math.min(b.right, e.right) - Math.max(b.left, e.left);
          const iy = Math.min(b.bottom, e.bottom) - Math.max(b.top, e.top);
          if (ix > 0 && iy > 0) hits.push({ tag: el.tagName.toLowerCase(), label: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().slice(0, 40), box: [Math.round(e.left), Math.round(e.top), Math.round(e.width), Math.round(e.height)], overlap: [Math.round(ix), Math.round(iy)] });
        }
        return { bell: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], hits };
      });
      out.push({ name, width, ...r });
      if (r.hits?.length) await page.screenshot({ path: path.join(OUT, `${name}-${width}.png`) });
    } catch (e) { out.push({ name, width, error: String(e.message).slice(0, 200) }); }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "result.json"), JSON.stringify(out, null, 1));
for (const r of out) if (r.error || !r.bell || r.hits.length) console.log(`✗ ${r.name}@${r.width} bell ${JSON.stringify(r.bell)} ${r.error ?? JSON.stringify(r.hits)}`);
console.log(`${out.length} views, ${out.filter((r) => r.hits?.length).length} with a control under the bell`);
