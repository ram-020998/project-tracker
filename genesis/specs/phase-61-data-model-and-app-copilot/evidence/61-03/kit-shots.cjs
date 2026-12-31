// 61-03: screenshot mockups B (b-rail-and-panel.html) and D (d-chat.html) in fixed states, for the before/after
// kit-refresh check (60-03's shots.cjs, plus D, with the clock frozen so Home's greeting cannot change between runs).
// usage: node kit-shots.cjs /tmp/61-03/before   (then again with /tmp/61-03/after, then kit-pixdiff.cjs)
const fs = require("fs");
const path = require("path");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");

const DIR = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/";
const out = process.argv[2];
const B = [
  ["b-home-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "home" }],
  ["b-home-dark-indigo", { theme: "dark", palette: "indigo" }, { "b-section": "home" }],
  ["b-home-light-ember", { theme: "light", palette: "ember" }, { "b-section": "home" }],
  ["b-home-dark-appian", { theme: "dark", palette: "appian" }, { "b-section": "home" }],
  ["b-home-light-ocean", { theme: "light", palette: "ocean" }, { "b-section": "home" }],
  ["b-chat-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "chat" }],
  ["b-app-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "home", "b-app": "cl", "b-app-page": "overview" }],
  ["b-app-dark-ocean", { theme: "dark", palette: "ocean" }, { "b-section": "home", "b-app": "cl", "b-app-page": "regression" }],
  ["b-settings-light-plum", { theme: "light", palette: "plum" }, { "b-section": "settings", "b-settings-page": "appearance" }],
  ["b-settings-dark-forest", { theme: "dark", palette: "forest" }, { "b-section": "settings", "b-settings-page": "appearance" }],
];
const D = [
  ["d-finished-light-indigo", { theme: "light", palette: "indigo" }, { surface: "chat", state: "finished" }],
  ["d-finished-dark-ocean", { theme: "dark", palette: "ocean" }, { surface: "chat", state: "finished" }],
  ["d-ends-light-ember", { theme: "light", palette: "ember" }, { surface: "chat", state: "ends", ends: "all" }],
  ["d-stage-dark-graphite", { theme: "dark", palette: "graphite" }, { surface: "stage", state: "composer", composer: "idle" }],
  ["d-resolve-light-appian", { theme: "light", palette: "appian" }, { surface: "resolve", state: "finished" }],
];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, mock, keys] of [...B, ...D]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const state = Object.assign({ brand: "indigo", font: "poppins", data: "busy", search: "float", notif: "corner" }, mock);
    const isD = name.startsWith("d-");
    await ctx.addInitScript(([s, k, d]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify(s));
      if (d) { localStorage.setItem("gx-mock-d-chat-v1", JSON.stringify(Object.assign({ ends: "all", composer: "busy", motion: "reduced", panel: true }, k))); return; }
      for (const [a, b] of Object.entries(k)) localStorage.setItem(a, JSON.stringify(b));
      if (!k["b-app"]) localStorage.setItem("b-app", "null");
    }, [state, keys, isD]);
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date("2026-12-31T10:00:00"));
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(DIR + (isD ? "d-chat.html" : "b-rail-and-panel.html"), { waitUntil: "networkidle" });
    await page.waitForTimeout(2500);
    // D follows the bottom of its transcript, which lands a few px differently per run (fonts, layout): pin it.
    if (isD) { await page.evaluate(() => document.querySelectorAll("[data-transcript]").forEach((e) => { e.scrollTop = 0; })); await page.waitForTimeout(300); }
    await page.screenshot({ path: path.join(out, name + ".png") });
    console.log(name, errors.length ? "ERRORS " + errors.join(" | ") : "ok");
    await ctx.close();
  }
  await browser.close();
})();
