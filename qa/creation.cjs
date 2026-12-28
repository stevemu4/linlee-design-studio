const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url"),
  assert = require("node:assert/strict");
const target = path.resolve("dist/index.html"),
  out = path.resolve("../qa21");
fs.mkdirSync(out, { recursive: true });
const former = process.env.LINLEE_QA_SAMPLES;
const samples = ["原图", "重绘"]
  .map((k) => former && path.join(former, "青柠茶-" + k + ".png"))
  .map((p) =>
    p && fs.existsSync(p)
      ? "data:image/png;base64," + fs.readFileSync(p).toString("base64")
      : null,
  );

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({
    viewport: { width: 1416, height: 890 },
    acceptDownloads: true,
  });
  const errors = [];
  p.setDefaultTimeout(11000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const $ = (s) => p.locator(s),
    btn = (name, r = p) =>
      r.getByRole("button", { name, exact: true }).first().click(),
    field = (s) => p.getByLabel(s, { exact: true }).first(),
    shot = async (n) => {
      await p.waitForTimeout(150);
      await p.screenshot({ path: path.join(out, n + ".png") });
    },
    mode = async (n) => {
      await $(".mode").click();
      await $('[data-mode="' + n + '"]').click();
    },
    send = async (s) => {
      await field("设计需求").fill(s);
      await btn("发送");
    },
    calls = () => p.evaluate(() => window.received),
    confirm = async () => {
      await btn("生成并复核");
      await $(".modal").waitFor({ state: "detached" });
    },
    waitRecord = async (count) => {
      await $(".crRecord")
        .nth(count - 1)
        .waitFor();
      await p.waitForTimeout(260);
    },
    size = async (width, height) => p.setViewportSize({ width, height }),
    noOverflow = async () =>
      assert.equal(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              ".modal,.mbody,.cr,.crGrid,.crStack,.crRow,.modePop,.settingsPop",
            ),
          ].every(
            (el) =>
              el.scrollWidth - el.clientWidth < 3 &&
              el.getBoundingClientRect().right <= innerWidth + 1,
          ),
        ),
        true,
      );
  try {
    await p.addInitScript((samples) => {
      window.received = [];
      window.testMode = "improve";
      const image = (i) => samples[i] || window.ART[i ? "cheers" : "pink"];
      window.webkit = {
        messageHandlers: {
          studio: {
            postMessage: async (v) => {
              if (v.op === "status") return { connected: true };
              if (v.op === "cancel") {
                window.halt?.();
                return {};
              }
              if (v.op === "save") {
                window.saved = v;
                return { saved: true };
              }
              window.received.push({
                op: v.op,
                text: v.text,
                model: v.model,
                prompt: v.prompt,
                imgs: v.images?.length,
                hasSource: !!v.image,
                smart: v.smart,
                quality: v.quality,
              });
              if (v.op === "plan")
                return {
                  action: "draw",
                  prompt: "智能提案，自然的午后侧光",
                  reply: "整理成一张产品图。",
                  headline: "清凉一夏",
                };
              if (v.op === "direction")
                return {
                  concept: "一拳打出清凉夏",
                  strategy:
                    "让顾客先看到清透茶汤与鲜切青柠，信息流里一眼认出这杯林里。",
                  art: "柔和薄荷绿背景，淡黄色桌面，日光从左上方洒入。透明杯在画面中心，左下角青柠与冰块彼此呼应。",
                  rationale:
                    "沿用你喜欢的自然侧光，有意压低背景饱和度，把对比留给杯身。",
                  risk: "杯型和字标请与实际包装核对。",
                  headline: "一拳打出清凉夏",
                  sub: "林里手打青柠茶",
                  ink: "#164b31",
                  prompt:
                    "夏日手打青柠茶静物广告，方形画面。茶汤清亮，杯身凝结细密水珠，深绿色 LINLEE 字标清晰可辨。保持实拍杯型，左下放一颗青柠，右侧两块透亮的冰块。薄荷绿背景衔接奶黄色桌面，自然侧光下有柔和的斜影。顶部留白，不叠加海报标题。",
                };
              if (v.op === "image")
                return { src: image(v.prompt.includes("修正要求") ? 1 : 0) };
              if (v.op === "critique") {
                if (window.testMode === "fail") throw Error("复核超时");
                if (window.testMode === "stop")
                  return await new Promise((ok, no) => {
                    window.halt = () => no(Error("已停止"));
                  });
                const second =
                  JSON.parse(v.text).阶段 === "精修" ||
                  window.testMode === "keep";
                return {
                  summary: second
                    ? "茶汤和果肉层次清楚，建议保留现有构图。"
                    : "饮品清楚，可用切开的青柠突出新鲜果肉。",
                  verdict: second ? "keep" : "revise",
                  fix: second
                    ? ""
                    : "只把画面左下角的青柠改成切开的半颗，保留原来的光线。",
                  brand: "字标清楚，杯型仍需和实物核对。",
                  product: second
                    ? "青柠切面可见，茶汤有透光感。"
                    : "整颗青柠颜色偏深。",
                  craft: "保留自然侧光，杯壁高光没有盖住字标。",
                  store: "灯箱远看主体居中，有足够标题空间。",
                  social: "缩略图中能辨认茶杯与青柠。",
                  novelty: "沿用样图的侧光，改用更简单的道具。",
                };
              }
              throw Error("Unexpected bridge call " + v.op);
            },
          },
        },
      };
    }, samples);
    await p.goto(pathToFileURL(target).href);
    await $(".newBrief").waitFor();
    assert.equal(await p.title(), "LINLEE Design Studio · 林里设计工作台");
    assert.equal(
      await $(".hlogo").getAttribute("aria-label"),
      "LINLEE Design Studio",
    );
    assert.equal(await $(".brand span").textContent(), "Design Studio");
    await shot("home");
    await $(".newBrief .proceed").click();
    assert((await field("总监需求").inputValue()).includes("参考方向"));
    await btn("返回五案");
    await $(".hub .back").click();
    await $(".mode").click();
    await shot("modes");
    await $('[data-mode="draw"]').click();
    await send("只画一张青柠茶");
    await waitRecord(1);
    let list = await calls();
    assert.equal(list.length, 1);
    assert.equal(list[0].prompt, "只画一张青柠茶");
    await btn("喜欢这张");
    await btn("自然侧光");
    await btn("光影");
    await shot("feedback");
    await btn("确认记住");
    await $(".tasteRow").waitFor();
    await btn("记下当前画板");
    await btn("林里禁忌");
    await btn("虚构配料");
    await btn("确认记住");
    await $(".tasteRow").nth(1).waitFor();
    await shot("taste");
    await btn("返回");
    await btn("项目与文件");
    await btn("空白项目");
    await p.waitForTimeout(500);
    await p.reload();
    await $(".mode").waitFor();
    await mode("auto");
    await send("再来一张");
    assert.equal(
      await field("最终提示词").inputValue(),
      "智能提案，自然的午后侧光",
    );
    await field("最终提示词").fill("按我的版本，简洁青柠茶");
    await btn("确认生成");
    await waitRecord(1);
    list = await calls();
    assert.equal(list[0].op, "plan");
    assert.equal(list[0].smart, true);
    assert(
      list[0].text.includes("自然侧光") && list[0].text.includes("虚构配料"),
    );
    assert.equal(list[1].prompt, "按我的版本，简洁青柠茶");
    console.log(
      "quick raw input, feedback, cross-project restore, smart plan and exact prompt override OK",
    );
    await mode("director");
    await send("为林里手打青柠茶做一张清爽自然的上新海报");
    await field("本次上限（元）").fill("1");
    assert(await p.getByRole("button", { name: "制定方案" }).isDisabled());
    await field("本次上限（元）").fill("");
    await btn("设置单价与本机总预算");
    await field("文字单次预估（元）").fill("0.3");
    await field("图像单次预估（元）").fill("1.2");
    await $(".back").click();
    await field("总监需求").waitFor();
    await field("本次上限（元）").fill("2");
    assert(await p.getByRole("button", { name: "制定方案" }).isEnabled());
    await btn("附上样图");
    await field("主参考素材").selectOption("tea");
    assert.equal(await field("主参考素材").inputValue(), "tea");
    await p
      .getByText("按复核建议自动精修一次", { exact: false })
      .last()
      .click();
    assert(await p.getByRole("button", { name: "制定方案" }).isDisabled());
    await field("本次上限（元）").fill("3.3");
    assert(await p.getByRole("button", { name: "制定方案" }).isEnabled());
    await noOverflow();
    await shot("brief");
    await size(980, 670);
    await noOverflow();
    await shot("small");
    await size(390, 844);
    await noOverflow();
    await shot("mobile");
    await size(1416, 890);
    await btn("制定方案");
    await field("最终提示词").waitFor();
    assert.equal((await calls()).length, 3);
    await noOverflow();
    await shot("proof");
    const finalText =
      (await field("最终提示词").inputValue()) + "  保持最清晰。";
    await field("最终提示词").fill(finalText);
    await field("独立副标题").fill("林里手打青柠茶");
    await confirm();
    await waitRecord(2);
    list = await calls();
    assert.deepEqual(
      list.slice(2).map((i) => i.op),
      ["direction", "image", "critique", "image", "critique"],
    );
    assert.equal(list[2].imgs, 2);
    assert.equal(list[4].imgs, 4);
    assert(list[3].hasSource);
    assert.equal(list[3].prompt, finalText);
    assert(list[5].prompt.includes("半颗") && list[5].hasSource);
    assert.equal(await $(".paper").count(), 3);
    await shot("canvas");
    await $(".crRecord").last().click();
    assert.equal(await $(".crReview").count(), 6);
    await noOverflow();
    await shot("review");
    await btn("首稿");
    await shot("first");
    assert((await $(".crFix").innerText()).includes("半颗"));
    await btn("关闭");
    await btn("导出");
    await btn("可编辑工程");
    await btn("保存可编辑工程");
    await p.waitForFunction(() => window.saved?.data);
    const raw = Buffer.from(
      await p.evaluate(() => window.saved.data),
      "base64",
    );
    const d = JSON.parse(raw);
    assert.equal(d.boards[2].layers.filter((l) => l.kind === "text").length, 2);
    assert.equal(
      d.boards[2].layers.find((l) => l.kind === "logo").role,
      "logo",
    );
    assert.equal(d.messages.at(-1).record.passes.length, 2);
    assert(!raw.toString().includes('"tastes"'));
    assert(!raw.toString().includes('"thumb"'));
    const { loadProject } = await import("../src/io.mjs");
    assert.equal((await loadProject(new Blob([raw]))).boards.length, 3);
    if (samples.every(Boolean)) {
      d.id = "linlee-demo-21";
      d.name = "青柠茶 · 总监流程演示";
      d.boards = d.boards.slice(1).map((b, i) => ({ ...b, x: i * 1512, y: 0 }));
      d.assets = Object.fromEntries(
        Object.entries(d.assets).filter(([id]) =>
          d.boards.some((b) => b.layers.some((l) => l.asset === id)),
        ),
      );
      d.messages = d.messages.slice(-2).map((m) => ({ ...m, example: true }));
      d.messages[1].text =
        "演示案例。底图沿用之前实测的青柠茶，策划、复核及请求次数均为模拟。点击下方创作记录切换首稿与精修稿，查看指令和复核意见。";
      d.messages[1].record.memoryCount = 0;
      d.messages[1].record.demo = true;
      const sample = JSON.stringify(d);
      assert.equal((await loadProject(new Blob([sample]))).boards.length, 2);
      fs.writeFileSync(path.join(out, "青柠茶-总监流程演示.linlee"), sample);
    }
    console.log(
      "director routing, exact prompts, style reference opt-in, 6 checks, one revision, layers, project round-trip OK",
    );
    await btn("项目与文件");
    await btn("空白项目");
    for (const [index, scenario] of [
      "keep",
      "fail",
      "stop",
      "cancel",
    ].entries()) {
      await p.evaluate((s) => {
        window.testMode = s;
        window.received = [];
      }, scenario);
      await send("广告图 " + scenario);
      if (scenario === "keep")
        await p
          .getByText("按复核建议自动精修一次", { exact: false })
          .last()
          .click();
      if (scenario === "cancel") await $(".crMemory input").first().uncheck();
      await btn("制定方案");
      if (scenario === "cancel") {
        await field("最终提示词").waitFor();
        assert(!(await calls())[0].text.includes("虚构配料"));
        await btn("稍后继续");
        await $(".thinking").waitFor({ state: "detached" });
        assert.equal((await calls()).length, 1);
        break;
      }
      await confirm();
      if (scenario === "stop") {
        await p.waitForFunction(() => window.halt != null);
        await btn("停止生成");
      }
      await waitRecord(index + 1);
      assert.equal((await calls()).length, 3);
      assert.equal(await $(".paper").count(), index + 1);
      if (scenario !== "keep")
        assert((await $(".crRecord").last().innerText()).includes("部分完成"));
    }
    await btn("审美档案 · 2");
    await btn("暂停使用");
    await field("恢复使用").waitFor();
    await btn("删除记录");
    await btn("确认移除");
    await p.waitForFunction(
      () => document.querySelectorAll(".tasteRow").length === 1,
    );
    await btn("返回");
    const previous = former && path.join(former, "青柠茶-实测.linlee");
    if (previous && fs.existsSync(previous)) {
      await btn("项目与文件");
      const choose = p.waitForEvent("filechooser");
      await btn("导入工程");
      await (await choose).setFiles(previous);
      await p.waitForFunction(() =>
        document.querySelector(".project")?.textContent.includes("API 实测"),
      );
      assert.equal(await $(".paper").count(), 1);
      console.log("2.0 API sample imported with original board");
    }
    assert.equal(errors.length, 0);
    console.log(
      "keep skips retry, API failure + cancellation keep artwork, proof cancellation avoids image call, pause and delete OK",
    );
  } catch (e) {
    await shot("failed").catch(() => {});
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
