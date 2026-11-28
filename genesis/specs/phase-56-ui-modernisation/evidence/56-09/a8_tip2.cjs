// A8: the gam card's System badge tooltip alone (fresh page), by hover and by keyboard focus.
const { open, BASE } = require("./pw.cjs");
(async () => {
  const { browser, page } = await open({ width: 1440 });
  await page.goto(`${BASE}/catalog/skills`, { waitUntil: "networkidle" });
  const card = page.locator("main div").filter({ has: page.getByRole("heading", { name: "gam", exact: true }) }).last();
  console.log("cards matched:", await page.getByRole("heading", { name: "gam", exact: true }).count());
  const badge = page.locator("main span[tabindex='0']").filter({ hasText: "System" });
  console.log("badges:", await badge.count());
  for (let i = 0; i < (await badge.count()); i++) {
    await page.reload({ waitUntil: "networkidle" });
    await badge.nth(i).focus();
    await page.waitForTimeout(1200);
    const t = await page.locator('[role="tooltip"]').allTextContents();
    const sr = await badge.nth(i).evaluate((el) => el.parentElement.innerText);
    console.log(i, "focus tooltip:", JSON.stringify(t), "| container:", JSON.stringify(sr.slice(0, 120)));
  }
  void card;
  await browser.close();
})();
