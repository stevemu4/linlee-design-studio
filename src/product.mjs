import { clean } from "./taste.mjs";
export const productFields = {
  base: "茶底",
  ingredients: "实际配料",
  cup: "杯型与容量",
  appearance: "颜色与分层",
  omit: "不可出现",
  source: "核准来源",
};
export function recipeFor(brief = {}) {
  const name = clean(brief.product, 100),
    r = brief.recipe;
  if (!name || !r || r.product !== name || brief.product !== name) return "";
  const facts = Object.entries(productFields)
    .filter(([k]) => clean(r[k], 120))
    .map(([k, label]) => label + "＝" + clean(r[k], 120));
  return facts.length
    ? "已确认产品资料（仅适用" +
        name +
        "） " +
        facts.join("，") +
        "。未提供的配料、容量及卖点不得补写。"
    : "";
}
export function inspectCopy(board, brief = {}) {
  const issues = [];
  const confirmed = recipeFor(brief);
  for (const l of board?.layers || []) {
    if (l.kind !== "text" || l.hidden || !l.text) continue;
    const flag = (matched, tip) =>
      issues.push({ layer: l.name || "文字", matched, tip });
    for (const [re, tip] of [
      [
        /销量第一|排名第一|全国第一|全网第一|行业第一|唯一指定|全网最低|最畅销/g,
        "核实范围、时间和依据",
      ],
      [
        /治愈疾病|降血糖|燃脂|排毒|减肥|零糖|无糖|零卡|0糖|0卡/g,
        "核对产品资料和宣传依据",
      ],
    ])
      for (const m of l.text.matchAll(re)) flag(m[0], tip);
    if (!confirmed) continue;
    const ml = (txt) => String(txt || "").match(/(\d+)\s*(?:ml|毫升)/i)?.[1];
    if (
      ml(brief.recipe.cup) &&
      ml(l.text) &&
      ml(brief.recipe.cup) !== ml(l.text)
    )
      flag(ml(l.text) + "ml", "与确认杯型不符");
    for (const x of clean(brief.recipe.omit, 120)
      .split(/[、，,；;]/)
      .map((s) => s.trim())
      .filter(Boolean))
      if (l.text.includes(x)) flag(x, "产品资料要求避免");
  }
  return issues;
}
