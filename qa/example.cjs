const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const base = require("url").pathToFileURL(path.resolve("dist/index.html")).href;
const folder = "../qa2/example/";
fs.mkdirSync(folder, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let p = await browser.newPage({
    viewport: { width: 1480, height: 940 },
    acceptDownloads: true,
  });
  p.setDefaultTimeout(7500);
  let errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const L = (s) => p.locator(s),
    go = (n) => L('[data-page="' + n + '"]').click(),
    wait = (n = 240) => p.waitForTimeout(n),
    btn = (t) =>
      p.getByRole("button", { name: t, exact: true }).first().click(),
    shot = (name) => p.screenshot({ path: folder + name + ".png" });
  async function get(t, out) {
    const event = p.waitForEvent("download", { timeout: 50000 });
    await btn(t);
    const a = await event;
    await a.saveAs(folder + out);
    await wait(430);
  }
  try {
    await p.goto(base);
    await wait(680);
    await shot("创意总监");
    await L(".hub .crumb").click();
    await btn("新建粉芭乐全案示例 · 42 张");
    await wait(1350);
    await shot("全案画布");
    assert.equal(await L(".paper").count(), 42);
    await L("header .hubOpen").click();
    await go("team");
    for (let i = 1; i < 5; i++) await L(".multi button").nth(i).click();
    await get("导出独立审稿页", "五案盲评.html");
    await go("store");
    await L(".hub select").first().selectOption({ index: 5 });
    await wait(600);
    await btn("固定广告位");
    await btn("菜单屏");
    await L(".hub select").first().selectOption({ index: 9 });
    await wait(520);
    await btn("固定广告位");
    await wait(470);
    await get("导出图片", "门店预览.png");
    await go("pack");
    await p.getByLabel("印刷画面").selectOption({ index: 39 });
    await wait(900);
    await get("保存效果图", "杯套样机.png");
    await go("collection");
    await get("导出渠道包", "上市物料.zip");
    await go("versions");
    await p.getByLabel("画板", { exact: true }).selectOption({ index: 5 });
    await btn("编辑当前画板");
    await wait(450);
    for (const type of ["PSD", "SVG", "PNG"]) {
      await btn("导出");
      await btn(type);
      await get("导出 1 张", "融合主视觉." + type.toLowerCase());
    }
    await btn("导出");
    await btn("可编辑工程");
    await get("保存可编辑工程", "粉芭乐上市全案.linlee");
    const doc = JSON.parse(fs.readFileSync(folder + "粉芭乐上市全案.linlee"));
    assert.equal(doc.boards.length, 42);
    let id = Object.keys(doc.lab.batches)[0];
    assert.equal(Object.keys(doc.lab.batches[id]).length, 5);
    assert(fs.readFileSync(folder + "五案盲评.html", "utf8").includes(id));
    await btn("项目与文件");
    const event = p.waitForEvent("filechooser");
    await btn("导入工程");
    await (await event).setFiles(folder + "粉芭乐上市全案.linlee");
    await wait(1150);
    assert((await L(".project").innerText()).includes("导入"));
    if (errors.length) throw Error(errors.join(" "));
    console.log(
      "demo 42 boards, 5 matching review panels, PSD/SVG/PNG, store, cup sleeve, project re-import OK",
    );
  } catch (e) {
    console.log(e.message);
    await shot("problem");
    throw e;
  } finally {
    await browser.close();
  }
})();
