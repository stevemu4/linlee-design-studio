import { callModel } from "./engine.mjs";
import { layered } from "./layered.mjs";
import JSZip from "jszip";
import { status, brief } from "./workflow.mjs";
import { uid, project, baseAssets, clamp } from "./scene.mjs";
import { raster, makeCanvas, decode } from "./render.mjs";
export const bridge = globalThis.webkit?.messageHandlers?.studio;
export async function native(op, args = {}, task) {
  if (!bridge) throw Error("请打开 Mac 版 LINLEE Design Studio 连接模型。");
  if (["plan", "image", "consult", "direction", "critique"].includes(op))
    return callModel(
      op,
      Object.fromEntries(
        Object.entries(args).filter(([, v]) => v !== undefined),
      ),
      bridge,
      task,
    );
  return await bridge.postMessage({
    op,
    ...Object.fromEntries(
      Object.entries(args).filter(([, v]) => v !== undefined),
    ),
  });
}
export const isKey = (s) => /sk-[A-Za-z0-9_\-]{16,}/.test(s);
export const fileName = (s) =>
  String(s)
    .replace(/[\\\/:*?"<>|\n\r]/g, "-")
    .trim()
    .slice(0, 60) || "LINLEE";
export const read = (file) =>
  new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(Error("文件读取失败"));
    fr.readAsDataURL(file);
  });
export async function save(name, blob) {
  if (bridge) {
    const b64 = (await read(blob)).split(",")[1];
    const ret = await native("save", { name, data: b64 });
    return ret.saved;
  }
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  return true;
}
export async function exportFile(doc, boards, type, scale) {
  const name = fileName(doc.name);
  if (type === "project")
    return save(
      name + ".linlee",
      new Blob(
        [JSON.stringify(doc, (k, v) => (k === "referenceId" ? undefined : v))],
        { type: "application/json" },
      ),
    );
  let results = [],
    zip = boards.length > 1 ? new JSZip() : null;
  for (let [i, b] of boards.entries()) {
    const out = await raster(b, doc.assets, { max: 8192, scale });
    const label =
      String(i + 1).padStart(2, "0") +
      "-" +
      fileName(b.name) +
      "-" +
      out.width +
      "x" +
      out.height +
      "." +
      type;
    const blob = ["psd", "svg"].includes(type)
      ? await layered(b, doc.assets, out, type)
      : await new Promise((r) =>
          out.toBlob(r, type === "png" ? "image/png" : "image/jpeg", 0.96),
        );
    if (!blob) throw Error("导出失败，请尝试较小尺寸。");
    if (zip) zip.file(label, blob);
    else results.push([name + "-" + label, blob]);
    out.width = 1;
  }
  return zip
    ? save(name + ".zip", await zip.generateAsync({ type: "blob" }))
    : save(...results[0]);
}
export async function releaseZip(doc, boards) {
  if (!boards.length) throw Error("没有符合条件的物料。");
  const zip = new JSZip(),
    items = [];
  for (const [i, b] of boards.entries()) {
    const file =
      fileName(b.group || "设计稿") +
      "/" +
      String(i + 1).padStart(2, "0") +
      "-" +
      fileName(b.name) +
      ".png";
    const canvas = await raster(b, doc.assets, { max: 8192 });
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
    if (!blob) throw Error("渲染失败，请减少画板数量。");
    zip.file(file, blob);
    items.push({
      文件: file,
      尺寸: b.w + " × " + b.h,
      审核状态: status(doc, b),
      版本: (doc.lab?.archive?.[b.id]?.length || 0) + 1,
      补充文案: b.pending ? "待核对" : "",
      关联项目: doc.lab?.workshop?.code || "",
    });
    canvas.width = 1;
  }
  const f = brief(doc);
  const pack = {
    产品: f.product,
    活动范围: f.region,
    日期: f.date,
    价格: f.price,
    物料: items,
  };
  zip.file("物料清单.json", JSON.stringify(pack, null, 2));
  zip.file(
    "交付说明.txt",
    "LINLEE Design Studio  ·  " +
      f.product +
      "\n" +
      items
        .map((t) =>
          [t.文件, t.尺寸, t.审核状态, t.补充文案]
            .filter(Boolean)
            .join("     "),
        )
        .join("\n") +
      "\n\n请核实草稿、未确认字段和渠道尺寸。包装图片为设计参考，生产请另行核对刀模和工艺。",
  );
  return save(
    fileName(doc.name) + "-上市物料.zip",
    await zip.generateAsync({ type: "blob" }),
  );
}
export async function exportPaintKit(b, art, mask, brief) {
  const zip = new JSZip();
  for (const [name, canvas] of [
    ["01-画面.png", art],
    ["02-蒙版.png", mask],
  ]) {
    zip.file(name, await new Promise((r) => canvas.toBlob(r, "image/png")));
  }
  const selection = makeCanvas(art.width, art.height),
    g = selection.getContext("2d");
  g.fillStyle = "#09ed83";
  g.fillRect(0, 0, art.width, art.height);
  g.globalCompositeOperation = "destination-out";
  g.drawImage(mask, 0, 0);
  const guide = makeCanvas(art.width, art.height),
    p = guide.getContext("2d");
  p.drawImage(art, 0, 0);
  p.globalAlpha = 0.6;
  p.drawImage(selection, 0, 0);
  zip.file(
    "03-选区示意.png",
    await new Promise((r) => guide.toBlob(r, "image/png")),
  );
  zip.file(
    "改图要求.txt",
    [
      "请以 01-画面.png 为原图。只调整 03-选区示意.png 中覆盖为绿色的部分。02-蒙版.png 透明处是编辑区。",
      brief || "按需求调整选中区域。",
      "请保持原构图、位置和光照，返回同宽高比的整张成图。不要保留绿色标注，也不要加字。",
      "回到 LINLEE Design Studio，在同一画板和选区点击「导入改图」。",
    ].join("\n"),
  );
  return save(
    fileName(b.name) + "-重绘素材.zip",
    await zip.generateAsync({ type: "blob" }),
  );
}
const dbName = globalThis.LINLEE_DEMO
  ? "linleeStudioExample21"
  : "linleeStudioLocal2";
let connection;
function db() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("projects");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  return connection;
}
export async function request(mode, key, value) {
  const conn = await db();
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("projects", mode),
      store = tx.objectStore("projects");
    let r =
      mode === "readonly"
        ? store.get(key)
        : value === null
          ? store.delete(key)
          : store.put(value, key);
    tx.oncomplete = () => resolve(r.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
// Private records use separate keys. Only project objects reach exportFile.
export async function removeLocal(keys) {
  const conn = await db();
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("projects", "readwrite");
    const store = tx.objectStore("projects");
    for (const key of keys) store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export async function localGroup(prefix) {
  const conn = await db();
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("projects", "readonly");
    const result = tx
      .objectStore("projects")
      .getAll(IDBKeyRange.bound(prefix, prefix + "\uffff"));
    tx.oncomplete = () => resolve(result.result.sort((a, b) => b.at - a.at));
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export const getProject = (id) => request("readonly", id);
export const delProject = (id) => request("readwrite", id, null);
export async function persist(doc, list) {
  const next = [
    { id: doc.id, name: doc.name, at: Date.now(), count: doc.boards.length },
    ...list.filter((i) => i.id !== doc.id),
  ];
  await request("readwrite", doc.id, doc);
  await request("readwrite", "index", next);
  return next;
}
export async function boot() {
  try {
    let list = (await getProject("index")) || [];
    let doc = list[0] && (await getProject(list[0].id));
    return [doc || globalThis.LINLEE_DEMO || project(true), list];
  } catch {
    return [globalThis.LINLEE_DEMO || project(true), []];
  }
}
export async function loadProject(file) {
  if (file.size > 150000000) throw Error("工程文件过大。");
  const content = await file.text();
  if (isKey(content)) throw Error("工程文件含疑似密钥，请移除后再导入。");
  const d = JSON.parse(content);
  const fail = () => {
    throw Error("不是有效的 LINLEE 工程。");
  };
  const num = (n, a, b) =>
    typeof n === "number" && Number.isFinite(n) && n >= a && n <= b;
  const txt = (s) => typeof s === "string" && s.length <= 18000;
  if (
    !d ||
    d.version !== 1 ||
    !txt(d.name) ||
    !Array.isArray(d.boards) ||
    d.boards.length > 350 ||
    !d.assets ||
    !Array.isArray(d.messages)
  )
    fail();
  for (const a of Object.values(d.assets))
    if (
      !a ||
      !txt(a.name) ||
      typeof a.src !== "string" ||
      !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(a.src)
    )
      fail();
  const all = [...d.boards];
  if (d.lab) {
    const lab = d.lab;
    if (typeof lab !== "object" || Array.isArray(lab)) fail();
    for (const k of [
      "results",
      "comments",
      "pins",
      "formats",
      "extra",
      "tasks",
      "custom",
      "rivals",
      "mix",
      "dims",
    ]) {
      if (lab[k] != null && !Array.isArray(lab[k])) fail();
    }
    if (
      lab.mix &&
      (lab.mix.length !== 3 ||
        !lab.mix.every((v) => Number.isInteger(v) && v >= 0 && v < 5))
    )
      fail();
    if (
      lab.dims &&
      (lab.dims.length !== 5 || !lab.dims.every((v) => num(v, -1e5, 1e5)))
    )
      fail();
    if (
      lab.brief &&
      !Object.values(lab.brief).every((v) => txt(v) || typeof v === "number")
    )
      fail();
    if (
      lab.recipe != null &&
      (typeof lab.recipe !== "object" ||
        Array.isArray(lab.recipe) ||
        !txt(lab.recipe.product) ||
        Object.values(lab.recipe).some((v) => !txt(v) || v.length > 180))
    )
      fail();
    if (lab.workshop && !Array.isArray(lab.workshop.tasks)) fail();
    if (lab.index != null && !num(lab.index, 0, 4)) fail();
    if (lab.ref?.tint && !/^#[a-f0-9]{6}$/i.test(lab.ref.tint)) fail();
    for (const group of Object.values(lab.archive || {})) {
      if (!Array.isArray(group)) fail();
      for (const t of group) all.push(t?.board);
    }
    for (const t of lab.results || []) all.push(t?.board);
    for (const t of lab.comments || [])
      if (
        !t ||
        !txt(t.text) ||
        (t.point &&
          (!Array.isArray(t.point) ||
            t.point.length !== 2 ||
            !t.point.every((x) => num(x, 0, 1)))) ||
        (t.rect && (!Array.isArray(t.rect) || t.rect.length !== 4))
      )
        fail();
    for (const p of Object.values(lab.placements || {}))
      if (
        !Array.isArray(p?.rect) ||
        p.rect.length !== 4 ||
        !p.rect.every((n) => num(n, -2, 2))
      )
        fail();
  }
  for (const b of all) {
    if (
      !b ||
      !txt(b.id) ||
      !txt(b.name) ||
      !num(b.x, -1e8, 1e8) ||
      !num(b.y, -1e8, 1e8) ||
      !num(b.w, 1, 8192) ||
      !num(b.h, 1, 8192) ||
      !num(b.vw, 5, 5000) ||
      !Array.isArray(b.layers) ||
      b.layers.length > 120 ||
      !/^#[\da-f]{6}$/i.test(b.bg)
    )
      fail();
    for (let l of b.layers) {
      if (
        !txt(l.name) ||
        !txt(l.id) ||
        ![l.x, l.y, l.w, l.h, l.alpha].every((v) => num(v, -20, 20)) ||
        !num(l.rotation, -3600, 3600) ||
        !txt(l.kind)
      )
        fail();
      if (
        (l.kind === "text" && !txt(l.text)) ||
        (l.color && !/^#[\da-f]{6}$/i.test(l.color))
      )
        fail();
      if (
        l.kind === "photo" &&
        !(
          Object.hasOwn(baseAssets, l.asset) ||
          Object.hasOwn(globalThis.ART || {}, l.asset) ||
          Object.hasOwn(d.assets, l.asset)
        )
      )
        fail();
    }
  }
  for (const m of d.messages) {
    if (
      !txt(m.text) ||
      (m.colors &&
        (!Array.isArray(m.colors) ||
          m.colors.some((c) => !/^#[a-f0-9]{6}$/i.test(c)))) ||
      (m.refs && (!Array.isArray(m.refs) || m.refs.some((id) => !txt(id))))
    )
      fail();
    const r = m.record;
    if (!r) continue;
    delete r.referenceId;
    if (
      !["director", "auto", "draw", "ink"].includes(r.mode) ||
      !txt(r.prompt) ||
      !txt(r.size) ||
      !["low", "medium", "high"].includes(r.quality) ||
      !Number.isInteger(r.calls) ||
      (r.memoryCount != null && !Number.isInteger(r.memoryCount)) ||
      (r.boardId != null && !txt(r.boardId))
    )
      fail();
    if (r.mode === "director") {
      if (
        ![r.strategy, r.art, r.failure].every(txt) ||
        !Array.isArray(r.passes) ||
        r.passes.length < 1 ||
        r.passes.length > 2
      )
        fail();
      for (const v of r.passes) {
        if (!v || ![v.id, v.prompt, v.stage].every(txt)) fail();
        if (
          v.review &&
          (!["check", "keep", "revise"].includes(v.review.verdict) ||
            ![
              "brand",
              "product",
              "craft",
              "store",
              "social",
              "novelty",
              "summary",
              "fix",
            ].every((k) => txt(v.review[k])))
        )
          fail();
      }
    } else if (r.passes != null || r.failure != null) fail();
  }
  return { ...d, id: uid(), name: d.name + " · 导入" };
}
export function sizeFor(b) {
  const r = clamp(b.w / b.h, 0.34, 2.96);
  let w = Math.sqrt(1179648 * r),
    h = w / r;
  return Math.round(w / 16) * 16 + "x" + Math.round(h / 16) * 16;
}
export async function preview(src, limit = 768) {
  const i = await decode(src),
    k = Math.min(1, limit / Math.max(i.width, i.height));
  let c = makeCanvas(i.width * k, i.height * k);
  c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}
