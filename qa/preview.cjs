// Optional interactive example. Build from the bundled, clearly marked example only.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url"),
  { execFileSync } = require("node:child_process"),
  assert = require("node:assert/strict");
const dir = path.resolve("../qa21"),
  sample = path.resolve(
    process.argv[2] || "../qa21/青柠茶-总监流程演示.linlee",
  );
if (!fs.existsSync(sample)) throw Error("请提供示例 .linlee 文件");
execFileSync(process.execPath, ["build.cjs", sample]);
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 910 },
      offline: true,
    });
    const errors = [];
    page.setDefaultTimeout(7500);
    page.on("pageerror", (err) => errors.push(err.message));
    const btn = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto(pathToFileURL(path.resolve("dist/preview.html")).href);
    await page.locator(".crExample").waitFor();
    await page.waitForFunction(
      () => document.querySelector(".crBoard canvas")?.width > 300,
    );
    await page.screenshot({ path: path.join(dir, "interactive.png") });
    await btn("首稿");
    assert.equal(await page.locator(".crReview").count(), 6);
    await btn("喜欢");
    await btn("清透茶汤");
    await btn("确认记住");
    await page.locator(".tasteRow").waitFor();
    await btn("返回");
    assert.equal(await page.locator(".paper").count(), 2);
    await page.locator(".crStrip .crLink").click();
    assert((await page.locator(".crMemory").innerText()).includes("清透茶汤"));
    await btn("返回");
    await page.reload();
    await page.locator(".crRecord").waitFor();
    const db = await page.evaluate(async () =>
      (await indexedDB.databases()).map((row) => row.name),
    );
    assert.deepEqual(db, ["linleeStudioExample21"]);
    assert.equal(errors.length, 0);
    console.log(
      "Offline interactive preview: gallery, switch, confirm taste, subsequent recall and isolated storage OK",
    );
  } finally {
    await browser.close();
  }
})();
