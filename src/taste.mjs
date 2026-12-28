import { uid } from "./scene.mjs";

// Feedback is always explicit. Only the user's own choices enter the local profile.
export const signals = ["喜欢", "避免", "规范", "禁忌"];
export const facets = [
  "构图",
  "留白",
  "色彩",
  "光影",
  "真实感",
  "包装",
  "字体",
  "品牌辨识",
  "食欲感",
  "创意",
];
export const reasonHints = {
  喜欢: [
    "自然侧光",
    "清透茶汤",
    "大面积留白",
    "克制的配色",
    "真实果肉",
    "杯身突出",
  ],
  避免: ["塑料质感", "过度饱和", "背景杂乱", "廉价特效", "道具抢戏", "模板感"],
  规范: ["核对杯型", "保留字标比例", "遵循产品实拍", "保留标题安全区"],
  禁忌: ["拉伸字标", "虚构配料", "更改林里鸭造型", "擅加功效文案"],
};
export const isRule = (kind) => ["禁忌", "规范"].includes(kind);
export const badKey = (s) => /sk-[a-zA-Z0-9_-]{16,}/.test(s);
export const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[\s，。！、；,.!;]+/g, "");
export const clean = (s, n = 400) =>
  typeof s === "string" && !badKey(s) ? s.trim().slice(0, n) : "";
const dataThumbnail = (src) =>
  typeof src === "string" &&
  src.length < 230000 &&
  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(src)
    ? src
    : "";

export function entry(raw) {
  if (!raw || typeof raw !== "object" || badKey(raw.text) || badKey(raw.topic))
    throw Error("请移除疑似密钥后保存。");
  const kind = raw.kind,
    text = clean(raw.text, 360);
  if (!signals.includes(kind) || !text)
    throw Error("请写下一条具体理由，或选择一个偏好。");
  const scope = ["keyword", "project"].includes(raw.scope)
    ? raw.scope
    : "global";
  const topic = scope === "keyword" ? clean(raw.topic, 40) : "";
  if (scope === "keyword" && !normalize(topic))
    throw Error("请填写适用关键词，例如白桃、门店灯箱。");
  if (scope === "project" && !clean(raw.projectId))
    throw Error("缺少关联的项目。");
  return {
    id:
      typeof raw.id === "string" && /^[\w-]{4,80}$/.test(raw.id)
        ? raw.id
        : uid(),
    kind,
    text,
    scope,
    topic,
    projectId: clean(raw.projectId, 120),
    projectName: clean(raw.projectName, 50),
    board: clean(raw.board, 100),
    source: clean(raw.source, 80),
    facets: facets.filter(
      (f) => Array.isArray(raw.facets) && raw.facets.includes(f),
    ),
    thumb: dataThumbnail(raw.thumb),
    date:
      Number.isFinite(raw.date) && raw.date > 0
        ? Math.min(Date.now(), raw.date)
        : Date.now(),
    paused: raw.paused === true,
  };
}
export function applies(t, id, context) {
  if (t.paused) return false;
  if (t.scope === "project") return id === t.projectId;
  if (t.scope === "keyword")
    return (
      !!normalize(t.topic) && normalize(context).includes(normalize(t.topic))
    );
  return true;
}
export function scopeLabel(t) {
  return t.scope === "project"
    ? "仅 " + (t.projectName || "原项目")
    : t.scope === "keyword"
      ? "含「" + t.topic + "」"
      : "跨项目";
}
const scopeKey = (t) =>
  t.scope + "|" + (t.scope === "project" ? t.projectId : normalize(t.topic));
const group = (t) =>
  [scopeKey(t), isRule(t.kind) ? "brand" : "taste", normalize(t.text)].join(
    "|",
  );
export function saveTaste(list, raw) {
  const t = entry({ ...raw, date: Date.now() });
  // Replace repeated clicks on a single artwork and exact reversals, not separate examples.
  return [
    t,
    ...list.filter(
      (old) =>
        old.id !== t.id &&
        !(
          group(t) === group(old) &&
          (t.kind !== old.kind || t.board === old.board)
        ),
    ),
  ];
}
export function mergeTaste(current, incoming) {
  if (incoming == null) return current;
  if (!Array.isArray(incoming) || incoming.length > 2000)
    throw Error("审美记录格式或数量异常");
  const items = [...current],
    ids = new Set(current.map((t) => t.id));
  for (const raw of incoming) {
    const t = entry(raw);
    if (
      !ids.has(t.id) &&
      !items.some(
        (o) =>
          group(o) === group(t) && (o.kind !== t.kind || o.board === t.board),
      )
    ) {
      items.push(t);
      ids.add(t.id);
    }
  }
  return items;
}
export function shortlist(mem, id, context, includeTaste = true) {
  const cards = (mem?.tastes || []).filter(
    (t) => (includeTaste || isRule(t.kind)) && applies(t, id, context),
  );
  const map = new Map();
  for (const t of cards) {
    const k = group(t),
      prior = map.get(k);
    if (prior) {
      if (t.kind === prior.kind) {
        prior.votes++;
        if (!prior.thumb && t.thumb) prior.thumb = t.thumb;
      }
      continue;
    }
    const match = t.facets.filter((f) => context.includes(f));
    map.set(k, {
      ...t,
      votes: 1,
      match,
      why:
        t.scope === "keyword"
          ? "命中 " + t.topic
          : t.scope === "project"
            ? "当前项目"
            : isRule(t.kind)
              ? "品牌要求"
              : match.length
                ? match.join("、")
                : "跨项目偏好",
    });
  }
  const noteIds = new Map();
  for (const n of mem?.notes || []) {
    if (
      !n ||
      !applies(n, id, context) ||
      !clean(n.text) ||
      !clean(n.kind) ||
      (!includeTaste && !isRule(n.kind))
    )
      continue;
    const key = n.id || n.date || 0;
    const nth = noteIds.get(key) || 0;
    noteIds.set(key, nth + 1);
    const t = {
      id: "note-" + key + "-" + nth,
      scope:
        n.scope === "project" || n.scope === "keyword" ? n.scope : "global",
      projectId: n.projectId,
      projectName: clean(n.projectName, 50),
      topic: clean(n.topic, 40),
      source: clean(n.source, 80),
      kind: n.kind === "否决" ? "避免" : clean(n.kind, 10),
      text: clean(n.text, 800),
      match: [],
      facets: [],
      votes: 1,
      why: "品牌记忆",
      date: Number(n.date) || 0,
    };
    if (!map.has(group(t))) map.set(group(t), t);
  }
  const score = (t) =>
    (isRule(t.kind) ? 100 : 0) +
    (t.scope !== "global" ? 24 : 0) +
    t.match.length * 3 +
    Math.min(7, t.votes) * 2;
  const ranked = [...map.values()].sort(
    (a, b) => score(b) - score(a) || b.date - a.date,
  );
  // Keep the entire visible text of every matching entry we send. Never silently truncate a prohibition.
  const picks = [];
  let length = 0;
  for (const t of ranked) {
    const line = lineFor(t);
    if (
      length + line.length + (picks.length ? 1 : 0) > 3300 ||
      picks.length >= 16
    )
      continue;
    picks.push(t);
    length += line.length + (picks.length > 1 ? 1 : 0);
  }
  return { picks, total: ranked.length };
}
export function lineFor(t) {
  const owner = isRule(t.kind)
    ? "林里"
    : t.why === "品牌记忆"
      ? "品牌记录"
      : "个人";
  return (
    owner +
    "·" +
    t.kind +
    (t.votes > 1 ? "（" + t.votes + " 次确认）" : "") +
    (t.facets?.length ? " / " + t.facets.join("、") : "") +
    "　" +
    t.text
  );
}
export const memoryText = (list) => list.map(lineFor).join("\n");
export function selectionSummary(picks) {
  const rules = picks.filter((t) => isRule(t.kind)).length,
    notes = picks.filter((t) => !isRule(t.kind) && t.why === "品牌记忆").length;
  return [
    "林里要求 " + rules,
    "个人偏好 " + (picks.length - rules - notes),
    notes ? "品牌记录 " + notes : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
// Capture the exact wording, scope and reason at send time. Never include a thumbnail.
export function snapshot(picks) {
  return picks.map((t) => ({
    line: lineFor(t),
    origin: t.why === "品牌记忆" ? "品牌记忆" : "审美档案",
    scope: scopeLabel(t),
    reason: t.why,
    source: t.source || "",
    version: t.date || 0,
    checked: false,
  }));
}
export function reviewSnapshot(items, picks) {
  const included = new Set(picks.map(lineFor));
  return items.map((t) => ({ ...t, inReview: included.has(t.line) }));
}
export function signalsFor(mem, id, text) {
  return shortlist(mem, id, text).picks.map((t) => ({
    kind: t.kind === "避免" ? "否决" : t.kind,
    text: t.text,
  }));
}
export function trendList(entries) {
  const counts = new Map();
  for (const e of entries) {
    if (e.paused || isRule(e.kind)) continue;
    const label = e.kind + " · " + e.text;
    counts.set(label, 1 + (counts.get(label) || 0));
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4);
}
