const { chromium } = require("playwright"),
  fs = require("fs"),
  sharp = require("sharp"),
  path = require("path"),
  assert = require("node:assert/strict"),
  { readPsd } = require("ag-psd");
const folder = "../qa2/";
fs.mkdirSync(folder, { recursive: true });
const base = require("url").pathToFileURL(path.resolve("dist/index.html")).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let p = await browser.newPage({
    viewport: { width: 1440, height: 910 },
    acceptDownloads: true,
  });
  let errors = [];
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("error", e.stack.slice(0, 600));
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 128));
  });
  const L = (s) => p.locator(s),
    go = (n) => L('[data-page="' + n + '"]').click(),
    wait = (n = 240) => p.waitForTimeout(n),
    btn = (t, r = p) =>
      r.getByRole("button", { name: t, exact: true }).first().click(),
    fill = (t, v) => p.getByLabel(t, { exact: true }).first().fill(v),
    ok = (t) => p.getByText(t, { exact: true }).first().waitFor(),
    hub = () => L(".hubOpen").click(),
    shot = (name) => p.screenshot({ path: folder + name + ".png" });
  async function get(t, out, r = p) {
    const event = r.waitForEvent("download", { timeout: 45000 });
    await btn(t, r);
    const a = await event;
    await a.saveAs(folder + out);
    await wait();
  }
  async function load(t, out) {
    const event = p.waitForEvent("filechooser");
    await btn(t);
    await (await event).setFiles(folder + out);
    await wait(320);
  }
  async function data() {
    return p.evaluate(
      async () =>
        await new Promise((ok, err) => {
          let r = indexedDB.open("linleeStudioLocal2");
          r.onsuccess = () => {
            let tx = r.result.transaction("projects").objectStore("projects");
            tx.get("index").onsuccess = (e) =>
              (tx.get(e.target.result[0].id).onsuccess = (x) =>
                ok(x.target.result));
          };
        }),
    );
  }
  try {
    await p.goto(base);
    await wait(600);
    if (!(await L(".hub").count())) await hub();
    await go("identity");
    await L(".hub textarea").fill("保留绿色品牌字标");
    await btn("确认记住");
    await wait();
    await go("brief");
    fs.writeFileSync(
      folder + "brief.json",
      JSON.stringify({
        projects: [
          {
            id: "p1",
            name: "粉芭乐柠檬茶",
            launchDate: "2027-03-03",
            plan: { goal: "春日上新，自然光" },
          },
        ],
        budgetLines: [{ projectId: "p1", budget: 1500 }],
        nodes: [{ name: "店铺首图", projectId: "p1" }],
      }),
    );
    await load("导入工作坊项目", "brief.json");
    await btn("粉芭乐柠檬茶 · 读取");
    await fill("到手价（元）", "18");
    await fill("产品卖点", "新鲜芭乐，清新柠檬");
    await fill("操作指引", "按门店 SOP 操作");
    await fill("培训重点", "核对配方和外带标签");
    await go("study");
    await L('.hub input[placeholder*="搜索芭乐"]').fill("芭乐");
    await btn("收藏");
    await btn("用作创意参考");
    await btn("移除参考");
    await btn("融合创意");
    await btn("使用 A + D + E");
    await wait(600);
    assert.equal(await L(".paper").count(), 4);
    await hub();
    await go("pack");
    await wait(750);
    await get("保存效果图", "product.png");
    await get("导出尺寸核对 SVG", "guide.svg");
    await go("store");
    await wait(450);
    await get("导出图片", "floor.png");
    await go("duck");
    await btn("新春限定");
    await wait(350);
    await shot("duck-fix");
    await go("photo");
    await btn("透明底");
    await get("导出 PNG", "cutout.png");
    assert((await sharp(folder + "cutout.png").stats()).channels[3].min === 0);
    await go("versions");
    const box = await L(".compareCanvas").boundingBox();
    await p.mouse.move(box.x + 73, box.y + 55);
    await p.mouse.down();
    await p.mouse.move(box.x + 152, box.y + 118);
    await p.mouse.up();
    await L(".hub textarea").fill("主标题小一点");
    await btn("保存批注");
    await L(".hub textarea").fill("自然光合适");
    await btn("已定稿");
    await btn("将定稿存入品牌库");
    await wait();
    await go("team");
    await get("导出独立审稿页", "review.html");
    let r = await browser.newPage({ acceptDownloads: true });
    r.on("pageerror", (e) => errors.push(e.message));
    await r.goto(
      require("url").pathToFileURL(path.resolve(folder + "review.html")).href,
    );
    await r.locator("figure").click();
    await r.locator("textarea").fill("杯身保留");
    await r.locator("#who").fill("测试审稿人");
    await r.locator("select").selectOption({ label: "建议通过" });
    await get("下载反馈 JSON", "feedback.json", r);
    await r.close();
    await load("回收反馈 JSON", "feedback.json");
    await load("回收反馈 JSON", "feedback.json");
    let d = await data();
    assert.equal(d.lab.comments.length, 2);
    assert.equal(d.lab.comments[0].state, "建议通过");
    assert.equal(d.lab.comments[0].point.length, 2);
    assert(d.lab.comments[1].rect[2] > 0.04);
    assert.equal(d.lab.brief.budget, 1500);
    console.log(
      "review exchange, deduplication, pin, versions, linked brief, workshop OK",
    );
    await go("results");
    for (const [k, v] of [
      ["销量（杯）", "127"],
      ["封面曝光", "1000"],
      ["封面点击", "74"],
      ["外卖访问", "540"],
      ["外卖订单", "89"],
      ["周边备货", "400"],
      ["周边售出", "362"],
    ])
      await fill(k, v);
    await L(".hub textarea").fill("好看 清爽 好看");
    await ok("7.40%");
    await btn("保存投放记录");
    await get("导出汇总", "report.json");
    await go("brief");
    await fill("产品名", "春日粉芭乐");
    await go("versions");
    await ok("已修改 · 待复审");
    await btn("滑动比较");
    await btn("恢复所选版本");
    await ok("已定稿");
    await go("versions");
    await btn("编辑当前画板");
    await wait(300);
    await btn("导出");
    await btn("PSD");
    await get("导出 1 张", "test.psd");
    let psd = readPsd(fs.readFileSync(folder + "test.psd"), {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    console.log(
      "PSD",
      psd.width,
      psd.height,
      psd.children.map((x) => x.name),
    );
    assert(psd.children.length > 5);
    assert(psd.children.some((l) => l.text?.text === "一颗芭乐的旅行"));
    console.log("type layers", psd.children.filter((l) => l.text).length);
    await btn("导出");
    await btn("SVG");
    await get("导出 1 张", "test.svg");
    assert(fs.readFileSync(folder + "test.svg", "utf8").includes("<text "));
    await hub();
    await go("brief");
    await fill("产品名", "粉芭乐柠檬茶");
    await go("collection");
    let generate = L("button").filter({ hasText: /生成 \d+ 张画板/ });
    console.log(await generate.innerText());
    await generate.click();
    await wait(2100);
    d = await data();
    console.log("boards", d.boards.length);
    assert(d.boards.length > 35);
    await hub();
    await go("brief");
    await fill("到手价（元）", "21.5");
    await wait(470);
    d = await data();
    let count = d.boards.filter((b) =>
      b.layers.some((l) => l.text?.includes("¥21.5")),
    ).length;
    console.log("price linked", count);
    assert(count > 20);
    assert(
      !d.boards.some((b) => b.layers.some((l) => l.text?.includes("¥18"))),
    );
    await go("collection");
    await get("导出渠道包", "material.zip");
    let bundle = await require("jszip").loadAsync(
      fs.readFileSync(folder + "material.zip"),
    );
    assert.equal(
      Object.keys(bundle.files).filter((n) => n.endsWith(".png")).length,
      36,
    );
    assert(bundle.file("物料清单.json"));
    console.log(
      "ZIP verified",
      Object.values(bundle.files).filter((n) => n.dir).length,
      "folders",
    );
    await L(".back").click();
    await btn("导出");
    await btn("可编辑工程");
    await get("保存可编辑工程", "campaign.linlee");
    await p.reload();
    await wait(1200);
    assert.equal(await L(".paper").count(), d.boards.length);
    await hub();
    await go("identity");
    await ok("保留绿色品牌字标");
    if (errors.length) throw Error("page errors " + errors.join(";"));
    console.log("passed offline journey");
  } catch (e) {
    console.error(e.message, await L(".toast").allTextContents());
    await shot("failure");
    throw e;
  } finally {
    await browser.close();
  }
})();
