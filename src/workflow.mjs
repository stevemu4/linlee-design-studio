import { channelLayout } from "./layouts.mjs";
import {
  uid,
  title,
  newLayer,
  photo,
  makeBoard,
  sizes,
  creative,
  extend,
  clamp,
} from "./scene.mjs";
export const pictureNames = {
  street: "街边店",
  mall: "商场店",
  studio: "日光棚",
  fruit: "鲜果台",
  coast: "海边露台",
  splash: "冰水飞溅",
  pose1: "挥手双帧",
  pose2: "找资料",
  pose3: "算成本",
  pose4: "打字",
  pose5: "讲解",
  pose6: "庆祝",
  pose7: "喝一杯",
};
export function brief(d) {
  const demo = d.name.includes("芭乐");
  return {
    product: demo
      ? "粉芭乐柠檬茶"
      : d.name === "未命名项目"
        ? "手打柠檬茶"
        : d.name.split(" · ")[0],
    goal: demo ? "春日上新，第一眼看见粉芭乐，清透、有阳光感。" : "",
    price: "",
    date: "",
    budget: "",
    asset: demo ? "guava" : "tea",
    region: "",
    headline: "",
    ...d.lab?.brief,
  };
}
export const signature = (b) =>
  JSON.stringify([b.w, b.h, b.bg, b.transparent, b.layers]);
export const snap = (b, note = "", more = {}) => ({
  id: uid(),
  time: Date.now(),
  board: { ...b },
  note,
  ...more,
});
export function revision(old, d, coalesce) {
  if (old.boards === d.boards) return d;
  const orig = new Map(old.boards.map((b) => [b.id, b])),
    archive = { ...d.lab?.archive };
  let delta = false;
  for (const b of d.boards) {
    const p = orig.get(b.id);
    if (
      !p ||
      p === b ||
      (p.layers === b.layers &&
        p.bg === b.bg &&
        p.transparent === b.transparent &&
        p.h === b.h &&
        p.w === b.w)
    )
      continue;
    if (signature(p) === signature(b)) continue;
    const list = archive[p.id] || [];
    if (
      (!coalesce || !list.length) &&
      (!list.length || signature(list[0].board) !== signature(p))
    ) {
      archive[p.id] = [snap(p, "修改前自动保存"), ...list];
      delta = true;
    }
  }
  return delta ? { ...d, lab: { ...d.lab, archive } } : d;
}
export function status(d, b) {
  let v = d.lab?.decisions?.[b?.id];
  return v && v.sign === signature(b)
    ? v.state
    : v
      ? "已修改 · 待复审"
      : "草稿";
}
export function saveBrief(d, next) {
  const before = brief(d);
  if (
    before.product !== next.product &&
    before.asset === next.asset &&
    ((next.asset === "guava" && !/芭乐|番石榴/.test(next.product)) ||
      (next.asset === "tea" && !/柠檬|香柠|青柠/.test(next.product)))
  )
    next = { ...next, asset: "duck" };
  let lab = { ...d.lab, brief: next, tracking: true };
  if (before.product !== next.product) delete lab.recipe;
  const boards = d.boards.map((b) => {
    if (!b.linked) return b;
    let changed = false;
    const layers = b.layers.map((l) => {
      if (!l.field) return l;
      const text = fieldValue(l.field, next, b);
      if (fieldValue(l.field, brief(d), b) === text) return l;
      if (text === l.text) return l;
      changed = true;
      return { ...l, text, hidden: !text };
    });
    return changed
      ? {
          ...b,
          layers,
          changed: true,
          pending: b.channel === "社群优惠券" ? !next.offer : b.pending,
        }
      : b;
  });
  return { ...d, lab, boards };
}
function fieldValue(key, f, b = {}) {
  const heading = f.headline || b.fallbackTitle || f.product;
  if (key === "amount") return f.price ? "¥" + f.price : "";
  if (key === "timing") return [f.date, f.region].filter(Boolean).join("  ·  ");
  if (key === "coupon") return f.offer || "优惠规则待填写";
  if (key === "menuPoint") return f.price ? "" : f.point || "当季上新";
  if (key === "packName") return heading === f.product ? "" : f.product;
  if (key === "headline") return heading;
  return key === "details"
    ? [
        heading === f.product ? "" : f.product,
        f.price && "¥" + f.price,
        f.date,
        f.region,
      ]
        .filter(Boolean)
        .join("   ·   ")
    : key === "offer"
      ? [f.price && "¥" + f.price, f.date, f.region]
          .filter(Boolean)
          .join("   ·   ")
      : f[key] || "";
}
export const themes = [
  [
    "春天有点粉",
    "日系自然光",
    "用浅粉和安静的留白把果肉的颜色留在记忆里。",
    "一口春天，刚好很轻",
    "果肉切面压边，浅粉底留出绿色字标。",
    "同一杯在树影里移动，首图保留一束光。",
    "低 · 单景棚拍",
    "fruit",
    "song",
    "#ffdfdf",
    "#9b2643",
    "#9eb44e",
    "sleeve01",
  ],
  [
    "芭乐的另一面",
    "超现实巨物",
    "让杯子冲出画框，先让人停下来，再看清是什么。",
    "一颗果实，放大一整个夏天",
    "开窗露出饮品，让果形和杯身对齐。",
    "从一小块果皮拉远到巨大的饮品，做尺度反差。",
    "高 · 合成与开窗打样",
    "splash",
    "heavy",
    "#bbe4fb",
    "#103e78",
    "#ff754f",
    "sleeve02",
  ],
  [
    "春日多巴胺",
    "高饱和撞色",
    "用强烈色块在拥挤的外卖列表中保住轮廓。",
    "今天，来点有颜色的",
    "两色拼接围绕杯身，接缝避开标题。",
    "用三种色纸轮换做九宫格，保持杯子位置不变。",
    "中 · 双色校样",
    "",
    "slant",
    "#ffd74b",
    "#133f27",
    "#ff719c",
    "sleeve03",
  ],
  [
    "芭乐少女的周末",
    "生活方式杂志",
    "把产品放进一段想要拥有的假日时光。",
    "带一杯，去吹吹风",
    "用杂志刊号串起限定杯套，可做双面收藏。",
    "周末路线图配手持近景，以目的地做封面。",
    "中 · 外景与道具",
    "coast",
    "serif",
    "#fff7db",
    "#113e5d",
    "#ef7140",
    "sleeve04",
  ],
  [
    "一颗芭乐的旅行",
    "原料纪实",
    "用原料微距和制作细节讲清一杯茶的来路。",
    "从枝头，到手里",
    "手写批次小标与叶脉纹，留出产地核验区。",
    "原料、手打、成杯三张连拍，产地待核实再写。",
    "中 · 原料与工序取景",
    "studio",
    "brush",
    "#e1e9ce",
    "#154d31",
    "#acc242",
    "sleeve05",
  ],
];
export const letter = (i) => "ABCDE"[i];
export function directions(f, extra = [], wild) {
  const fruit =
    f.product
      .match(/粉?芭乐|龙井|柠檬|荔枝|杨梅|葡萄|芒果|桃|西瓜|椰子|草莓/)?.[0]
      ?.replace("粉芭乐", "芭乐") || f.product.slice(0, 4);
  return themes.map(
    (
      [
        name,
        tone,
        insight,
        claim,
        pack,
        social,
        cost,
        scene,
        font,
        bg,
        ink,
        pop,
        mood,
      ],
      i,
    ) => {
      if (fruit !== "芭乐") {
        name = [
          fruit + "正当时",
          fruit + "的另一面",
          "一口多巴胺",
          fruit + "的周末",
          "一杯茶的旅行",
        ][i];
        if (i === 0) {
          scene = "studio";
          bg = "#f6f4d6";
          ink = "#224829";
          insight = "用柔和的光线和留白突出杯身的真实颜色。";
          pack = "用叶影压边，让杯身和字标保持清晰。";
          claim = "好时节，轻轻喝";
        }
        mood = ["brand", "splash", "duck", "coast", "studio"][i];
      }
      // Keep four familiar routes. Use the fifth slot for a counterproposal.
      if (wild?.index === i && Object.keys(wild.profile).length) {
        const quiet =
          wild.profile.minimalism < 50 ||
          wild.profile.chroma > 50 ||
          wild.profile.energy > 50;
        if (quiet) {
          name = "一杯之间";
          tone = "探索 · 极简静物";
          insight = "撤去装饰和道具，试试用留白和一束侧光衬托杯型。";
          bg = "#e7eee6";
          ink = "#223729";
          scene = "studio";
          font = "serif";
          pop = "#aac4af";
          pack = "低饱和杯套，只在一角保留小字。";
          social = "让杯身独处于留白中，静止三秒再推近。";
        } else {
          name = "今天的切面";
          tone = "探索 · 剪纸构成";
          insight = "试试几何切面代替惯用的实景，用明暗反差把视线带到杯身。";
          bg = "#162d3c";
          ink = "#fbf4d0";
          pop = "#bd572d";
          scene = "";
          font = "heavy";
          pack = "几何纸片拼接，让开字标和接口。";
          social = "让色块逐层移开，最后露出完整产品。";
        }
        claim = "见面，喝一杯";
        cost = "中 · 构图与打样";
        mood = "brand";
      }
      return {
        name,
        tone,
        insight,
        claim,
        pack,
        social,
        cost,
        scene,
        font,
        bg,
        ink,
        pop,
        mood,
        treatment:
          wild && i !== wild.index
            ? {
                air: Math.sign((wild.profile.minimalism ?? 50) - 50),
                type: Math.sign((wild.profile.type ?? 50) - 50),
              }
            : undefined,
        ...extra[i],
      };
    },
  );
}
export function recommend(f, notes) {
  let q =
    f.goal +
    " " +
    notes
      .filter((n) => n.kind === "喜欢" || n.kind === "复盘")
      .map((n) => n.text)
      .join(" ");
  return /外卖|撞色|醒目/.test(q)
    ? 2
    : /旅行|产地|溯源|原料/.test(q)
      ? 4
      : /巨物|放大|超现实/.test(q)
        ? 1
        : /周末|生活方式|杂志|海边/.test(q)
          ? 3
          : 0;
}
export function concept(f, dirs, mix = [0, 0, 0], refColor) {
  const [a, b, c] = mix,
    ph = dirs[a],
    layout = dirs[b],
    story = dirs[c],
    { ink, font } = layout;
  const bg = refColor || ph.bg;
  let big = a === 1;
  let layers = [];
  if (ph.scene) {
    layers.push(
      photo(ph.scene, {
        y: b === 3 ? 0.59 : 0.604,
        h: b === 3 ? 0.68 : 0.794,
        w: b === 3 ? 0.89 : 1,
      }),
    );
    if (b !== 3)
      layers.push(
        newLayer("fade", "自然转场", 0.5, 0.245, 1, 0.29, {
          color: bg,
          vertical: true,
        }),
      );
  } else
    layers.push(
      newLayer("disc", "日光", 0.54, 0.66, 1.08, 0.81, { color: ph.pop }),
      newLayer("star", "星芒", 0.17, 0.49, 0.21, 0.17, {
        color: "#fffced",
        rotation: 7,
      }),
    );
  layers.push(
    newLayer("disc", "投影", 0.51, 0.891, 0.41, 0.035, {
      color: "#291311",
      alpha: 0.135,
    }),
    photo(f.asset, {
      role: "product",
      fit: "contain",
      y: big ? 0.634 : 0.625,
      w: ph.tone.startsWith("探索 · 极简")
        ? 0.61
        : (big ? 1.18 : 0.86) * (1 - (ph.treatment?.air || 0) * 0.1),
      h: ph.tone.startsWith("探索 · 极简")
        ? 0.48
        : (big ? 0.832 : 0.637) * (1 - (ph.treatment?.air || 0) * 0.1),
      rotation: big ? -17 : a === 2 ? 10 : 0,
      locked: true,
      name: "产品原图 · 锁定",
    }),
    newLayer("logo", "品牌字标", 0.148, 0.057, 0.17, 0.036, {
      color: ink,
      role: "logo",
      locked: true,
    }),
    title(
      "LINLEE     /     " + letter(a) + " 0" + (c + 1),
      0.796,
      0.058,
      0.29,
      0.021,
      "heavy",
      ink,
      "en",
    ),
    title(
      story.name,
      b === 3 ? 0.42 : 0.5,
      0.148,
      b === 3 ? 0.735 : 0.905,
      (b === 2 ? 0.114 : 0.096) * (1 + (layout.treatment?.type || 0) * 0.12),
      font,
      ink,
      "title",
      { rotation: b === 2 ? -4 : 0 },
    ),
    title(f.product, 0.5, 0.228, 0.77, 0.033, "soft", ink, "sub", {
      spacing: 2,
      field: "product",
    }),
  );
  if (b === 3)
    layers.push(
      title(
        "WEEKEND     JOURNAL     /     LINLEE",
        0.5,
        0.962,
        0.77,
        0.024,
        "serif",
        ink,
        "en",
      ),
    );
  return {
    ...makeBoard(
      {
        ...sizes[0],
        name:
          (a === b && b === c ? letter(a) : mix.map(letter).join("+")) +
          " · " +
          story.name,
      },
      layers,
      bg,
    ),
    linked: true,
    concept: Object.fromEntries(
      Object.entries({
        ...story,
        photography: ph.tone,
        layout: layout.tone,
      }).filter(([k]) => k !== "treatment"),
    ),
    accent: ph.pop,
  };
}
export const channels = {
  门店: [
    ["灯箱", 1080, 1680],
    ["立牌", 900, 1800],
    ["海报", 1080, 1440],
    ["电子菜单", 1920, 1080],
    ["玻璃门贴", 1000, 1500],
  ],
  外卖: [
    ["美团商品图", 1000, 1000],
    ["饿了么商品图", 1000, 1000],
    ["外卖头图", 1500, 600],
    ["店铺装修", 1600, 900],
  ],
  私域: [
    ["小程序", 1500, 600],
    ["会员推文", 900, 1200],
    ["社群优惠券", 1200, 520],
  ],
  小红书: [
    ["小红书封面", 1242, 1660],
    ["产品介绍", 1080, 1440],
    ["种草图", 1080, 1440],
    ["九宫格", 1080, 1080],
  ],
  抖音: [
    ["抖音封面", 1080, 1920],
    ["直播背景", 1080, 1920],
    ["产品贴片", 1080, 420],
  ],
  微信: [
    ["公众号长图", 900, 2600],
    ["朋友圈", 1080, 1080],
    ["推文封面", 900, 383],
  ],
  内部: [
    ["上市宣讲", 1920, 1080],
    ["操作指引", 1080, 1440],
    ["门店培训", 1920, 1080],
  ],
  包装: [
    ["杯套", 1800, 680],
    ["纸袋", 1200, 1500],
    ["贴纸", 900, 900],
  ],
};
export const formats = Object.entries(channels).flatMap(([group, list]) =>
  list.map(([name, w, h]) => ({ name, w, h, group, key: "launch-" + name })),
);
export function launch(source, f, chosen, opts = {}) {
  const output = [];
  for (let s of chosen) {
    const { name, group, w, h } = s,
      wide = w / h >= 1.38,
      inner = group === "内部",
      shop = group === "外卖" && w === h,
      pack = group === "包装",
      grid = name === "九宫格";
    const prod = source.layers.find((l) => l.role === "product" && !l.hidden);
    let main = source.layers.find((l) => l.role === "base" && !l.hidden);
    const t = source.layers.find((l) => l.role === "title" && !l.hidden);
    const fallbackTitle = source.concept ? t?.text : "",
      headline = fieldValue("headline", f, { fallbackTitle });
    const ink = t?.color || "#12402c";
    const asset = prod?.asset || main?.asset || f.asset;
    const slogans = {
      产品介绍: f.point,
      种草图: f.social,
      会员推文: f.point,
      社群优惠券: f.offer,
      操作指引: f.process,
      门店培训: f.training,
      上市宣讲: f.goal,
    };
    for (let i = 0; i < (grid ? 9 : 1); i++) {
      let b = creative(s, {
        product: f.product,
        headline,
        sub: "",
        asset,
        bg: source.bg,
        ink,
        scene: !!main && !prod,
      });
      if (prod && main)
        b.layers.splice(
          0,
          2,
          photo(main.asset, {
            x: wide ? 0.79 : 0.5,
            y: wide ? 0.5 : 0.66,
            w: wide ? 0.46 : 1,
            h: wide ? 1 : 0.68,
          }),
          newLayer(
            "fade",
            "衔接",
            wide ? 0.58 : 0.5,
            wide ? 0.5 : 0.34,
            wide ? 0.16 : 1,
            wide ? 1 : 0.24,
            { color: source.bg, vertical: !wide },
          ),
        );
      b.fallbackTitle = fallbackTitle;
      b.linked = true;
      b.group = group;
      b.fromId = source.id;
      b.channel = name;
      const cx = wide ? 0.29 : 0.5;
      b.layers = b.layers
        .filter((l) => !(shop && ["title", "sub", "en"].includes(l.role)))
        .map((l) => {
          if (l.role === "product")
            return {
              ...l,
              locked: true,
              y: shop
                ? 0.524
                : wide
                  ? 0.51
                  : inner || slogans[name] || name === "公众号长图"
                    ? 0.56
                    : 0.62,
              h: shop
                ? 0.94
                : wide
                  ? 0.93
                  : inner || slogans[name] || name === "公众号长图"
                    ? 0.54
                    : 0.64,
              rotation: prod?.rotation || 0,
            };
          if (l.role === "logo") return { ...l, locked: true };
          if (l.role === "title")
            return {
              ...l,
              field: "headline",
              font: t?.font || l.font,
              y: wide ? 0.416 : 0.159,
            };
          if (l.role === "en")
            return {
              ...l,
              text: grid
                ? "LINLEE    /    0" + (i + 1)
                : inner
                  ? "林里   /   " + name
                  : "LINLEE   /   FRESH",
            };
          if (l.role === "sub") {
            let field = pack ? "packName" : "details",
              txt = fieldValue(field, f, b);
            return {
              ...l,
              field,
              text: txt,
              y: wide ? 0.629 : 0.257,
              hidden: !txt,
            };
          }
          return l;
        });
      if (grid) {
        b.name = "九宫格 · 0" + (i + 1);
        const phrases = [
          headline,
          f.point || "从一颗鲜果开始",
          f.social || "和你碰个杯",
          "一抹清新",
          f.product,
          "午后小憩",
          "今天喝什么",
          "留给周末",
          "来林里见",
        ];
        b.layers = b.layers.map((l) =>
          l.role === "title"
            ? {
                ...l,
                text: phrases[i],
                field: [0, 4].includes(i)
                  ? i === 4
                    ? "product"
                    : "headline"
                  : undefined,
              }
            : l.role === "product"
              ? {
                  ...l,
                  rotation: [0, -10, 8, 7, 0, -8, 3, -6, 9][i],
                  w: i % 2 ? 0.87 : 1.04,
                }
              : l,
        );
        if (i % 2) {
          b.layers = b.layers.filter(
            (l) => !["base", "product"].includes(l.role),
          );
          b.layers.unshift(
            photo(
              [
                "studio",
                "coast",
                f.product.includes("芭乐") ? "fruit" : "studio",
                "splash",
              ][Math.floor(i / 2)],
              { y: 0.659, h: 0.68 },
            ),
          );
          b.layers.push(
            photo(i === 3 ? "pose6" : f.asset, {
              role: "product",
              fit: "contain",
              y: 0.64,
              h: 0.55,
              w: 0.84,
              locked: true,
            }),
          );
        }
      }
      if (grid && i === 4)
        b.layers = b.layers.map((l) =>
          l.role === "sub"
            ? {
                ...l,
                field: "offer",
                text: fieldValue("offer", f),
                hidden: !fieldValue("offer", f),
              }
            : l,
        );
      if (shop && main)
        b.layers = b.layers
          .filter((l) => l.kind !== "fade")
          .map((l) =>
            l.role === "base" ? { ...l, x: 0.5, y: 0.5, w: 1, h: 1 } : l,
          );
      if (inner || slogans[name] || name === "公众号长图") {
        let copy =
          slogans[name] ||
          (inner
            ? "待运营补充并确认"
            : f.point || f.social || "请填写产品卖点");
        b.pending =
          (!slogans[name] && !f.point && !f.social) ||
          (inner && !slogans[name]);
        b.layers.push(
          newLayer(
            "rect",
            "信息底",
            cx,
            wide ? 0.838 : 0.901,
            wide ? 0.489 : 0.9,
            wide ? 0.22 : 0.139,
            { color: "#ffffff", alpha: 0.94 },
          ),
          title(
            copy
              .match(/.{1,18}/gu)
              ?.slice(0, 3)
              .join("\n") || copy,
            cx,
            wide ? 0.838 : 0.901,
            wide ? 0.45 : 0.84,
            wide ? 0.143 : 0.084,
            "soft",
            "#173629",
            "copy",
          ),
        );
      }
      if (name === "社群优惠券" && !f.offer) b.pending = true;
      if (name === "直播背景")
        b.layers = b.layers.map((l) =>
          l.role === "product"
            ? { ...l, x: 0.747, y: 0.68, w: 0.5, h: 0.4 }
            : l,
        );
      if (name === "产品贴片") {
        b.transparent = true;
        b.layers = b.layers.filter(
          (l) =>
            !["base"].includes(l.role) &&
            !["wash", "disc", "fade"].includes(l.kind),
        );
        if (!prod)
          b.layers.unshift(
            photo(f.asset, {
              fit: "contain",
              role: "product",
              locked: true,
              x: 0.767,
              w: 0.44,
              h: 0.93,
            }),
          );
      }
      if (opts[name]) b.name = opts[name];
      output.push(channelLayout(b, f, source));
    }
  }
  return output;
}
export function parseWorkshop(data) {
  const p = data.projects || [data];
  if (!Array.isArray(p)) throw Error("项目格式不符");
  const str = (v) => String(v ?? "").slice(0, 500);
  return p
    .filter((a) => a?.name && a?.id)
    .map((a) => ({
      id: str(a.id),
      name: str(a.name),
      code: str(a.code),
      date: str(a.launchDate || a.launch),
      goal: str(
        a.plan?.goal || a.plan?.objective || a.plan?.目标 || a.tag || "",
      ),
      budget:
        (data.budgetLines || [])
          .filter((l) => l.projectId === a.id)
          .reduce((n, l) => n + (+l.budget || 0), 0) || "",
      tasks: (data.nodes || [])
        .filter((l) => l.projectId === a.id)
        .map((l) => [l.name, l.stage, l.status, l.dueDate].map(str).join(" · "))
        .slice(0, 80),
    }));
}
export function metrics(x) {
  const pct = (n, d) =>
    x[n] !== "" && x[n] != null && x[d] > 0
      ? ((100 * x[n]) / x[d]).toFixed(2) + "%"
      : "—";
  return {
    销量: x.sales || "—",
    互动量: x.engagement || "—",
    封面点击率: pct("clicks", "impressions"),
    外卖转化率: pct("orders", "visits"),
    周边售罄率: pct("sold", "stock"),
  };
}
export function keywords(str) {
  const seg = new Intl.Segmenter("zh", { granularity: "word" }),
    m = new Map();
  for (const x of seg.segment(str || ""))
    if (
      x.isWordLike &&
      x.segment.length > 1 &&
      !/^(一个|这个|有点|真的|没有|就是|非常|但是|可以|感觉|我们|还是|因为|所以)$/.test(
        x.segment,
      )
    )
      m.set(x.segment, (m.get(x.segment) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 12);
}
