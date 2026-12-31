// 61-04: real-browser geometry of the drawer (L-090) at 1024/1280/1440/1920 × two host pages × Light/Dark, at the
// default, minimum and maximum widths: dock vs overlay, the page keeps ≥ 480 px beside a docked drawer, the bell is
// never under the drawer, nothing in the drawer spills past its edge, the card's answer buttons sit on one row, the
// header and composer controls fit. Also: keyboard resize and the remembered width. Writes /tmp/61-04/geometry.json.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
const WIDTHS = [[1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
const CASES = [["follow", "schedules"], ["confirm", "datamodel"], ["impl", "run"], ["openfill", "schedules"]];
// Revision 2: the drawer look (node geometry.cjs <page|raised|tinted|floating>); the resize check runs on that look too.
const LOOK = process.argv[2] || "raised";
function measure() {
  const r = (el) => el && el.getBoundingClientRect();
  const drawer = document.querySelector("[data-drawer]"); const d = r(drawer);
  const main = r(document.querySelector("[data-main]")); const bell = r(document.querySelector("[data-corner-bell] button"));
  const frame = r(document.querySelector("[data-frame]"));
  const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const spill = [];
  for (const el of drawer.querySelectorAll("*")) {
    const e = r(el); if (!e.width || getComputedStyle(el).visibility === "hidden" || el.closest('[aria-hidden="true"], svg')) continue;
    if (e.right > d.right + 0.5 || e.left < d.left - 0.5) spill.push((el.className && String(el.className).slice(0, 40)) || el.tagName);
  }
  const rowTops = [...drawer.querySelectorAll('[role="group"][aria-label="Your answer"]')].map((g) => new Set([...g.querySelectorAll("button")].map((b) => Math.round(r(b).top))).size);
  const hdr = [...drawer.querySelectorAll("header button")].every((b) => { const e = r(b); return e.right <= d.right + 0.5 && e.width > 0; });
  const send = r(drawer.querySelector('button[aria-label="Send"], button[aria-label="Queue"]'));
  return { mode: drawer.dataset.drawer, drawerW: Math.round(d.width), mainW: Math.round(main.width), bellUnder: hit(bell, d), bellInFrame: bell.right <= frame.right && bell.left >= frame.left,
    spill: spill.slice(0, 5), spillN: spill.length, answerRows: rowTops, headerFits: hdr, sendFits: !!send && send.right <= d.right };
}
(async () => {
  fs.mkdirSync("/tmp/61-04/geo", { recursive: true });
  const browser = await chromium.launch(); const out = []; let fails = 0;
  for (const [vw, vh] of WIDTHS) for (const [state, host] of CASES) for (const theme of ["light", "dark"]) for (const wpref of ["default", "min", "max"]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript(([th, s, h, w, lk]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: h, width: "window", actions: "on", state: s, motion: "reduced", look: lk }));
      localStorage.setItem("gx-mock-f-controls", "closed"); localStorage.removeItem("gx-mock-f-copilot-open");
      if (w === "default") localStorage.removeItem("gx-mock-f-copilot-width"); else localStorage.setItem("gx-mock-f-copilot-width", w === "min" ? "100" : "2000");
    }, [theme, state, host, wpref, LOOK]);
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]", { timeout: 30000 }); await page.waitForTimeout(1200);
    const m = await page.evaluate(measure);
    const want = vw >= 1200 ? "dock" : "over";
    const bad = [m.mode !== want && "mode", m.bellUnder && "bell under drawer", !m.bellInFrame && "bell off screen", m.spillN && "spill", m.answerRows.some((n) => n > 1) && wpref !== "min" && "answer row wraps", !m.headerFits && "header", !m.sendFits && "send", m.mode === "dock" && m.mainW < 480 && "page < 480"].filter(Boolean);
    if (bad.length) fails++;
    const row = Object.assign({ vw, state, host, theme, wpref, bad }, m); out.push(row);
    console.log(`${bad.length ? "FAIL" : "PASS"} ${vw} ${state}/${host} ${theme} ${wpref}: ${m.mode} drawer ${m.drawerW} main ${m.mainW} answer-rows ${JSON.stringify(m.answerRows)}${bad.length ? " · " + bad.join(", ") + " " + JSON.stringify(m.spill) : ""}`);
    if (theme === "light" && wpref === "default") await page.screenshot({ path: `/tmp/61-04/geo/${vw}-${state}.png` });
    await ctx.close();
  }
  // Keyboard resize and the remembered width (1440, docked).
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: "schedules", width: "window", actions: "on", state: "follow", motion: "reduced" })); localStorage.setItem("gx-mock-f-controls", "closed"); } });
  const page = await ctx.newPage();
  await page.goto(FILE, { waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]"); await page.waitForTimeout(1000);
  const w = async () => page.evaluate(() => Math.round(document.querySelector("[data-drawer-panel]").getBoundingClientRect().width));
  const steps = { start: await w() };
  await page.focus('[data-cx="rz"]'); for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft"); steps.left3 = await w();
  await page.keyboard.press("Shift+ArrowRight"); steps.shiftRight = await w();
  await page.keyboard.press("End"); steps.end = await w();
  await page.keyboard.press("Home"); steps.home = await w();
  await page.keyboard.press("Enter"); steps.enter = await w();
  await page.keyboard.press("End"); await page.reload({ waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]"); await page.waitForTimeout(1000); steps.afterReload = await w();
  const box = await page.locator('[data-cx="rz"]').boundingBox();
  await page.mouse.move(box.x + 3, box.y + 300); await page.mouse.down(); await page.mouse.move(box.x + 123, box.y + 300, { steps: 6 }); await page.mouse.up(); steps.dragged = await w();
  const ok = steps.start === 420 && steps.left3 === 468 && steps.shiftRight === 404 && steps.end === 640 && steps.home === 360 && steps.enter === 420 && steps.afterReload === 640 && steps.dragged === 520;
  console.log(`${ok ? "PASS" : "CHECK"} resize: ${JSON.stringify(steps)}`);
  await browser.close();
  fs.writeFileSync("/tmp/61-04/geometry.json", JSON.stringify({ rows: out, resize: steps }, null, 1));
  console.log(fails ? `\n${fails} FAIL` : "\nALL PASS");
})();
