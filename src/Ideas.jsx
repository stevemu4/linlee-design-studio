import { MemoryStatus, ConsultationPreview } from "./MemoryPanel.jsx";
import { recipeFor, productFields } from "./product.mjs";
import { profileFor } from "./calibration.mjs";
import { rememberUse } from "./private.mjs";
import { contextFor } from "./direction.mjs";
import {
  mergeTaste,
  requireReady,
  selectionSummary,
  memoryText,
  shortlist,
  lineFor,
} from "./taste.mjs";
import React, { useState, useMemo } from "react";
import {
  ArrowRight,
  Plus,
  Sparkles,
  Check,
  LockKeyhole,
  Download,
  ArrowUpRight,
  Trash2,
  Blend,
  Search,
} from "lucide-react";
import {
  Panel,
  Bar,
  Field,
  Product,
  FileBtn,
  BoardPick,
  Asset,
  Thumb,
  Chips,
  useH,
  Tags,
  RefLink,
  ask,
  json,
  upload,
  saveJSON,
  screenShot,
  picture,
  Answer,
  clean,
} from "./ui.jsx";
import {
  uid,
  colors,
  fonts,
  baseAssets,
  makeBoard,
  newLayer,
  photo,
  title,
  sizes,
} from "./scene.mjs";
import {
  parseWorkshop,
  formats,
  launch,
  directions,
  concept,
  recommend,
  letter,
  pictureNames,
  status,
  channels,
} from "./workflow.mjs";
import {
  save,
  native,
  read,
  preview,
  fileName,
  exportFile,
  isKey,
  releaseZip,
} from "./io.mjs";
import {
  decode,
  makeCanvas,
  normalize,
  raster,
  srcFor,
  png,
} from "./render.mjs";
import catalog from "./catalog.json";
const opts = Object.entries;
const strip = (o) => Object.fromEntries(opts(o).filter(([k]) => k !== "asset"));
function Fields({ items }) {
  const { info, setBrief } = useH();
  return items.map(([k, label, mode, tip]) => (
    <Field
      key={k}
      label={label}
      type={mode || "text"}
      placeholder={tip}
      value={info[k]}
      on={(v) => setBrief({ [k]: v })}
    />
  ));
}
function RecipeEditor({ info, setRecipe }) {
  const confirmed = recipeFor(info);
  const [values, set] = useState(confirmed ? info.recipe : {});
  const dirty = Object.keys(productFields).some(
    (k) => (values[k] || "") !== (confirmed ? info.recipe[k] || "" : ""),
  );
  return (
    <Panel
      title="产品核对"
      extra={<span className="tag">{confirmed ? "已确认" : "待补充"}</span>}
    >
      <p>
        只填写研发资料或实拍能确认的内容。未填写的字段留空。只对当前产品「
        {info.product}」生效。
      </p>
      <div className="g2">
        {Object.entries(productFields).map(([k, label]) => (
          <Field
            key={k}
            label={label}
            maxLength={120}
            value={values[k]}
            placeholder="待确认"
            on={(v) => set({ ...values, [k]: v })}
          />
        ))}
      </div>
      <Bar>
        <button
          className="cta"
          disabled={
            !dirty ||
            !recipeFor({
              ...info,
              recipe: { ...values, product: info.product },
            })
          }
          onClick={() => setRecipe({ ...values, product: info.product })}
        >
          确认产品资料
        </button>
        {confirmed && (
          <button
            onClick={() => {
              setRecipe(null);
              set({});
            }}
          >
            撤销确认
          </button>
        )}
      </Bar>
      <small>
        {dirty
          ? "尚未确认修改。只有已确认版本会用于提案、智能规划和总监复核。"
          : confirmed || "不使用任何默认配方。"}
      </small>
    </Panel>
  );
}
export function Campaign() {
  const { doc, lab, setLab, setBrief, info, open, toast, run } = useH(),
    [list, set] = useState([]);
  const linked = doc.boards.filter((b) => b.linked);
  return (
    <>
      <div className="split">
        <div className="stack">
          <Panel
            title="产品资料"
            extra={<span className="tag">{linked.length} 张关联画板</span>}
          >
            <div className="g2">
              <Fields
                items={[
                  ["product", "产品名"],
                  ["headline", "主标题", null, "沿用创意主题或产品名"],
                  ["price", "到手价（元）", "number"],
                  ["date", "上市日", "date"],
                  ["region", "活动范围"],
                  ["channel", "主投渠道", null, "如门店灯箱、外卖商品图"],
                  ["budget", "项目预算（元）", "number"],
                ]}
              />
            </div>
            <Product />
            <Field
              area
              label="目标与创意要求"
              value={info.goal}
              on={(goal) => setBrief({ goal })}
            />
            <Bar>
              <button className="cta" onClick={() => open("director")}>
                查看创意方向 <ArrowRight size={14} />
              </button>
              <button onClick={() => open("collection")}>延展上市物料</button>
            </Bar>
          </Panel>
          <RecipeEditor
            key={info.product}
            info={{ ...info, recipe: lab.recipe }}
            setRecipe={(recipe) => {
              if (recipe && !lab.brief?.product)
                setBrief({ product: info.product });
              setLab({ recipe });
            }}
          />
          <Panel title="渠道补充文案">
            <p>以下内容用于新制物料。请用核实过的卖点、优惠和操作要求。</p>
            <div className="g2">
              <Fields
                items={[
                  ["point", "产品卖点"],
                  ["social", "社交短句"],
                  ["offer", "优惠规则"],
                  ["process", "操作指引"],
                  ["training", "培训重点"],
                ]}
              />
            </div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="品牌工作坊">
            <FileBtn
              accept=".json"
              on={async (f) => {
                let projects = parseWorkshop(await json(f));
                if (!projects.length) throw Error("未找到项目 ID 和名称");
                set(projects);
              }}
            >
              导入工作坊项目
            </FileBtn>
            {list.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setLab({ workshop: p });
                  setBrief({
                    product: p.name,
                    date: p.date,
                    goal: p.goal,
                    budget: p.budget,
                  });
                  set([]);
                }}
              >
                {p.name} · 读取
              </button>
            ))}
            {lab.workshop ? (
              <>
                <strong>
                  {lab.workshop.name} · {lab.workshop.code}
                </strong>
                <div className="scrollList">
                  {lab.workshop.tasks.map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                </div>
                <button
                  onClick={() =>
                    run(() =>
                      saveJSON("工作坊-" + lab.workshop.name, {
                        projectId: lab.workshop.id,
                        plan: strip(info),
                        assets: doc.boards.map((b) => ({
                          id: b.id,
                          title: b.name,
                          type: b.group || "设计稿",
                          projectId: lab.workshop.id,
                          version: 1 + (lab.archive?.[b.id]?.length || 0),
                          status: status(doc, b),
                          updatedAt: new Date().toISOString(),
                        })),
                      }),
                    )
                  }
                >
                  导出项目物料清单
                </button>
              </>
            ) : (
              <p>
                支持单个项目和带 projects、nodes、budgetLines 的工作坊 JSON
                快照。选择项目后读取目标、日期、任务和预算。
              </p>
            )}
          </Panel>
          <Panel title="关联状态">
            <p>
              产品名、主标题、价格、日期和活动范围按画板字段更新。更换原图需重新制作。修改后的版本需重新确认。
            </p>
            {linked
              .slice()
              .reverse()
              .map((b) => (
                <button
                  key={b.id}
                  className="lineBtn"
                  onClick={() => open("versions", b)}
                >
                  {b.name}
                  <small>
                    {b.changed ? "资料已更新 · " : ""}
                    {status(doc, b)}
                  </small>
                </button>
              ))}
          </Panel>
        </div>
      </div>
    </>
  );
}
async function pickColors(src) {
  const c = makeCanvas(32, 32),
    g = c.getContext("2d");
  g.drawImage(await decode(src), 0, 0, 32, 32);
  let data = g.getImageData(0, 0, 32, 32).data,
    u = {};
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 120) continue;
    const hex =
      "#" +
      [...data.slice(i, i + 3)]
        .map((v) => (Math.round(v / 51) * 51).toString(16).padStart(2, "0"))
        .join("");
    u[hex] = (u[hex] || 0) + 1;
  }
  return opts(u)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([v]) => v);
}
export function Director() {
  const {
    info,
    setBrief,
    mem,
    doc,
    send,
    lab,
    setLab,
    run,
    open,
    addAsset,
    toast,
    online,
    studioBrief,
    session,
    profile,
  } = useH();
  const cue = contextFor(doc, info.product + " " + info.goal);
  const pool = shortlist(mem, doc.id, cue, {
    product: info.product,
    channel: info.channel,
  });
  const [excluded, omit] = useState(session.excluded || []),
    [unfold, showRefs] = useState(false);
  const selected = pool.picks.filter((t) => !excluded.includes(t.id));
  const rec = recommend(info, selected);
  const alternative = rec === 4 ? 2 : 4;
  const [lastSent, setLast] = useState(null);
  const [idx, pick] = useState(lab.index ?? rec),
    [view, setView] = useState(session.view || "方向详情");
  const toggle = (v) => {
    session.view = v;
    setView(v);
  };
  const i = idx,
    arr = directions(info, lab.customFor === info.product ? lab.custom : [], {
      index: alternative,
      profile: profileFor(selected),
    }),
    style = lab.ref?.active ? lab.ref.tint : undefined;
  const mix = lab.mix || [0, 3, 4],
    boards = useMemo(
      () => arr.map((a, j) => concept(info, arr, [j, j, j], style)),
      [lab, idx, excluded, mem],
    ),
    a = arr[i],
    combined = concept(info, arr, mix, style),
    cur = view === "融合创意" ? combined : boards[i];
  const tags = arr.map((d, k) => [k, letter(k) + " · " + d.tone]);
  const ref = lab.ref;
  const refImage = ref?.id && srcFor(ref.id, doc.assets);
  const [sendRef, chooseRef] = useState(null);
  const proposeWithImage = !!refImage && sendRef === ref.id;
  const chosen = view === "融合创意" ? "融合方案" : letter(i) + " 案";
  function proceed() {
    session.top = document.querySelector(".hub .hscroll")?.scrollTop || 0;
    session.view = view;
    session.excluded = excluded;
    setLab({ index: i });
    studioBrief(
      "为" +
        info.product +
        "设计一张上新主视觉。" +
        info.goal +
        "\n参考方向「" +
        cur.concept.name +
        "」，" +
        cur.concept.insight +
        "。摄影方向：" +
        cur.concept.photography +
        "。",
      cur,
      chosen,
      excluded,
      view !== "融合创意" && i === alternative,
    );
  }
  async function expand() {
    requireReady(pool);
    const facts = strip(info);
    const { text } = await native("consult", {
      text:
        "以下资料为本次提案参考，优先执行林里规范与禁忌，个人偏好服从本次需求。\n" +
        memoryText(selected) +
        "\n" +
        "围绕林里上市需求 " +
        JSON.stringify(facts) +
        recipeFor({ ...info, recipe: lab.recipe }) +
        "。其中" +
        letter(alternative) +
        "案为探索方向，避开习惯构图，保留林里硬性规范和已确认产品资料。其他四案体现适用偏好。" +
        " 设计五套原创方案，按下列风格顺序逐个输出，每个方向有六个字段 name(短主题8字内)、insight(创意洞察)、claim(宣传句)、pack(包装创意)、social(社媒建议)、cost(成本和难度)，所有字段用中文字符串。只返回有5个对象的JSON数组，禁止虚构未提供的活动事实。风格为 " +
        arr.map((d) => d.tone).join("、") +
        "。只提炼参考图的光线或色调。",
      images: proposeWithImage ? [await preview(refImage)] : [],
    });
    try {
      await rememberUse(doc.id, "五案提案 · " + info.product, selected);
      setLast({ count: selected.length, image: proposeWithImage });
    } catch {
      toast("提案已返回，但本机引用记录保存失败");
    }
    const parsed = JSON.parse(
      text.slice(text.indexOf("["), text.lastIndexOf("]") + 1),
    );
    const fields = ["name", "insight", "claim", "pack", "social", "cost"];
    if (
      parsed.length !== 5 ||
      parsed.some((d) =>
        fields.some((k) => typeof d?.[k] !== "string" || !d[k]),
      )
    )
      throw Error("提案格式不完整，请重试。");
    setLab({
      customFor: info.product,
      custom: parsed.map((d) =>
        Object.fromEntries(fields.map((k) => [k, d[k].slice(0, 200)])),
      ),
    });
  }
  async function renderScene() {
    const dir = cur.concept,
      res = await native("image", {
        prompt:
          "请制作一张用于合成的高端茶饮摄影空景。不要放杯子、产品、logo、人物或文字，中央留空放产品，地面位于下方15%。方向 " +
          dir.photography +
          "。主题 " +
          dir.name +
          "，创意 " +
          dir.insight +
          "。" +
          info.goal +
          "。仅参考颜色、光线，不复制其他品牌。" +
          (ref?.mode || ""),
        size: "1024x1024",
        quality: "medium",
        image: refImage
          ? png(
              await raster(picture(ref.id, "参考"), doc.assets, { max: 1024 }),
            )
          : undefined,
      });
    let asset = {
      id: uid(),
      name: dir.name + " · 空景",
      ...(await normalize(res.src)),
    };
    const layers = cur.layers.filter(
      (l) => l.role !== "base" && l.kind !== "disc",
    );
    layers.unshift(photo(asset.id, { y: 0.62, h: 0.768 }));
    send([{ ...cur, layers }], { [asset.id]: asset });
  }
  return (
    <>
      <div className="newBrief">
        <h1>创意总监</h1>
        <span className="grow" />
        <button
          className="scopeBtn"
          aria-expanded={unfold}
          onClick={() => showRefs(!unfold)}
        >
          <span className="scopeCount">本次参考 · {selected.length}</span>
          {selected.length > 0 && (
            <span className="scopeNames">{selectionSummary(selected)}</span>
          )}
          <span>{unfold ? "收起" : "查看"}</span>
        </button>
        <button onClick={() => profile(null)}>审美档案</button>
        <button className="cta proceed" onClick={proceed}>
          <Sparkles size={16} />用{chosen}继续创作
        </button>
      </div>
      {info.asset === "duck" && (
        <small className="assetNotice">
          该产品还没有匹配的实拍图，林里鸭仅作占位。请在「项目资料」中更换原图。
        </small>
      )}
      {pool.blocked && !unfold && (
        <p role="alert" className="crError">
          {pool.blocked}
        </p>
      )}
      {unfold && (
        <section className="refPanel">
          <MemoryStatus pool={pool} picks={selected} />
          <div className="bar">
            <strong>{selectionSummary(selected)}</strong>
            <span className="grow" />
            <button
              onClick={() => {
                session.excluded = [];
                omit([]);
              }}
            >
              恢复全部
            </button>
          </div>
          <p>
            勾选的文字用于本页推荐、AI
            写五套提案及接下来的总监创作。样图需要另选。
            {pool.total > pool.picks.length
              ? "有 " + (pool.total - pool.picks.length) + " 条超出本次容量。"
              : ""}
          </p>
          {!pool.picks.length && (
            <p>
              目前没有适用的记录，可在「审美档案」添加喜欢的光线或林里规范。
            </p>
          )}
          {pool.picks.map((t) => (
            <label key={t.id} className="crChoice">
              <input
                type="checkbox"
                checked={!excluded.includes(t.id)}
                onChange={() => {
                  const next = excluded.includes(t.id)
                    ? excluded.filter((x) => x !== t.id)
                    : [...excluded, t.id];
                  session.excluded = next;
                  omit(next);
                }}
              />
              <span>
                {lineFor(t)}
                <small>{t.why}</small>
              </span>
            </label>
          ))}
        </section>
      )}
      <div className="briefBar">
        <div className="briefImage">
          <Asset id={info.asset} />
        </div>
        <div className="g2 stretch">
          <Field
            label="新品"
            value={info.product}
            on={(product) => setBrief({ product })}
          />
          <Field
            label="想让顾客记住什么"
            value={info.goal}
            on={(goal) => setBrief({ goal })}
          />
        </div>
        <button onClick={() => open("brief")}>项目资料</button>
        <button
          className="writeFive"
          title={
            online
              ? "请求一次 AI 撰写五份文字提案，参考 " +
                selected.length +
                " 条记录" +
                (proposeWithImage ? "和 1 张参考图" : "")
              : "打开模型与费用"
          }
          onClick={() =>
            online ? run(expand, "正在撰写五份提案…") : open("settings")
          }
        >
          <Sparkles size={15} />
          {online ? "AI 写五套提案" : "连接 AI"}
        </button>
      </div>
      {online && refImage && (
        <label className="sendNote imageOpt">
          <input
            type="checkbox"
            checked={proposeWithImage}
            onChange={(e) => chooseRef(e.target.checked ? ref.id : null)}
          />
          写提案时同时发送情绪板参考图给 OpenAI{" "}
          <Asset id={ref.id} className="mini" />
        </label>
      )}
      {lastSent != null && (
        <div role="status" className="sendNote">
          已生成五套文字提案 · 已发送 {lastSent.count} 条文字参考、
          {lastSent.image ? 1 : 0} 张图。可在审美档案查看引用记录。
        </div>
      )}
      <div className="directorgrid" role="group" aria-label="五个设计方向">
        {arr.map((d, j) => (
          <button
            key={j}
            aria-pressed={i === j}
            className={"dirTile " + (i === j ? "sel" : "")}
            onClick={() => {
              pick(j);
              setLab({ index: j });
              toggle("方向详情");
            }}
          >
            <div className="kv">
              <Thumb board={boards[j]} />
              {i === j && (
                <span className="choiceTick">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
              {rec === j && <span className="picked">建议先看</span>}
              {j === alternative && (
                <span className="picked wildcard">探索</span>
              )}
            </div>
            <div className="dirtxt">
              <b>
                {letter(j)}　{d.name}
              </b>
              <small>{d.tone}</small>
            </div>
          </button>
        ))}
      </div>
      <Bar>
        <Tags
          items={["方向详情", "融合创意", "并排比较"]}
          value={view}
          on={toggle}
        />
        <div className="grow" />
        <button onClick={() => send(boards)}>五案加入画布</button>
        <button className="addCurrent" onClick={() => send([cur])}>
          {chosen}加入画布
          <Plus size={15} />
        </button>
      </Bar>
      {view === "方向详情" ? (
        <div className="split">
          <Panel
            title={letter(i) + "  /  " + a.claim}
            extra={
              <Chips
                colors={[a.bg, a.ink, a.pop]}
                on={(c) => setLab({ ref: { ...ref, tint: c, active: true } })}
              />
            }
          >
            <div className="g2">
              {[
                ["创意洞察", a.insight],
                ["包装与杯套", a.pack],
                ["社媒内容", a.social],
                ["执行难度", a.cost + " · " + fonts[a.font]],
              ].map(([t, s]) => (
                <div key={t}>
                  <small>{t}</small>
                  <div className="copyline">{s}</div>
                </div>
              ))}
            </div>
            <div className="tip">
              建议先看 {letter(rec)}　{arr[rec].insight} {arr[rec].cost}。
              {lab.customFor === info.product
                ? "已应用模型提案。"
                : "本地提案按需求关键词和已确认偏好推荐。"}
            </div>
          </Panel>
          <Panel title="情绪板" extra={<span className="tag">{a.tone}</span>}>
            <div className="mood">
              {[a.scene || "duck", a.mood, refImage ? ref.id : info.asset].map(
                (id, j) => (
                  <Asset id={id} key={j} />
                ),
              )}
            </div>
            <Bar>
              <FileBtn
                on={async (f) => {
                  const img = await upload(f);
                  let palette = await pickColors(img.src);
                  addAsset(img);
                  setLab({
                    ref: {
                      id: img.id,
                      palette,
                      tint: palette[0],
                      active: false,
                    },
                  });
                }}
              >
                参考图
              </FileBtn>
              <button onClick={() => open("study")}>查找灵感</button>
            </Bar>
          </Panel>
        </div>
      ) : view === "融合创意" ? (
        <div className="split">
          <Panel title="合成新方向">
            <div className="g3">
              {["摄影氛围", "字体版式", "故事主题"].map((t, j) => (
                <Field
                  key={j}
                  label={t}
                  value={mix[j]}
                  options={tags}
                  on={(v) =>
                    setLab({ mix: mix.map((n, k) => (j === k ? +v : n)) })
                  }
                />
              ))}
            </div>
            <Answer>{arr[mix[2]].insight + " " + arr[mix[2]].social}</Answer>
            <button className="cta" onClick={() => send([combined])}>
              <Blend size={16} />
              使用 {mix.map(letter).join(" + ")}
            </button>
          </Panel>
          <Panel cls="compactKV">
            <Thumb board={combined} />
          </Panel>
        </div>
      ) : (
        <Panel title="五案比较">
          {arr.map((d, k) => (
            <div className="compareRow" key={k}>
              <b>
                {letter(k)}　{d.name}
              </b>
              <span>{d.insight}</span>
              <span>{d.pack}</span>
              <span>{d.cost}</span>
            </div>
          ))}
        </Panel>
      )}
      <Panel title="原图与风格控制">
        <Product />
        {ref && (
          <Bar>
            {refImage && <Asset className="mini" id={ref.id} />}
            <Chips
              colors={ref.palette || [ref.tint]}
              on={(tint) => setLab({ ref: { ...ref, tint, active: true } })}
            />
            <button
              onClick={() => setLab({ ref: { ...ref, active: !ref.active } })}
            >
              {ref.active ? "恢复原色" : "应用参考色"}
            </button>
            <Field
              value={ref.mode || "只取色调"}
              options={["只取色调", "借鉴用光", "借鉴构图", "借鉴材质"]}
              on={(mode) => setLab({ ref: { ...ref, mode } })}
            />
            <button onClick={() => setLab({ ref: null })}>移除参考</button>
          </Bar>
        )}
        <Bar>
          <button
            disabled={!online}
            onClick={() =>
              run(renderScene, "正在绘制新布景，产品原图将单独合成…")
            }
          >
            AI 绘制新布景
          </button>
          <small>
            本地可取色。连接模型后，可发送需求与参考图生成新布景，保留锁定的产品图层。
          </small>
        </Bar>
      </Panel>
    </>
  );
}
const buckets = [
  "产品",
  "原料",
  "杯型与杯盖",
  "标志与辅助图形",
  "林里鸭",
  "包装刀模",
  "历史定稿",
  "参考图",
  "VI 手册",
  "字体",
];
export function Identity() {
  const {
    mem,
    profile,
    remember,
    note,
    run,
    doc,
    info,
    setBrief,
    send,
    addAsset,
    open,
    toast,
  } = useH();
  const [kind, pick] = useState("喜欢"),
    [text, write] = useState(""),
    [type, group] = useState("产品"),
    [search, query] = useState("");
  const entries = opts({ ...baseAssets, ...pictureNames })
    .filter(([id]) => !["mall", "street"].includes(id))
    .map(([id, name]) => ({
      id,
      name,
      type: /pose|duck/.test(id)
        ? "林里鸭"
        : /sleeve/.test(id)
          ? "历史定稿"
          : /logo|brand/.test(id)
            ? "标志与辅助图形"
            : /tea|guava/.test(id)
              ? "产品"
              : "参考图",
      src: window.ART[id],
      builtin: true,
    }));
  const all = [...mem.files, ...entries];
  async function collect(files) {
    let add = [];
    for (const f of files) {
      if (f.size > 28e6) throw Error("单件资料请控制在 28 MB 内");
      let a = f.type.startsWith("image/")
        ? await upload(f)
        : { id: uid(), name: f.name, data: await read(f) };
      add.push({ ...a, type });
    }
    await remember({ files: [...add, ...mem.files] });
    toast("已加入品牌库");
  }
  async function merge(f) {
    const data = await json(f, 200000000);
    if (
      !Array.isArray(data.notes) ||
      !Array.isArray(data.files) ||
      data.notes.some(
        (n) => typeof n?.text !== "string" || typeof n.kind !== "string",
      ) ||
      data.files.some(
        (n) =>
          !n?.name ||
          typeof n.name !== "string" ||
          !buckets.includes(n.type) ||
          !/^[\w-]{5,80}$/.test(n.id) ||
          !(n.src
            ? /^data:image\/(jpeg|png|webp);base64,/.test(n.src)
            : /^data:.*;base64,/.test(n.data)),
      )
    )
      throw Error("请导入本应用的品牌库备份");
    await remember({
      tastes: mergeTaste(mem.tastes || [], data.tastes),
      notes: [
        ...mem.notes,
        ...data.notes.filter(
          (n) =>
            !mem.notes.some((t) =>
              [
                "text",
                "kind",
                "scope",
                "projectId",
                "topic",
                "product",
                "channel",
              ].every((k) => t[k] === n[k]),
            ),
        ),
      ],
      files: [
        ...mem.files,
        ...data.files.filter((n) => !all.some((t) => t.id === n.id)),
      ],
    });
    toast("已合并品牌库");
  }
  return (
    <>
      <div className="split">
        <Panel title="品牌偏好" extra={<span className="tag">跨项目</span>}>
          <Tags
            items={["喜欢", "否决", "禁忌", "规范"]}
            value={kind}
            on={pick}
          />
          <Field
            area
            placeholder="例如，林里鸭不改变嘴型，芭乐系列保留大面积自然光。"
            value={text}
            on={write}
          />
          <Bar>
            <button
              className="cta"
              onClick={() =>
                run(async () => {
                  await note(kind, text);
                  write("");
                })
              }
            >
              确认记住
            </button>
            <small>确认后用于提案和 AI 对话。盲评不读取偏好。</small>
          </Bar>
          <div className="scrollList">
            {mem.notes.map((n, i) => (
              <div className="bar" key={i}>
                <span className="tag">{n.kind}</span>
                <div className="stretch">{n.text}</div>
                <button
                  title="移除记录"
                  onClick={() =>
                    run(() =>
                      remember({ notes: mem.notes.filter((x) => x !== n) }),
                    )
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="基础规范"
          extra={
            <button onClick={() => profile(null)}>
              审美档案 · {(mem.tastes || []).length}
            </button>
          }
        >
          <div className="g3">
            {opts(colors).map(([n, v]) => (
              <div key={n}>
                <div className="colorblock" style={{ background: v }} />
                {n} <small>{v}</small>
              </div>
            ))}
          </div>
          <small>{Object.values(fonts).join(" · ")}</small>
          <p>
            工作色和字体以品牌核准版本为准。手册、字体文件和刀模作为原文件归档。
          </p>
          <Bar>
            <button onClick={() => run(() => saveJSON("LINLEE 品牌记忆", mem))}>
              备份品牌库
            </button>
            <FileBtn accept=".json" on={merge}>
              合并备份
            </FileBtn>
          </Bar>
        </Panel>
      </div>
      <Panel
        title={"品牌资产 · " + all.length}
        extra={
          <Bar>
            <Field value={search} on={query} placeholder="搜索名称或分类" />
            <Field options={buckets} value={type} on={group} />
            <FileBtn
              on={collect}
              accept=".png,.webp,.jpg,.jpeg,.pdf,.ai,.ttf,.otf,.svg,.psd"
              many
            >
              加入{type}
            </FileBtn>
          </Bar>
        }
      >
        <div className="tiles">
          {all
            .filter((n) => (n.name + n.type).includes(search))
            .map((a) => (
              <div className="item" key={a.id}>
                <div className="thumbPic">
                  {a.src ? (
                    <Asset
                      style={{ background: a.id === "logo" ? "#009b3a" : "" }}
                      src={a.src}
                    />
                  ) : (
                    <b>{a.name.split(".").pop()?.toUpperCase()}</b>
                  )}
                </div>
                <b>{a.name}</b>
                <small>{a.type}</small>
                <Bar>
                  {a.src ? (
                    <>
                      <button
                        onClick={() =>
                          send(
                            [picture(a.id, a.name, a.w || 1200, a.h || 1200)],
                            a.builtin ? {} : { [a.id]: a },
                          )
                        }
                      >
                        上画布
                      </button>
                      <button
                        onClick={() => {
                          if (!a.builtin) addAsset(a);
                          setBrief({ asset: a.id });
                          open("photo");
                        }}
                      >
                        棚拍
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() =>
                        run(() =>
                          save(
                            fileName(a.name.split(".").slice(0, -1).join(".")) +
                              "." +
                              a.name.split(".").pop().toLowerCase(),
                            new Blob([
                              Uint8Array.from(atob(a.data.split(",")[1]), (x) =>
                                x.charCodeAt(0),
                              ),
                            ]),
                          ),
                        )
                      }
                    >
                      取回原件
                    </button>
                  )}
                  {!a.builtin && (
                    <button
                      title="移出品牌库"
                      onClick={() =>
                        run(() =>
                          remember({
                            files: mem.files.filter((i) => i.id !== a.id),
                          }),
                        )
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </Bar>
              </div>
            ))}
        </div>
      </Panel>
    </>
  );
}
export const examples = catalog.filter(
  (t) => t.asset && t.palette && t.brand !== "林里",
);
export function Study() {
  const { doc, lab, setLab, info, open, send, run, toast, online } = useH();
  const [q, query] = useState(""),
    [brand, brandSet] = useState("全部品牌"),
    [year, years] = useState("全部年份"),
    [only, pics] = useState(true),
    [n, more] = useState(24),
    [focus, inspect] = useState(null);
  const records = [...(lab.extra || []), ...catalog];
  const rows = records.filter(
    (t) =>
      (!only || !!t.asset) &&
      (brand === "全部品牌" || brand === t.brand) &&
      (year === "全部年份" || +year === t.year) &&
      q
        .trim()
        .split(/\s+/)
        .every((word) =>
          [t.name, t.brand, t.title, t.form, t.entity, t.detail, t.kind]
            .join("|")
            .toLowerCase()
            .includes(word.toLowerCase()),
        ),
  );
  const pin = (t) => {
    let board = lab.pins || [];
    if (!board.some((i) => i.name === t.name && i.title === t.title))
      setLab({ pins: [t, ...board].slice(0, 16) });
  };
  const count = (arr) => {
    const stats = {};
    for (const x of arr) if (x) stats[x] = (stats[x] || 0) + 1;
    return opts(stats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  };
  const palette = count(
    [
      ...new Map(rows.filter((r) => r.asset).map((r) => [r.asset, r])).values(),
    ].flatMap((r) => r.palette || []),
  );
  const top = count(rows.map((t) => t.form)),
    mats = count(
      rows.flatMap(
        (r) =>
          (r.name + r.detail).match(
            /毛绒|亚克力|开窗|镭射|流沙|烫金|变色|金属|立体|透明|刺绣|硅胶|纸质|盲盒/g,
          ) || [],
      ),
    );
  const pins = lab.pins || [];
  async function ingest(f) {
    const raw = await json(f);
    const data = raw.rows || raw;
    if (!Array.isArray(data))
      throw Error("请选择 AUSPEX catalog.json 或案例数组。");
    const extra = data
      .filter((t) => t?.brand && t?.name)
      .slice(0, 5000)
      .map((t) => ({
        brand: clean(t.brand),
        name: clean(t.name),
        year: +t.year || 0,
        title: clean(t.title),
        form: clean(t.form),
        url: clean(t.evidenceUrls?.[0] || t.url),
        detail: clean(t.evidenceText || t.detail),
        social: clean(t.social || t.engagement),
      }));
    if (!extra.length) throw Error("没有含品牌和名称的案例");
    setLab({ extra });
    pics(false);
    toast("已载入 " + extra.length + " 条项目资料");
  }
  return (
    <>
      <Panel
        title={"AUSPEX  /  " + rows.length + " 条匹配"}
        extra={
          <FileBtn accept=".json" on={ingest}>
            读取案例快照
          </FileBtn>
        }
      >
        <Bar>
          <Field
            className="stretch"
            placeholder="搜索芭乐、杯套、联名、毛绒…"
            value={q}
            on={query}
          />
          <Field
            options={["全部品牌", ...new Set(records.map((t) => t.brand))]}
            value={brand}
            on={brandSet}
          />
          <Field
            options={[
              "全部年份",
              ...new Set(records.map((t) => t.year).filter(Boolean)),
            ]}
            value={year}
            on={years}
          />
          <button className={only ? "on" : ""} onClick={() => pics(!only)}>
            只看有图
          </button>
        </Bar>
        <div className="g3">
          <div>
            <small>高频形式</small>
            <p>{top.map(([k, n]) => k + " " + n).join(" / ") || "未收录"}</p>
          </div>
          <div>
            <small>描述中的材质和工艺</small>
            <p>
              {mats.map(([k, n]) => k + " " + n).join(" / ") || "暂无关键词"}
            </p>
          </div>
          <div>
            <small>参考图常见色 · 去重抽样</small>
            <Chips
              colors={palette.map((p) => p[0])}
              on={(c) => {
                setLab({
                  ref: {
                    palette: palette.map((v) => v[0]),
                    tint: c,
                    active: true,
                  },
                });
                open("director");
              }}
            />
          </div>
        </div>
        <div className="tip">
          {rows.length
            ? "可试方向　" +
              (top[0]?.[0]
                ? "把「" +
                  top[0][0] +
                  "」的用途带入" +
                  info.product +
                  "的饮用动作，"
                : "从饮用动作出发，") +
              "设计一件能和杯子一起拍照的周边。"
            : "试试清空筛选或关闭只看有图。"}{" "}
          图源为本机归档，缩略图仅供内部研究。未收录的社媒数据不作推断。
        </div>
      </Panel>
      <div
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const x = rows[Number(e.dataTransfer.getData("text/plain"))];
          if (x) pin(x);
        }}
      >
        <Bar>
          <b>灵感板</b>
          {pins.map((t, i) => (
            <button
              key={i}
              title={"移除 " + t.name}
              onClick={() => setLab({ pins: pins.filter((a) => a !== t) })}
            >
              {t.asset ? <Asset id={t.asset} className="mini" /> : t.name}
            </button>
          ))}
          {!pins.length && <small>把案例拖到这里，或点「收藏」</small>}
          <div className="grow" />
          <button
            disabled={!pins.some((t) => t.asset)}
            onClick={() =>
              send(
                pins
                  .filter((t) => t.asset)
                  .map((t) => ({
                    ...picture(t.asset, "研究参考 · " + t.name),
                    credit: t.url,
                  })),
              )
            }
          >
            加入画布
          </button>
          <button
            disabled={!pins.length}
            className="cta"
            onClick={() => {
              let r = pins.find((t) => t.asset);
              setLab({
                ref: r
                  ? {
                      id: r.asset,
                      palette: r.palette,
                      tint: r.palette?.[0],
                      active: true,
                    }
                  : null,
              });
              open("director");
            }}
          >
            用作创意参考
          </button>
          <button
            disabled={!online || !pins.length}
            onClick={() =>
              run(async () =>
                setLab({
                  research: await ask(
                    "请根据以下案例分析常见表达、工艺、社交传播机会，给 " +
                      info.product +
                      " 构思独立原创方向。只引用明确的互动数据。" +
                      JSON.stringify(pins.map(strip)).slice(0, 11000),
                    [],
                    false,
                    doc,
                    "灵感研究",
                  ),
                }),
              )
            }
          >
            AI 分析
          </button>
        </Bar>
      </div>
      <ConsultationPreview doc={doc} label="灵感研究" />
      <Answer>{lab.research}</Answer>
      {focus && (
        <Panel
          title={focus.title}
          extra={<button onClick={() => inspect(null)}>收起</button>}
        >
          <div className="g2">
            {focus.asset && <Asset id={focus.asset} className="focusPic" />}
            <div>
              <p>{focus.detail}</p>
              <p>{focus.access}</p>
              <p>社媒表现　{focus.social || "无可核验数据"}</p>
              <small>{focus.source}</small>
              <Bar>
                <RefLink url={focus.url} />
                <button onClick={() => pin(focus)}>收藏</button>
              </Bar>
            </div>
          </div>
        </Panel>
      )}
      <div className="tiles">
        {rows.slice(0, n).map((t, i) => (
          <div
            className="item"
            key={i}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          >
            {t.asset && (
              <button
                className="thumbPic"
                onClick={() => {
                  inspect(t);
                  document.querySelector(".hscroll").scrollTop = 260;
                }}
              >
                <Asset id={t.asset} />
              </button>
            )}
            <small>
              {t.brand}　{t.year || "年份待核"}
            </small>
            <b>{t.name}</b>
            <Bar>
              <button
                onClick={() => {
                  inspect(t);
                  document.querySelector(".hscroll").scrollTop = 260;
                }}
              >
                详情
              </button>
              <button onClick={() => pin(t)}>收藏</button>
              <RefLink url={t.url} />
            </Bar>
          </div>
        ))}
      </div>
      {rows.length > n && (
        <button onClick={() => more(n + 24)}>更多案例</button>
      )}
      <small>
        内置 1,194 条周边记录和 7 条视觉参考。多条周边可能来自同一活动。
      </small>
    </>
  );
}
export function Collection() {
  const { doc, info, lab, setLab, b, open, send, run, toast } = useH(),
    [chosen, set] = useState(lab.formats || formats.map((f) => f.name)),
    [cat, pick] = useState("门店");
  const selection = formats.filter((f) => chosen.includes(f.name));
  const boards = useMemo(() => launch(b, info, selection), [chosen, b]),
    change = (n) => {
      set(n);
      setLab({ formats: n });
    };
  const [approved, only] = useState(false);
  const batch = doc.boards.filter(
    (b) => b.channel && (!approved || status(doc, b) === "已定稿"),
  );
  return (
    <>
      <Panel title="上市套装" extra={<BoardPick label="主视觉来源" />}>
        <Bar>
          <span className="tag">{info.product}</span>
          <p>
            {[info.price && "¥" + info.price, info.date, info.region]
              .filter(Boolean)
              .join(" · ") || "未填写价格与日期"}
          </p>
          <button onClick={() => open("brief")}>编辑共有信息</button>
          <div className="grow" />
          <button
            onClick={() =>
              change(chosen.length ? [] : formats.map((f) => f.name))
            }
          >
            {chosen.length ? "清空" : "全部选择"}
          </button>
          <button
            className="cta"
            disabled={!boards.length}
            onClick={() => run(() => send(boards))}
          >
            生成 {boards.length} 张画板
          </button>
        </Bar>
        {opts(channels).map(([k, v]) => (
          <Bar key={k}>
            <button
              className={"cat " + (cat === k ? "on" : "")}
              onClick={() => pick(k)}
            >
              {k}
            </button>
            {v.map(([n, w, h]) => (
              <button
                key={n}
                title={w + " × " + h}
                className={chosen.includes(n) ? "on" : ""}
                onClick={() => {
                  pick(k);
                  change(
                    chosen.includes(n)
                      ? chosen.filter((i) => i !== n)
                      : [...chosen, n],
                  );
                }}
              >
                {chosen.includes(n) && <Check size={12} />}
                {n}
              </button>
            ))}
          </Bar>
        ))}
        <small>
          尺寸为可编辑的设计预设。九宫格生成九张独立图片。内部文案、平台规格与印刷尺寸请在交付前核对。
        </small>
      </Panel>
      <div className="tiles">
        {boards
          .filter((b) => b.group === cat)
          .map((b, i) => (
            <div key={i} className="item">
              <div className="thumbPic">
                <Thumb board={b} />
              </div>
              <b>{b.name}</b>
              <small>
                {b.w} × {b.h} {b.pending ? "· 待补文案" : ""}
              </small>
            </div>
          ))}
      </div>
      <Panel
        title={"渠道交付 · " + batch.length + " 张"}
        extra={
          <button
            className={approved ? "on" : ""}
            onClick={() => only(!approved)}
          >
            仅定稿
          </button>
        }
      >
        <Bar>
          <button
            className="cta"
            disabled={!batch.length}
            onClick={() =>
              run(() => releaseZip(doc, batch), "按渠道打包 PNG 和版本清单…")
            }
          >
            导出渠道包
          </button>
          {["png", "svg", "psd"].map((t) => (
            <button
              key={t}
              disabled={!batch.length}
              onClick={() =>
                run(() => exportFile(doc, batch, t, 1), "正在打包设计稿…")
              }
            >
              导出 {t.toUpperCase()}
            </button>
          ))}
          <button onClick={() => open("versions")}>查看版本与审批</button>
        </Bar>
        <small>
          渠道包按用途分文件夹，附尺寸、审核状态和待补文案提示。默认包括所有批次的草稿。
          {batch.some((b) => b.pending) ? "有内容需要运营核对。" : ""}
        </small>
      </Panel>
    </>
  );
}
