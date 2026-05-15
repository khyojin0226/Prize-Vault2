import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const runtimeRequire = createRequire(
  "file:///C:/Users/T8G-2306-PC-001/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json"
);
const { chromium } = runtimeRequire("playwright");

const root = "C:/Users/T8G-2306-PC-001/Documents/Codex/2026-05-07/files-mentioned-by-the-user-ddi/prize-vault-prototype";
const app = path.join(root, "index.html");
const out = path.join(root, "test-shots");

await fs.mkdir(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];

page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") {
    errors.push(message.text());
  }
});

await page.goto(pathToFileURL(app).href);
await page.screenshot({ path: path.join(out, "promo-desktop.png"), fullPage: true });
await page.getByText("Let's Go").click();
await page.screenshot({ path: path.join(out, "main-desktop.png"), fullPage: true });

for (let i = 0; i < 24; i += 1) {
  if (await page.locator("#redDot.show").count()) {
    break;
  }
  await page.getByText("Spin").click();
  await page.waitForTimeout(760);
}

if (!(await page.locator("#redDot.show").count())) {
  throw new Error("Ready stage red dot did not appear after spins");
}

await page.locator("#widgetButton").click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(out, "main-popup-desktop.png"), fullPage: true });

if (!(await page.locator("#mainModal:not(.hidden)").getByText("Claim Reward").count())) {
  throw new Error("Claim Reward did not appear in main popup");
}

await page.locator("#mainModal:not(.hidden)").getByText("Claim Reward").first().click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(out, "pickup-desktop.png"), fullPage: true });

for (let i = 0; i < 15; i += 1) {
  if (await page.locator("#rewardModal:not(.hidden)").getByText("Collect").count()) {
    break;
  }
  const blocks = page.locator(".block:not(.revealed)");
  if ((await blocks.count()) === 0) {
    break;
  }
  await blocks.first().click({ force: true });
  await page.waitForTimeout(180);
}

await page.locator("#rewardModal:not(.hidden)").getByText("Collect").waitFor({ timeout: 6000 });

if (!(await page.locator("#rewardModal:not(.hidden)").getByText("Collect").count())) {
  throw new Error("Reward modal did not appear after picks");
}

await page.screenshot({ path: path.join(out, "reward-desktop.png"), fullPage: true });

const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
mobilePage.on("pageerror", (error) => errors.push(error.message));
mobilePage.on("console", (message) => {
  if (message.type() === "error") {
    errors.push(message.text());
  }
});
await mobilePage.goto(pathToFileURL(app).href);
await mobilePage.getByText("Let's Go").click();
await mobilePage.screenshot({ path: path.join(out, "main-mobile.png"), fullPage: true });
await mobilePage.locator("#widgetButton").click();
await mobilePage.waitForTimeout(250);
await mobilePage.screenshot({ path: path.join(out, "main-popup-mobile.png"), fullPage: true });

await browser.close();

if (errors.length) {
  throw new Error(errors.join(" | "));
}

console.log(`screenshots ${out}`);
