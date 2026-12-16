// 58-09 A6/A8: while a real sync runs on the copy, Home's card reads "Syncing…" and the app's Overview shows the
// syncing banner, the switcher label and the tree dot; after the run ends, how long until each clears (≤ 15 s; at once
// from Syncs). Read-only (polls the API and reads the page).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const RUN = process.argv[2];
const APP = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
const B = "http://127.0.0.1:8792";
const OUT = "/tmp/genesis-review/58-09/live/sync";
await import("node:fs").then((fs) => fs.mkdirSync(OUT, { recursive: true }));
const browser = await chromium.launch();
const home = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await home.goto(`${B}/applications`, { waitUntil: "networkidle" });
const card = await home.locator("article").first().innerText();
await home.screenshot({ path: `${OUT}/home-syncing.png` });
console.log("home card while syncing:", JSON.stringify(card.split("\n").slice(0, 3)));
const pages = {};
for (const [name, tab] of [["overview", "overview"], ["syncs", "syncs"]]) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${B}/applications/${APP}?tab=${tab}`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(2000);
  pages[name] = p;
}
const read = (p) => p.evaluate(() => ({
  banner: /sync is running|syncing/i.test(document.querySelector("main")?.innerText ?? ""),
  switcher: (document.querySelector('aside[data-panel] button[aria-haspopup], aside[data-panel] [data-app-switcher]')?.textContent ?? "").trim().slice(0, 60),
  panelSyncing: !!document.querySelector('aside[data-panel] [aria-label="Syncing"]'),
}));
console.log("while running:", JSON.stringify({ overview: await read(pages.overview), syncs: await read(pages.syncs) }));
await pages.overview.screenshot({ path: `${OUT}/overview-syncing.png` });
// wait for the run to end
let end = null;
for (let i = 0; i < 600; i++) {
  const r = await (await fetch(`${B}/api/runs/${RUN}`)).json();
  if (["done", "failed", "cancelled"].includes(r.status)) { end = { status: r.status, at: Date.now() }; break; }
  await new Promise((res) => setTimeout(res, 2000));
}
console.log("run ended:", JSON.stringify(end));
const cleared = {};
for (let t = 0; t <= 40; t++) {
  for (const [name, p] of Object.entries(pages)) {
    if (cleared[name] != null) continue;
    const s = await read(p);
    if (!s.banner && !s.panelSyncing) cleared[name] = ((Date.now() - end.at) / 1000).toFixed(1);
  }
  if (Object.keys(cleared).length === 2) break;
  await new Promise((res) => setTimeout(res, 1000));
}
console.log("cleared after (s):", JSON.stringify(cleared));
await pages.overview.screenshot({ path: `${OUT}/overview-after.png` });
await browser.close();
