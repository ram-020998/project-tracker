// A12 (L-090): widths 1280/1440/1920 × light/dark on the real copy. Records page side-scroll and elements spilling
// past the viewport outside any scroller, plus a screenshot of each (memory views redacted, L-129).
const fs = require("fs");
const { open, redactMemory, geometry, BASE, OUT } = require("./pw.cjs");
const U = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
const SECTIONS = ["overview", "business-map", "object-wiki", "features", "business-artifacts", "testing", "test-impact", "syncs", "releases"];
const PAGES = [
  ["home", "/"],
  ...SECTIONS.map((s) => [`app-${s}`, `/applications/${U}?tab=${s}`]),
  ["memory-graph", "/memory"],
  ["memory-list", "/memory", "list"],
  ["runs", "/runs"],
  ["catalog-agents", "/catalog/agents"],
  ["settings-cli", "/settings/cli"],
];

(async () => {
  fs.mkdirSync(`${OUT}/a12`, { recursive: true });
  const results = [];
  for (const theme of ["light", "dark"]) {
    for (const width of [1280, 1440, 1920]) {
      const { browser, page, errors } = await open({ width, theme });
      for (const [name, path, view] of PAGES) {
        await page.goto(BASE + path, { waitUntil: "networkidle" });
        if (view === "list") {
          await page.getByRole("tab", { name: "List" }).click();
          await page.waitForLoadState("networkidle");
        }
        await page.waitForTimeout(name.startsWith("memory") ? 2500 : 700);
        const g = await geometry(page);
        const tw = await page.evaluate(() => document.documentElement.className);
        if (name.startsWith("memory")) await redactMemory(page);
        const file = `${OUT}/a12/${name}-${width}-${theme}.jpg`;
        await page.screenshot({ path: file, type: "jpeg", quality: 60, fullPage: false });
        results.push({ name, width, theme, htmlClass: tw, ...g, errors: errors.splice(0) });
        console.log(`${name} ${width} ${theme} side=${g.sideScroll} spill=${g.spill.length}`);
      }
      await browser.close();
    }
  }
  fs.writeFileSync(`${OUT}/a12/result.json`, JSON.stringify(results, null, 1));
  const bad = results.filter((r) => r.sideScroll || r.spill.length || r.errors.length);
  console.log(`entries=${results.length} flagged=${bad.length}`);
  for (const b of bad) console.log(JSON.stringify(b));
})();
