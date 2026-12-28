// End-to-end test of the bundled Studio. Uses an isolated origin and a simulated native bridge.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
const dir = path.resolve("qa/run/v3");
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1472, height: 940 },
  });
  p.setDefaultTimeout(4200);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  const q = (s) => p.locator(s).first(),
    btn = (name) => p.getByRole("button", { name, exact: true }).first(),
    field = (s) => p.getByLabel(s, { exact: true }).first();
  const snap = async (n) => {
    await p.waitForTimeout(330);
    await p.screenshot({ path: dir + "/" + n + ".png" });
  };
  const close = () => p.keyboard.press("Escape");
  const go = (name) => q('[data-page="' + name + '"]').click();
  const saved = () =>
    p.waitForFunction(
      () => document.querySelector(".saveStatus")?.dataset.state === "1",
    );
  const last = () => p.evaluate(() => window.sent.at(-1)?.text);
  try {
    await p.addInitScript(() => {
      window.sent = [];
      window.webkit = {
        messageHandlers: {
          studio: {
            postMessage: async (v) => {
              if (v.op === "status") return { connected: true };
              if (v.op === "save") {
                window.download = v.data;
                return { saved: true };
              }
              if (v.op === "consult") {
                window.sent.push(v);
                return { text: "模拟评审" };
              }
              if (v.op === "direction") {
                window.sent.push(v);
                return {
                  concept: "白桃",
                  strategy: "突出杯身",
                  art: "清透",
                  headline: "新品",
                  sub: "白桃乌龙",
                  prompt: "白桃乌龙产品照",
                  rationale: "聚焦",
                  risk: "待核实",
                  ink: "#163823",
                };
              }
              throw Error("未计划的调用 " + v.op);
            },
          },
        },
      };
    });
    await p.goto(pathToFileURL(path.resolve("dist/index.html")).href);
    await q(".dirTile").waitFor();
    await snap("choices");
    await q(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await q(".training summary").click();
    await btn("选 A").click();
    assert.equal(await p.locator(".tasteRow").count(), 0);
    await snap("training");
    await btn("确认范围").click();
    const preference = await field("审美理由").inputValue();
    await btn("确认记住").click();
    await q(".tasteRow").waitFor();
    await btn("编辑记录").click();
    await field("审美理由").fill("偏爱柔和光");
    await btn("确认记住").click();
    await q(".priorTaste summary").click();
    await btn("恢复上一版").click();
    await p.waitForFunction(
      (t) => document.querySelector(".tasteRow strong")?.textContent === t,
      preference,
    );
    for (const [text, kind, channel] of [
      ["不使用蓝色塑料吸管", "林里禁忌"],
      ["蓝色塑料吸管", "我喜欢"],
      ["外卖专属检查", "我喜欢", "外卖商品图"],
    ]) {
      await btn("新增记录").click();
      await btn(kind).click();
      await field("审美理由").fill(text);
      if (channel)
        await q('input[placeholder*="留空不限，例如"]').fill(channel);
      await btn("确认记住").click();
      await q(".tasteEdit").waitFor({ state: "detached" });
    }
    await q(".conflict").first().waitFor({ state: "attached" });
    await q(".memoryPanel .crDetail").locator("summary").click();
    await snap("archive");
    await btn("返回").click();
    await go("brief");
    await field("产品名").fill("白桃乌龙茶");
    await field("主投渠道").fill("门店灯箱");
    await field("茶底").fill("乌龙");
    await field("杯型与容量").fill("500ml");
    await btn("确认产品资料").click();
    await p.getByText("已确认", { exact: true }).first().waitFor();
    await snap("recipe");
    await saved();
    await go("review");
    await btn("AI 评审所选稿").click();
    await p.getByText("模拟评审", { exact: true }).first().waitFor();
    assert(!(await last()).includes("蓝色塑料吸管"));
    await btn("独立盲评").click();
    await btn("AI 评审所选稿").click();
    await p.waitForFunction(() => window.sent.length === 2);
    const actual = await last();
    assert(
      actual.includes(preference) &&
        actual.includes("500ml") &&
        actual.includes("禁忌") &&
        !actual.includes("外卖专属检查") &&
        actual.split("蓝色塑料吸管").length === 2,
    );
    await q(".hbusy").waitFor({ state: "detached" });
    await go("director");
    await q(".wildcard").click();
    await q(".proceed").click();
    assert(await q('.crChoice:has-text("探索新方向") input').isChecked());
    await btn("制定方案").click();
    await field("最终提示词").waitFor();
    const payload = JSON.parse(await last());
    assert(!payload.品牌与审美.includes(preference));
    assert(payload.品牌与审美.includes("禁忌"));
    assert.deepEqual(payload.近期对话, []);
    assert(payload.项目资料.已确认产品.includes("500ml"));
    await close();
    await q(".reviewOpen").waitFor();
    await saved();
    await p.reload();
    await q(".navBoard").waitFor();
    await snap("workspace");
    await q(".navBoard").click();
    await q(".navLayers").waitFor();
    await snap("layers");
    const box = () => q(".paper").boundingBox();
    const before = await box();
    await btn("对比审稿").click();
    await q(".wipeBar").waitFor();
    const frame = await q(".proofFrame").boundingBox();
    await p.mouse.click(
      frame.x + frame.width * 0.3,
      frame.y + frame.height * 0.54,
    );
    assert(Math.abs(Number(await field("前后稿分界").inputValue()) - 30) < 1);
    await snap("compare");
    await btn("批注").click();
    await p.mouse.click(
      frame.x + frame.width * 0.65,
      frame.y + frame.height * 0.74,
    );
    await field("审稿批注").fill("只提亮这里的杯壁，保留字标");
    await btn("保存批注").click();
    await q(".proofNote").waitFor();
    await snap("comment");
    await close();
    await q(".proofFrame").waitFor({ state: "detached" });
    assert.deepEqual(await box(), before);
    await saved();
    await p.reload();
    await btn("对比审稿").click();
    await btn("带到创意总监改稿").click();
    assert.match(await field("总监需求").inputValue(), /65%.*74%.*杯壁/);
    await close();
    await btn("审美档案快捷入口").click();
    assert.equal(await p.locator(".tasteRow").count(), 4);
    await q(".receipts summary").click();
    await q(".receipt summary").click();
    await btn("这张没做到").click();
    await btn("已标记未做到 · 撤回").waitFor();
    await btn("返回").click();
    await btn("对比审稿").click();
    await btn("门店预览").click();
    await q(".storeView canvas").waitFor();
    await btn("夜晚").click();
    await btn("昼夜对照").click();
    await p.waitForFunction(
      () => document.querySelector('[aria-label="夜间对照"]')?.width === 1536,
    );
    await snap("store");
    await btn("导出图片").click();
    await p.waitForFunction(() => window.download?.length > 500);
    const info = await require("sharp")(
      Buffer.from(await p.evaluate(() => window.download), "base64"),
    ).metadata();
    assert.equal(
      info.height,
      2 * (await q(".storeView canvas").evaluate((c) => c.height)) + 8,
    );
    await q(".back").click();
    await q(".navBoard").click();
    await btn("避开").click();
    await btn("只改这一次").click();
    await field("审美理由").fill("这次试试硬闪");
    await btn("带到本次改稿").click();
    assert.match(await field("总监需求").inputValue(), /这次试试硬闪/);
    await q(".once").waitFor();
    await close();
    await btn("审美档案快捷入口").click();
    assert.equal(await p.locator(".tasteRow").count(), 4);
    await close();
    for (const width of [1440, 1120, 960, 930, 768, 390]) {
      await p.setViewportSize({ width, height: 720 });
      await p.waitForTimeout(160);
      const overflow = await p.evaluate(() => {
        let e = document.querySelector("header");
        return e.scrollWidth - e.clientWidth;
      });
      assert(overflow <= 1, "header overflow " + width + " " + overflow);
    }
    assert.deepEqual(errors, []);
    console.log(
      "OK · blind candidate, undo, local archive, scope, product, review, explore, plan, reload, layers, wipe, coordinate, revision, receipt, store export, one-off and 6 widths",
    );
  } catch (e) {
    await snap("failure");
    console.log("errors", errors.slice(0, 3));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 780));
  process.exitCode = 1;
});
