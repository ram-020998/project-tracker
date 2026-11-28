// A10: a real run's .html renders in Run Detail → Documents and in a chat session's outputs; Raw shows source; no
// script runs (probe file whose script would change the title and its own flag text). Copy (:8795) only.
const fs = require("fs");
const { open, BASE, OUT } = require("./pw.cjs");

async function frameCheck(page, label) {
  const fr = page.locator("main iframe").first();
  await fr.waitFor({ state: "attached", timeout: 15000 });
  const attrs = await fr.evaluate((el) => ({ sandbox: el.getAttribute("sandbox"), title: el.getAttribute("title"), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }));
  await page.waitForTimeout(1500);
  const frame = await fr.elementHandle().then((h) => h.contentFrame());
  let flag = null, h1 = null;
  try { flag = await frame.locator("#flag").textContent({ timeout: 3000 }); } catch { flag = "(no #flag)"; }
  try { h1 = await frame.locator("h1").first().textContent({ timeout: 3000 }); } catch { h1 = null; }
  const title = await page.title();
  return { label, ...attrs, flag, h1: h1 && h1.slice(0, 60), pageTitle: title };
}

(async () => {
  fs.mkdirSync(`${OUT}/a10`, { recursive: true });
  const { browser, page, errors } = await open({ width: 1440 });
  const res = [];
  for (const doc of ["acc-script-probe.html", "implementation-report.html"]) {
    await page.goto(`${BASE}/runs/r-530ad7520916/docs/${encodeURIComponent(doc)}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    res.push(await frameCheck(page, `run:${doc}`));
    await page.screenshot({ path: `${OUT}/a10/run-${doc}.jpg`, type: "jpeg", quality: 60 });
    const raw = page.getByRole("tab", { name: "Raw" }).or(page.getByRole("button", { name: "Raw" })).or(page.getByRole("radio", { name: "Raw" }));
    if (await raw.count()) {
      await raw.first().click();
      await page.waitForTimeout(800);
      const txt = await page.locator("main pre, main code").first().textContent().catch(() => "");
      res.push({ label: `run:${doc}:raw`, startsWithDoctype: /<!doctype|<html/i.test(txt.slice(0, 200)), iframes: await page.locator("main iframe").count() });
      await page.screenshot({ path: `${OUT}/a10/run-${doc}-raw.jpg`, type: "jpeg", quality: 60 });
    } else res.push({ label: `run:${doc}:raw`, missing: true });
  }
  // Chat session outputs.
  await page.goto(`${BASE}/chat/c-17a603dbd78f`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const outBtn = page.getByText("acc-script-probe.html").first();
  if (await outBtn.count()) {
    await outBtn.click();
    await page.waitForTimeout(1500);
    res.push(await frameCheck(page, "chat:acc-script-probe.html"));
  } else res.push({ label: "chat", note: "output not visible", buttons: await page.locator("main button").allTextContents() });
  await page.screenshot({ path: `${OUT}/a10/chat.jpg`, type: "jpeg", quality: 60 });
  res.push({ errors });
  fs.writeFileSync(`${OUT}/a10/result.json`, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();
