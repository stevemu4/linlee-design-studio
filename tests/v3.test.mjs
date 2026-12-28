import test from "node:test";
import assert from "node:assert/strict";
import {
  entry,
  shortlist,
  memoryText,
  requireReady,
  saveTaste,
  mergeTaste,
  scopeLabel,
} from "../src/taste.mjs";
import { profileFor, pairChange, checkExecution } from "../src/calibration.mjs";
import {
  config,
  callModel,
  setConfig,
  preferences,
  linkMemory,
  taskUsage,
} from "../src/engine.mjs";
import { recipeFor, inspectCopy } from "../src/product.mjs";
const like = (text, extra = {}) => entry({ kind: "喜欢", text, ...extra });
const only = like("大面积留白", { scope: "project", projectId: "A" });
const topic = like("粉芭乐专属粉色杯套", { scope: "keyword", topic: "粉芭乐" });
const rule = like("不使用蓝色塑料吸管", { kind: "禁忌" });
const old = { kind: "禁忌", text: "旧版规范禁止蓝色吸管", date: 100 };
const local = {
  tastes: [only, topic, like("已暂停", { paused: true })],
  notes: [old],
};
const task = (channel, product = "青柠") => ({ channel, product });
test("01 非盲评、研究和复盘只继承适用条目", () => {
  linkMemory(local);
  assert.equal(
    preferences("B", "青柠小红书", task("小红书")),
    memoryText([shortlist(local, "B", "青柠").picks[0]]),
  );
  assert(!preferences().includes("留白"));
  assert(preferences("A", "粉芭乐").includes("留白"));
});
function storage(data = {}) {
  const state = new Map([["ls2.engine", JSON.stringify(data)]]);
  globalThis.localStorage = {
    getItem: (k) => state.get(k),
    setItem: (k, v) => state.set(k, v),
  };
}
test("02 第 302 次拦截，明细轮转后保留任务记录、估价和失败次数", async () => {
  for (const cap of [{ count: 301 }, { limit: 301 }]) {
    storage({ log: [{ id: "old", taskId: "a", cost: 1, status: "未完成" }] });
    setConfig({ ...cap, unit: 1 });
    let sent = 0;
    const bridge = { postMessage: async () => ++sent };
    for (let i = 1; i <= 300; i++) await callModel("consult", {}, bridge);
    await assert.rejects(callModel("consult", {}, bridge), /预算|上限/);
    assert.equal(sent, 300);
    assert.equal(config().log.length, 300);
    assert.equal(config().totals.calls, 301);
    assert.equal(config().totals.cost, 301);
    assert.deepEqual(taskUsage("a"), { calls: 1, cost: 1 });
    setConfig({ log: [] });
    assert.equal(config().totals.calls, 0);
    assert.equal(taskUsage("a").calls, 1);
  }
});
test("03 旧规范、产品、渠道按明确范围筛选，备份不放宽范围", () => {
  const c = like("单杯居中", { channel: "外卖商品图" });
  const mem = { notes: [old], tastes: mergeTaste([], [c, topic]) };
  assert.equal(
    shortlist(mem, "B", "青柠色彩", task("门店灯箱")).picks.length,
    1,
  );
  assert.equal(
    shortlist(mem, "B", "粉芭乐色彩", task("外卖商品图", "粉芭乐")).picks
      .length,
    3,
  );
  assert.match(scopeLabel(c), /外卖/);
  assert.equal(shortlist(mem, "B", "青柠色彩").picks.length, 1);
});
test("04 当前画像只来自本轮实际选择，探索保留品牌规则", () => {
  const empty = profileFor([]);
  assert.deepEqual(profileFor(shortlist(local, "B", "青柠").picks), empty);
  const explore = shortlist(local, "A", "粉芭乐", { explore: true }).picks;
  assert.deepEqual(
    explore.map((t) => t.text),
    [old.text],
  );
  assert.deepEqual(profileFor(explore), empty);
  assert(profileFor(shortlist(local, "A", "青柠").picks).minimalism > 50);
});
test("05 品牌禁忌胜过偏好，项目覆盖通用偏好，互斥硬规则中止发送", () => {
  const pool = shortlist({ tastes: [like("蓝色塑料吸管"), rule] }, "A", "");
  assert.equal(pool.conflicts.length, 1);
  assert.deepEqual(
    pool.picks.map((x) => x.id),
    [rule.id],
  );
  const style = shortlist(
    {
      tastes: [
        like("大面积留白"),
        like("满屏丰富道具", { scope: "project", projectId: "A" }),
      ],
    },
    "A",
    "",
  );
  assert(!memoryText(style.picks).includes("留白"));
  assert.equal(style.picks.length, 1);
  assert.throws(
    () =>
      requireReady(
        shortlist(
          { tastes: [rule, like("必须使用蓝色塑料吸管", { kind: "规范" })] },
          "A",
          "",
        ),
      ),
    /冲突/,
  );
});
test("06 核对失败不改变偏好，重复操作幂等，明确改动能恢复上一版", () => {
  const item = { line: "自然侧光", checked: false, confidence: 0.72 };
  const missed = checkExecution(item, "miss");
  assert.equal(missed.confidence, 0.72);
  assert.deepEqual(checkExecution(missed, "miss"), missed);
  assert.equal(checkExecution(missed, "pass").checked, true);
  const next = saveTaste([only], { ...only, text: "满屏构图" });
  assert.equal(next[0].previous.text, only.text);
  assert.equal(mergeTaste([], next)[0].previous.text, only.text);
  assert.equal(saveTaste(next, next[0].previous)[0].text, only.text);
});
test("07 相同差异反选完全对称，只学习确认的维度，跳过无影响", () => {
  assert.equal(pairChange(90, 30), -pairChange(30, 90));
  assert(pairChange(90, 30) > 0);
  assert.equal(pairChange(30, 30), 0);
  const t = like("留白更宽", { axis: "minimalism", delta: pairChange(90, 30) });
  const score = profileFor([t]);
  assert(score.minimalism > 50);
  assert.equal(Object.keys(score).length, 1);
  assert.deepEqual(profileFor([{ ...t, paused: true }]), {});
});
test("08 白桃乌龙不套用样例，改产品失效，第一口不误报", () => {
  const bare = recipeFor({ product: "白桃乌龙茶" });
  assert.doesNotMatch(bare, /芭乐|绿茶|700/);
  const confirmed = {
    product: "白桃乌龙茶",
    recipe: { product: "白桃乌龙茶", base: "乌龙", cup: "500ml" },
  };
  assert.match(recipeFor(confirmed), /500ml/);
  assert.doesNotMatch(recipeFor({ ...confirmed, product: "青柠" }), /500ml/);
  const scan = (text) =>
    inspectCopy({ layers: [{ kind: "text", name: "标题", text }] });
  assert.equal(scan("春天第一口").length, 0);
  assert(scan("销量第一").length);
});
test("09 超量硬规则明确拦截，最终文本小于 3300 且最多 16 条", () => {
  const tastes = Array.from({ length: 18 }, (_, i) =>
    like("要求" + i + "请保持字标正常比例。".repeat(25), { kind: "规范" }),
  );
  const pool = shortlist({ tastes }, "A", "");
  assert(pool.picks.length <= 16);
  assert(memoryText(pool.picks).length <= 3300);
  assert.throws(() => requireReady(pool), /容量/);
  linkMemory({ tastes });
  assert.throws(() => preferences(), /容量/);
});
import { project } from "../src/scene.mjs";
import { projectContext, recent } from "../src/direction.mjs";
import { directions, brief, saveBrief } from "../src/workflow.mjs";
import { loadProject } from "../src/io.mjs";
test("改稿例外不会回流到下一轮上下文", () => {
  assert.deepEqual(
    recent({
      messages: [
        { text: "普通要求", user: true },
        { text: "临时用硬闪", once: true },
        { text: "已改", once: true },
      ],
    }),
    ["用户 普通要求"],
  );
});
test("修改产品名解除旧配方及不匹配的内置图片，旧版工程与新批注正常往返", async () => {
  const d = project(true);
  const f = brief(d);
  d.lab = {
    brief: f,
    recipe: { product: f.product, cup: "500ml" },
    comments: [{ text: "茶汤更透亮", point: [0.45, 0.31] }],
  };
  const imported = await loadProject(new Blob([JSON.stringify(d)]));
  assert.match(projectContext(imported).已确认产品, /500ml/);
  const changed = saveBrief(imported, { ...f, product: "白桃乌龙" });
  assert.equal(changed.lab.recipe, undefined);
  assert.equal(brief(changed).asset, "duck");
  assert(!JSON.stringify(projectContext(changed)).includes("500ml"));
  d.lab.comments[0].point = [1.05, 0.5];
  await assert.rejects(loadProject(new Blob([JSON.stringify(d)])));
});
test("盲选复选不重复计分，反选覆盖且可恢复，未校准时保留原方案", () => {
  const a = like("偏好留白", {
    axis: "minimalism",
    delta: 8,
    board: "calibration-minimalism",
  });
  const b = like("偏好满屏", {
    axis: "minimalism",
    delta: -8,
    board: "calibration-minimalism",
  });
  const rows = saveTaste(saveTaste([a], a), b);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].previous.text, a.text);
  const f = brief(project(true));
  const outcome = (p) =>
    directions(f, [], { index: 4, profile: profileFor(p) })[4].name;
  assert.equal(outcome([]), directions(f)[4].name);
  assert.notEqual(outcome(rows), outcome([a]));
  assert.equal(outcome([rows[0].previous]), outcome([a]));
});
test("异步请求按发出顺序预留成本，重置不会清除草稿的历史费用", async () => {
  storage();
  setConfig({ unit: 1, count: 1 });
  let finish;
  const mock = {
    postMessage: () => new Promise((resolve) => (finish = resolve)),
  };
  const wait = callModel("plan", {}, mock, {
    id: "case0",
    max: 2,
    cost: 0,
    calls: 0,
  });
  await assert.rejects(callModel("plan", {}, mock), /上限/);
  setConfig({ log: [] });
  finish({});
  await wait;
  assert.deepEqual(taskUsage("case0"), { calls: 1, cost: 1 });
  assert.equal(config().totals.calls, 0);
  assert.equal(config().log.length, 0);
});
test("硬规范不能因相同措辞、旧版导入或转义字符突破容量与冲突限制", () => {
  const hard = like("蓝色塑料吸管", { kind: "规范" });
  const ban = like(hard.text, { kind: "禁忌" });
  assert.throws(
    () => requireReady(shortlist({ tastes: saveTaste([hard], ban) }, "B", "")),
    /冲突/,
  );
  const tastes = Array.from({ length: 10 }, (_, i) =>
    like(String(i) + '"'.repeat(320), { kind: "规范" }),
  );
  const pool = shortlist({ tastes }, "A", "");
  assert.throws(() => requireReady(pool), /容量/);
  assert(JSON.stringify(memoryText(pool.picks)).length <= 3300);
  assert.throws(() => mergeTaste([], [{ ...only, scope: "invalid" }]));
});
test("仅确认过的配料和杯型参与审核，不从营销文案推断事实", () => {
  const f = {
    product: "白桃",
    recipe: { product: "白桃", cup: "500ml", omit: "香精、荔枝" },
  };
  const findings = inspectCopy(
    {
      layers: [
        { name: "卖点", kind: "text", text: "加荔枝，700 毫升" },
        { name: "隐藏", kind: "text", text: "销量第一", hidden: true },
      ],
    },
    f,
  );
  assert.deepEqual(
    findings.map((t) => t.matched),
    ["700ml", "荔枝"],
  );
});
