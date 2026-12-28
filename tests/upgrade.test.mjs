import test from "node:test";
import assert from "node:assert/strict";
import {
  entry,
  shortlist,
  memoryText,
  snapshot,
  reviewSnapshot,
  selectionSummary,
} from "../src/taste.mjs";
import { recommend } from "../src/workflow.mjs";
const like = entry({
  id: "mem-like",
  kind: "喜欢",
  text: "海边自然侧光，杯底保留浅浅的水影",
  source: "主视觉",
  facets: ["光影"],
  thumb: "data:image/png;base64,ABCD",
});
const rule = entry({
  id: "mem-rule",
  kind: "禁忌",
  text: "不使用蓝色塑料吸管",
});
const samples = [like, rule];
test("Proposal recommendation uses the active personal preference and respects a one-off exclusion", () => {
  const { picks } = shortlist({ tastes: samples }, "test", "上新");
  assert.equal(selectionSummary(picks), "林里要求 1 · 个人偏好 1");
  assert.equal(recommend({ goal: "新品上市" }, picks), 3);
  const selected = picks.filter((t) => t.id !== like.id);
  assert.equal(recommend({ goal: "新品上市" }, selected), 0);
  assert.equal(memoryText(selected), "林里·禁忌　不使用蓝色塑料吸管");
  assert.equal(picks.length, 2);
});
test("Original wording, source, check marks and later review are independent", () => {
  const { picks } = shortlist({ tastes: samples }, "test", "上新");
  const items = snapshot(picks);
  items[0].checked = true;
  assert.equal(items[1].source, "主视觉");
  assert(!JSON.stringify(items).includes("base64"));
  const reviewed = reviewSnapshot(items, picks.slice(1));
  assert.equal(reviewed[0].checked, true);
  assert.deepEqual(
    reviewed.map((t) => t.inReview),
    [false, true],
  );
  picks[1].text = "改变现有的个人偏好";
  assert(items[1].line.includes(like.text));
  assert(!items[1].line.includes("改变"));
  assert(!("inReview" in items[0]));
});
test("Legacy notes retain scope and source and cannot restore a disabled rule", () => {
  const notes = [
    {
      date: 12,
      scope: "keyword",
      topic: "白桃",
      source: "白桃提案",
      text: "浅红",
      kind: "规范",
    },
    {
      date: 12,
      scope: "project",
      projectName: "春天",
      projectId: "abc",
      kind: "喜欢",
      text: "果片",
    },
    { date: 13, paused: true, text: "不要附上", kind: "禁忌" },
  ];
  const visible = shortlist({ notes }, "abc", "白桃上市").picks;
  assert.equal(new Set(visible.map((t) => t.id)).size, 2);
  assert.equal(shortlist({ notes }, "other", "青柠").total, 0);
  assert.equal(snapshot(visible)[0].scope, "含「白桃」");
  assert.equal(snapshot(visible)[0].source, "白桃提案");
  assert.equal(snapshot(visible)[1].scope, "仅 春天");
});
test("Reference budget preserves complete entries and prioritizes prohibitions", () => {
  const tastes = Array.from({ length: 20 }, (_, i) =>
    entry({ kind: "喜欢", text: "自然光".repeat(116) + i }),
  ).concat(rule);
  const { picks, total } = shortlist({ tastes }, "test", "新品");
  assert.equal(total, 21);
  assert(picks.length < 16);
  assert.equal(picks[0].id, rule.id);
  const text = memoryText(picks);
  assert(text.length <= 3300);
  assert(picks.every((t) => text.includes(t.text)));
  assert.equal(
    snapshot(picks)
      .map((t) => t.line)
      .join("\n"),
    text,
  );
});
