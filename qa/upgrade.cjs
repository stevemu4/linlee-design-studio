const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("url");
const url = pathToFileURL(path.resolve("dist/index.html")).href;
const output = path.resolve("qa/run/upgrade");
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 930, height: 618 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const $ = (s) => p.locator(s).first(),
    btn = (name) => p.getByRole("button", { name, exact: true }).first(),
    field = (s) => p.getByLabel(s, { exact: true }).first(),
    sleep = (ms) => p.waitForTimeout(ms),
    snap = async (n) => {
      await sleep(250);
      await p.screenshot({ path: output + "/" + n + ".png" });
    };
  const calls = () => p.evaluate(() => window.sim);
  const bTile = p.locator(".dirTile").nth(1);
  const key = (s) => p.keyboard.press(s);
  const selected = async () =>
    assert.equal(await bTile.getAttribute("aria-pressed"), "true");
  const within = async (s) =>
    assert(
      await p.evaluate((s) => document.activeElement?.closest(s) != null, s),
      s + " lost focus",
    );
  async function loop(root, times) {
    for (let i = 0; i < times; i++) {
      await key(i % 2 ? "Tab" : "Shift+Tab");
      await within(root);
    }
  }
  const shotPixels = () =>
    p
      .locator(".paper canvas")
      .first()
      .evaluate((el) => el.toDataURL());
  p.setDefaultTimeout(7500);
  const samples = ["海边自然侧光，杯底保留浅浅的水影", "不使用蓝色塑料吸管"];
  try {
    await p.addInitScript((samples) => {
      window.sim = JSON.parse(sessionStorage.getItem("sim") || "[]");
      window.LINLEE_DESKTOP = true;
      window.webkit = {
        messageHandlers: {
          studio: {
            postMessage: async (v) => {
              if (v.op === "commands") {
                window.enabled = v.keys;
                return {};
              }
              if (v.op === "save") {
                window.saved = v.data;
                return { saved: true };
              }
              if (v.op === "status")
                return { connected: !sessionStorage.getItem("offline") };
              if (v.op === "cancel") return {};
              const payload = v.text || v.prompt || "";
              window.sim.push({
                op: v.op,
                images: v.images?.length ?? 0,
                image: !!v.image,
                observed: samples.map((n) => payload.includes(n)),
                briefB: payload.includes("海风里的芭乐"),
                textLength: payload.length,
              });
              sessionStorage.setItem("sim", JSON.stringify(window.sim));
              if (v.op === "consult")
                return {
                  text: JSON.stringify(
                    [
                      "日光切片",
                      "海风里的芭乐",
                      "春日撞色",
                      "好天气手记",
                      "一颗果的旅行",
                    ].map((name) => ({
                      name,
                      insight: "聚焦芭乐色泽和杯中茶汤",
                      claim: "果香和茶香都看得见",
                      pack: "保留清楚字标",
                      social: "茶饮静物图",
                      cost: "中等",
                    })),
                  ),
                };
              if (v.op === "direction")
                return {
                  concept: "果香正好",
                  strategy: "让顾客先看到清透茶汤与鲜切芭乐。",
                  art: "柔和背景和侧光，产品画面居中。",
                  rationale: "将视线集中到茶汤上。",
                  risk: "杯型和字标请与实际包装核对。",
                  headline: "果香正好",
                  sub: "林里手打芭乐柠檬茶",
                  ink: "#164b31",
                  prompt:
                    "芭乐柠檬茶广告，采用自然侧光，顶部留白，背景使用薄荷绿。",
                };
              if (v.op === "image") {
                if (window.hold)
                  await new Promise((r) => (window.finishImage = r));
                return { src: window.ART.pink };
              }
              if (v.op === "critique")
                return {
                  verdict: "keep",
                  summary: "仅做模拟复核。",
                  brand: "字标待核对",
                  product: "主角为芭乐饮品",
                  craft: "光影简洁",
                  store: "门店场景可读",
                  social: "标题可读",
                  novelty: "未提供历史图",
                  fix: "",
                };
              throw Error("模拟器未发出 " + v.op);
            },
          },
        },
      };
    }, samples);
    await p.goto(url);
    await $(".newBrief").waitFor();

    await loop(".hub", 6);
    await bTile.focus();
    await key("Space");
    await selected();
    await p.locator(".dirTile").nth(2).click();
    await bTile.focus();
    await key("Enter");
    await selected();
    const visible = async (s) =>
      assert(
        await $(s).evaluate(
          (e) =>
            e.getBoundingClientRect().bottom <= innerHeight &&
            e.getBoundingClientRect().top >= 0 &&
            e.getBoundingClientRect().right <= innerWidth,
        ),
        s + " below fold",
      );
    await snap("minimum");
    for (const s of [
      ".newBrief .proceed",
      ".dirTile:last-child",
      ".addCurrent",
    ])
      await visible(s);
    await $(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await within("dialog");
    for (const [i, t] of samples.entries()) {
      await btn("新增记录").click();
      if (i === 1) await btn("林里禁忌").click();
      await field("审美理由").fill(t);
      await btn("确认记住").click();
      await p.locator(".tasteRow").nth(i).waitFor();
    }
    await btn("返回").click();
    await selected();
    const five = async (n) => {
      await btn("AI 写五套提案").click();
      await p.waitForFunction(
        (n) => window.sim.filter((v) => v.op === "consult").length === n,
        n,
      );
      await $(".hbusy").waitFor({ state: "detached" });
      await p.getByText("B　海风里的芭乐", { exact: false }).first().waitFor();
    };
    const hits = async (values) =>
      assert.deepEqual((await calls()).at(-1).observed, values);
    await five(1);
    await hits([true, true]);
    await selected();
    await $(".scopeBtn").click();
    await $(".refPanel input").uncheck();
    await snap("preferences");
    await $(".scopeBtn").click();
    await five(2);
    await hits([true, false]);
    await $(".scopeBtn").click();
    await btn("恢复全部").click();
    await $(".scopeBtn").click();
    await $(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await btn("暂停使用").click();
    await p.waitForFunction(
      () => document.querySelector(".tasteRow.muted") != null,
    );
    await btn("返回").click();
    await five(3);
    await hits([true, false]);
    await $(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await btn("已暂停").click();
    await btn("恢复使用").click();
    await p.waitForFunction(() => !document.querySelector(".tasteRow.muted"));
    await btn("返回").click();
    await five(4);
    await hits([true, true]);
    console.log(
      "Five proposals include both samples, exclusion and pause verified",
    );
    await bTile.click();
    await snap("choices");
    await $(".proceed").click();
    await loop("dialog", 6);
    await field("总监需求").waitFor();
    assert((await field("总监需求").inputValue()).includes("海风里的芭乐"));
    assert.equal(await p.locator(".crMemory input:checked").count(), 2);
    const disclose = async (n) => {
      await visible(".crSum small");
      await visible(".mfoot .primary");
      assert((await $(".crSum").innerText()).includes("OpenAI"));
      assert((await $(".crSum").innerText()).includes(n + " 张图"));
    };
    await disclose(0);
    await $(".fromIdea input").check();
    await disclose(1);
    await field("主参考素材").selectOption("tea");
    await disclose(1);
    assert(!(await $(".fromIdea input").isChecked()));
    await snap("source");
    await btn("返回五案").click();
    await selected();
    const n = await p.locator(".paper").count();
    await $(".addCurrent").click();
    await p.waitForFunction(
      (n) => document.querySelectorAll(".paper").length === n + 1,
      n,
    );
    assert.equal((await calls()).length, 4);
    await $(".hubOpen").click();
    await selected();
    await $(".proceed").click();
    await disclose(0);
    await btn("制定方案").click();
    await field("最终提示词").waitFor();
    await hits([true, true]);
    assert.equal((await calls()).at(-1).images, 0);
    assert((await calls()).at(-1).briefB);
    const changes = {
      独立主标题: "一杯夏日",
      独立副标题: "轻轻一口",
      最终提示词: "只改变背景的光影，保留林里的产品造型。",
      字色: "#234567",
    };
    for (const [name, value] of Object.entries(changes))
      await field(name).fill(value);
    const resume = async () => {
      await $(".draftOpen").click();
      await btn("继续改稿").click();
      await field("最终提示词").waitFor();
      for (const [name, value] of Object.entries(changes))
        assert.equal(await field(name).inputValue(), value);
      assert.deepEqual(
        (await calls()).slice(4).map((x) => x.op),
        ["direction"],
      );
    };
    await key("Escape");
    await resume();
    await snap("resume");
    await p.mouse.click(4, 4);
    await resume();
    await $(".mhead button").click();
    await $(".draftOpen").waitFor();
    await p.waitForFunction(
      () => document.querySelector(".saveStatus")?.dataset.state === "1",
    );
    await p.evaluate(() => sessionStorage.setItem("offline", "1"));
    await p.reload();
    await resume();
    assert(await btn("生成并复核").isDisabled());
    await key("Escape");
    await $(".draftOpen").waitFor();
    await p.evaluate(() => sessionStorage.removeItem("offline"));
    await p.reload();
    await resume();
    console.log(
      "Esc, backdrop, close, reload restore four fields with one plan and no image",
    );
    await p.evaluate(() => (window.hold = true));
    await btn("生成并复核").click();
    await p.waitForFunction(() => window.finishImage != null);
    assert(!(await p.evaluate(() => window.enabled)).includes("duplicate"));
    assert(!(await p.evaluate(() => window.enabled)).includes("export"));
    await p.evaluate(() => {
      window.finishImage();
      window.hold = false;
    });
    await $(".crRecord").waitFor();
    assert.deepEqual(
      (await calls()).slice(4).map((x) => x.op),
      ["direction", "image", "critique"],
    );
    await hits([true, true]);
    await $(".crRecord").click();
    await $(".receipts summary").click();
    assert.equal(await p.getByText(/策划和复核均已发送/).count(), 2);
    await $(".receipt input").check();
    await p
      .getByText(/已核对 1\/2/)
      .first()
      .waitFor();
    await snap("receipts");
    await key("Escape");
    await $(".draftOpen").waitFor({ state: "detached" });
    await $(".hubOpen").click();
    await $(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await btn("编辑记录").click();
    await field("审美理由").fill("避免虚构食材");
    await btn("确认记住").click();
    await $(".tasteRow").waitFor();
    await $(".receipts summary").click();
    const saved = p.locator(".receipt").filter({ hasText: "总监策划" }).first();
    await saved.locator("summary").click();
    assert((await saved.innerText()).includes(samples[1]));
    assert(await saved.locator("input").first().isChecked());
    await btn("返回").click();
    await $(".proceed").click();
    await $(".fromIdea input").check();
    await btn("制定方案").click();
    await field("最终提示词").waitFor();
    assert.equal((await calls()).at(-1).images, 1);
    await hits([true, false]);
    await key("Escape");
    await $(".draftOpen").waitFor();
    await $(".hubOpen").click();
    await $(".newBrief")
      .getByRole("button", { name: "审美档案", exact: true })
      .click();
    await btn("暂停使用").click();
    await $(".tasteRow.muted").waitFor();
    await btn("返回").click();
    await $(".back").click();
    await $(".draftOpen").click();
    await btn("继续改稿").click();
    await p.getByText(/原参考已变更/).waitFor();
    await p.getByText(/参考了 1 条记忆/).waitFor();
    await btn("丢弃草稿").click();
    await btn("确认丢弃").click();
    await $("dialog").waitFor({ state: "detached" });
    await $(".export").click();
    await btn("可编辑工程").click();
    await btn("保存可编辑工程").click();
    await $("dialog").waitFor({ state: "detached" });
    await within(".export");
    const file = Buffer.from(
      await p.evaluate(() => window.saved),
      "base64",
    ).toString();
    assert(file.includes("一杯夏日"));
    for (const s of [...samples, "referenceId", "__studio22", "避免虚构食材"])
      assert(!file.includes(s), s);
    console.log(
      "Both records reached review. Snapshots independent after edits. Project export excludes private records.",
    );
    await p.setViewportSize({ width: 1416, height: 890 });
    await sleep(500);
    for (const board of (await p.locator(".paper").all()).slice(0, 3)) {
      await board.focus();
      await key("Space");
      assert.equal(await board.getAttribute("aria-pressed"), "true");
      await key("Enter");
      await $(".sizeEdit input:focus").waitFor();
      await within(".sizeEdit");
      await field("画板宽度").fill("1079");
      await key("Enter");
      assert((await board.getAttribute("aria-label")).includes("1079"));
    }
    await $(".zoom button").first().focus();
    await key("0");
    await sleep(250);
    const stage = async () => {
      const handle = $(".selected .box i:last-child"),
        box = await handle.boundingBox();
      assert(box.width >= 24 && box.height >= 24);
      const x = box.x + box.width / 2 + 9,
        y = box.y + box.height / 2;
      const before = await $(".selected .paper").boundingBox();
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + 18, y);
      await p.mouse.up();
      assert(
        (await $(".selected .paper").boundingBox()).width > before.width + 12,
      );
    };
    await stage();
    await btn("缩小").click();
    await stage();
    await snap("canvas");
    const exportBoard = async () => {
      await $(".export").click();
      await btn("导出 1 张").click();
      await $("dialog").waitFor({ state: "detached" });
      const data = Buffer.from(await p.evaluate(() => window.saved), "base64");
      assert.equal(data.toString("hex", 0, 8), "89504e470d0a1a0a");
      return require("sharp")(data).raw().toBuffer();
    };
    const before = await shotPixels(),
      png = await exportBoard();
    await p.emulateMedia({
      colorScheme: "dark",
      reducedMotion: "reduce",
      contrast: "more",
    });
    await snap("dark-contrast");
    assert.equal(before, await shotPixels());
    assert((await exportBoard()).equals(png));
    assert.equal(
      await $(".export").evaluate(
        (e) => getComputedStyle(e).transitionDuration,
      ),
      "0s",
    );
    await p.emulateMedia({ colorScheme: "dark", contrast: "no-preference" });
    await $(".hubOpen").click();
    await snap("dark");
    await $(".proceed").click();
    await snap("dark-setup");
    await key("Escape");
    await p.setViewportSize({ width: 390, height: 844 });
    await snap("compact");
    assert(
      await $(".hscroll").evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Keyboard, target area, theme, reduced motion and rendered pixels OK",
    );
  } catch (e) {
    await snap("failure");
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
