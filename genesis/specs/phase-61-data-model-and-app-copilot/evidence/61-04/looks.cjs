// 61-04 revision 2: screenshots of the four drawer looks (page, raised, tinted, floating) in Light and Dark, docked
// (1440) and overlay (1024), plus the measured colour step between the page and the drawer (its effective background
// vs the page's, as a contrast ratio and a ΔL in OKLab-ish lightness). Writes /tmp/61-04/looks/*.png and looks.json.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
const palettes = (process.argv[2] || "indigo").split(",");
(async () => {
  fs.mkdirSync("/tmp/61-04/looks", { recursive: true });
  const browser = await chromium.launch(); const out = [];
  for (const palette of palettes) for (const theme of ["light", "dark"]) for (const look of ["glass", "page", "raised", "tinted", "floating"]) for (const [vw, vh] of [[1440, 900], [1024, 768]]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript(([th, p, lk]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: p, brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: "schedules", width: "window", actions: "on", state: "follow", motion: "reduced", look: lk }));
      localStorage.setItem("gx-mock-f-controls", "closed"); localStorage.removeItem("gx-mock-f-copilot-open"); localStorage.removeItem("gx-mock-f-copilot-width");
    }, [theme, palette, look]);
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]", { state: "attached" }); await page.waitForTimeout(1200);
    const m = await page.evaluate(() => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 1; const g = cv.getContext("2d", { willReadFrequently: true });
      const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const pageBg = rgba(getComputedStyle(document.querySelector("[data-main]")).backgroundColor);
      const panel = rgba(getComputedStyle(document.querySelector("[data-drawer-panel]")).backgroundColor);
      const x = lum(pageBg), y = lum(panel);
      return { pageBg, panel, ratio: +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(3) };
    });
    out.push(Object.assign({ palette, theme, look, vw }, m));
    console.log(`${palette} ${theme} ${look} ${vw}: page rgb(${m.pageBg}) drawer rgb(${m.panel}) step ${m.ratio}:1`);
    await page.screenshot({ path: `/tmp/61-04/looks/${vw}-${theme}-${palette}-${look}.png` });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync("/tmp/61-04/looks.json", JSON.stringify(out, null, 1));
})();
