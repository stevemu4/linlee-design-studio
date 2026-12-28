import { MemoryStatus } from "./MemoryPanel.jsx";
import { References } from "./References.jsx";
import React, { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookHeart,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Sparkles,
  ThumbsDown,
  WandSparkles,
  Zap,
} from "lucide-react";
import { Modal, Pic } from "./components.jsx";
import {
  config,
  memory,
  setConfig,
  checkBudget,
  newTask,
  estimate,
} from "./engine.mjs";
import { baseAssets } from "./scene.mjs";
import { modeNames } from "./assistant.mjs";
import {
  clean,
  lineFor,
  shortlist,
  badKey,
  selectionSummary,
} from "./taste.mjs";
import {
  contextFor,
  planCounts,
  outcome,
  reportLabels,
  projectContext,
} from "./direction.mjs";

export const modeMenu = [
  ["draw", Zap, "按原话出图，适合快速试想法"],
  ["auto", WandSparkles, "理解上下文，优化提示词并分层排版"],
  ["director", Sparkles, "参考审美档案，策划、出图并复核"],
  ["chat", MessageCircle, "讨论创意或点评画面，不生成图片"],
  ["local", ClipboardList, "使用已有素材，离线排版与改字"],
];
const names = { low: "草稿", medium: "标准", high: "精细" };
const ratios = {
  "1024x1024": "方图 1∶1",
  "960x1280": "竖图 3∶4",
  "1536x864": "横图 16∶9",
  "864x1536": "竖图 9∶16",
};
const flip = (list, id) =>
  list.includes(id) ? list.filter((i) => i !== id) : [...list, id];

export function OutputFields({ ratio, setRatio, quality, setQuality }) {
  return (
    <>
      <label>
        生图比例
        <select value={ratio} onChange={(e) => setRatio(e.target.value)}>
          {Object.entries(ratios).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        图像质量
        <select value={quality} onChange={(e) => setQuality(e.target.value)}>
          {Object.entries(names).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
export function CreationPrefs({ mode, settings }) {
  const [values, set] = useState(config);
  const update = (p) => {
    setConfig(p);
    set(config());
  };
  return (
    <div className="crPrefs">
      {mode === "director" ? (
        <small>总监出图前会请你确认方案和提示词。</small>
      ) : (
        (mode === "auto" || mode === "draw") && (
          <label>
            出图前编辑提示词
            <input
              type="checkbox"
              checked={!!values[mode === "auto" ? "proof" : "quickProof"]}
              onChange={(e) =>
                update({
                  [mode === "auto" ? "proof" : "quickProof"]: e.target.checked,
                })
              }
            />
          </label>
        )
      )}
      <label>
        单次任务上限（元）
        <input
          type="number"
          step=".01"
          min="0"
          placeholder="不限"
          value={values.taskLimit}
          onChange={(e) =>
            update({
              taskLimit:
                e.target.value === "" ? "" : Math.max(+e.target.value, 0),
            })
          }
        />
      </label>
      <button className="crLink" onClick={settings}>
        预估单价与总预算 <ChevronRight size={14} />
      </button>
    </div>
  );
}
export function CreatorStrip({ doc, board, mode, draft, taste, setup, busy }) {
  const hits = shortlist(
    memory,
    doc.id,
    contextFor(doc, draft),
    doc.lab?.brief,
  ).picks;
  const n = memory.tastes.filter((t) => !t.paused).length;
  return (
    <div className="crStrip">
      <button
        disabled={busy}
        onClick={() => taste(board || null)}
        title="管理跨项目偏好和林里规范"
      >
        <BookHeart size={14} />
        审美档案{n > 0 ? " · " + n : ""}
      </button>
      <span className="grow" />
      {mode === "director" ? (
        <>
          {board && (
            <>
              <button
                className="fastVote"
                title="喜欢"
                aria-label="喜欢"
                disabled={busy}
                onClick={() => taste(board, "喜欢")}
              >
                <Heart size={15} />
              </button>
              <button
                className="fastVote"
                title="避开"
                aria-label="避开"
                disabled={busy}
                onClick={() => taste(board, "避免")}
              >
                <ThumbsDown size={15} />
              </button>
            </>
          )}
          <button className="crLink" disabled={busy} onClick={setup}>
            {hits.length ? "可参考 " + hits.length + " 条" : "设置创意任务"}
            <ChevronRight size={13} />
          </button>
        </>
      ) : board ? (
        <>
          <button disabled={busy} onClick={() => taste(board, "喜欢")}>
            <Heart size={14} />
            喜欢
          </button>
          <button disabled={busy} onClick={() => taste(board, "避免")}>
            <ThumbsDown size={14} />
            避开
          </button>
        </>
      ) : (
        <small>
          {mode === "draw"
            ? "原话直出"
            : mode === "auto"
              ? "先规划再生成"
              : "跨项目复用"}
        </small>
      )}
    </div>
  );
}

function CrSteps({ step }) {
  return (
    <div className="crSteps">
      {["创作要求", "确认指令", "出图与复核"].map((n, i) => (
        <div
          key={n}
          className={i === step ? "current" : i < step ? "done" : ""}
        >
          <i>{i < step ? <Check size={12} /> : i + 1}</i>
          {n}
        </div>
      ))}
    </div>
  );
}

export function DirectorSetup({
  doc,
  board,
  attach,
  draft,
  setDraft,
  quality,
  setQuality,
  ratio,
  setRatio,
  close,
  start,
  online,
  connect,
  settings,
  taste,
  initial = {},
}) {
  const direction = initial.direction;
  const [excluded, omit] = useState(initial.excluded || []),
    [visual, pin] = useState(initial.visual || []),
    [typeset, layout] = useState(
      initial.typeset ??
        (/海报|主视觉|封面/.test(draft) && !/纯图|无字|不要文字/.test(draft)),
    ),
    [useSource, use] = useState(initial.useSource ?? !!attach),
    [limit, cap] = useState(initial.limit ?? config().taskLimit),
    [autoFix, improve] = useState(initial.autoFix || false);
  const [pickedSource, selectSource] = useState(initial.pickedSource || "");
  const catalog = [
    ...memory.files.filter((i) => i.src && i.type !== "历史定稿"),
    ...[doc.lab?.brief?.asset, doc.lab?.ref?.id]
      .map((id) => id && doc.assets[id])
      .filter(Boolean),
    ...["tea", "guava", "brand", "duck"].map((id) => ({
      id,
      src: window.ART[id],
      name: baseAssets[id],
      type: "内置示例",
    })),
  ].filter((f, i, all) => f.src && all.findIndex((x) => x.id === f.id) === i);
  const librarySource = catalog.find((i) => i.id === pickedSource);
  const archives = memory.files
    .filter((a) => a.type === "历史定稿" && a.src)
    .map((a) => ({
      id: "archive-" + a.id,
      kind: "定稿对照",
      text: clean(a.name, 70),
      votes: 1,
      thumb: a.src,
      why: "历史定稿",
    }));
  const [explore, setExplore] = useState(!!initial.explore);
  const pool = shortlist(memory, doc.id, contextFor(doc, draft), {
    ...doc.lab?.brief,
    explore,
  });
  const picks = pool.picks.filter((t) => !excluded.includes(t.id));
  const refs = visual.filter((id) =>
    [...picks, ...(explore ? [] : archives)].some(
      (t) => t.id === id && t.thumb,
    ),
  );
  const history = explore ? [] : archives.filter((a) => refs.includes(a.id));
  const counts = planCounts("director", autoFix);
  const quote = estimate(...counts),
    brief = projectContext(doc);
  const opts = {
    direction,
    explore,
    once: initial.once,
    visual: refs,
    excluded,
    typeset,
    useSource,
    autoFix,
    limit,
    pickedSource,
  };
  let trouble = "";
  try {
    checkBudget(newTask("director", limit, autoFix), ...counts);
  } catch (e) {
    trouble = e.message;
  }
  if (pool.blocked) trouble = pool.blocked;
  if (badKey(draft)) trouble = "请先移除疑似密钥。";
  if (draft.length > 4000) trouble = "请将创意需求控制在 4000 字内。";
  return (
    <Modal
      title="创意总监"
      close={close}
      width={920}
      foot={
        <>
          <div className="crSum">
            最多 {counts[0] + counts[1]} 次请求 · {quote.label}
            <small>
              策划发给 OpenAI · 需求、项目资料、
              {!explore ? "最近 8 条对话、" : ""}
              {picks.length} 条参考、
              {refs.length + Number(!!(librarySource || useSource))} 张图
            </small>
          </div>
          <span className="grow" />
          <button className="soft" onClick={close}>
            {direction ? "返回五案" : "返回"}
          </button>
          {online ? (
            <button
              className="primary"
              disabled={!!trouble || !draft.trim()}
              onClick={() =>
                start({
                  ...opts,
                  composition: direction?.board,
                  picks,
                  history,
                  librarySource,
                  useSource: !!librarySource || useSource,
                })
              }
            >
              制定方案 <ArrowRight size={15} />
            </button>
          ) : (
            <button className="primary" onClick={() => connect(opts)}>
              连接模型
            </button>
          )}
        </>
      }
    >
      <div className="cr crStack">
        <CrSteps step={0} />
        <div className="crGrid">
          <div className="crStack">
            <label className="crField">
              这次想让顾客记住什么？
              <textarea
                aria-label="总监需求"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={4000}
                rows={4}
                placeholder="做一张白桃柠檬茶上新海报，像夏日午后的第一口，想要轻盈、有食欲。"
              />
            </label>
            {initial.once && (
              <small className="once">
                仅限本次改稿。此轮对话会留在工程里，后续策划不会引用，也不会加入审美档案。
              </small>
            )}
            {Object.keys(brief).length > 0 && (
              <details className="crDetail">
                <summary>已带入上市资料 · {brief.product || doc.name}</summary>
                <p>{Object.values(brief).join("　")}</p>
              </details>
            )}
            {direction && (
              <div className="crSource fromIdea">
                <Pic b={direction.board} assets={doc.assets} max={136} />
                <span className="grow">
                  <b>
                    {direction.label} · {direction.board.concept.name}
                  </b>
                  <small>
                    {librarySource
                      ? "仅沿用方向文字，主图使用所选素材"
                      : useSource
                        ? "构图预览将发送给策划、出图和复核"
                        : "仅沿用文字方向，不发送方案图"}
                  </small>
                </span>
                <label className="crChoice">
                  <input
                    type="checkbox"
                    checked={useSource && !librarySource}
                    onChange={(e) => {
                      use(e.target.checked);
                      selectSource("");
                    }}
                  />
                  同时参考构图
                </label>
              </div>
            )}
            <label className="crField">
              主参考素材
              <select
                aria-label="主参考素材"
                value={pickedSource}
                onChange={(e) => {
                  selectSource(e.target.value);
                  use(false);
                }}
              >
                <option value="">
                  {attach || board
                    ? "从附件或画板中选择"
                    : "按文字生成，可选品牌素材"}
                </option>
                {catalog.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.type || "项目素材"} · {a.name}
                  </option>
                ))}
              </select>
            </label>
            {librarySource && (
              <div className="crSource">
                <img src={librarySource.src} />
                <span className="grow">
                  <b>{librarySource.name}</b>
                  <small>作为主参考发送给模型。杯型以实物为准。</small>
                </span>
                <button className="crLink" onClick={() => selectSource("")}>
                  移除
                </button>
              </div>
            )}
            {!librarySource && (attach || board) && (
              <label className="crSource">
                {attach ? (
                  <img src={attach.src} />
                ) : (
                  <Pic b={board} assets={doc.assets} max={136} />
                )}
                <span className="grow">
                  <b>沿用{attach ? "附件" : "当前画板"}作主参考</b>
                  <small>{(attach || board).name}</small>
                </span>
                <input
                  type="checkbox"
                  checked={useSource}
                  onChange={(e) => use(e.target.checked)}
                />
              </label>
            )}
            <div className="crOutputs">
              <OutputFields {...{ ratio, setRatio, quality, setQuality }} />
            </div>
            <label className="crChoice">
              <input
                type="checkbox"
                checked={typeset}
                onChange={(e) => layout(e.target.checked)}
              />
              <span>
                分层海报
                <small>把字标、主副标题独立放在上方，生成后可编辑。</small>
              </span>
            </label>
            <label className="crChoice">
              <input
                type="checkbox"
                checked={autoFix}
                onChange={(e) => improve(e.target.checked)}
              />
              <span>
                按复核建议自动精修一次
                <small>有可修正问题才追加一张图和一次复核，首稿保留。</small>
              </span>
            </label>
          </div>
          <div className="crStack crTint">
            <div className="crRow">
              <BookHeart size={17} />
              <b>本次参考 · {picks.length}</b>
              <span className="grow" />
              <button className="crLink" onClick={() => taste(opts)}>
                管理偏好
              </button>
            </div>
            <label className="crChoice">
              <input
                type="checkbox"
                checked={explore}
                onChange={(e) => {
                  setExplore(e.target.checked);
                  pin([]);
                }}
              />
              <span>
                探索新方向<small>保留品牌要求，不带个人偏好和近期对话。</small>
              </span>
            </label>
            <MemoryStatus pool={pool} picks={picks} />
            {pool.picks.length ? (
              <>
                <small>
                  {selectionSummary(picks)} · 取消勾选仅影响这次任务。
                  {pool.total > pool.picks.length
                    ? "另有 " +
                      (pool.total - pool.picks.length) +
                      " 条超出容量，未发送。"
                    : ""}
                </small>
                <div className="crScroll">
                  {pool.picks.map((t) => (
                    <div key={t.id} className="crMemory">
                      <label className="crChoice">
                        <input
                          type="checkbox"
                          checked={!excluded.includes(t.id)}
                          onChange={() => {
                            omit(flip(excluded, t.id));
                            pin(visual.filter((id) => id !== t.id));
                          }}
                        />
                        <span>
                          {lineFor(t)}
                          <small>{t.why}</small>
                        </span>
                      </label>
                      {t.thumb && (
                        <button
                          className="crVisual"
                          disabled={
                            excluded.includes(t.id) ||
                            (!refs.includes(t.id) && refs.length >= 2)
                          }
                          aria-pressed={refs.includes(t.id)}
                          onClick={() => pin(flip(refs, t.id))}
                        >
                          <img src={t.thumb} />
                          {refs.includes(t.id) ? "已附样图" : "附上样图"}
                          {refs.includes(t.id) && <Check size={12} />}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {pool.total > pool.picks.length && (
                  <small>
                    另有 {pool.total - pool.picks.length}{" "}
                    条未带入。请核对关键规范。
                  </small>
                )}
              </>
            ) : (
              <div className="crEmpty">
                <BookHeart size={22} />
                <b>从你的第一条偏好开始</b>
                <small>
                  例如喜欢自然侧光，或不要大面积荧光色。也可以先出图，再告诉总监哪里合你心意。
                </small>
                <button className="soft" onClick={() => taste(opts, "喜欢")}>
                  添加偏好
                </button>
              </div>
            )}
            {!!archives.length && !explore && (
              <details className="crDetail">
                <summary>历史定稿对照 · 已选 {history.length}</summary>
                <div className="crScroll">
                  {archives.map((a) => (
                    <div key={a.id} className="crMemory">
                      <label className="crChoice">
                        <input
                          type="checkbox"
                          checked={refs.includes(a.id)}
                          disabled={!refs.includes(a.id) && refs.length >= 2}
                          onChange={() => pin(flip(refs, a.id))}
                        />
                        {a.text}
                      </label>
                      <img className="crThumb" src={a.thumb} />
                    </div>
                  ))}
                </div>
                <small>
                  给总监做对比，避免重复过去的构图。和审美样图共用两个名额。
                </small>
              </details>
            )}
            <div className="crBudget">
              <label>
                本次上限（元）
                <input
                  type="number"
                  value={limit}
                  min="0"
                  step=".01"
                  placeholder="不限"
                  onChange={(e) => cap(e.target.value)}
                />
              </label>
              <button className="crLink" onClick={() => settings(opts)}>
                设置单价与本机总预算 <ChevronRight size={14} />
              </button>
              <small>按自定均价预估，0 或留空不限。实际费用以账单为准。</small>
              {trouble && <div className="crError">{trouble}</div>}
            </div>
          </div>
        </div>
        <small>
          审美样图与历史定稿合计最多 2 张，仅用于策划和复核。出图前可再改指令。
        </small>
      </div>
    </Modal>
  );
}
export function Proof({
  value,
  reply,
  cancel,
  discard,
  save,
  saveState,
  online,
}) {
  const { mode, plan, choices, ratio, quality, task, preview, hasSource } =
    value;
  const [sure, confirm] = useState(false);
  const [prompt, write] = useState(value.edited?.prompt ?? value.prompt),
    [headline, head] = useState(value.edited?.headline ?? plan.headline ?? ""),
    [sub, tagline] = useState(value.edited?.sub ?? plan.sub ?? ""),
    [ink, color] = useState(
      value.edited?.ink ??
        (/^#[0-9a-f]{6}$/i.test(plan.ink) ? plan.ink : "#164c35"),
    );
  React.useLayoutEffect(() => {
    save({ prompt, headline, sub, ink });
  }, [prompt, headline, sub, ink]);
  const dir = mode === "director";
  const issue =
    !prompt.trim() ||
    prompt.length > 12000 ||
    [prompt, headline, sub].some(badKey);
  let cost, block;
  try {
    cost = checkBudget(
      task,
      dir ? (choices.autoFix ? 2 : 1) : 0,
      dir && choices.autoFix ? 2 : 1,
    ).label;
  } catch (e) {
    block = e.message;
  }
  return (
    <Modal
      title={dir ? "创意总监 · 确认方案" : modeNames[mode] + " · 确认提示词"}
      width={dir ? 884 : 682}
      close={cancel}
      foot={
        <>
          <div className="crSum">
            已请求 {task.calls} 次
            <small>{cost ? "后续 · " + cost : "后续已拦截"}</small>
          </div>
          <span className="grow" />
          <button className="soft" onClick={cancel}>
            稍后继续
          </button>
          <button
            className="primary"
            disabled={!online || issue || !!block}
            onClick={() => reply({ prompt, headline, sub, ink })}
          >
            {dir ? "生成并复核" : "确认生成"}
            <ArrowRight size={14} />
          </button>
        </>
      }
    >
      <div className="cr crStack">
        {dir && <CrSteps step={1} />}
        <div className="draftInfo">
          <span role="status">
            {saveState}
            {value.edited ? " · 已恢复，不重复策划" : ""}
          </span>
          <button className="crLink" onClick={() => confirm(!sure)}>
            {sure ? "保留" : "丢弃草稿"}
          </button>
          {sure && (
            <button className="dangerText" onClick={discard}>
              确认丢弃
            </button>
          )}
        </div>
        {!online && (
          <div className="crError">
            当前离线，可以继续改稿。点「稍后继续」，从草稿列表连接模型后再出图。
          </div>
        )}
        {value.retry && (
          <div className="crError">
            之前已提交过出图请求，可能已扣费。再次确认会发起新的请求，预算包含此前的预估开销。
          </div>
        )}
        {value.stale && (
          <div className="crError" role="alert">
            原参考已变更，后续复核不再附带失效的偏好或历史样图。请检查提示词和参考内容再确认。
          </div>
        )}
        <div className={dir ? "crGrid crProof" : "crStack"}>
          {dir && (
            <div className="crStack crTint">
              <h2>{plan.concept}</h2>
              {[
                ["创意策略", plan.strategy],
                ["画面设计", plan.art],
                ["如何运用偏好", plan.rationale],
                ["待核对", plan.risk],
              ].map(
                ([k, v]) =>
                  v && (
                    <div key={k}>
                      <b>{k}</b>
                      <p>{v}</p>
                    </div>
                  ),
              )}
            </div>
          )}
          <div className="crStack">
            <div className="crRow">
              {preview && hasSource && (
                <img className="crThumb" src={preview} />
              )}
              <b>
                {ratio} · {names[quality]}
                {hasSource ? " · 含参考图" : ""}
              </b>
              <span className="grow" />
              <button className="crLink" onClick={() => write(value.prompt)}>
                还原指令
              </button>
            </div>
            <label className="crField">
              发给图像模型的完整提示词
              <textarea
                aria-label="最终提示词"
                maxLength={12000}
                value={prompt}
                onChange={(e) => write(e.target.value)}
                rows={dir ? 9 : 7}
              />
            </label>
            {choices.typeset && (
              <div className="crStack crType">
                <label className="crField">
                  独立主标题
                  <input
                    aria-label="独立主标题"
                    maxLength={24}
                    value={headline}
                    onChange={(e) => head(e.target.value)}
                  />
                </label>
                <div className="crRow">
                  <label className="crField grow">
                    独立副标题
                    <input
                      aria-label="独立副标题"
                      maxLength={38}
                      value={sub}
                      onChange={(e) => tagline(e.target.value)}
                    />
                  </label>
                  <label className="crField">
                    字色
                    <input
                      type="color"
                      value={ink}
                      onChange={(e) => color(e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}
            {!!choices.picks.length && (
              <details className="crDetail">
                <summary>参考了 {choices.picks.length} 条记忆</summary>
                {choices.picks.map((t) => (
                  <p key={t.id}>{lineFor(t)}</p>
                ))}
              </details>
            )}
            {!!choices.history?.length && (
              <small>
                历史对照 · {choices.history.map((t) => t.text).join("、")}
              </small>
            )}
            <small>
              出图成功后指令随工程保存。
              {dir ? "生成后将自动复核成稿和缩略图。" : ""}
              已发出的模型请求会计入使用记录。
            </small>
            {(issue || block) && (
              <div className="crError">
                {block || "请检查指令长度及敏感信息。"}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function RecordCard({ record, onOpen }) {
  if (!record) return null;
  const verdict = record.passes?.at(-1)?.review?.verdict;
  const label = record.failure
    ? "部分完成"
    : verdict
      ? outcome[verdict]
      : "查看提示词";
  return (
    <button className="crRecord" onClick={onOpen}>
      {verdict && !record.failure ? (
        <BadgeCheck size={16} />
      ) : record.failure ? (
        <CircleAlert size={16} />
      ) : (
        <ClipboardList size={16} />
      )}
      <span className="grow">
        {modeNames[record.mode]} · {label}
      </span>
      {record.demo ? "示例" : record.calls + " 次"}
      <ChevronRight size={14} />
    </button>
  );
}

export function Report({ record, doc, close, taste, reuse, focus }) {
  const tabs = record.passes || [{ id: record.boardId, prompt: record.prompt }];
  const [idx, choose] = useState(tabs.length - 1);
  const pass = tabs[idx],
    board = doc.boards.find((b) => b.id === pass.id);
  const r = pass.review;
  const [edited, setEdited] = useState({});
  const prompt = edited[idx] ?? pass.prompt;
  return (
    <Modal
      title={modeNames[record.mode] + " · 创作记录"}
      width={record.passes ? 892 : 686}
      close={close}
      foot={
        <>
          <button
            className="soft"
            disabled={!board}
            onClick={() => taste(board, "喜欢")}
          >
            <Heart size={15} />
            喜欢
          </button>
          <button
            className="soft"
            disabled={!board}
            onClick={() => taste(board, "避免")}
          >
            <ThumbsDown size={15} />
            避开
          </button>
          <span className="grow" />
          {r?.verdict === "revise" && board && (
            <button className="soft" onClick={() => reuse(r.fix, board)}>
              按建议再创作
            </button>
          )}
          <button
            className="primary"
            disabled={!prompt.trim() || badKey(prompt)}
            onClick={() => reuse(prompt)}
          >
            复用提示词
          </button>
        </>
      }
    >
      <div className="cr crStack">
        {record.demo && (
          <div className="crExample">
            互动示例 ·
            使用之前的青柠茶实测底图，策划、复核及请求次数均为演示。切换两版比较，点「喜欢」或「避开」试记一次偏好。
          </div>
        )}
        <div className="crRow">
          {tabs.length > 1 && (
            <div className="crGroup">
              {tabs.map((t, i) => (
                <button
                  key={i}
                  aria-pressed={i === idx}
                  onClick={() => choose(i)}
                >
                  {t.stage}
                </button>
              ))}
            </div>
          )}
          <span className="grow" />
          <small>
            {record.size} · {names[record.quality]} · {record.calls} 次请求 ·{" "}
            {record.memoryCount || 0} 条参考
          </small>
        </div>
        {record.memoryCount > 0 && (
          <References project={doc.id} token={record.referenceId} />
        )}
        {record.failure && <div className="crError">{record.failure}</div>}
        <div className={record.passes ? "crGrid crProof" : "crStack"}>
          {record.passes && (
            <div className="crStack">
              {board && (
                <button
                  className="crBoard"
                  onClick={() => {
                    focus([board]);
                    close();
                  }}
                >
                  <Pic b={board} assets={doc.assets} max={700} />
                  <span>在画布查看</span>
                </button>
              )}
              {record.strategy && (
                <div>
                  <b>策略</b>
                  <p>{record.strategy}</p>
                </div>
              )}
              {record.art && (
                <div>
                  <b>画面设计</b>
                  <p>{record.art}</p>
                </div>
              )}
              <small>
                图片展示当前画板，复核对应生成时的版本，最终品牌与印刷细节请人工确认。
              </small>
            </div>
          )}
          <div className="crStack">
            {r ? (
              <>
                <div className="crTint">
                  <b>{outcome[r.verdict]}</b>
                  <p>{r.summary}</p>
                </div>
                {Object.entries(reportLabels).map(([k, label]) => (
                  <div className="crReview" key={k}>
                    <b>{label}</b>
                    <span>{r[k]}</span>
                  </div>
                ))}
                {!!r.fix && (
                  <div className="crFix">
                    <b>建议</b>
                    <p>{r.fix}</p>
                  </div>
                )}
              </>
            ) : (
              record.passes && (
                <p>这版还没有完整复核。你可以对选中画板发起新的设计评审。</p>
              )
            )}
            <details className="crDetail" open={!record.passes || !r}>
              <summary>查看或调整原始出图指令</summary>
              <textarea
                aria-label="复用指令"
                rows={6}
                value={prompt}
                maxLength={12000}
                onChange={(e) =>
                  setEdited({ ...edited, [idx]: e.target.value })
                }
              />
              <small>复用只填入输入框，保留原始记录。参考图可重新选择。</small>
            </details>
          </div>
        </div>
      </div>
    </Modal>
  );
}
