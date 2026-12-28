import { photo, newLayer, title } from "./scene.mjs";
const rect = (label, x, y, w, h, color) =>
  newLayer("rect", label, x, y, w, h, { color });
const disc = (label, x, y, w, h, color) =>
  newLayer("disc", label, x, y, w, h, { color });
const mark = (x, y, w, ink) =>
  newLayer("logo", "品牌字标", x, y, w, 0.044, {
    role: "logo",
    color: ink,
    locked: true,
  });
const unit = (text, x, y, w, h, font, color, role, extra = {}) =>
  title(text, x, y, w, h, font, color, role, extra);
const money = (f, x, y, w, h, ink) =>
  unit(f.price ? "¥" + f.price : "", x, y, w, h, "heavy", ink, "tag", {
    field: "amount",
    hidden: !f.price,
  });
const cut = (asset, x, y, w, h, r = 0) =>
  photo(asset, {
    x,
    y,
    w,
    h,
    role: "product",
    fit: "contain",
    rotation: r,
    locked: true,
    name: "产品 · 原图",
  });
const scene = (asset, x, y, w, h) => photo(asset, { x, y, w, h, role: "base" });
export function channelLayout(b, f, source) {
  const name = b.channel,
    ink = b.layers.find((a) => a.role === "title")?.color || "#145133",
    accent = source.accent || "#a6cb5b";
  const original = source.layers.find((a) => a.role === "product" && !a.hidden),
    base = source.layers.find((l) => l.role === "base" && !l.hidden);
  const product = original?.asset || f.asset;
  const hero = (x, y, w, h) =>
    original || !base
      ? cut(product, x, y, w, h)
      : scene(base.asset, x, y, w, h);
  const identity = b.layers.find((a) => a.role === "title"),
    line = b.layers.find((a) => a.role === "sub");
  const detail = (x, y, w, h) => ({
    ...line,
    x,
    y,
    w,
    h,
    spacing: 1,
    rotation: 0,
  });
  const heading = (x, y, w, h) => ({ ...identity, x, y, w, h, rotation: 0 });
  const productName = (x, y, w, h) =>
    unit(f.product, x, y, w, h, "heavy", ink, "title", { field: "product" });
  const timing = (x, y, w, h) =>
    unit(
      [f.date, f.region].filter(Boolean).join("  ·  "),
      x,
      y,
      w,
      h,
      "soft",
      ink,
      "sub",
      { field: "timing", hidden: !f.date && !f.region },
    );
  if (name === "电子菜单") {
    b.layers = [
      rect("产品色块", 0.257, 0.5, 0.514, 1, "#fffae9"),
      disc("衬色", 0.254, 0.533, 0.438, 0.779, b.bg),
      hero(0.26, 0.497, 0.48, 0.88),
      mark(0.642, 0.135, 0.16, ink),
      unit("NEW   /   LINLEE", 0.886, 0.142, 0.126, 0.041, "heavy", ink, "en"),
      productName(0.751, 0.387, 0.394, 0.153),
      rect("分隔线", 0.751, 0.534, 0.39, 0.003, ink),
      money(f, 0.722, 0.685, 0.34, 0.18, ink),
      timing(0.75, 0.907, 0.38, 0.049),
    ];
    b.layers.push(
      unit(
        f.price ? "" : f.point || "当季上新",
        0.75,
        0.71,
        0.39,
        0.083,
        "soft",
        ink,
        "copy",
        { field: "menuPoint", hidden: !!f.price },
      ),
    );
  }
  if (name === "社群优惠券") {
    b.layers = [
      rect("券面", 0.287, 0.5, 0.574, 1, "#fffbed"),
      mark(0.125, 0.151, 0.148, ink),
      unit("MEMBER  /  LIMIT", 0.447, 0.146, 0.166, 0.043, "heavy", ink, "en"),
      heading(0.287, 0.417, 0.484, 0.211),
      detail(0.285, 0.646, 0.46, 0.072),
      unit(
        f.offer || "优惠规则待填写",
        0.286,
        0.82,
        0.457,
        0.1,
        "heavy",
        ink,
        "copy",
        { field: "coupon" },
      ),
      hero(0.782, 0.5, 0.38, 0.9),
      disc("上切口", 0.575, 0, 0.063, 0.145, "#ffffff"),
      disc("下切口", 0.575, 1, 0.063, 0.145, "#ffffff"),
    ];
    for (let y = 0.12; y < 0.9; y += 0.071)
      b.layers.push(
        newLayer("rect", "撕线", 0.575, y, 0.002, 0.034, {
          color: ink,
          alpha: 0.31,
        }),
      );
  }
  if (name === "杯套") {
    b.layers = [
      disc("左果形", 0.044, 0.57, 0.225, 0.586, accent),
      disc("右果形", 0.912, 0.45, 0.215, 0.57, "#fff6d8"),
      mark(0.5, 0.205, 0.157, ink),
      heading(0.5, 0.461, 0.332, 0.199),
      detail(0.5, 0.689, 0.292, 0.076),
      unit(
        "HANDMADE  LEMON  TEA",
        0.5,
        0.822,
        0.222,
        0.036,
        "heavy",
        ink,
        "en",
        { spacing: 2 },
      ),
      hero(0.195, 0.5, 0.223, 0.8),
      photo("pose7", {
        fit: "contain",
        role: "extra",
        x: 0.784,
        y: 0.526,
        w: 0.209,
        h: 0.694,
        name: "林里鸭",
      }),
    ];
  }
  if (name === "贴纸") {
    b.transparent = true;
    b.layers = [
      disc("圆形底", 0.5, 0.5, 0.95, 0.95, b.bg),
      disc("内圈", 0.5, 0.5, 0.883, 0.883, ink),
      disc("贴纸底", 0.5, 0.5, 0.874, 0.874, b.bg),
      mark(0.5, 0.18, 0.291, ink),
      hero(0.5, 0.459, 0.55, 0.49),
      productName(0.5, 0.747, 0.552, 0.099),
      unit("LINLEE   /   FRESH", 0.5, 0.839, 0.376, 0.036, "heavy", ink, "en"),
    ];
  }
  if (name === "纸袋") {
    b.layers = [
      rect("折边", 0.5, 0.036, 1, 0.072, ink),
      disc("辅助图形", 0.5, 0.53, 0.867, 0.694, "#fff8df"),
      hero(0.5, 0.513, 0.664, 0.489),
      heading(0.5, 0.175, 0.84, 0.081),
      detail(0.5, 0.794, 0.7, 0.04),
      mark(0.5, 0.9, 0.36, ink),
    ];
  }
  if (name === "门店培训" || name === "上市宣讲") {
    const text = name === "门店培训" ? f.training : f.goal;
    b.layers = [
      rect("文案区", 0.621, 0.5, 0.758, 1, "#fcfcf6"),
      hero(0.236, 0.508, 0.36, 0.83),
      mark(0.545, 0.14, 0.146, ink),
      unit(
        "LINLEE    /    " + name,
        0.851,
        0.14,
        0.178,
        0.043,
        "heavy",
        ink,
        "en",
      ),
      productName(0.704, 0.344, 0.464, 0.11),
      rect("分隔线", 0.707, 0.453, 0.46, 0.003, ink),
      unit(
        (text || "待运营补充并确认")
          .match(/.{1,18}/gu)
          ?.slice(0, 5)
          .join("\n") || "",
        0.704,
        0.637,
        0.452,
        0.248,
        "soft",
        "#173629",
        "copy",
      ),
      detail(0.704, 0.893, 0.456, 0.044),
    ];
  }
  if (name === "公众号长图") {
    b.layers = [
      mark(0.19, 0.048, 0.246, ink),
      unit("LINLEE  /  JOURNAL", 0.75, 0.048, 0.34, 0.015, "heavy", ink, "en"),
      heading(0.5, 0.123, 0.854, 0.066),
      detail(0.5, 0.19, 0.82, 0.022),
    ];
    if (base && original)
      b.layers.push(scene(base.asset, 0.5, 0.378, 1, 0.314));
    b.layers.push(
      hero(0.5, 0.376, 0.842, 0.293),
      unit(
        f.point || f.product,
        0.5,
        0.599,
        0.836,
        0.043,
        "heavy",
        ink,
        "copy",
      ),
      rect("短线", 0.5, 0.646, 0.084, 0.003, ink),
      unit(
        f.social || "带一杯，去吹吹风",
        0.5,
        0.693,
        0.8,
        0.026,
        "song",
        ink,
        "copy",
      ),
      photo("pose7", {
        fit: "contain",
        role: "extra",
        y: 0.832,
        w: 0.58,
        h: 0.207,
      }),
      unit(
        "LINLEE   /   MADE BY HAND",
        0.5,
        0.96,
        0.58,
        0.013,
        "heavy",
        ink,
        "en",
      ),
    );
  }
  if (name === "饿了么商品图" && original)
    b.layers = [
      disc("亮色背板", 0.51, 0.522, 0.928, 0.928, "#fffbea"),
      cut(product, 0.507, 0.505, 0.906, 0.877, -5),
      mark(0.142, 0.075, 0.18, ink),
    ];
  if (name === "小红书封面") {
    b.layers = b.layers.map((l) =>
      l.role === "title"
        ? { ...l, rotation: -5, h: 0.124, font: "brush", y: 0.153 }
        : l.role === "sub"
          ? { ...l, y: 0.27 }
          : l,
    );
    b.layers.push(
      newLayer("star", "反光星", 0.862, 0.421, 0.13, 0.097, {
        color: "#ffffff",
        rotation: 10,
      }),
    );
  }
  if (name === "种草图" && !f.social)
    b.layers.push(
      rect("随手拍", 0.5, 0.913, 0.8, 0.088, "#fffdf5"),
      unit("和你碰个杯", 0.5, 0.913, 0.67, 0.06, "pen", ink, "copy"),
    );
  if (name === "操作指引") {
    b.layers = b.layers
      .filter((l) => l.role !== "copy" && l.name !== "信息底")
      .map((l) => (l.role === "product" ? { ...l, y: 0.444, h: 0.332 } : l));
    b.layers.push(
      rect("指引底板", 0.5, 0.792, 0.9, 0.299, "#fffdf9"),
      unit("门店操作指引", 0.5, 0.702, 0.66, 0.05, "heavy", ink, "tag"),
      unit(
        (f.process || "待运营补充并确认")
          .match(/.{1,18}/gu)
          ?.slice(0, 4)
          .join("\n") || "",
        0.5,
        0.83,
        0.77,
        0.145,
        "soft",
        "#173629",
        "copy",
      ),
    );
  }
  return b;
}
