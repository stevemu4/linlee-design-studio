const { chromium } = require("playwright"),
  fs = require("fs"),
  sharp = require("sharp"),
  path = require("path");
const folder = "../qa2/";
fs.mkdirSync(folder, { recursive: true });
const base = require("url").pathToFileURL(path.resolve("dist/index.html")).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let p = await browser.newPage({
    viewport: { width: 1480, height: 940 },
    acceptDownloads: true,
  });
  let errors = [];
  p.setDefaultTimeout(3800);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("error", e.stack.slice(0, 600));
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 128));
  });
  async function shot(name) {
    await p.waitForTimeout(330);
    let fn = folder + name + ".png";
    await p.screenshot({ path: fn });
    await sharp(fn)
      .resize(960)
      .toFile(folder + name + "-sm.png");
    console.log(
      name,
      await p
        .locator(".hbody")
        .evaluate((el) => [
          el.clientWidth,
          el.scrollWidth,
          el.offsetHeight,
          el.querySelectorAll("canvas").length,
        ]),
    );
  }
  try {
    await p.goto(base);
    await p.locator(".hubOpen").waitFor();
    if (!(await p.locator(".hub").count())) await p.locator(".hubOpen").click();
    for (let t of [
      "director",
      "brief",
      "identity",
      "study",
      "photo",
      "duck",
      "pack",
      "collection",
      "store",
      "consumer",
      "review",
      "versions",
      "team",
      "results",
      "settings",
    ]) {
      await p.locator('[data-page="' + t + '"]').click();
      if (t === "pack") await p.waitForTimeout(1150);
      await shot(t);
      if (t === "duck") {
        await p.getByText("新春限定", { exact: true }).click();
        await shot("duck3");
      }
      if (t === "pack") {
        await p.getByLabel("实物模型").selectOption({ label: "纸袋" });
        await shot("bag");
      }
      if (t === "director") {
        await p.setViewportSize({ width: 950, height: 665 });
        await shot("small");
        await p.setViewportSize({ width: 1480, height: 940 });
      }
    }
    if (errors.length) throw Error("page errors " + errors.join(";"));
  } finally {
    await browser.close();
  }
})();
