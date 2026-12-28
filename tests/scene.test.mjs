import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  extend,
  sizes,
  readBrief,
  bounds,
  arrange,
  creative,
  photo,
} from "../src/scene.mjs";
import { actionFor } from "../src/assistant.mjs";
import { sizeFor, isKey, loadProject } from "../src/io.mjs";
test("the initial set has separate display sizes and output pixels", () => {
  let p = project(true);
  assert.deepEqual(
    p.boards.map((b) => [b.w, b.h]),
    [
      [1080, 1440],
      [1080, 1080],
      [1500, 600],
    ],
  );
  assert.equal(bounds(p.boards).h, 1440);
  assert.equal(p.boards[0].layers.filter((l) => l.kind === "text").length, 4);
  assert.notEqual(p.boards[1].vw, p.boards[1].w);
});
test("new product parsing and choices", () => {
  assert.equal(
    readBrief("给手打青柠茶做一套清新绿色的上新物料").product,
    "手打青柠茶",
  );
  assert.equal(readBrief("设计一套芭乐柠檬茶上新").product, "芭乐柠檬茶");
  assert.equal(readBrief("做一套茉莉青柠茶").product, "茉莉青柠茶");
  assert.equal(readBrief("用「橄榄柚子」做海报").product, "橄榄柚子");
  assert.equal(
    actionFor("给粉芭乐柠檬茶做一套春日上新视觉").newBoards.length,
    3,
  );
  assert.equal(actionFor("做手打柠檬茶的海报和小程序横幅").newBoards.length, 2);
});
test("local editing does not overwrite the source", () => {
  const b = project(true).boards[0];
  const n = actionFor("标题改为春天见", b).board;
  assert.equal(n.layers.find((l) => l.role === "title").text, "春天见");
  assert.equal(b.layers.find((l) => l.role === "title").text, "春日粉芭乐");
  assert.equal(
    actionFor("延展一张小红书封面和一张小程序横幅", n).newBoards.length,
    2,
  );
});
test("all output formats have unique layers, valid scales and consistent source", () => {
  const b = project(true).boards[0];
  for (const style of ["smart", "contain", "cover"]) {
    const all = arrange(sizes.map((s) => extend(b, s, style)));
    const keys = new Set(all.flatMap((a) => a.layers.map((l) => l.id)));
    assert.equal(
      keys.size,
      all.reduce((a, b) => a + b.layers.length, 0),
    );
    assert.equal(
      all.some((a) => b.layers.some((l) => keys.has(l.id))),
      false,
    );
    for (const a of all) {
      assert(a.vw > 0);
      assert(a.layers.some((l) => l.asset === "pink"));
      const [w, h] = sizeFor(a).split("x").map(Number);
      assert(
        w % 16 === 0 &&
          h % 16 === 0 &&
          w * h >= 655360 &&
          Math.max(w / h, h / w) <= 3,
      );
    }
  }
});
test("edits survive conversion to a new format", () => {
  const b = project(true).boards[0];
  b.layers.splice(1, 0, photo("patch1", { fit: "stretch", role: "patch" }));
  for (const s of sizes)
    assert(extend(b, s, "smart").layers.find((l) => l.asset === "patch1"));
});
test("project decoding fails safely on unsupported assets and invalid data", async () => {
  const p = project(true),
    read = () => loadProject({ text: async () => JSON.stringify(p) });
  assert.notEqual((await read()).id, p.id);
  p.assets.tmp = { name: "outside", src: "https://example.invalid/x.png" };
  await assert.rejects(read);
  delete p.assets.tmp;
  p.boards[0].layers[0].w = -200;
  await assert.rejects(read);
  assert(isKey("sk-" + "X".repeat(48)));
});
test("shop formats are valid with both product and photo presets", () => {
  for (const s of sizes)
    for (const scene of [false, true]) {
      const b = creative(s, { product: "林里上新", asset: "guava", scene });
      assert(b.layers.some((l) => l.role === "title"));
      assert(
        b.layers.every((l) => [l.x, l.y, l.w, l.h].every(Number.isFinite)),
      );
    }
});
