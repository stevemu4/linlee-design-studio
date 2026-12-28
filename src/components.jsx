import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Check,
  Plus,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  GripVertical,
  Trash2,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Copy,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal,
  Image as ImageIcon,
  Type,
  Layers,
  Replace,
  Scan,
  MousePointer2,
  BoxSelect,
  SquareDashed,
  Hash,
  ArrowRight,
  Settings2,
  Sparkles,
  ChevronRight,
  GalleryVerticalEnd,
  LoaderCircle,
  Expand,
  LayoutGrid,
  Brush,
  CheckCheck,
  FolderOpen,
  ImagePlus,
  Send,
  Maximize2,
  Shapes,
  Frame,
  Paintbrush,
  FilePlus2,
  CheckCircle2,
  PanelRightClose,
  MessageCircle,
} from "lucide-react";
import {
  sizes,
  fonts,
  colors,
  clamp,
  baseAssets,
  extend,
  uid,
  recipes,
} from "./scene.mjs";
import { updatePreview, prepare, geometry, srcFor } from "./render.mjs";
export function Pic({ b, assets, max = 1750, canvasRef, ...props }) {
  let ref = useRef(null),
    previous = useRef(null);
  useEffect(() => {
    const el = ref.current;
    let cancelled = false;
    prepare(b, assets)
      .then((map) => {
        if (cancelled) return;
        const k = Math.min(1, max / Math.max(b.w, b.h));
        const w = Math.max(1, Math.round(b.w * k)),
          h = Math.max(1, Math.round(b.h * k));
        if (el.width !== w || el.height !== h) {
          el.width = w;
          el.height = h;
        }
        previous.current = updatePreview(el, b, map, previous.current);
      })
      .catch(() => {
        if (!cancelled) el.title = "图片载入失败";
      });
    return () => {
      cancelled = true;
    };
  }, [b, assets, max]);
  return (
    <canvas
      ref={(node) => {
        ref.current = node;
        if (canvasRef) canvasRef.current = node;
      }}
      {...props}
    />
  );
}
export function Icon({
  i: I,
  label,
  active,
  size = 18,
  cls = "",
  children,
  ...props
}) {
  return (
    <button
      className={"icon " + (active ? "active " : "") + cls}
      title={label}
      aria-label={label}
      {...props}
    >
      <I size={size} />
      {children}
    </button>
  );
}
export function cycleFocus(e) {
  if (e.key !== "Tab" || e.defaultPrevented) return;
  const root = e.currentTarget;
  const items = Array.from(
    root.querySelectorAll(
      'a[href],button,input,textarea,select,summary,[tabindex="0"]',
    ),
  ).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.disabled &&
      !el.closest("[inert]") &&
      el.getClientRects().length &&
      getComputedStyle(el).visibility !== "hidden",
  );
  if (!items.length) {
    e.preventDefault();
    return;
  }
  const idx = items.indexOf(document.activeElement);
  if (idx < 0 || (e.shiftKey ? idx === 0 : idx === items.length - 1)) {
    e.preventDefault();
    items[e.shiftKey ? items.length - 1 : 0].focus();
  }
}
export function Modal({ title, close, children, foot, width = 486 }) {
  const ref = useRef();
  React.useLayoutEffect(() => {
    const root = ref.current;
    root.showModal();
    (
      root.querySelector('[aria-label="总监需求"],[aria-label="最终提示词"]') ||
      root.querySelector(".mhead button")
    ).focus({ preventScroll: true });
    return () => root.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="veil"
      aria-label={title}
      onKeyDown={cycleFocus}
      onCancel={(e) => e.preventDefault()}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          close();
        }
      }}
    >
      <section className="modal" aria-label={title} style={{ width }}>
        <div className="mhead">
          <strong>{title}</strong>
          <Icon i={X} label="关闭" onClick={close} />
        </div>
        <div className="mbody">{children}</div>
        {foot && <div className="mfoot">{foot}</div>}
      </section>
    </dialog>
  );
}
export function SizeList({
  value,
  onChange,
  single = false,
  custom,
  onCustom,
}) {
  return (
    <>
      <div className="sizes">
        {sizes.map((s) => (
          <button
            key={s.key}
            onClick={() =>
              onChange(
                single
                  ? [s.key]
                  : value.includes(s.key)
                    ? value.filter((k) => k !== s.key)
                    : [...value, s.key],
              )
            }
            className={value.includes(s.key) ? "chosen" : ""}
          >
            <div className="sizeicon">
              <i
                style={{
                  width: Math.min(22, (s.w / s.h) * 22),
                  height: Math.min(22, (s.h / s.w) * 22),
                }}
              />
            </div>
            <div>
              {s.name}
              <small>
                {s.w} × {s.h}
              </small>
            </div>
            {value.includes(s.key) && <Check size={14} />}
          </button>
        ))}
      </div>
      {custom && (
        <div className="row custom">
          <label className="row">
            <input
              type="checkbox"
              checked={value.includes("custom")}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? single
                      ? ["custom"]
                      : [...value, "custom"]
                    : value.filter((x) => x !== "custom"),
                )
              }
            />
            自定义尺寸
          </label>
          {["w", "h"].map((k, i) => (
            <React.Fragment key={k}>
              {i ? " × " : ""}
              <input
                type="number"
                aria-label={i ? "画板高度" : "画板宽度"}
                value={custom[k]}
                min="100"
                max="4096"
                onChange={(e) => onCustom({ ...custom, [k]: e.target.value })}
              />
            </React.Fragment>
          ))}
          px
        </div>
      )}
    </>
  );
}
export function FormatModal({ mode, source, assets, close, apply }) {
  const blank = mode === "blank",
    launch = mode === "launch";
  const [sel, set] = useState(
    blank
      ? ["poster"]
      : launch
        ? ["poster", "social", "banner"]
        : ["xhs", "banner", "screen"].filter((k) => k !== source.key),
  );
  const [style, choose] = useState("smart"),
    [name, setName] = useState(""),
    [palette, setPalette] = useState("pink"),
    [asset, setAsset] = useState("guava");
  const [custom, customize] = useState({ w: 1200, h: 800 });
  const valid =
    !sel.includes("custom") ||
    (Object.values(custom).every(
      (n) => Number.isInteger(+n) && n >= 100 && n <= 4096,
    ) &&
      Math.max(custom.w / custom.h, custom.h / custom.w) <= 5);
  const formats = [
    ...sizes,
    ...(valid
      ? [{ key: "custom", w: +custom.w, h: +custom.h, name: "自定义画板" }]
      : []),
  ].filter((s) => sel.includes(s.key));
  const next = () =>
    apply(formats, {
      style,
      product: name.trim(),
      palette,
      asset,
      scene:
        (!!assets[asset] && !assets[asset].cutout) ||
        ["cheers", "pink", "brand"].includes(asset) ||
        asset.startsWith("sleeve"),
    });
  return (
    <Modal
      title={blank ? "新建画板" : launch ? "新品物料套装" : "延展尺寸"}
      close={close}
      width={594}
      foot={
        <>
          <button className="soft" onClick={close}>
            取消
          </button>
          <button
            className="primary"
            disabled={!valid || !sel.length || (launch && !name.trim())}
            onClick={next}
          >
            {blank
              ? "创建画板"
              : (launch ? "排版 " : "延展 ") + sel.length + " 张"}
            <ArrowRight size={16} />
          </button>
        </>
      }
    >
      {launch && (
        <>
          <label className="field">
            产品名称或主标题
            <input
              autoFocus
              maxLength="36"
              placeholder="如 茉莉青柠茶"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="row opt">
            <label>主图素材</label>
            <select value={asset} onChange={(e) => setAsset(e.target.value)}>
              {Object.entries({
                ...Object.fromEntries(
                  Object.keys(assets).map((id) => [id, assets[id].name]),
                ),
                ...baseAssets,
              })
                .filter(([id]) => id !== "logo")
                .map(([id, t]) => (
                  <option key={id} value={id}>
                    {t}
                  </option>
                ))}
            </select>
            <img src={srcFor(asset, assets)} />
          </div>
          <div className="row opt">
            <label>风格配色</label>
            {Object.entries(recipes).map(([k, r], i) => (
              <button
                key={k}
                className={"chip " + (k === palette ? "chosen" : "")}
                onClick={() => setPalette(k)}
              >
                <i className="dot" style={{ background: r[0] }} />
                {["芭乐", "青柠", "奶油", "海盐", "墨绿"][i]}
              </button>
            ))}
          </div>
        </>
      )}
      {!blank && !launch && (
        <>
          <div className="row modes">
            {[
              ["smart", "智能排版"],
              ["contain", "完整留边"],
              ["cover", "铺满裁切"],
            ].map(([k, t]) => (
              <button
                key={k}
                className={style === k ? "chosen" : ""}
                onClick={() => choose(k)}
              >
                {t}
              </button>
            ))}
          </div>
          <p className="muted">
            {style === "smart"
              ? "分层稿按比例调整版式，单张照片会保留完整内容并填补留白。"
              : style === "cover"
                ? "以画面中心为基准铺满新画板，边缘可能被裁掉。"
                : "按原比例保留完整设计，多余空间用背景填充。"}
          </p>
          <div className="previews">
            {formats.map((s) => (
              <div key={s.key}>
                <Pic b={extend(source, s, style)} assets={assets} max={350} />
                <small>{s.name}</small>
              </div>
            ))}
            {!formats.length && <p>选择尺寸即可预览</p>}
          </div>
        </>
      )}
      <div className="minor">
        {blank ? "选择画板尺寸" : "选择输出尺寸，可多选"}
      </div>
      <SizeList
        value={sel}
        onChange={set}
        single={blank}
        custom={custom}
        onCustom={customize}
      />
      {!valid && (
        <div className="error">
          边长需为 100 至 4096 的整数，长宽比不超过 5 比 1。
        </div>
      )}
      {launch && (
        <small>
          在本机用所选素材排版。要画新产品，请在对话中选择智能创作。
        </small>
      )}
    </Modal>
  );
}
export function ExportModal({ doc, source, close, onExport }) {
  const [chosen, set] = useState(
      source ? [source.id] : doc.boards.map((b) => b.id),
    ),
    [fmt, format] = useState("png"),
    [scale, resize] = useState(1),
    [busy, setBusy] = useState(false);
  const all = doc.boards.map((b) => b.id);
  const count = chosen.length;
  return (
    <Modal
      title="导出"
      close={busy ? () => {} : close}
      foot={
        <>
          <button className="soft" disabled={busy} onClick={close}>
            取消
          </button>
          <button
            className="primary"
            disabled={busy || (fmt !== "project" && !count)}
            onClick={async () => {
              setBusy(true);
              try {
                await onExport(
                  doc.boards.filter((b) => chosen.includes(b.id)),
                  fmt,
                  scale,
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy
              ? "正在导出…"
              : fmt === "project"
                ? "保存可编辑工程"
                : "导出 " + count + " 张" + (count > 1 ? " · ZIP" : "")}
          </button>
        </>
      }
    >
      <div className="row modes">
        {[
          ["png", "PNG"],
          ["jpg", "JPG"],
          ["svg", "SVG"],
          ["psd", "PSD"],
          ["project", "可编辑工程"],
        ].map(([k, t]) => (
          <button
            key={k}
            className={fmt === k ? "chosen" : ""}
            onClick={() => format(k)}
          >
            {t}
          </button>
        ))}
      </div>
      {fmt === "project" ? (
        <p>
          保存全部画板、素材、图层和对话为 .linlee
          文件，可从项目菜单重新导入。对话、提示词和成稿可能体现个人偏好，请在分享前检查。审美档案、引用快照和未完成的草稿保留在本机。
        </p>
      ) : (
        <>
          <div className="row minor">
            画板 <span className="grow" />
            <button
              className="link"
              onClick={() => set(count === all.length ? [] : all)}
            >
              {count === all.length ? "取消全选" : "全部选择"}
            </button>
          </div>
          <div className="outlist">
            {doc.boards.map((b) => (
              <label key={b.id} className="row exportrow">
                <input
                  type="checkbox"
                  checked={chosen.includes(b.id)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...chosen, b.id]
                        : chosen.filter((id) => b.id !== id),
                    )
                  }
                />
                <Pic b={b} assets={doc.assets} max={150} />
                <span className="grow">{b.name}</span>
                <small>
                  {b.w * scale} × {b.h * scale}
                </small>
              </label>
            ))}
          </div>
          {["svg", "psd"].includes(fmt) && (
            <p>
              {fmt === "svg"
                ? "文字可编辑，图片与效果独立嵌入。"
                : "每个对象单独成层，文字含可编辑数据。字体缺失或编辑时可能重新排版，请保留工程和 PNG 校样。"}
            </p>
          )}
          <div className="row minor">
            导出倍率
            <span className="grow" />
            <select
              value={scale}
              onChange={(e) => resize(Number(e.target.value))}
            >
              <option value={1}>1× 原始尺寸</option>
              <option value={2}>2× 高清</option>
            </select>
          </div>
        </>
      )}
    </Modal>
  );
}
export function Shelf({ doc, onAdd, close, onImport, onColor, selected }) {
  const [filter, set] = useState("all");
  const list = Object.entries({
    ...Object.fromEntries(
      Object.entries(doc.assets)
        .reverse()
        .map(([id, a]) => [id, a.name]),
    ),
    ...baseAssets,
  }).filter(
    ([id]) =>
      filter === "all" ||
      (filter === "brand" && ["duck", "brand", "logo"].includes(id)) ||
      (filter === "mine" && !!doc.assets[id]) ||
      (filter === "product" &&
        ["tea", "pink", "cheers", "guava"].includes(id)) ||
      (filter === "sleeve" && id.startsWith("sleeve")),
  );
  return (
    <Modal
      title="品牌素材库"
      close={close}
      width={685}
      foot={
        <>
          <small className="grow">
            {selected
              ? "选中画板后，点击素材即可添加图层。"
              : "点击素材，在新画板中使用。"}
          </small>
          <button className="primary" onClick={onImport}>
            <ImagePlus size={16} />
            导入素材
          </button>
        </>
      }
    >
      <div className="assetColors">
        {Object.entries(colors).map(([t, c]) => (
          <button
            key={c}
            title={selected ? "应用颜色" : "复制色值"}
            onClick={() => onColor(c)}
          >
            <i style={{ background: c }} />
            {t}
            <small>{c.toUpperCase()}</small>
          </button>
        ))}
      </div>
      <div className="assetTabs">
        {Object.entries({
          all: "全部",
          brand: "品牌标识",
          product: "产品视觉",
          sleeve: "杯套概念",
          mine: "项目素材",
        }).map(([k, t]) => (
          <button
            key={k}
            className={filter === k ? "on" : ""}
            onClick={() => set(k)}
          >
            {t}
          </button>
        ))}
      </div>
      {!list.length && (
        <p className="muted">导入图片或生成新图后，素材会保存在这里。</p>
      )}
      <div className="shelf">
        {list.map(([id, n]) => (
          <button key={id} onClick={() => onAdd(id)}>
            <div className={"tile " + (id === "logo" ? "logoTile" : "")}>
              <img
                alt={n}
                className={
                  ["tea", "guava", "duck", "logo"].includes(id) ? "contain" : ""
                }
                src={srcFor(id, doc.assets)}
              />
              <b>
                <Plus size={17} />
              </b>
            </div>
            <span>{n}</span>
          </button>
        ))}
      </div>
      <small>产品图与杯套为创意样稿，实际包装请以品牌定稿为准。</small>
    </Modal>
  );
}
function Slider({ text, val, min, max, step = 1, change, unit = "" }) {
  return (
    <label className="row slider">
      <span>{text}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={val}
        onChange={(e) => change(+e.target.value)}
      />
      <small>
        {Math.round(val)}
        {unit}
      </small>
    </label>
  );
}
export function Swatches({ color, change }) {
  return (
    <div className="row swatch">
      <label className="row">
        <input
          type="color"
          value={color}
          onChange={(e) => change(e.target.value)}
        />
        {color.toUpperCase()}
      </label>
      {["#ffffff", "#18281e", ...Object.values(colors).slice(0, 5)].map((v) => (
        <button
          key={v}
          title={v}
          style={{ background: v }}
          onClick={() => change(v)}
        />
      ))}
    </div>
  );
}
function BoardDimensions({ board, change }) {
  const [w, setW] = useState(board.w),
    [h, setH] = useState(board.h),
    [vw, setVw] = useState(Math.round(board.vw));
  const changed = Number(w) !== board.w || Number(h) !== board.h;
  const valid =
    !changed ||
    ([w, h].every((n) => Number.isInteger(+n) && n >= 100 && n <= 4096) &&
      Math.max(w / h, h / w) <= 5);
  return (
    <form
      className="sizeEdit"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        change({
          w: Number(w),
          h: Number(h),
          vw: Number(vw) === Math.round(board.vw) ? board.vw : Number(vw),
        });
      }}
    >
      {[
        [w, setW, "宽度"],
        [h, setH, "高度"],
        [vw, setVw, "画布显示宽度"],
      ].map(([value, set, label], i) => (
        <label key={label}>
          {label}
          <input
            required
            aria-label={i === 2 ? label : "画板" + label}
            type="number"
            step="1"
            min={i === 2 ? 200 : 1}
            max={i === 2 ? 5000 : 8192}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      ))}
      <button className="soft" disabled={!valid}>
        应用
      </button>
      {!valid && (
        <small role="alert">
          边长需为 100 至 4096 的整数，长宽比不超过 5 比 1。
        </small>
      )}
    </form>
  );
}
export function Inspector({
  board: b,
  current: l,
  edit,
  editBoard,
  select,
  duplicate,
  remove,
  move,
  replace,
  mask,
  extendBoard,
  assets,
  autoFocus,
}) {
  if (!b) return null;
  const patch = (k, n) => edit({ [k]: n });
  return (
    <div className="inspector">
      <div className="row line">
        <Frame size={16} />
        <input
          aria-label="画板名称"
          className="name"
          value={b.name}
          maxLength="32"
          onChange={(e) => editBoard({ name: e.target.value })}
        />
        <small>
          {b.w} × {b.h}
        </small>
      </div>
      {!l && (
        <BoardDimensions
          key={[b.id, b.w, b.h, b.vw].join("/")}
          board={b}
          change={editBoard}
        />
      )}
      {l && (
        <section>
          <div className="row">
            <strong className="grow">{l.name}</strong>
            <Icon
              i={l.locked ? Lock : Unlock}
              label={l.locked ? "解锁图层" : "锁定图层"}
              onClick={() => patch("locked", !l.locked)}
            />
            <Icon i={Copy} label="复制图层" onClick={duplicate} />
            <Icon
              i={Trash2}
              label="删除图层"
              disabled={l.locked}
              onClick={remove}
            />
          </div>
          <fieldset disabled={l.locked}>
            {l.kind === "text" && (
              <>
                <textarea
                  autoFocus={autoFocus}
                  aria-label="图层文字"
                  onFocus={(e) => autoFocus && e.target.select()}
                  className="editText"
                  rows={2}
                  value={l.text}
                  maxLength={280}
                  onChange={(e) => patch("text", e.target.value)}
                />
                <label className="row minor">
                  字体
                  <span className="grow" />
                  <select
                    aria-label="字体"
                    value={l.font}
                    onChange={(e) => patch("font", e.target.value)}
                  >
                    {Object.entries(fonts).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <Slider
                  text="字间距"
                  val={l.spacing || 0}
                  min={-6}
                  max={20}
                  change={(n) => patch("spacing", n)}
                />
              </>
            )}
            {l.kind === "photo" && (
              <>
                <div className="row modes">
                  <button onClick={replace}>
                    <Replace size={14} />
                    替换图片
                  </button>
                  <button onClick={mask}>
                    <Paintbrush size={14} />
                    局部重绘
                  </button>
                </div>
                <div className="row minor">
                  适应方式
                  <span className="grow" />
                  <select
                    value={l.fit}
                    onChange={(e) => patch("fit", e.target.value)}
                  >
                    <option value="contain">完整显示</option>
                    <option value="cover">铺满裁切</option>
                    <option value="ambient">模糊补边</option>
                    {l.fit === "stretch" && (
                      <option value="stretch">对齐原画面</option>
                    )}
                  </select>
                </div>
                <Slider
                  text="取景缩放"
                  val={(l.zoom || 1) * 100}
                  min={100}
                  max={300}
                  unit="%"
                  change={(n) => patch("zoom", n / 100)}
                />
                <Slider
                  text="水平取景"
                  val={(l.offsetX || 0) * 100}
                  min={-100}
                  max={100}
                  change={(n) => patch("offsetX", n / 100)}
                />
                <Slider
                  text="垂直取景"
                  val={(l.offsetY || 0) * 100}
                  min={-100}
                  max={100}
                  change={(n) => patch("offsetY", n / 100)}
                />
                <Slider
                  text="亮度"
                  val={l.bright || 100}
                  min={10}
                  max={200}
                  change={(n) => patch("bright", n)}
                />
                <Slider
                  text="饱和度"
                  val={l.sat ?? 100}
                  min={0}
                  max={200}
                  change={(n) => patch("sat", n)}
                />
              </>
            )}
            {l.color && (
              <Swatches color={l.color} change={(v) => patch("color", v)} />
            )}
            <Slider
              text="宽度"
              val={l.w * 100}
              min={2}
              max={180}
              unit="%"
              change={(n) => patch("w", n / 100)}
            />
            {l.kind !== "logo" && (
              <Slider
                text={l.kind === "text" ? "字号上限" : "高度"}
                val={l.h * b.h}
                min={8}
                max={b.h * (l.kind === "text" ? 0.46 : 1.9)}
                unit="px"
                change={(n) => patch("h", n / b.h)}
              />
            )}
            <Slider
              text="旋转"
              val={l.rotation}
              min={-180}
              max={180}
              unit="°"
              change={(n) => patch("rotation", n)}
            />
            <Slider
              text="不透明度"
              val={l.alpha * 100}
              min={0}
              max={100}
              unit="%"
              change={(n) => patch("alpha", n / 100)}
            />
          </fieldset>
        </section>
      )}
      <div className="minor">画板底色</div>
      <Swatches color={b.bg} change={(v) => editBoard({ bg: v })} />
      <div className="row minor">
        图层 · {b.layers.length}
        <span className="grow" />
        <Icon
          i={ArrowUp}
          disabled={!l || b.layers.at(-1) === l}
          label="上移一层"
          onClick={() => move(1)}
        />
        <Icon
          i={ArrowDown}
          disabled={!l || b.layers[0] === l}
          label="下移一层"
          onClick={() => move(-1)}
        />
      </div>
      {[...b.layers].reverse().map((a) => (
        <div key={a.id} className={"layer row " + (l === a ? "chosen" : "")}>
          <button className="row grow" onClick={() => select(a.id)}>
            {a.kind === "photo" ? (
              <img src={srcFor(a.asset, assets)} />
            ) : a.kind === "text" ? (
              <Type size={16} />
            ) : (
              <Shapes size={16} />
            )}
            <span>{a.text || a.name}</span>
          </button>
          <Icon
            i={a.locked ? Lock : Unlock}
            label={a.locked ? "解锁" : "锁定"}
            size={14}
            onClick={() => edit({ locked: !a.locked }, a.id)}
          />
          <Icon
            i={a.hidden ? EyeOff : Eye}
            size={15}
            label={a.hidden ? "显示图层" : "隐藏图层"}
            onClick={() => edit({ hidden: !a.hidden }, a.id)}
          />
        </div>
      ))}
      <button className="soft wide" onClick={extendBoard}>
        <Expand size={15} />
        延展尺寸
      </button>
    </div>
  );
}
