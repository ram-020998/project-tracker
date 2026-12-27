// 60-03: screenshot b-rail-and-panel.html in fixed states, for the before/after kit-refresh check.
// usage: node shots.cjs <outdir>
const path = require("path");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");

const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/b-rail-and-panel.html";
const out = process.argv[2];
const SCENES = [
  ["home-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "home" }],
  ["home-dark-indigo", { theme: "dark", palette: "indigo" }, { "b-section": "home" }],
  ["home-light-ember", { theme: "light", palette: "ember" }, { "b-section": "home" }],
  ["home-dark-ember", { theme: "dark", palette: "ember" }, { "b-section": "home" }],
  ["home-light-graphite", { theme: "light", palette: "graphite" }, { "b-section": "home" }],
  ["home-dark-appian", { theme: "dark", palette: "appian" }, { "b-section": "home" }],
  ["home-light-ocean", { theme: "light", palette: "ocean" }, { "b-section": "home" }],
  ["chat-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "chat" }],
  ["app-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "home", "b-app": "cl", "b-app-page": "overview" }],
  ["app-dark-ocean", { theme: "dark", palette: "ocean" }, { "b-section": "home", "b-app": "cl", "b-app-page": "regression" }],
  ["settings-light-indigo", { theme: "light", palette: "indigo" }, { "b-section": "settings", "b-settings-page": "appearance" }],
  ["settings-dark-indigo", { theme: "dark", palette: "indigo" }, { "b-section": "settings", "b-settings-page": "appearance" }],
];

(async () => {
  const browser = await chromium.launch();
  for (const [name, mock, keys] of SCENES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const state = Object.assign({ brand: "indigo", font: "poppins", data: "busy", search: "float", notif: "corner" }, mock);
    await ctx.addInitScript(([s, k]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify(s));
      for (const [a, b] of Object.entries(k)) localStorage.setItem(a, JSON.stringify(b));
      if (!k["b-app"]) localStorage.setItem("b-app", "null");
    }, [state, keys]);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(FILE, { waitUntil: "networkidle" });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, name + ".png") });
    if (errors.length) console.log(name, "ERRORS", errors);
    else console.log(name, "ok");
    await ctx.close();
  }
  await browser.close();
})();
