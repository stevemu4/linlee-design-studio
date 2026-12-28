const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
fs.mkdirSync("../qa2/", { recursive: true });
const base = require("url").pathToFileURL(path.resolve("dist/index.html")).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let p = await browser.newPage({
    viewport: { width: 1360, height: 910 },
    acceptDownloads: true,
  });
  let errors = [];
  p.setDefaultTimeout(5200);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("error", e.stack.slice(0, 600));
  });
  try {
    await p.addInitScript(() => {
      window.calls = [];
      window.webkit = {
        messageHandlers: {
          studio: {
            postMessage: async (p) => {
              window.calls.push({
                op: p.op,
                model: p.model,
                images: p.images?.length,
                text: p.text,
              });
              if (p.op === "status") return { connected: true };
              if (p.op === "consult")
                return {
                  text: p.text.includes("五套")
                    ? JSON.stringify(
                        [1, 2, 3, 4, 5].map((i) => ({
                          name: "提案" + i,
                          claim: "示例",
                          social: "测试社媒",
                          pack: "测试包装",
                          insight: "测试洞察",
                          cost: "中",
                        })),
                      )
                    : "盲评响应测试成功",
                };
              if (p.op === "image") return { src: window.ART.studio };
              if (p.op === "feishu") return { cancelled: true };
              if (p.op === "save") return { saved: true };
              return {};
            },
          },
        },
      };
    });
    const L = (s) => p.locator(s),
      go = (n) => L('[data-page="' + n + '"]').click(),
      wait = (n = 240) => p.waitForTimeout(n),
      btn = (t) =>
        p.getByRole("button", { name: t, exact: true }).first().click(),
      ok = (t) => p.getByText(t, { exact: true }).first().waitFor();
    await p.goto(base);
    await wait(640);
    await go("identity");
    await L(".hub textarea").fill("喜欢清透的自然光");
    await btn("确认记住");
    await wait();
    await go("settings");
    await p.getByLabel("提案与评审").selectOption({ label: "gpt-6.2-sol" });
    await p.getByLabel("请求次数上限").fill("3");
    await go("director");
    await btn("AI 写五套提案");
    await ok("A　提案1");
    await go("review");
    await btn("AI 评审所选稿");
    await ok("盲评响应测试成功");
    await go("photo");
    await btn("生成背景");
    await wait(500);
    await btn("生成背景");
    await wait(200);
    assert((await L(".toast").innerText()).includes("上限"));
    await go("team");
    await btn("在 Mac 上确认通知");
    await wait();
    const calls = await p.evaluate(() => window.calls);
    let requests = calls.filter((i) => i.op === "consult");
    assert(requests[0].text.includes("清透的自然光"));
    assert(!requests[1].text.includes("清透的自然光"));
    assert.equal(requests[1].images, 3);
    assert.equal(requests[0].model, "gpt-6.2-sol");
    assert.equal(calls.filter((i) => i.op === "image").length, 1);
    assert(calls.some((t) => t.op === "feishu"));
    console.log(
      "mock model routes, preference isolation, 3 images, budget cap, notification cancel ok",
    );
    await btn("返回画布 3").catch(() => L(".back").click());
    await btn("项目与文件");
    await btn("新建粉芭乐全案示例 · 42 张");
    await wait(2000);
    assert.equal(await L(".paper").count(), 42);
    await p.screenshot({ path: "../qa2/showcase.png" });
    if (errors.length) throw Error(errors.join(" "));
    console.log("demo 42 boards ok");
  } finally {
    await browser.close();
  }
})();
