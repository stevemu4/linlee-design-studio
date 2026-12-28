const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url"),
  path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const zip = require("jszip"),
  sharp = require("sharp");
const url = pathToFileURL(path.resolve("dist/index.html")).href;
const w = "qa/run/";
fs.mkdirSync(w, { recursive: true });
fs.copyFileSync("qa/fixture/mint.png", w + "mint.png");
(async () => {
  let browser = await chromium.launch({ channel: "chrome", headless: true });
  let p;
  const errors = [];
  try {
    p = await browser.newPage({
      viewport: { width: 1420, height: 890 },
      acceptDownloads: true,
    });
    p.setDefaultTimeout(14000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("error", e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    const L = (s) => p.locator(s),
      btn = (t) =>
        p.getByRole("button", { name: t, exact: true }).first().click(),
      txt = (t) => p.getByText(t, { exact: true }).first().click(),
      rest = (n = 240) => p.waitForTimeout(n),
      shot = async (n) => {
        await rest();
        await p.screenshot({ path: w + n + ".png" });
      };
    const click = async (i, x, y, double = false) => {
      const a = await L(".paper").nth(i).boundingBox();
      await p.mouse.click(a.x + a.width * x, a.y + a.height * y, {
        clickCount: double ? 2 : 1,
        delay: 35,
      });
      await rest();
    };
    const set = async (name) => {
      await L(".composer textarea").fill(name);
      await btn("发送");
      await rest(450);
    };
    async function filebtn(name, sel) {
      const next = p.waitForEvent("download");
      await txt(sel);
      let dl = await next;
      await dl.saveAs(w + name);
      await rest(410);
    }
    async function importFile(chooser, src) {
      let pop = p.waitForEvent("filechooser");
      await chooser();
      let panel = await pop;
      await panel.setFiles(src);
      await rest(450);
    }
    await p.goto(url);
    await rest(700);
    if (await L(".hub").count()) await L(".hub .back").click();
    assert.equal(await L(".paper").count(), 3);
    await shot("desk");
    await txt("导出");
    await filebtn("samples.zip", "导出 3 张 · ZIP");
    const files = await zip.loadAsync(fs.readFileSync(w + "samples.zip"));
    let dims = [];
    for (const file of Object.values(files.files)) {
      let buf = await file.async("nodebuffer");
      let a = await sharp(buf).metadata();
      dims.push([a.width, a.height]);
    }
    assert.deepEqual(dims, [
      [1080, 1440],
      [1080, 1080],
      [1500, 600],
    ]);
    console.log("zip", dims);
    let frame = await L(".paper").first().boundingBox();
    await p.mouse.move(
      frame.x + frame.width * 0.55,
      frame.y + frame.height * 0.54,
    );
    await p.mouse.down();
    await p.mouse.move(
      frame.x + frame.width * 0.55 + 31,
      frame.y + frame.height * 0.54 + 19,
      { steps: 5 },
    );
    await p.mouse.up();
    await rest(150);
    let moved = await L(".paper").first().boundingBox();
    assert(Math.abs(moved.x - frame.x - 31) < 1);
    await btn("撤销  ⌘ Z");
    await btn("放大");
    await rest(120);
    let scaled = await L(".paper").first().boundingBox();
    assert(scaled.width > 1.1 * frame.width);
    await btn("适应画布  0");
    await rest(160);
    console.log("drag and zoom OK");
    await click(0, 0.51, 0.168, true);
    await shot("edit");
    console.log("Inspector?", await L(".editText").count());
    if (!(await L(".editText").count())) await txt("编辑图层");
    assert.equal(await L(".editText").inputValue(), "春日粉芭乐");
    await L(".editText").fill("春日芭乐季");
    await rest(360);
    await btn("撤销  ⌘ Z");
    assert.equal(await L(".editText").inputValue(), "春日粉芭乐");
    await btn("重做  ⇧ ⌘ Z");
    assert.equal(await L(".editText").inputValue(), "春日芭乐季");
    await txt("设计助手");
    await set("标题改为春天见");
    await txt("图层");
    assert.equal(await L(".editText").inputValue(), "春天见");
    await p.reload();
    await rest(600);
    await click(0, 0.49, 0.17);
    await txt("图层");
    assert.equal(await L(".editText").inputValue(), "春天见");
    console.log("history, text and persistence ok");
    await btn("品牌素材");
    await shot("shelf");
    await txt("林里鸭");
    await rest();
    assert.equal(await L(".inspector .layer").count(), 9);
    await txt("设计助手");
    await txt("延展尺寸");
    await shot("extended");
    await txt("延展 3 张");
    await rest();
    assert.equal(await L(".paper").count(), 6);
    await shot("extended2");
    await btn("项目与文件");
    await txt("空白项目");
    await rest();
    assert.equal(await L(".paper").count(), 0);
    await L("header .topBtn").first().click();
    await L(".field input").fill("手打青柠茶");
    await L(".opt select").selectOption("tea");
    await L(".opt button").nth(1).click();
    await shot("launch");
    await L(".mfoot .primary").click();
    await shot("fresh");
    assert.equal(await L(".paper").count(), 3);
    await txt("导出");
    await txt("可编辑工程");
    await filebtn("example.linlee", "保存可编辑工程");
    await btn("项目与文件");
    await importFile(() => txt("导入工程"), w + "example.linlee");
    assert.match(await L(".project").textContent(), /导入/);
    console.log("shelf/new/export/import OK");
    await btn("项目与文件");
    await txt("空白项目");
    await set("给手打青柠茶做一套清新绿色的上新物料");
    assert.equal(await L(".paper").count(), 3);
    await btn("项目与文件");
    await txt("空白项目");
    await importFile(() => btn("导入主视觉  I"), "art/pink.webp");
    assert.equal(await L(".paper").count(), 1);
    await txt("延展尺寸");
    await txt("延展 3 张");
    await shot("import");
    assert.equal(await L(".paper").count(), 4);
    console.log("local brief & import OK");
    await btn("项目与文件");
    await txt("新建示例");
    await rest(380);
    await L(".status").click();
    await shot("API");
    await L(".mhead .icon").click();
    const manualBefore = await L(".paper canvas")
      .first()
      .evaluate((c) => c.toDataURL());
    await L(".suggest button").last().click();
    await rest(450);
    await L(".brush input").fill("14");
    const origRegion = await L('canvas[aria-label="重绘选区"]').boundingBox();
    const point = (x, y, n = 1) =>
      p.mouse.move(
        origRegion.x + x * origRegion.width,
        origRegion.y + y * origRegion.height,
        { steps: n },
      );
    await point(0.8, 0.6);
    await p.mouse.down();
    await point(0.866, 0.54, 8);
    await point(0.834, 0.585, 8);
    await point(0.85, 0.535, 7);
    await p.mouse.up();
    await rest(310);
    await L(".composer textarea").fill("仅将右边的青柠换成薄荷");
    await shot("manual");
    await filebtn("paint.zip", "导出重绘素材");
    const kit = await zip.loadAsync(fs.readFileSync(w + "paint.zip"));
    assert.equal(Object.keys(kit.files).length, 4);
    await importFile(() => txt("导入改图"), w + "mint.png");
    await rest(510);
    assert.equal(await L(".maskzone").count(), 0);
    const realResult = await L(".paper canvas")
      .first()
      .evaluate((c) => c.toDataURL());
    await txt("导出");
    await txt("可编辑工程");
    await filebtn("mint.linlee", "保存可编辑工程");
    assert.equal(
      JSON.parse(fs.readFileSync(w + "mint.linlee")).boards[0].layers.filter(
        (l) => l.role === "patch",
      ).length,
      1,
    );
    console.log("standalone mask kit, offline manual edit and project file OK");
    await btn("项目与文件");
    await txt("新建示例");
    await rest(480);
    const mint = fs.readFileSync(w + "mint.png").toString("base64");

    await p.addInitScript(
      ({ mint }) => {
        window.calls = [];
        window.webkit = {
          messageHandlers: {
            studio: {
              postMessage: async (p) => {
                window.calls.push(p);
                if (p.op === "status") return { connected: true };
                if (p.op === "plan")
                  return p.text.includes("新套餐")
                    ? {
                        action: "pack",
                        reply: "新系列",
                        headline: "清甜芭乐",
                        sub: "春日限定",
                        palette: "green",
                        formats: ["poster", "social", "banner"],
                        prompt: "product photo",
                      }
                    : { action: "chat", reply: "测试对话已返回。" };
                if (p.op === "image")
                  return { src: "data:image/png;base64," + mint };
                return {};
              },
            },
          },
        };
      },
      { mint },
    );
    await p.reload();
    await rest(600);
    const before = await L(".paper canvas")
      .first()
      .evaluate((c) => c.toDataURL());
    await L(".suggest button").last().click();
    await rest(300);
    await L(".brush input").fill("14");
    const region = L('canvas[aria-label="重绘选区"]');
    const r = await region.boundingBox();
    const pt = (x, y, n = 1) =>
      p.mouse.move(r.x + x * r.width, r.y + y * r.height, { steps: n });
    await pt(0.8, 0.6);
    await p.mouse.down();
    await pt(0.866, 0.54, 8);
    await pt(0.834, 0.585, 8);
    await pt(0.85, 0.535, 7);
    await p.mouse.up();
    await rest(310);
    await L(".composer textarea").fill("仅将右边的青柠换成薄荷");
    await shot("mask");
    await btn("发送");
    await rest(800);
    await shot("edited");
    const result = await p.evaluate(() => {
      let a = window.calls.find((c) => c.op === "image");
      return {
        mask: a?.mask,
        source: a?.image,
        after: document.querySelector(".paper canvas").toDataURL(),
        warning: document.querySelector(".error")?.innerText,
      };
    });
    console.log(result.warning || "Design QA");
    assert(result.mask && result.source);
    const raw = (src) =>
      sharp(Buffer.from(src.split(",")[1], "base64"))
        .ensureAlpha()
        .raw()
        .toBuffer();
    const [left, right, alpha] = await Promise.all(
      [before, result.after, result.mask].map(raw),
    );
    let inDiff = 0,
      outDiff = 0,
      out = 0,
      painted = 0;
    for (let i = 0; i < left.length; i += 4) {
      let changed =
        left[i] !== right[i] ||
        left[i + 1] !== right[i + 1] ||
        left[i + 2] !== right[i + 2];
      if (alpha[i + 3] === 255) {
        out++;
        if (changed) {
          outDiff++;
          if (outDiff < 9)
            console.log(
              "pixel",
              (i / 4) % 1080,
              Math.floor(i / 4320),
              left.slice(i, i + 3),
              right.slice(i, i + 3),
            );
        }
      } else {
        painted++;
        if (changed) inDiff++;
      }
    }
    console.log({ painted, out, inDiff, outDiff });
    assert(outDiff === 0 && inDiff > 1000 && out > 1200000);
    const manual = await raw(realResult),
      prior = await raw(manualBefore);
    const kitMask = await sharp(
      await kit.file("02-蒙版.png").async("nodebuffer"),
    )
      .ensureAlpha()
      .raw()
      .toBuffer();
    let delta = 0,
      maskDelta = 0,
      max = 0,
      outsideDelta = 0,
      sameEdit = 0,
      manualOutside = 0;
    for (let i = 0; i < manual.length; i += 4) {
      if (alpha[i + 3] !== kitMask[i + 3]) maskDelta++;
      for (let c = 0; c < 4; c++) {
        if (kitMask[i + 3] === 255 && manual[i + c] !== prior[i + c])
          manualOutside++;
        if (manual[i + c] - prior[i + c] !== right[i + c] - left[i + c])
          sameEdit++;
      }
      for (let c = 0; c < 4; c++)
        if (manual[i + c] !== right[i + c]) {
          delta++;
          if (alpha[i + 3] === 255) outsideDelta++;
          max = Math.max(max, Math.abs(manual[i + c] - right[i + c]));
        }
    }
    console.log("manual vs fixture", {
      delta,
      maskDelta,
      max,
      outsideDelta,
      manualOutside,
      sameEdit,
    });
    assert.equal(maskDelta, 0);
    // Compare each edit against its actual pre-edit pixels. Full document reloads
    // can rasterize even unedited vector text with different antialiasing.
    assert.equal(manualOutside, 0);
    assert.equal(sameEdit, 0);
    assert.equal(delta, outsideDelta);
    console.log("manual and fixture changed exactly the same channel values");
    fs.writeFileSync(
      w + "after.png",
      Buffer.from(result.after.split(",")[1], "base64"),
    );
    await L(".mode").click();
    await L("[data-mode=chat]").click();
    await set("点评一下");
    assert((await L(".reply").last().textContent()).includes("测试对话"));
    await L(".mode").click();
    await L("[data-mode=draw]").click();
    await set("只生成一张芭乐图片");
    assert.equal(await L(".paper").count(), 4);
    await L(".mode").click();
    await L("[data-mode=auto]").click();
    await set("做一个新套餐");
    await btn("确认生成");
    await rest(320);
    assert.equal(await L(".paper").count(), 7);
    console.log("fixture AI return paths OK");
    await p.setViewportSize({ width: 980, height: 670 });
    await rest(280);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await rest(300);
    await btn("收起侧栏");
    await rest();
    await btn("适应画布  0");
    await shot("phone");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
    await btn("展开设计助手");
    await rest();
    assert.equal(await L(".composer").isVisible(), true);
    assert.equal(errors.length, 0);
    console.log("Done");
  } catch (e) {
    if (p) await p.screenshot({ path: w + "fail.png" });
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.log(String(e.stack).slice(0, 1150));
  process.exit(1);
});
