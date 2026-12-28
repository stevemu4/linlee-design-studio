import React, { useEffect, useRef, useState } from "react";
import {
  BookHeart,
  Layers,
  Search,
  Plus,
  Lock,
  EyeOff,
  Columns2,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
  Check,
  Pin,
  Sun,
  Moon,
  Minus,
  Maximize2,
  ArrowRight,
  Image,
  Type,
  Layers2,
  MessageCircle,
} from "lucide-react";
import { Icon, Modal, Pic } from "./components.jsx";
import { uid, clamp } from "./scene.mjs";
import { badKey, shortlist } from "./taste.mjs";
import { contextFor } from "./direction.mjs";
import { memory } from "./engine.mjs";
import { signature, status } from "./workflow.mjs";
import { inspectCopy, recipeFor } from "./product.mjs";

function Mini({ board, assets }) {
  const ref = useRef();
  const [seen, set] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        set(true);
        obs.disconnect();
      }
    });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return (
    <span className="thumb3" ref={ref}>
      {seen && <Pic b={board} assets={assets} max={96} />}
    </span>
  );
}
export function Navigator({
  doc,
  sel,
  board,
  focus,
  ins,
  hub,
  taste,
  show,
  open,
  toggle,
  disabled,
}) {
  const [query, filter] = useState("");
  const items = doc.boards.filter((b) =>
    b.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const hits = shortlist(
    memory,
    doc.id,
    contextFor(doc, ""),
    doc.lab?.brief,
  ).picks;
  return (
    <aside
      className={"atelierNav " + (open ? "expanded" : "")}
      aria-label="画板与图层"
    >
      <div className="navTitle">
        <Icon
          label={open ? "收起画板列表" : "展开画板列表"}
          i={open ? PanelLeftClose : PanelLeftOpen}
          size={16}
          onClick={toggle}
        />
        {open && (
          <>
            <b>画板</b>
            <small>{doc.boards.length}</small>
            <span className="grow" />
            <Icon
              label="添加画板"
              disabled={disabled}
              i={Plus}
              onClick={() => show("blank")}
            />
          </>
        )}
      </div>
      {open && (
        <label className="navSearch">
          <Search size={14} />
          <input
            aria-label="查找画板"
            placeholder="查找画板"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
      )}
      <div className="navList">
        {items.map((a, i) => (
          <React.Fragment key={a.id}>
            <button
              className="navBoard"
              disabled={disabled}
              title={a.name}
              aria-pressed={a.id === sel.b}
              onClick={() => focus([a])}
            >
              <Mini board={a} assets={doc.assets} />
              {open && (
                <>
                  <span>
                    {a.name}
                    <small>
                      {a.w} × {a.h}　{status(doc, a)}
                    </small>
                  </span>
                  <i>{a.layers.length}</i>
                </>
              )}
            </button>
            {open && a === board && (
              <div className="navLayers">
                {a.layers
                  .slice()
                  .reverse()
                  .map((l) => {
                    const Symbol =
                      l.kind === "text"
                        ? Type
                        : l.kind === "photo"
                          ? Image
                          : Layers;
                    return (
                      <button
                        key={l.id}
                        disabled={disabled}
                        aria-pressed={sel.l === l.id}
                        onClick={() => ins(a.id, l.id)}
                      >
                        <Symbol size={13} />
                        <span>
                          {l.kind === "text" ? l.text || l.name : l.name}
                        </span>
                        {l.locked && <Lock size={12} />}
                        {l.hidden && <EyeOff size={12} />}
                      </button>
                    );
                  })}
              </div>
            )}
          </React.Fragment>
        ))}
        {open && !items.length && (
          <p>{query ? "没有匹配的画板" : "添加画板，开始创作"}</p>
        )}
      </div>
      <div className="navFoot">
        {[
          [
            BookHeart,
            "审美档案",
            () => taste(board || null),
            hits.length + " 条适用",
          ],
          [Store, "门店预览", () => hub("store")],
          [Layers2, "上市物料", () => hub("collection")],
        ].map(([Glyph, name, action, count]) => (
          <button
            key={name}
            title={name}
            aria-label={name + "快捷入口"}
            onClick={action}
            disabled={disabled || (!doc.boards.length && !count)}
          >
            <Glyph size={16} />
            {open && (
              <>
                {name}
                <span className="grow" />
                <small>{count}</small>
              </>
            )}
          </button>
        ))}
      </div>
    </aside>
  );
}
function choices(doc, b) {
  const prev = (doc.lab?.archive?.[b.id] || [])
    .filter((v) => v.board && signature(v.board) !== signature(b))
    .map((v, i) => ({
      board: v.board,
      id: "snap-" + v.id,
      label:
        "历史 " +
        (i + 1) +
        " · " +
        (v.note || v.state || "修改前").slice(0, 20),
    }));

  const related =
    doc.messages.find((m) => m.record?.passes?.some((p) => p.id === b.id))
      ?.record?.passes || [];
  const other = doc.boards
    .filter((x) => x.id !== b.id)
    .sort(
      (a, c) =>
        Math.abs(a.w / a.h - b.w / b.h) - Math.abs(c.w / c.h - b.w / b.h),
    )
    .map((x) => ({ board: x, id: "board-" + x.id, label: x.name }));
  const sibling = other.find((x) => related.some((p) => p.id === x.board.id));
  return [
    ...(sibling ? [sibling] : []),
    ...prev,
    ...other.filter((o) => o !== sibling),
  ];
}
export function reviewTarget(doc, selected) {
  if (selected) return selected;
  const latest = doc.messages.findLast((m) => m.record?.passes?.length > 1);
  return (
    (latest &&
      doc.boards.find((b) => b.id === latest.record.passes.at(-1).id)) ||
    doc.boards[0]
  );
}
export function Darkroom({ doc, board, close, commit, toast, revise, store }) {
  const [id, choose] = useState(board.id),
    b = doc.boards.find((t) => t.id === id) || board;
  const list = React.useMemo(
    () => choices(doc, b),
    [doc.boards, b, doc.lab?.archive],
  );
  const [compare, pick] = useState(""),
    a = list.find((x) => x.id === compare) || list[0];
  const [cut, wipe] = useState(50),
    [mark, pin] = useState(null),
    [draft, write] = useState(""),
    [zoom, scale] = useState(1);
  const [mode, change] = useState(a ? "比较" : "批注"),
    [light, tint] = useState(false),
    [active, highlight] = useState("");
  const lab = doc.lab || {},
    sign = signature(b);
  const comments = lab.comments || [],
    notes = comments.filter((c) => c.bid === b.id && c.sign === sign);
  const facts = { ...lab.brief, recipe: lab.recipe },
    findings = inspectCopy(b, facts),
    view = useRef(),
    field = useRef();
  const pair = mode === "比较" && a;
  const [size, measure] = useState([700, 480]);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) =>
      measure([e.contentRect.width, e.contentRect.height]),
    );
    obs.observe(view.current);
    return () => obs.disconnect();
  }, []);
  const factor =
    Math.max(0.01, Math.min((size[0] - 36) / b.w, (size[1] - 36) / b.h)) * zoom;
  const update = (rows) =>
    commit((d) => ({ ...d, lab: { ...d.lab, comments: rows } }));
  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      clamp((e.clientX - r.left) / r.width, 0, 1),
      clamp((e.clientY - r.top) / r.height, 0, 1),
    ];
  };
  function save() {
    if (!draft.trim() || badKey(draft))
      return toast("请填写批注，移除疑似密钥");
    const record = {
      bid: b.id,
      sign,
      id: uid(),
      time: Date.now(),
      who: "我",
      point: mark || [0.5, 0.5],
      text: draft.trim(),
    };
    update([record, ...comments]);
    write("");
    pin(null);
    highlight(record.id);
    toast("批注已保存到当前版本");
  }
  function open(c) {
    highlight(c.id);
    change("批注");
    pin(null);
  }
  const css = ([x, y]) => ({ left: x * 100 + "%", top: y * 100 + "%" });
  const pending = notes.filter((c) => !c.done);
  return (
    <Modal title="对比审稿" width={1560} close={close}>
      <div className={"darkroom " + (light ? "day" : "night")}>
        <div className="proofTop">
          <Columns2 size={17} />
          <select
            aria-label="当前稿"
            value={b.id}
            onChange={(e) => {
              choose(e.target.value);
              pin(null);
              pick("");
              write("");
              scale(1);
              highlight("");
            }}
            disabled={!!draft.trim()}
          >
            {doc.boards.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <span className="grow" />
          <div className="proofTabs">
            {["比较", "批注"].map((k) => (
              <button
                key={k}
                aria-pressed={mode === k}
                disabled={!a && k === "比较"}
                onClick={() => change(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <Icon
            label={light ? "深色审稿" : "浅色审稿"}
            i={light ? Moon : Sun}
            onClick={() => tint(!light)}
          />
          <button
            className="goStore"
            onClick={() => store(b)}
            disabled={!!draft.trim()}
          >
            <Store size={15} />
            门店预览
          </button>
        </div>
        <div className="proofStage">
          <div className="proofView" ref={view}>
            <div
              className="proofFrame"
              style={{ width: factor * b.w, height: factor * b.h }}
              onPointerDown={(e) => {
                if (pair) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  wipe(point(e)[0] * 100);
                } else {
                  pin(point(e));
                  highlight("");
                  field.current.focus({ preventScroll: true });
                }
              }}
              onPointerMove={(e) => {
                if (pair && e.currentTarget.hasPointerCapture(e.pointerId))
                  wipe(point(e)[0] * 100);
              }}
            >
              <Pic b={b} assets={doc.assets} max={2400} />
              {pair ? (
                <>
                  <Pic
                    key={a.id}
                    b={a.board}
                    assets={doc.assets}
                    max={2400}
                    style={{ clipPath: "inset(0 " + (100 - cut) + "% 0 0)" }}
                  />
                  <div className="wipeBar" style={{ left: cut + "%" }}>
                    <Columns2 size={24} />
                  </div>
                </>
              ) : (
                <>
                  {notes.map((n, i) => (
                    <button
                      key={n.id}
                      style={css(n.point || n.rect || [0.5, 0.5])}
                      title={n.text}
                      className={"dot3 " + (n.done ? "done" : "")}
                      aria-pressed={active === n.id}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => open(n)}
                    >
                      {i + 1}
                    </button>
                  ))}
                  {mark && (
                    <i className="dot3 next" style={css(mark)}>
                      <Pin size={14} />
                    </i>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="viewTools">
            <Icon
              label="缩小审稿"
              disabled={zoom <= 0.5}
              i={Minus}
              onClick={() => scale(zoom - 0.25)}
            />
            <button onClick={() => scale(1)} title="适合窗口">
              <Maximize2 size={14} />
              {Math.round(zoom * 100)}%
            </button>
            <Icon
              label="放大审稿"
              i={Plus}
              disabled={zoom >= 4}
              onClick={() => scale(zoom + 0.25)}
            />
            {pair ? (
              <>
                <span>A</span>
                <input
                  aria-label="前后稿分界"
                  type="range"
                  min="0"
                  max="100"
                  value={cut}
                  onChange={(e) => wipe(+e.target.value)}
                />
                <span>B</span>
              </>
            ) : (
              <small>在当前稿上点选批注位置</small>
            )}
          </div>
        </div>
        <div className="proofSide">
          <small>
            当前稿 B　·　{b.w} × {b.h}
          </small>
          <b>{b.name}</b>
          {a ? (
            <label>
              对照稿 A
              <select
                aria-label="对照稿"
                value={a.id}
                onChange={(e) => {
                  pick(e.target.value);
                  change("比较");
                }}
              >
                {list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
              <small>
                {a.board.w * b.h === b.w * a.board.h
                  ? "左边是对照稿，右边是当前稿。"
                  : "比例不同，对照稿按原比例居中显示。"}
              </small>
            </label>
          ) : (
            <small>修改画板或加入另一张稿件后可滑动比较。</small>
          )}
          {recipeFor(facts) && (
            <details>
              <summary>核准产品资料</summary>
              <p>{recipeFor(facts)}</p>
            </details>
          )}
          {findings.map((item, k) => (
            <small className="copyCheck" key={k}>
              {item.layer} · {item.matched}　{item.tip}
            </small>
          ))}
          <div className="row">
            <MessageCircle size={16} />
            <b>当前版批注</b>
            <small>{pending.length} 条待处理</small>
          </div>
          <textarea
            aria-label="审稿批注"
            ref={field}
            rows={3}
            maxLength={400}
            value={draft}
            placeholder="例如，杯身需要更亮一点"
            onFocus={() => change("批注")}
            onChange={(e) => write(e.target.value)}
          />
          <button className="primary" onClick={save} disabled={!draft.trim()}>
            保存批注
          </button>
          {notes.map((c, i) => (
            <div
              className={"proofNote " + (c.id === active ? "current" : "")}
              key={c.id}
            >
              <button onClick={() => open(c)}>
                {i + 1}　{c.text}
              </button>
              <button
                aria-pressed={!!c.done}
                onClick={() =>
                  update(
                    comments.map((n) =>
                      n.id === c.id ? { ...n, done: !n.done } : n,
                    ),
                  )
                }
              >
                <Check size={14} />
                {c.done ? "已处理 · 重新打开" : "标记已处理"}
              </button>
            </div>
          ))}
          {!!pending.length && (
            <button
              className="goStore"
              disabled={!!draft.trim()}
              onClick={() => revise(b, pending)}
            >
              <ArrowRight size={14} />
              带到创意总监改稿
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
