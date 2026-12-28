import { uid, makeBoard, photo, title, newLayer } from "./scene.mjs";
import { preview, native } from "./io.mjs";
import { raster, decode, png } from "./render.mjs";
import { badKey, clean, memoryText, lineFor } from "./taste.mjs";
import { recipeFor } from "./product.mjs";
import { profileText } from "./calibration.mjs";
import { checkBudget } from "./engine.mjs";

export const reportLabels = {
  brand: "杯型与字标",
  product: "真实与食欲",
  craft: "光影与审美",
  store: "门店远看",
  social: "社媒缩略图",
  novelty: "历史与辨识度",
};
export const outcome = {
  keep: "建议保留",
  revise: "建议修改",
  check: "请人工核对",
};
export function verifiedPlan(data) {
  const keys = [
    "concept",
    "strategy",
    "art",
    "rationale",
    "risk",
    "headline",
    "sub",
    "prompt",
    "ink",
  ];
  if (
    !data ||
    keys.some((k) => typeof data[k] !== "string" || badKey(data[k])) ||
    !data.prompt.trim() ||
    !data.concept.trim() ||
    !data.strategy.trim() ||
    data.prompt.length > 12000
  )
    throw Error("总监方案缺少必要信息或提示词过长，未发起生图。");
  return Object.fromEntries(
    keys.map((k) => [k, clean(data[k], k === "prompt" ? 12000 : 450)]),
  );
}
export function verifiedReview(r) {
  if (
    !r ||
    !Object.hasOwn(outcome, r.verdict) ||
    [...Object.keys(reportLabels), "summary", "fix"].some(
      (k) =>
        typeof r[k] !== "string" ||
        badKey(r[k]) ||
        (!r[k].trim() && (k !== "fix" || r.verdict === "revise")),
    )
  )
    throw Error("复核项不完整，需人工确认。");
  return Object.fromEntries(
    [...Object.keys(reportLabels), "summary", "fix", "verdict"].map((k) => [
      k,
      clean(r[k], 700),
    ]),
  );
}
export function recent(doc) {
  return doc.messages
    .filter((m) => !m.sample && !m.example && !m.once)
    .slice(-8)
    .map((m) => (m.user ? "用户 " : "助手 ") + clean(m.text, 360));
}
export function projectContext(doc) {
  const brief = doc.lab?.brief || {};
  const context = Object.fromEntries(
    [
      "product",
      "goal",
      "headline",
      "region",
      "date",
      "price",
      "selling",
      "channel",
    ]
      .filter((k) => brief[k] && clean(String(brief[k])))
      .map((k) => [k, clean(String(brief[k]), 240)]),
  );
  const spec = recipeFor({ ...brief, recipe: doc.lab?.recipe });
  return spec ? { ...context, 已确认产品: spec } : context;
}
export const contextFor = (doc, text) =>
  [
    text,
    ...["product", "channel", "goal", "headline", "selling"].map((k) =>
      clean(doc.lab?.brief?.[k], 240),
    ),
  ].join(" ");
export function useText(s) {
  if (!s?.trim() || s.length > 12000 || badKey(s))
    throw Error("请填写 12000 字内的提示词，并移除疑似密钥。");
  return s.trim();
}
export const planCounts = (mode, repeat = false) =>
  mode === "director"
    ? [repeat ? 3 : 2, repeat ? 2 : 1]
    : mode === "auto"
      ? [1, 1]
      : mode === "chat"
        ? [1, 0]
        : [0, 1];
export const renderTask = (mode, prompt, quality, size, calls, more = {}) => ({
  mode,
  prompt,
  quality,
  size,
  calls,
  ...more,
});
function makeArt(item, plan, withType, iteration) {
  const layers = [photo(item.id, { name: "主视觉底图" })];
  if (withType) {
    const ink = /^#[\da-f]{6}$/i.test(plan.ink) ? plan.ink : "#154E33";
    layers.push(
      newLayer("logo", "林里字标", 0.5, 0.055, 0.15, 0.04, {
        color: ink,
        role: "logo",
      }),
    );
    if (plan.headline.trim())
      layers.push(
        title(plan.headline.trim(), 0.5, 0.146, 0.85, 0.093, "heavy", ink),
      );
    if (plan.sub.trim())
      layers.push(
        title(plan.sub.trim(), 0.5, 0.232, 0.82, 0.038, "soft", ink, "sub"),
      );
  }
  return makeBoard(
    {
      name: plan.concept.slice(0, 30) + (iteration ? " · 精修" : " · 首稿"),
      w: item.w,
      h: item.h,
      key: "image",
    },
    layers,
  );
}
async function refSet({ doc, board, reference, choices }) {
  const labels = [],
    imgs = [];
  let source;
  if (choices.composition && choices.useSource) board = choices.composition;
  if (choices.librarySource) reference = choices.librarySource;
  if (choices.useSource && (reference || board)) {
    source = reference
      ? await preview(reference.src, 1600)
      : png(await raster(board, doc.assets, { max: 1600 }));
    labels.push("主参考图，参考产品、画面与用户明确要求保留的细节");
    imgs.push(await preview(source, 960));
  }
  for (const p of choices.picks
    .filter((t) => t.thumb && choices.visual.includes(t.id))
    .slice(0, 2)) {
    labels.push("历史审美样本，仅对照该维度　" + lineFor(p));
    imgs.push(p.thumb);
  }
  for (const sample of (choices.history || []).slice(
    0,
    source ? 3 - imgs.length : 2 - imgs.length,
  )) {
    labels.push("林里历史定稿，用于比较相似性，避免照搬。" + sample.text);
    imgs.push(await preview(sample.thumb, 768));
  }
  return { labels, imgs, source };
}
export function assertActive(signal) {
  if (signal.aborted) throw Error("已停止任务");
}
export async function direct(values) {
  const { doc, text, choices, progress, signal, task, proof, ratio, quality } =
    values;
  const { picks, autoFix, typeset } = choices;
  if (doc.boards.length + (autoFix ? 2 : 1) > 350)
    throw Error("当前工程画板接近 350 张上限，请拆分项目。");
  const restored = values.restored;
  if (!restored) checkBudget(task, ...planCounts("director", autoFix));
  progress("1 / 3　整理品牌记忆与创意方案…");
  const { labels, imgs, source } = restored?.resume ?? (await refSet(values));
  const initial = {
    本次需求: text,
    项目资料: projectContext(doc),
    近期对话: choices.explore ? [] : recent(doc),
    本次例外: choices.once
      ? "本次改稿中的个人要求优先于历史个人偏好，保留林里规范。"
      : undefined,
    本轮偏好: choices.explore
      ? "探索新方向，仅遵守品牌规范和本次需求"
      : profileText(picks),
    品牌与审美: memoryText(picks),
    参考图顺序: labels,
    尺寸: ratio,
    独立排版: typeset
      ? "上方28%由本地添加独立字标、标题和副标题"
      : "不另加文字图层",
  };
  assertActive(signal);
  const plan =
    restored?.plan ??
    verifiedPlan(
      await native(
        "direction",
        { text: JSON.stringify(initial), images: imgs },
        task,
      ),
    );
  assertActive(signal);
  if (!restored) await values.recordUse?.(picks, plan.concept);
  const approved = await proof(
    restored ?? {
      resume: { text, labels, imgs, source, project: initial.项目资料 },
      mode: "director",
      plan,
      prompt: plan.prompt,
      choices,
      ratio,
      quality,
      task,
      preview: imgs[0],
      hasSource: !!source,
    },
  );
  assertActive(signal);
  const finalPlan = {
    ...plan,
    headline: approved.headline,
    sub: approved.sub,
    ink: approved.ink,
  };
  const prompt = useText(approved.prompt);
  checkBudget(task, autoFix ? 2 : 1, autoFix ? 2 : 1);
  const boards = [],
    assets = {},
    passes = [];
  let sequence = "首稿",
    failure = "";
  let next = prompt,
    image = source;
  try {
    for (let pass = 0; pass <= +autoFix; pass++) {
      sequence = pass ? "精修" : "首稿";
      progress(pass ? "根据复核修正底图，保留首稿…" : "2 / 3　绘制主视觉…");
      assertActive(signal);
      const result = await native(
        "image",
        { prompt: next, quality, size: ratio, image },
        task,
      );
      const img = await decode(result.src);
      const item = {
        id: uid(),
        name: plan.concept.slice(0, 30) + " · " + sequence,
        src: result.src,
        w: img.width,
        h: img.height,
      };
      const board = makeArt(item, finalPlan, typeset, pass);
      assets[item.id] = item;
      boards.push(board);
      const run = { id: board.id, prompt: next, stage: sequence };
      passes.push(run);
      assertActive(signal);
      progress(
        pass ? "复核精修稿与缩略图…" : "3 / 3　核对杯型、食欲感与渠道表现…",
      );
      const full = (await raster(board, assets, { max: 1280 })).toDataURL(
        "image/jpeg",
        0.92,
      );
      const thumb = await preview(full, 220);
      const review = {
        设计需求: text,
        产品资料: restored?.resume.project ?? initial.项目资料,
        审美约束: initial.品牌与审美,
        本轮偏好: initial.本轮偏好,
        设计意图: plan.strategy,
        应用指令: next,
        阶段: sequence,
        分层标题: typeset ? [finalPlan.headline, finalPlan.sub] : [],
        参考顺序: ["成稿", "缩略图", ...labels],
        首稿意见: pass ? passes[0].review.fix : "",
      };
      assertActive(signal);
      run.review = verifiedReview(
        await native(
          "critique",
          {
            text: JSON.stringify(review),
            images: [full, thumb, ...imgs],
          },
          task,
        ),
      );
      if (pass || !autoFix || run.review.verdict !== "revise") break;
      next = useText(
        "以这张首稿底图为准，仅调整指定细节。保留产品身份、字标、主体比例和其余构图。" +
          (typeset ? "顶部28%继续留白，不把后期标题叠入底图。" : "") +
          "\n修正要求\n" +
          run.review.fix +
          "\n原设计要求\n" +
          prompt,
      );
      image = await preview(item.src, 1600);
    }
  } catch (e) {
    if (!boards.length) throw e;
    const stage = passes.at(-1)?.review ? "精修" : sequence + "复核";
    failure = signal.aborted
      ? "已停止后续请求。"
      : stage + "未完成。" + clean(e?.message || String(e), 240);
  }
  const last = passes.at(-1).review;
  return {
    newBoards: boards,
    assets,
    retained: true,
    reply:
      (boards.length === 2 ? "首稿和精修稿已分别保留。" : "首稿已保留。") +
      (last ? last.summary : "请人工核对。") +
      (failure ? "\n" + failure : ""),
    record: renderTask("director", prompt, quality, ratio, task.calls, {
      strategy: plan.strategy,
      art: plan.art,
      memoryCount: picks.length,
      passes,
      failure,
    }),
  };
}
