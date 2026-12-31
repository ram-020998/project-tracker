// 61-04: load f-copilot-drawer.html in Chromium for every State × a few widths, fail on any page error, and save
// screenshots to /tmp/61-04/shots/ (never committed). Usage: node shots.cjs [light|dark] [palette]
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
const OUT = "/tmp/61-04/shots";
const STATES = ["follow", "edit", "confirm", "impl", "timeout", "never", "openfill", "background", "audit", "empty"];
const HOST = { follow: "schedules", edit: "schedules", confirm: "datamodel", impl: "run", timeout: "schedules", never: "schedules", openfill: "schedules", background: "run", audit: "schedules", empty: "schedules" };
const theme = process.argv[2] || "light"; const palette = process.argv[3] || "indigo";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let errors = 0;
  for (const [vw, vh] of [[1440, 900], [1024, 768]]) for (const st of STATES) for (const actions of ["on", "off"]) {
    if (actions === "off" && !["follow", "confirm", "openfill", "empty"].includes(st)) continue;
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript(([th, p, s, h, a]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: p, brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: h, width: "window", actions: a, state: s, motion: "reduced" }));
      localStorage.setItem("gx-mock-f-controls", "closed");
    }, [theme, palette, st, HOST[st], actions]);
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error" && !/Download the React DevTools|babel/i.test(m.text())) errs.push(m.text()); });
    await page.goto(FILE, { waitUntil: "networkidle" });
    await page.waitForTimeout(st === "background" ? 4000 : 1800);
    const name = `${vw}-${st}-${actions}-${theme}-${palette}.png`;
    await page.screenshot({ path: `${OUT}/${name}` });
    if (errs.length) { errors += errs.length; console.log("ERR", name, errs.slice(0, 3).join(" | ")); }
    await ctx.close();
  }
  await browser.close();
  console.log(errors ? `FAIL ${errors} errors` : "PASS no page errors");
})();
