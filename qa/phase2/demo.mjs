// Local browser-only desktop alternative. No production component changes.
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: !process.argv.includes("--show"),
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  await page.goto("http://127.0.0.1:3100/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    const hero = document.querySelector('[aria-labelledby="hero-heading"]');
    const demo = document.querySelector("#how-it-works");
    const auth = hero.querySelector("aside");
    const grid = hero.firstElementChild;
    const intro = grid.firstElementChild;
    const features = intro.querySelector("dl");
    const title = demo.querySelector("h2");
    title.textContent = "Try a tailoring example";
    title.nextElementSibling.hidden = true;
    demo.firstElementChild.style.padding = "0";
    demo.style.border = "0";
    grid.style.gridTemplateColumns = "minmax(0, 1fr) 380px";
    grid.style.alignItems = "start";
    intro.style.gridColumn = "1";
    intro.querySelector("h1").style.fontSize = "40px";
    intro.after(auth);
    auth.style.gridColumn = "2";
    intro.append(demo);
    hero.append(features);
  });
  const example = page.locator("#how-it-works");
  await example.getByRole("tab").nth(1).click();
  const toggle = example.getByRole("button").first();
  const before = await example.innerText();
  await toggle.click();
  if (before === (await example.innerText()))
    throw Error("Demo did not change");
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: "qa/phase2/desktop-alternative.png" });
  if (process.argv.includes("--show"))
    await page.waitForEvent("close", { timeout: 0 });
} finally {
  await browser.close();
}
