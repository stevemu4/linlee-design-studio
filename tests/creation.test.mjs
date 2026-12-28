import test from "node:test";
import assert from "node:assert/strict";
import {
  saveTaste,
  mergeTaste,
  shortlist,
  memoryText,
  trendList,
  entry,
} from "../src/taste.mjs";
import {
  config,
  newTask,
  setConfig,
  callModel,
  checkBudget,
} from "../src/engine.mjs";
import {
  planCounts,
  verifiedReview,
  verifiedPlan,
  reportLabels,
  contextFor,
  recent,
} from "../src/direction.mjs";
import { project } from "../src/scene.mjs";
import { loadProject } from "../src/io.mjs";

function storage() {
  const data = {};
  globalThis.localStorage = {
    getItem: (k) => data[k],
    setItem: (k, v) => (data[k] = v),
  };
}
const row = {
  kind: "喜欢",
  text: "自然侧光",
  facets: ["光影"],
  board: "a",
  source: "样图一",
};
test("explicit cross-project feedback is ranked and repeated clicks don't train twice", () => {
  let t = saveTaste([], row);
  t = saveTaste(t, row);
  assert.equal(t.length, 1);
  t = saveTaste(t, { ...row, board: "b" });
  t = saveTaste(t, { ...row, board: "c", text: "轻柔晚霞" });
  const picks = shortlist({ tastes: t }, "else", "上新").picks;
  assert.equal(picks[0].text, row.text);
  assert.equal(picks[0].votes, 2);
  assert.equal(trendList(t)[0][1], 2);
  t = saveTaste(t, { ...row, kind: "避免" });
  assert.equal(t.length, 2);
  assert.equal(t[0].kind, "避免");
  assert.doesNotMatch(
    memoryText(shortlist({ tastes: t }, "else", "上新").picks),
    /个人·喜欢.*自然侧光/,
  );
});
test("scoped, paused and deleted memories stay out of unrelated projects", () => {
  const tastes = [
    entry({ ...row, text: "局部限定", scope: "project", projectId: "abc" }),
    entry({ ...row, text: "白桃喜欢浅粉", scope: "keyword", topic: "白桃" }),
    entry({ ...row, text: "不要发送", paused: true }),
  ];
  assert.equal(shortlist({ tastes }, "else", "青柠").total, 0);
  assert.equal(shortlist({ tastes }, "abc", "白桃").total, 2);
  assert.equal(
    shortlist(
      { tastes },
      "else",
      contextFor({ lab: { brief: { product: "白桃柠檬茶" } } }, "上新"),
    ).total,
    1,
  );
  assert.equal(shortlist({ tastes: [] }, "abc", "白桃").total, 0);
  assert.throws(() => entry({ ...row, scope: "keyword", topic: " " }));
});
test("mandatory brand boundaries precede taste even with many old notes", () => {
  const notes = [
    ...Array.from({ length: 38 }, (_, i) => ({
      kind: "喜欢",
      text: "特点" + i,
    })),
    { kind: "禁忌", text: "不能更换杯型" },
  ];
  const { picks, total } = shortlist({ notes }, "else", "茶");
  assert.equal(total, 39);
  assert.equal(picks.length, 16);
  assert.equal(picks[0].kind, "禁忌");
  assert.ok(memoryText(picks).length <= 3300);
});
test("backup merge is idempotent and only permits local thumbnails", () => {
  const saved = mergeTaste(
    [],
    [{ ...row, thumb: "https://invalid.local/photo.jpg" }],
  );
  assert.equal(saved[0].thumb, "");
  assert.equal(mergeTaste(saved, saved).length, 1);
  assert.throws(() =>
    mergeTaste([], [{ ...row, text: "sk-" + "a".repeat(36) }]),
  );
  assert.throws(() => mergeTaste([], [{ kind: "规范", text: {} }]));
  assert.equal(mergeTaste(saved, undefined), saved);
});
test("director cap covers review, unsuccessful requests and optional retry", async () => {
  storage();
  const calls = [];
  const bridge = {
    postMessage: async (p) => {
      calls.push(p);
      if (p.op === "critique") throw Error("review failed");
      return {};
    },
  };
  setConfig({ unit: 0.1, imageCost: 1, report: "gpt-6.2-sol", taskLimit: 1.2 });
  const first = newTask("director");
  checkBudget(first, ...planCounts("director"));
  assert.throws(
    () =>
      checkBudget(
        newTask("director", 1.2, true),
        ...planCounts("director", true),
      ),
    /预算/,
  );
  await callModel("direction", { text: "brief" }, bridge, first);
  await callModel("image", { prompt: "untouched" }, bridge, first);
  await assert.rejects(callModel("critique", {}, bridge, first), /failed/);
  await assert.rejects(callModel("image", {}, bridge, first), /上限/);
  assert.deepEqual(
    calls.map((o) => o.model),
    [config().planner, config().painter, config().report],
  );
  assert.equal(calls.length, 3);
  assert.equal(config().log[0].status, "未完成");
  assert(!JSON.stringify(config()).includes("untouched"));
  setConfig({ limit: 1.25 });
  assert.throws(() => checkBudget(newTask("draw"), 0, 1), /预算/);
});
test("empty prices with caps block before sending, estimate-free tasks are still bounded", () => {
  storage();
  assert.throws(() => checkBudget(newTask("director", 0.5), 2, 1), /单价/);
  assert.equal(checkBudget(newTask("director", 0, true), 3, 2).known, false);
  assert.throws(() => checkBudget(newTask("director", 0, true), 4, 2));
  setConfig({ count: 2 });
  assert.throws(() => checkBudget(newTask("director"), 2, 1), /上限/);
});
test("incomplete or unsafe outputs are rejected, context excludes canned messages", () => {
  const checks = Object.fromEntries(
    Object.keys(reportLabels).map((k) => [k, "checked"]),
  );
  assert.throws(() =>
    verifiedReview({ ...checks, verdict: "revise", fix: "", summary: "x" }),
  );
  assert.equal(
    verifiedReview({ ...checks, verdict: "keep", fix: "", summary: "ok" })
      .brand,
    "checked",
  );
  assert.throws(() => verifiedPlan({ prompt: "no other data" }));
  assert.deepEqual(recent(project(true)), []);
});
test("2.0 projects can still be imported and malformed new records are rejected", async () => {
  const d = project(true);
  assert.equal(
    (await loadProject(new Blob([JSON.stringify(d)]))).boards.length,
    3,
  );
  d.messages.push({ text: "test", record: { mode: "director", passes: [] } });
  await assert.rejects(loadProject(new Blob([JSON.stringify(d)])));
});
