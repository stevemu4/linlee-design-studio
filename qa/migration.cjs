// Run with the previous release HTML and a sample .linlee. No user/default browser profile.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  fs = require("node:fs"),
  { pathToFileURL } = require("node:url");
(async () => {
  const [old, sample] = process.argv.slice(2);
  assert(old && sample, "node qa/migration.cjs <2.2 HTML> <sample.linlee>");
  const url = (f) => pathToFileURL(path.resolve(f)).href;
  const b = await chromium.launch({ channel: "chrome", headless: true });
  const p = await b.newPage({
    offline: true,
    viewport: { width: 1420, height: 910 },
    acceptDownloads: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  p.setDefaultTimeout(5800);
  const q = (s) => p.locator(s).first(),
    btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const snap = async (n) => {
    await p.waitForTimeout(380);
    await p.screenshot({ path: "qa/run/v3/" + n + ".png" });
  };
  const close = () => p.keyboard.press("Escape");
  try {
    await p.goto(url(old));
    await q(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await btn("新增记录").click();
    await p.getByLabel("审美理由").fill("沿用旧版自然侧光");
    await btn("确认记住").click();
    await q(".tasteRow").waitFor();
    await btn("返回").click();
    await q(".back").click();
    await btn("项目与文件").click();
    const chooser = p.waitForEvent("filechooser");
    await btn("导入工程").click();
    await (await chooser).setFiles(path.resolve(sample));
    await p.waitForFunction(
      () =>
        document.querySelector(".project").textContent.includes("导入") &&
        document.querySelector(".saveStatus").dataset.state === "1",
    );
    const count = await p.locator(".paper").count();
    assert.equal(
      count,
      JSON.parse(fs.readFileSync(sample, "utf8")).boards.length,
    );
    const oldData = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".bLabel"), (n) => n.textContent),
    );
    await p.goto(url("dist/index.html"));
    await q(".paper").waitFor();
    assert.equal(await p.locator(".navBoard").count(), count);
    assert.deepEqual(
      await p.evaluate(() =>
        Array.from(document.querySelectorAll(".bLabel"), (n) => n.textContent),
      ),
      oldData,
    );
    await btn("审美档案快捷入口").click();
    assert.match(await q(".tasteRow strong").innerText(), /沿用旧版/);
    await close();
    await btn("对比审稿").click();
    await p.waitForFunction(
      () =>
        [...document.querySelectorAll(".proofFrame canvas")].filter(
          (x) => x.width > 300,
        ).length === 2,
    );
    await snap("twoVersions");
    await btn("批注").click();
    await fieldAndSave();
    async function fieldAndSave() {
      const r = await q(".proofFrame").boundingBox();
      await p.mouse.click(r.x + 0.58 * r.width, r.y + 0.65 * r.height);
      await p.getByLabel("审稿批注").fill("核对这里的果肉与杯壁");
      await btn("保存批注").click();
      await q(".proofNote").waitFor();
    }
    await snap("onArt");
    await close();
    await q(".hubOpen").click();
    await q("[data-page=brief]").click();
    await p.getByLabel("产品名", { exact: true }).fill("青柠茶");
    await p.getByLabel("杯型与容量", { exact: true }).fill("500ml");
    await btn("确认产品资料").click();
    await q(".back").click();
    await btn("导出").click();
    await p.getByText("可编辑工程", { exact: true }).first().click();
    let download = p.waitForEvent("download");
    await btn("保存可编辑工程").click();
    const file = await (await download).path(),
      d = JSON.parse(fs.readFileSync(file, "utf8"));
    assert(d.lab.comments.some((n) => n.text.includes("核对这里")));
    assert.equal(d.lab.recipe.cup, "500ml");
    assert(!JSON.stringify(d).includes("沿用旧版自然侧光"));
    await btn("项目与文件").click();
    const next = p.waitForEvent("filechooser");
    await btn("导入工程").click();
    await (
      await next
    ).setFiles({
      name: "回读.linlee",
      mimeType: "application/json",
      buffer: fs.readFileSync(file),
    });
    await p.waitForFunction(
      () =>
        document.querySelector(".project").textContent.split("导入").length ===
        3,
    );
    await btn("对比审稿").click();
    await btn("批注").click();
    assert.match(await q(".proofNote").innerText(), /核对这里/);
    assert.match(await q(".proofSide details").textContent(), /500ml/);
    assert.deepEqual(errors, []);
    console.log(
      "2.2 旧版工程与本机偏好 → 3.0 → 批注、配方、导出、重新导入成功，工程不含独立审美档案。画板数",
      count,
    );
  } catch (e) {
    await snap("migration-failure");
    console.log(errors.slice(0, 2));
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 720));
  process.exitCode = 1;
});
