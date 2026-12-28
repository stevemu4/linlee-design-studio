export const uid = () =>
  Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const sizes = [
  ["poster", "主视觉海报", 1080, 1440],
  ["social", "小红书封面", 1080, 1080],
  ["banner", "小程序横幅", 1500, 600],
  ["xhs", "小红书竖版", 1242, 1660],
  ["screen", "门店竖屏", 1080, 1920],
  ["wide", "门店横屏", 1920, 1080],
  ["cover", "公众号封面", 900, 383],
  ["menu", "点单商品图", 1000, 1000],
  ["sleeve", "杯套概念平面", 1800, 680],
].map(([key, name, w, h]) => ({ key, name, w, h }));
export const baseAssets = {
  pink: "芭乐飞溅",
  cheers: "春日碰杯",
  guava: "粉芭乐柠檬茶",
  tea: "手打柠檬茶",
  logo: "林里字标",
  duck: "林里鸭",
  brand: "品牌包装",
  sleeve01: "柔焦芭乐",
  sleeve02: "果形开窗",
  sleeve03: "粉色水光",
  sleeve04: "芭乐花影",
  sleeve05: "青皮薄雾",
};
export const recipes = {
  pink: ["#ffcfe0", "#ba2858", "#ffedf1", "#15572e"],
  green: ["#e2f5ba", "#155632", "#fffcd9", "#367125"],
  cream: ["#fff4d8", "#623a25", "#ffeabf", "#8a4224"],
  blue: ["#cef2ff", "#17557b", "#e3ffff", "#0d5f73"],
  dark: ["#054938", "#f4f9bd", "#076341", "#fffbd1"],
};
export const colors = {
  林里绿: "#009b3a",
  鸭黄: "#ffdb37",
  芭乐粉: "#ffc9df",
  莓果红: "#c52f58",
  抹茶绿: "#d9ed9f",
  奶油白: "#fff9e6",
};
export const fonts = {
  heavy: "品牌黑体",
  soft: "简约黑体",
  song: "经典宋体",
  pen: "手写楷体",
  brush: "东方大楷",
  slant: "斜体黑体",
  script: "英文花体",
  serif: "衬线斜体",
};
export const newLayer = (kind, name, x, y, w, h, extra = {}) => ({
  id: uid(),
  kind,
  name,
  x,
  y,
  w,
  h,
  rotation: 0,
  alpha: 1,
  ...extra,
});
export const photo = (asset, extra = {}) =>
  newLayer("photo", baseAssets[asset] || "主视觉", 0.5, 0.5, 1, 1, {
    asset,
    fit: "cover",
    role: "base",
    ...extra,
  });
const mark = (x, y, w, c) =>
  newLayer("logo", "品牌字标", x, y, w, 0.04, { color: c, role: "logo" });
export const title = (
  text,
  x,
  y,
  w,
  h,
  font,
  color,
  role = "title",
  opt = {},
) =>
  newLayer(
    "text",
    {
      title: "主标题",
      sub: "副标题",
      tag: "标签",
      en: "英文标语",
      copy: "文案",
    }[role],
    x,
    y,
    w,
    h,
    { role, text, font, color, ...opt },
  );
export const makeBoard = (s, layers = [], bg = "#ffffff") => ({
  id: uid(),
  key: s.key,
  name: s.name,
  w: s.w,
  h: s.h,
  bg,
  x: 0,
  y: 0,
  vw: 1080,
  layers,
});
export const vwH = (b) => (b.vw * b.h) / b.w;
export function bounds(boards) {
  if (!boards.length) return { x: 0, y: 0, w: 1, h: 1 };
  const x = Math.min(...boards.map((b) => b.x)),
    y = Math.min(...boards.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boards.map((b) => b.x + b.vw)) - x,
    h: Math.max(...boards.map((b) => b.y + vwH(b))) - y,
  };
}
export function arrange(boards, x = 0, y = 0) {
  if (
    boards.length === 3 &&
    boards[0].w / boards[0].h < 0.86 &&
    boards[1].w / boards[1].h >= 0.95 &&
    boards[2].w / boards[2].h > 1.7
  ) {
    const H = 1440,
      W = (H * boards[0].w) / boards[0].h,
      R = (H - 128) / (boards[1].h / boards[1].w + boards[2].h / boards[2].w);
    return boards.map((b, i) => ({
      ...b,
      x: x + (i > 0 ? W + 86 : 0),
      y: y + (i === 2 ? H - (R * b.h) / b.w : 0),
      vw: i > 0 ? R : W,
    }));
  }
  const cols =
    boards.length < 4 ? boards.length : Math.ceil(Math.sqrt(boards.length));
  const out = [];
  for (let i = 0; i < boards.length; i += cols) {
    let xx = x,
      H = 0;
    for (const b of boards.slice(i, i + cols)) {
      const vw =
        boards.length === 1
          ? Math.min(1860, (1440 * b.w) / b.h)
          : clamp((1150 * b.w) / b.h, 660, 1420);
      let n = { ...b, x: xx, y, vw };
      out.push(n);
      H = Math.max(H, vwH(n));
      xx += vw + 100;
    }
    y += H + 160;
  }
  return out;
}
export function sample() {
  return arrange([
    makeBoard(
      sizes[0],
      [
        photo("pink"),
        mark(0.146, 0.057, 0.183, "#173822"),
        title(
          "SPRING   /   LIMITED",
          0.818,
          0.057,
          0.233,
          0.02,
          "heavy",
          "#243d27",
          "tag",
          { spacing: 2 },
        ),
        title(
          "春日粉芭乐",
          0.49,
          0.173,
          0.855,
          0.147,
          "brush",
          "#bc204d",
          "title",
          { rotation: -5, stroke: 2.5 },
        ),
        title(
          "Pink Guava",
          0.71,
          0.264,
          0.378,
          0.063,
          "script",
          "#fdf7e4",
          "en",
          { rotation: -9, stroke: 1.9 },
        ),
        title(
          "粉芭乐手打柠檬茶",
          0.283,
          0.282,
          0.374,
          0.031,
          "heavy",
          "#9e204c",
          "sub",
          { rotation: -5, spacing: 4 },
        ),
        newLayer("star", "手绘闪光", 0.925, 0.194, 0.065, 0.056, {
          color: "#fff8ec",
          rotation: 10,
        }),
        newLayer("star", "小闪光", 0.101, 0.102, 0.042, 0.034, {
          color: "#fff8ec",
          rotation: -15,
        }),
      ],
      "#ffcee1",
    ),
    makeBoard(
      sizes[1],
      [
        photo("cheers"),
        title(
          "和春天碰个杯",
          0.497,
          0.171,
          0.735,
          0.146,
          "pen",
          "#fffdeb",
          "title",
          { rotation: -5, stroke: 2 },
        ),
        title(
          "PINK GUAVA    ×    LINLEE",
          0.53,
          0.279,
          0.389,
          0.029,
          "heavy",
          "#fcffec",
          "sub",
          { rotation: -4, spacing: 3 },
        ),
        newLayer("rays", "手绘装饰", 0.894, 0.104, 0.073, 0.085, {
          color: "#fffbd1",
          rotation: 0,
        }),
      ],
      "#154d24",
    ),
    makeBoard(
      sizes[2],
      [
        newLayer("wash", "柔光", 0.67, 0.43, 0.98, 1.98, {
          color: "#ffd0d8",
          alpha: 0.85,
        }),
        photo("guava", {
          x: 0.76,
          y: 0.51,
          w: 0.54,
          h: 1.012,
          fit: "contain",
          rotation: -2,
          role: "product",
        }),
        mark(0.13, 0.185, 0.13, "#244e2f"),
        title(
          "粉芭乐柠檬茶",
          0.303,
          0.462,
          0.488,
          0.242,
          "heavy",
          "#194c2a",
          "title",
          { spacing: -3 },
        ),
        title(
          "春日限定   尝鲜上市",
          0.209,
          0.722,
          0.285,
          0.101,
          "soft",
          "#29512c",
          "sub",
          { spacing: 5 },
        ),
        newLayer("arrow", "箭头", 0.413, 0.717, 0.061, 0.142, {
          color: "#265333",
          fill: "#e5f49e",
        }),
      ],
      "#fff6de",
    ),
  ]);
}
export function project(demo = false, name = "未命名项目") {
  const boards = demo ? sample() : [];
  return {
    id: uid(),
    version: 1,
    name: demo ? "粉芭乐柠檬茶 · 春日上新" : name,
    boards,
    assets: {},
    messages: demo
      ? [
          {
            user: true,
            sample: true,
            text: "给粉芭乐柠檬茶做一套春日上新视觉，要清透、有阳光感。再延展一张小红书封面和一张小程序横幅。",
          },
          {
            example: true,
            text: "用芭乐粉和青柠绿做主色。主海报突出冰块和鲜果，封面用双杯碰杯的瞬间，横幅留出点单信息的位置。",
            refs: boards.map((b) => b.id),
            colors: ["#ffd0e1", "#ef817e", "#e7f2a5", "#174d2e", "#fff3db"],
          },
        ]
      : [],
  };
}
export function readBrief(text) {
  let isTea =
    /柠檬|香柠|龙井|柠茶|青柠|泰绿/.test(text) && !/芭乐|番石榴/.test(text);
  let match =
    text.match(/(?:「|“|『|《|[“"])(.{1,24}?)[」”』》"]/u) ||
    text.match(
      /([\u4e00-\u9fa5]{0,5}(?:芭乐|青柠|香柠|龙井|柠檬|乌龙|茉莉|西瓜|葡萄|蜜桃|椰子|杨梅|荔枝|桑葚|百香果|草莓|芒果|柚子)[\u4e00-\u9fa5]{0,6}?(?:茶|冰|乳|露|拿铁|酸奶|果汁))/,
    );
  let t = match?.[1]?.replace(
    /^.*(?:一套|一组|一份|一张|新品|帮我|设计|做个|给|为|做|出|推)/,
    "",
  );
  const product =
    t ||
    (/芭乐/.test(text)
      ? "粉芭乐柠檬茶"
      : isTea
        ? "手打柠檬茶"
        : text
            .split(/[，。！\s,]/)[0]
            .replace(/^.*(?:一套|一组|一张|新品|给|为|做)/, "")
            .split(/上新|回归|上市|推广|海报|设计|活动|宣传|主视觉|的/)[0]
            .slice(0, 12)) ||
    "春日上新";
  return {
    product,
    palette: /深绿|墨绿|暗色/.test(text)
      ? "dark"
      : /天蓝|蓝色|海风/.test(text)
        ? "blue"
        : /奶油|暖黄|米白/.test(text)
          ? "cream"
          : /绿色|青绿|清新绿/.test(text)
            ? "green"
            : /粉色|粉红|粉调|粉芭乐/.test(text)
              ? "pink"
              : isTea
                ? "green"
                : "pink",
    asset: isTea ? "tea" : /芭乐|番石榴/.test(text) ? "guava" : "duck",
  };
}
export function creative(size, opts) {
  const {
    product,
    headline = product,
    sub = "当季尝鲜  ·  林里上新",
    asset,
    palette,
    scene = false,
    design = 0,
  } = opts;
  const [a, c, b, d] = recipes[palette] || recipes.green;
  const wide = size.w / size.h > 1.4,
    square = !wide && size.w / size.h > 0.92;
  const x = wide ? 0.29 : 0.5;
  const textColor = opts.ink || c;
  const bg = opts.bg || (square ? b : a);
  let layers = [];
  if (scene) {
    if (wide)
      layers = [
        photo(asset, { x: 0.781, w: 0.474, h: 1, fit: "cover" }),
        newLayer("fade", "渐变衔接", 0.57, 0.5, 0.18, 1, { color: bg }),
      ];
    else
      layers = [
        photo(asset, { y: 0.62, h: 0.8 }),
        newLayer("fade", "标题留白", 0.5, 0.207, 1, 0.34, {
          color: bg,
          vertical: true,
        }),
      ];
  } else {
    layers = [
      newLayer(
        "wash",
        "光晕",
        wide ? 0.78 : 0.51,
        0.62,
        wide ? 0.72 : 1.45,
        1.62,
        {
          color: palette === "dark" ? "#84b160" : square ? a : "#fffde8",
          alpha: 0.93,
        },
      ),
      newLayer(
        "disc",
        "衬色",
        wide ? 0.78 : 0.52,
        wide ? 0.92 : 0.72,
        wide ? 0.45 : 1.05,
        wide ? 1.12 : 0.72,
        { color: palette === "dark" ? "#0c8b47" : square ? a : b, alpha: 0.64 },
      ),
      photo(asset || "duck", {
        x: wide ? 0.766 : 0.5,
        y: wide ? 0.53 : square ? 0.65 : 0.632,
        w: wide ? 0.54 : 1.06,
        h: wide ? 1.04 : square ? 0.75 : 0.74,
        fit: "contain",
        role: "product",
        rotation: design === 1 ? -12 : square ? -8 : 1,
      }),
    ];
  }
  layers.push(
    mark(
      wide ? 0.13 : 0.158,
      wide ? 0.177 : 0.062,
      wide ? 0.123 : 0.19,
      textColor,
    ),
    title(
      "LINLEE   /   FRESH TEA",
      wide ? 0.43 : 0.794,
      wide ? 0.177 : 0.062,
      wide ? 0.18 : 0.262,
      wide ? 0.048 : 0.019,
      "heavy",
      textColor,
      "en",
      { spacing: 1 },
    ),
    title(
      headline,
      x,
      wide ? 0.46 : square ? 0.184 : 0.17,
      wide ? 0.45 : 0.865,
      wide ? 0.245 : square ? 0.139 : 0.117,
      design === 1 ? "song" : square ? "brush" : "heavy",
      textColor,
      "title",
      { rotation: !wide && square ? -4 : 0 },
    ),
    title(
      sub,
      x,
      wide ? 0.725 : square ? 0.296 : 0.269,
      wide ? 0.42 : 0.72,
      wide ? 0.092 : square ? 0.044 : 0.039,
      "soft",
      opts.ink || (square ? d : c),
      "sub",
      { spacing: 3 },
    ),
  );
  return makeBoard(size, layers, bg);
}
export function extend(source, s, style) {
  const wide = s.w / s.h > 1.4,
    vertical = s.w / s.h < 0.86;
  const sourceWide = source.w / source.h > 1.4,
    ratio = (source.w * s.h) / source.h / s.w;
  const copy = {
    ...source,
    id: uid(),
    key: s.key,
    name: s.name,
    w: s.w,
    h: s.h,
  };
  const layers = source.layers.map((l) => ({ ...l, id: uid() }));
  const structured = layers.some((l) => l.role === "title");
  if (style === "smart" && layers.some((l) => l.role === "patch" && !l.hidden))
    return extend(source, s, "contain");
  if (
    style === "smart" &&
    structured &&
    (wide !== sourceWide || !!layers.find((l) => l.role === "product"))
  ) {
    const first = (r) => layers.find((l) => l.role === r && !l.hidden);
    const art = first("product") || first("base");
    if (art && first("title")) {
      const t = first("title"),
        sub = first("sub");
      const remade = creative(s, {
        product: t.text,
        sub: sub?.text || "",
        asset: art.asset,
        bg: source.bg,
        ink: t.color,
        scene: art.role === "base",
      });
      const extras = layers.filter(
        (l) =>
          (!l.role || l.role === "extra" || l.role === "copy") &&
          !["wash", "disc", "fade", "star", "rays", "arrow"].includes(l.kind),
      );
      remade.layers = remade.layers
        .filter((l) => !["logo", "en", "sub"].includes(l.role) || first(l.role))
        .map((l) => {
          const match = first(l.role);
          if (!l.role || !match) return l;
          if (l.kind === "text")
            return {
              ...l,
              font: match.font,
              color: match.color,
              text: match.text,
              alpha: match.alpha,
            };
          if (l.kind === "logo")
            return { ...l, color: match.color, locked: match.locked };
          if (l.kind === "photo")
            return {
              ...l,
              bright: match.bright,
              sat: match.sat,
              locked: match.locked,
            };
          return l;
        })
        .concat(extras);
      return remade;
    }
  }
  if (
    !structured &&
    style === "smart" &&
    layers.length === 1 &&
    layers[0].kind === "photo"
  ) {
    return {
      ...copy,
      layers: [{ ...layers[0], fit: "ambient", x: 0.5, y: 0.5, w: 1, h: 1 }],
    };
  }
  const fit =
    style === "cover" ? Math.max(1, 1 / ratio) : Math.min(1, 1 / ratio);
  copy.layers = layers.map((l) => {
    if (l.role === "base" && (style === "smart" || layers.length === 1))
      return {
        ...l,
        fit:
          style === "cover"
            ? "cover"
            : style === "contain"
              ? "ambient"
              : structured
                ? "cover"
                : "ambient",
      };
    if (style === "smart" && structured)
      return {
        ...l,
        h: l.h * (vertical ? 0.9 : 1),
        w: Math.min(1, l.w * 1.03),
      };
    return {
      ...l,
      x: 0.5 + (l.x - 0.5) * fit * ratio,
      y: 0.5 + (l.y - 0.5) * fit,
      w: l.w * fit * ratio,
      h: l.h * fit,
    };
  });
  return copy;
}
