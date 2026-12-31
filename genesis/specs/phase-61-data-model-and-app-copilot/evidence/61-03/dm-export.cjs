// 61-03 (rev 2, user item 6): Export PDF. Drives the Export popover, with the print dialog suppressed
// (window.__dmNoPrintDialog), then prints the page to a real PDF with Chromium's own print path (page.pdf, print media)
// for four cases: the overview on screen, the whole view, a focus, and 4 picked tables; landscape and portrait. Checks
// each PDF has exactly one page, carries the title line and the view's description, and shows no app chrome (rail,
// drawer, toolbar, Mockup). Writes /tmp/61-03/export/<case>.pdf and a print-media screenshot <case>.png (never commit).
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const T = (n) => `jdbc/Appian|${n}`;
const drawer = async (p) => { if (!(await p.$("[data-cx=drawer-list]"))) { await p.click("#dm-tables-btn"); await p.waitForTimeout(250); } };
const CASES = [
  ["overview-screen-landscape", "screen", "landscape", null],
  ["overview-whole-portrait", "whole", "portrait", null],
  ["focus-whole-landscape", "whole", "landscape", async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${T("AS_GSS_VENDOR")}"]`); await p.click("text=Focus · 1 hop"); await p.waitForTimeout(1500); await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); }],
  ["picked-whole-landscape", "whole", "landscape", async (p) => { await drawer(p); for (const n of ["AS_GSS_VENDOR", "AS_GSS_VENDOR_CONTACT", "AS_GAM_R_COUNTRY", "AS_GSS_VENDOR_ADDRESS"]) await p.click(`[data-list-item][data-id="${T(n)}"] [role=checkbox]`); await p.click("text=Show only these"); await p.waitForTimeout(1500); await p.click("#dm-tables-btn"); }],
];
(async () => {
  fs.mkdirSync("/tmp/61-03/export", { recursive: true });
  const b = await chromium.launch(); let fails = 0; const out = [];
  const line = (ok, s) => { out.push(`${ok ? "PASS" : "FAIL"} ${s}`); if (!ok) fails++; };
  for (const [name, area, orient, setup] of CASES) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.addInitScript(([area, orient]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: "light", palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: "ready", size: "gss", biz: "stale", motion: "reduced" }));
      localStorage.setItem("e-export-area", JSON.stringify(area)); localStorage.setItem("e-export-orient", JSON.stringify(orient));
      window.__dmNoPrintDialog = "keep";
    }, [area, orient]);
    const p = await ctx.newPage();
    await p.goto(FILE, { waitUntil: "networkidle" }); await p.waitForSelector(".react-flow__node-dmTable"); await p.waitForTimeout(900);
    if (setup) { await setup(p); await p.waitForTimeout(400); }
    await p.click("[data-cx=float-toolbar] >> text=Export PDF"); await p.waitForTimeout(150);
    await p.click("[data-cx=export] >> button:has-text('Export PDF')"); await p.waitForTimeout(400);
    const printed = await p.evaluate(() => window.__dmPrinted);
    const describe = await p.evaluate(() => document.querySelector(".dm-print-area").dataset.printDescribe);
    await p.emulateMedia({ media: "print" });
    await p.screenshot({ path: `/tmp/61-03/export/${name}.png` });
    const shown = await p.evaluate(() => { const vis = (s) => [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none"; });
      const mk = document.querySelector("#dm-many path");
      return { marks: !!mk && getComputedStyle(mk).visibility === "visible", rail: vis("nav[aria-label=Sections] *"), toolbar: vis("[data-cx=float-toolbar]"), drawer: vis("aside[aria-label='Tables and view']"), mock: vis("[data-cx=mock-controls]"), head: vis(".dm-print-head"), boxes: [...document.querySelectorAll(".react-flow__node-dmTable")].length }; });
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    fs.writeFileSync(`/tmp/61-03/export/${name}.pdf`, pdf);
    const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
    line(!!printed && printed.area === area && printed.orient === orient, `${name}: the popover printed area ${printed && printed.area}, ${printed && printed.orient} (zoom ${printed && printed.z.toFixed(2)} onto the page)`);
    line(pages === 1, `${name}: the PDF has ${pages} page(s), ${Math.round(pdf.length / 1024)} KB`);
    line(shown.head && shown.marks && !shown.rail && !shown.toolbar && !shown.drawer && !shown.mock, `${name}: only the title line and the canvas print, end marks included (${shown.boxes} boxes; marks ${shown.marks}; rail ${shown.rail}, toolbar ${shown.toolbar}, drawer ${shown.drawer}, Mockup ${shown.mock}) · “${describe}”`);
    await ctx.close();
  }
  await b.close();
  console.log(out.join("\n") + `\n${fails ? fails + " FAIL" : "ALL PASS"}`);
})();
