import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";

const [review, blockedReview, downloadPath] = process.argv.slice(2).map(file => path.resolve(file));
const {chromium} = createRequire(process.env.WORKBENCH_PLAYWRIGHT_PACKAGE || import.meta.url)("playwright");
const browser = await chromium.launch({headless: true, executablePath: process.env.WORKBENCH_CHROMIUM});
const context = await browser.newContext({viewport: {width: 760, height: 900}, serviceWorkers: "block"});
const requests = [];
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
await context.route(/^https?:/, route => {
  requests.push(route.request().url());
  return route.abort();
});
try {
  await page.goto(pathToFileURL(review).href);
  assert.equal(await page.getByRole("article").count(), 2);
  assert.equal(await page.getByRole("link", {name: /main.py/}).count(), 1);
  await page.getByText("Arch-Grower 的节点与上下游契约", {exact: true}).click();
  assert.equal(await page.getByText("事实、废弃方案与已关闭事项").isVisible(), true);
  assert.equal(await page.getByText(/Fixture selection only:/).isVisible(), true);
  await page.setViewportSize({width:390,height:860});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  const button = page.getByRole("button", {name: "下载选择记录"});
  assert.equal(await button.isEnabled(), true);
  await page.getByLabel("选择方案").selectOption("returned-path");
  await page.getByLabel("评审人").fill("自动化演练");
  await page.getByLabel("选择理由").fill("仅用于测试。选返回路径，同时保留旧位置和失败恢复。");
  const event = page.waitForEvent("download");
  await button.click();
  await (await event).saveAs(downloadPath);
  const approval = JSON.parse(await readFile(downloadPath, "utf8"));
  assert.equal(approval.option, "returned-path");
  assert.equal(approval.reviewer, "自动化演练");
  assert.match(approval.fingerprint, /^[0-9a-f]{64}$/);
  await page.goto(pathToFileURL(blockedReview).href);
  assert.equal(await button.isEnabled(), false);
  assert.match(await page.locator("#status").textContent(), /暂缓交接/);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: browser.version(), external_requests: requests.length,
    assertions: ["two options", "source link and decision history", "no horizontal overflow at 390px",
      "review downloads a bound choice", "blocked review disables download"]}));
} finally {
  await browser.close();
}
