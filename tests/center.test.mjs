import test from "node:test";
import assert from "node:assert/strict";
import { project, photo, makeBoard, sizes } from "../src/scene.mjs";
import {
  brief,
  launch,
  formats,
  saveBrief,
  status,
  signature,
  revision,
  parseWorkshop,
  metrics,
  keywords,
  concept,
  directions,
} from "../src/workflow.mjs";
import { sheetHTML, receive, audit } from "../src/delivery.mjs";
import { config, callModel, setConfig, spent } from "../src/engine.mjs";
import { actionFor } from "../src/assistant.mjs";
import { loadProject } from "../src/io.mjs";
const doc = project(true),
  f = brief(doc),
  dirs = directions(f),
  kv = concept(f, dirs, [0, 3, 4]);
test("direction combination carries story & original product lock", () => {
  assert.equal(kv.concept.photography, dirs[0].tone);
  assert.equal(kv.concept.layout, dirs[3].tone);
  assert.equal(kv.concept.name, dirs[4].name);
  const product = kv.layers.find((t) => t.role === "product");
  assert.equal(product.locked, true);
  assert.equal(actionFor("给文字放大", kv, product).board, undefined);
  assert.equal(
    directions({ ...f, product: "手打青柠茶" }).some((d) =>
      d.name.includes("芭乐"),
    ),
    false,
  );
});
test("36 outputs use unique IDs and update only linked boards", () => {
  const list = launch(kv, f, formats);
  assert.equal(list.length, 36);
  assert.equal(list.filter((b) => b.channel === "九宫格").length, 9);
  assert.equal(new Set(list.map((b) => b.id)).size, 36);
  assert.equal(
    new Set(list.flatMap((b) => b.layers.map((l) => l.id))).size,
    list.flatMap((b) => b.layers).length,
  );
  const prev = {
    ...doc,
    boards: [...list, ...doc.boards],
    lab: {
      brief: f,
      decisions: {
        [list[0].id]: { state: "已定稿", sign: signature(list[0]) },
      },
    },
  };
  const next = revision(
    prev,
    saveBrief(prev, { ...f, price: "18", date: "2027-01-02" }),
  );
  assert.equal(
    next.boards.filter((b) => b.layers.some((l) => l.text?.includes("¥18")))
      .length,
    31,
  );
  assert.equal(next.boards.at(-1), doc.boards.at(-1));
  assert.equal(status(prev, list[0]), "已定稿");
  assert.match(status(next, next.boards[0]), /待复审/);
  assert.deepEqual(next.lab.archive[list[0].id][0].board, list[0]);
});
test("restore auto versions keeps snapshots independent of current edits", () => {
  let next = revision(doc, {
    ...doc,
    boards: doc.boards.map((b) => ({ ...b, bg: "#112233" })),
  });
  assert.equal(next.lab.archive[doc.boards[0].id].length, 1);
  let later = revision(next, {
    ...next,
    boards: next.boards.map((b) => ({ ...b, x: 900 })),
  });
  assert.equal(later.lab.archive[doc.boards[0].id].length, 1);
  assert.equal(
    later.lab.archive[doc.boards[0].id][0].board.bg,
    doc.boards[0].bg,
  );
});
test("offline review validates source batch and coordinates, no page markup from user strings", () => {
  const batches = { uid: { a: { id: "b", sign: "old" } } },
    packet = {
      who: "a",
      batch: "uid",
      answers: [
        { token: "a", text: "Hi", state: "建议通过", point: [0.4, 0.8] },
      ],
    };
  assert.equal(receive(packet, batches)[0].sign, "old");
  assert.throws(() => receive({ ...packet, batch: "wrong" }, batches));
  assert.throws(() =>
    receive(
      { ...packet, answers: [{ ...packet.answers[0], point: [-1, 2] }] },
      batches,
    ),
  );
  assert.equal(
    sheetHTML("uid", [{ label: "</script><b>hello</b>" }]).includes(
      "<b>hello</b>",
    ),
    false,
  );
  assert.equal(audit(kv, f, true).length, 7);
});
test("workshop retains budget and tasks only on matching projects", () => {
  const list = parseWorkshop({
    projects: [
      { id: "p", name: "春日" },
      { id: "q", name: "冬日" },
    ],
    nodes: [{ name: "杯套设计", projectId: "p" }],
    budgetLines: [
      { budget: 100, projectId: "q" },
      { budget: 20, projectId: "p" },
    ],
  });
  assert.equal(list[0].budget, 20);
  assert.equal(list[1].tasks.length, 0);
  assert.equal(list[0].tasks.length, 1);
});
test("metrics distinguish zero, missing, and genuine conversion", () => {
  const m = metrics({
    sales: "0",
    clicks: "0",
    impressions: "100",
    orders: 3,
    visits: 20,
    sold: 1,
    stock: 0,
  });
  assert.equal(m.封面点击率, "0.00%");
  assert.equal(m.外卖转化率, "15.00%");
  assert.equal(m.周边售罄率, "—");
  assert.equal(m.销量, "0");
  assert.equal(keywords("清爽 好喝 清爽")[0][1], 2);
});
test("request budget covers planner, critic and image calls without passing credentials to browser", async () => {
  const data = {};
  globalThis.localStorage = {
    getItem: (k) => data[k],
    setItem: (k, v) => (data[k] = v),
  };
  let calls = [];
  const channel = {
    postMessage: async (o) => {
      calls.push(o);
      return { text: "ok" };
    },
  };
  setConfig({ limit: 4, unit: 0.5, imageCost: 3, report: "gpt-6.2-sol" });
  for (const op of ["plan", "consult", "image"])
    await callModel(op, { text: "sample" }, channel);
  assert.equal(calls[1].model, "gpt-6.2-sol");
  assert.equal(calls[2].model, config().painter);
  assert.equal(spent(config().log), 4);
  await assert.rejects(callModel("image", {}, channel));
  assert.equal(calls.length, 3);
  assert(!JSON.stringify(config()).includes("sample"));
});
