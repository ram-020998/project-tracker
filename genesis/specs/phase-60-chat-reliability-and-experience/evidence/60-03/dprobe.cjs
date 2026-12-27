// 60-03: open d-chat.html in given states, report errors, screenshot. usage: node dprobe.cjs <outdir> [filter]
const path = require("path");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/d-chat.html";
const out = process.argv[2]; const filter = process.argv[3] || "";
const scenes = [];
for (const surface of ["chat", "stage", "resolve"]) {
  for (const state of ["running", "finished", "subagents", "ends", "composer"]) scenes.push([`${surface}-${state}`, { surface, state }]);
}
scenes.push(["chat-composer-quote", { surface: "chat", state: "composer", composer: "quote" }]);
scenes.push(["chat-composer-attach", { surface: "chat", state: "composer", composer: "attach" }, 600]);
scenes.push(["stage-composer-mention", { surface: "stage", state: "composer", composer: "mention" }]);
scenes.push(["chat-composer-stop", { surface: "chat", state: "composer", composer: "stop" }, 4500]);
scenes.push(["chat-ends-limit", { surface: "chat", state: "ends", ends: "limit" }]);
scenes.push(["chat-running-end", { surface: "chat", state: "running" }, 27000]);
(async () => {
  const browser = await chromium.launch();
  for (const [name, d, wait] of scenes.filter(([n]) => n.includes(filter))) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(([dd]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: "light", palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-d-chat-v1", JSON.stringify(Object.assign({ ends: "all", composer: "busy", motion: "on" }, dd)));
    }, [d]);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
    await page.goto(FILE, { waitUntil: "networkidle" });
    await page.waitForTimeout(wait || 9000);
    await page.screenshot({ path: path.join(out, name + ".png") });
    console.log(name, errors.length ? "ERRORS " + JSON.stringify(errors.slice(0, 3)) : "ok");
    await ctx.close();
  }
  await browser.close();
})();
