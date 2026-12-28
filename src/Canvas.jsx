import React, {
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
  useState,
  useRef,
  forwardRef,
} from "react";
import {
  MousePointer2,
  Hand,
  Plus,
  Minus,
  Maximize,
  Frame,
  Type,
  ImagePlus,
  Layers,
  Brush,
  Maximize2,
  Download,
  Copy,
  Trash2,
  ArrowUpRight,
  Expand,
  ChevronDown,
  LayoutGrid,
  CircleHelp,
  PanelRightOpen,
  BoxSelect,
  Paintbrush,
  Shapes,
  Scan,
  Box,
  Settings2,
  Sparkles,
  Image as ImageIcon,
  ScanLine,
  SquareDashed,
  Undo2,
  Redo2,
} from "lucide-react";
import { vwH, bounds, clamp, title, newLayer } from "./scene.mjs";
import { hit, geometry, strokeMask } from "./render.mjs";
import { Icon, Pic } from "./components.jsx";
const dragPoint = (e, r) => [
  clamp((e.clientX - r.left) / r.width, 0, 1),
  clamp((e.clientY - r.top) / r.height, 0, 1),
];
function Mark({ b, state, setState }) {
  const ref = useRef(),
    preview = useRef(),
    live = useRef(null);
  useEffect(() => {
    strokeMask(ref.current, state.paths, true);
  }, [state.paths, b]);
  function position(e) {
    const r = ref.current.getBoundingClientRect();
    if (preview.current)
      Object.assign(preview.current.style, {
        left: e.clientX - r.left + "px",
        top: e.clientY - r.top + "px",
        width: state.size * r.width + "px",
        height: state.size * r.width + "px",
      });
    return dragPoint(e, r);
  }
  return (
    <div className="maskzone" onPointerDown={(e) => e.stopPropagation()}>
      <canvas
        ref={ref}
        aria-label="重绘选区"
        width={b.w}
        height={b.h}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          live.current = {
            size: state.size,
            erase: state.erase,
            points: [position(e)],
          };
          strokeMask(ref.current, [...state.paths, live.current], true);
        }}
        onPointerMove={(e) => {
          let xy = position(e);
          if (live.current) {
            live.current.points.push(xy);
            strokeMask(ref.current, [...state.paths, live.current], true);
          }
        }}
        onLostPointerCapture={() => {
          if (live.current) {
            let s = live.current;
            live.current = null;
            setState((v) => (v ? { ...v, paths: [...v.paths, s] } : null));
          }
        }}
      />
      <i ref={preview} />
    </div>
  );
}
export const Workspace = forwardRef(function Workspace(
  {
    doc,
    sel,
    select,
    tool,
    setTool,
    commit,
    show,
    undo,
    redo,
    canUndo,
    canRedo,
    addLayer,
    pick,
    inspector,
    mask,
    setMask,
    startMask,
    duplicate,
    remove,
    side,
    openSide,
  },
  ref,
) {
  const host = useRef(),
    view = useRef({ x: 0, y: 0, k: 0.36 }),
    space = useRef(false),
    drag = useRef(null),
    [ghost, setGhost] = useState(null),
    [cam, move] = useState(view.current),
    [hand, palm] = useState(false),
    [drop, hover] = useState(false);
  const all = doc.boards.map((b) => (ghost?.id === b.id ? ghost : b));
  const selected = all.find((b) => b.id === sel.b),
    layer = selected?.layers.find((l) => l.id === sel.l);
  const setView = (t) => {
    view.current = t;
    move(t);
  };
  const fit = (bs = doc.boards) => {
    if (!host.current || !bs?.length) return;
    const w = host.current.clientWidth,
      h = host.current.clientHeight;
    const pad = w > 720 ? 92 : w > 540 ? 72 : 22,
      r = w > 720 ? 56 : 22;
    const t = bounds(bs);
    const k = clamp(
      Math.min((w - pad - r) / t.w, (h - (h > 660 ? 196 : 156)) / t.h),
      0.025,
      2.4,
    );
    setView({
      x: pad + (w - pad - r - t.w * k) / 2 - t.x * k,
      y: (h - t.h * k) / 2 - t.y * k + 6,
      k,
    });
  };
  const zoom = (factor, px, py) => {
    const v = view.current,
      k = clamp(v.k * factor, 0.025, 4),
      f = k / v.k;
    let x = px ?? host.current.clientWidth / 2,
      y = py ?? host.current.clientHeight / 2;
    setView({ k, x: x - (x - v.x) * f, y: y - (y - v.y) * f });
  };
  useImperativeHandle(ref, () => ({ fit, zoom }));
  const layout = useRef(null);
  layout.current = mask && selected ? [selected] : doc.boards;
  useLayoutEffect(() => {
    const el = host.current;
    const resize = new ResizeObserver(() => fit(layout.current));
    resize.observe(el);
    return () => resize.disconnect();
  }, [doc.id, side, !!mask]);
  useEffect(() => {
    let el = host.current;
    const wheel = (e) => {
      e.preventDefault();
      let r = el.getBoundingClientRect(),
        v = view.current;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.deltaMode !== 0 ||
        (Math.abs(e.deltaY) >= 100 && !e.deltaX)
      )
        zoom(
          Math.exp(-clamp(e.deltaY, -150, 150) * (e.ctrlKey ? 0.011 : 0.002)),
          e.clientX - r.left,
          e.clientY - r.top,
        );
      else setView({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
    };
    const key = (e) => {
      if (e.code === "Space" && e.type === "keyup") return release();
      if (
        e.code !== "Space" ||
        e.defaultPrevented ||
        el.closest("[inert]") ||
        document.querySelector("dialog[open]") ||
        e.target.closest?.(
          "input,textarea,select,dialog,button,summary,a,[contenteditable=true],[role=button]",
        ) ||
        e.metaKey
      )
        return;
      e.preventDefault();
      space.current = e.type === "keydown";
      palm(space.current);
    };
    function release() {
      palm(false);
      space.current = false;
    }
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
    };
  }, []);
  function begin(e, b, kind, l0, cx, cy) {
    if (e.button === 2 || drag.current) return;
    e.stopPropagation();
    const v = view.current;
    if (e.button === 1 || tool === "hand" || space.current || !b || mask)
      kind = "pan";
    let l = l0;
    if (kind === "hit") {
      const [x, y] = dragPoint(e, e.currentTarget.getBoundingClientRect());
      if (tool === "type") {
        addLayer(
          title("双击修改文字", x, y, 0.6, 0.095, "heavy", "#134526", "copy"),
          b,
        );
        setTool("select");
        return;
      }
      const found = hit(b, x * b.w, y * b.h);
      if (found && found.role !== "base" && found.role !== "patch") {
        kind = "layer";
        l = found;
      } else if (found && sel.b === b.id && sel.l === found.id) {
        kind = "layer";
        l = found;
      } else kind = "board";
    }
    if (kind !== "pan") select(b.id, l?.id);
    const d = { x: e.clientX, y: e.clientY, v, kind, b, l, cx, cy };
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = d;
  }
  function during(e) {
    let d = drag.current;
    if (!d) return;
    const { v, b, l } = d,
      dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    if (d.kind === "pan") {
      setView({ ...v, x: v.x + dx, y: v.y + dy });
      return;
    }
    let preview;
    if (d.kind === "board")
      preview = { ...b, x: b.x + dx / v.k, y: b.y + dy / v.k };
    else if (d.kind === "resizeBoard")
      preview = { ...b, vw: clamp(b.vw + (dx * d.cx) / v.k, 200, 5000) };
    else {
      const mx = dx / (b.vw * v.k),
        my = dy / (vwH(b) * v.k);
      let update =
        d.kind === "scale"
          ? {
              w: clamp(l.w + mx * 2 * d.cx, 0.015, 4),
              h: clamp(l.h + my * 2 * d.cy, 0.008, 4),
            }
          : { x: clamp(l.x + mx, -1, 2), y: clamp(l.y + my, -1, 2) };
      if (
        d.kind === "scale" &&
        (e.shiftKey || l.kind === "photo" || l.kind === "logo")
      ) {
        const factor = clamp(
          Math.abs(mx) > Math.abs(my) ? update.w / l.w : update.h / l.h,
          0.05,
          4 / Math.max(l.w, l.h),
        );
        update = { w: factor * l.w, h: factor * l.h };
      }
      preview = {
        ...b,
        layers: b.layers.map((a) => (a.id === l.id ? { ...a, ...update } : a)),
      };
    }
    d.preview = preview;
    setGhost(preview);
  }
  function end() {
    let d = drag.current;
    if (!d) return;
    if (d.preview)
      commit((p) => ({
        ...p,
        boards: p.boards.map((b) => (b.id === d.b.id ? d.preview : b)),
      }));
    if (
      !d.moved &&
      d.kind === "pan" &&
      !d.b &&
      !mask &&
      tool !== "hand" &&
      !space.current
    )
      select();
    drag.current = null;
    setGhost(null);
  }
  function dbl(e, b) {
    if (mask) return;
    const [x, y] = dragPoint(e, e.currentTarget.getBoundingClientRect());
    const l = hit(b, x * b.w, y * b.h);
    inspector(b.id, l?.id);
  }
  const toolbar = [
    ["select", MousePointer2, "选择  V"],
    ["hand", Hand, "平移  H"],
    null,
    ["add", Frame, "新建画板  F"],
    ["type", Type, "添加文字  T"],
    ["image", ImagePlus, "导入主视觉  I"],
    ["shape", Shapes, "添加形状"],
    null,
    ["brush", Paintbrush, "局部重绘  B"],
    ["layers", Layers, "图层与属性  L"],
  ];
  const act = (name) => {
    if (["select", "hand", "type"].includes(name)) {
      if (name === "type" && !all.length) show("blank");
      else setTool(name);
      return;
    }
    if (name === "image") pick("board");
    if (name === "add") show("blank");
    if (name === "shape") show("shape");
    if (name === "brush") startMask();
    if (name === "layers") inspector((selected || all[0])?.id, layer?.id);
  };
  const idOf = (b) =>
    String(doc.boards.findIndex((n) => n.id === b.id) + 1).padStart(2, "0");
  return (
    <div
      className={"work " + (drop ? "dragover" : "")}
      ref={host}
      onDragOver={(e) => {
        e.preventDefault();
        hover(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) hover(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        pick("board", e.dataTransfer.files);
      }}
      onPointerMove={during}
      onPointerUp={end}
      onPointerCancel={() => {
        drag.current = null;
        setGhost(null);
      }}
      onLostPointerCapture={end}
    >
      <div
        className={
          "surface " +
          (tool === "hand" || hand
            ? "panning"
            : tool === "type"
              ? "typing"
              : "")
        }
        style={{ backgroundPosition: cam.x + "px " + cam.y + "px" }}
        onPointerDown={(e) => begin(e, null, "pan")}
      >
        {all.map((b) => {
          const on = b.id === sel.b,
            w = b.vw * cam.k,
            h = vwH(b) * cam.k,
            g = on && layer && geometry(b, layer);
          return (
            <div
              key={b.id}
              className={
                "board " + (on ? "selected " : "") + (mask && !on ? "dim" : "")
              }
              style={{
                width: w,
                height: h,
                left: cam.x + b.x * cam.k,
                top: cam.y + b.y * cam.k,
              }}
            >
              <div
                className="bname"
                title={b.name}
                style={cam.k < 0.19 && !on ? { display: "none" } : undefined}
                onPointerDown={(e) => begin(e, b, "board")}
                onDoubleClick={() => inspector(b.id)}
              >
                <Frame size={13} />
                <span className="bLabel">
                  {idOf(b)}&nbsp; {b.name}
                </span>
                {w > 220 && (
                  <span className="dims">
                    {b.w} × {b.h}
                  </span>
                )}
              </div>
              <div
                className="paper"
                data-board={b.name}
                tabIndex={mask ? -1 : 0}
                role="button"
                aria-pressed={on}
                aria-label={`画板 ${all.indexOf(b) + 1} · ${b.name} · ${b.w} × ${b.h}，按回车修改尺寸`}
                onFocus={(e) => {
                  if (!e.target.matches(":focus-visible")) return;
                  const a = e.target.getBoundingClientRect(),
                    v = host.current.getBoundingClientRect();
                  if (
                    a.right < v.left + 25 ||
                    a.left > v.right - 25 ||
                    a.bottom < v.top + 25 ||
                    a.top > v.bottom - 25
                  )
                    fit([b]);
                }}
                onKeyDown={(e) => {
                  if (mask || e.repeat || !["Enter", " "].includes(e.key))
                    return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === " ") select(b.id);
                  else {
                    inspector(b.id);
                    requestAnimationFrame(() =>
                      document.querySelector(".sizeEdit input")?.focus(),
                    );
                  }
                }}
                onPointerDown={(e) => begin(e, b, "hit")}
                onDoubleClick={(e) => dbl(e, b)}
              >
                <Pic
                  b={b}
                  assets={doc.assets}
                  max={
                    all.length > 10 && !on
                      ? Math.min(
                          1750,
                          Math.max(260, Math.ceil(Math.max(w, h) / 240) * 480),
                        )
                      : 1750
                  }
                />
              </div>
              {on && !mask && (
                <>
                  <div
                    className={"box " + (layer ? "inner" : "")}
                    style={
                      g
                        ? {
                            top: ((g.y - g.h / 2) * h) / b.h,
                            left: ((g.x - g.w / 2) * w) / b.w,
                            width: (g.w * w) / b.w,
                            height: (g.h * h) / b.h,
                            transform: "rotate(" + layer.rotation + "deg)",
                          }
                        : {}
                    }
                  >
                    {!layer?.locked &&
                      [
                        [-1, -1],
                        [1, -1],
                        [-1, 1],
                        [1, 1],
                      ].map(([x, y]) => (
                        <i
                          key={x + "," + y}
                          style={{
                            left: x < 0 ? 0 : "100%",
                            top: y < 0 ? 0 : "100%",
                            cursor: x === y ? "nwse-resize" : "nesw-resize",
                          }}
                          onPointerDown={(e) =>
                            begin(
                              e,
                              b,
                              layer ? "scale" : "resizeBoard",
                              layer,
                              x,
                              y,
                            )
                          }
                        />
                      ))}
                  </div>
                </>
              )}
              {on && mask && <Mark b={b} state={mask} setState={setMask} />}
            </div>
          );
        })}
      </div>
      {!all.length && (
        <div className="welcome">
          <div className="seed">
            <Sparkles size={26} />
          </div>
          <h2>从哪里开始创作？</h2>
          <p>描述一款新品，或把已有主视觉直接拖到画布上。</p>
          <div className="row">
            <button onClick={() => show("launch")}>
              <LayoutGrid />
              新品套装
            </button>
            <button onClick={() => pick("board")}>
              <ImagePlus />
              导入主视觉
            </button>
            <button onClick={() => show("draw")}>
              <Sparkles />
              快速生图
            </button>
          </div>
        </div>
      )}
      {(selected || mask) && (
        <div className="float contextual">
          {mask ? (
            <>
              <Paintbrush size={16} />
              涂抹需要修改的局部
              <button className="link" onClick={() => setMask(null)}>
                退出
              </button>
            </>
          ) : (
            <>
              <button onClick={() => inspector(sel.b, sel.l)}>
                <Settings2 size={16} />
                {layer ? "编辑图层" : "编辑画板"}
              </button>
              <button onClick={() => show("extend")}>
                <Expand size={16} />
                延展
              </button>
              <button onClick={startMask}>
                <Brush size={16} />
                重绘
              </button>
              <em />
              <Icon i={Copy} label="复制" onClick={duplicate} size={16} />
              <Icon
                i={Download}
                label="导出画板"
                onClick={() => show("export")}
                size={16}
              />
              <Icon i={Trash2} label="删除" onClick={remove} size={16} />
            </>
          )}
        </div>
      )}
      {!mask && (
        <div className="float tools">
          {toolbar.map((t, i) =>
            t ? (
              <Icon
                key={i}
                size={20}
                label={t[2]}
                i={t[1]}
                active={hand ? t[0] === "hand" : tool === t[0]}
                onClick={() => act(t[0])}
              />
            ) : (
              <em key={i} />
            ),
          )}
        </div>
      )}
      <div className="bottomBar">
        <div className="float zoom">
          <Icon i={Minus} label="缩小" size={16} onClick={() => zoom(0.83)} />
          <button title="缩放到 100%" onClick={() => zoom(1 / cam.k)}>
            {Math.round(cam.k * 100)}%
          </button>
          <Icon i={Plus} label="放大" size={16} onClick={() => zoom(1.2)} />
          <em />
          <Icon
            i={Maximize}
            label="适应画布  0"
            size={16}
            onClick={() => fit(mask && selected ? [selected] : all)}
          />
        </div>
        <div className="float history">
          <Icon
            i={Undo2}
            label="撤销  ⌘ Z"
            size={17}
            disabled={!canUndo}
            onClick={undo}
          />
          <Icon
            i={Redo2}
            label="重做  ⇧ ⌘ Z"
            size={17}
            disabled={!canRedo}
            onClick={redo}
          />
        </div>
        <span className="grow" />
        {!mask && all.length > 0 && (
          <div className="float tidy">
            <button onClick={() => show("tidy")}>
              <LayoutGrid size={15} />
              整理画布
            </button>
          </div>
        )}
        <div className="float">
          <Icon
            i={CircleHelp}
            label="使用帮助"
            size={17}
            onClick={() => show("help")}
          />
        </div>
      </div>
      {!side && (
        <div className="float reopen">
          <Icon i={PanelRightOpen} label="展开设计助手" onClick={openSide} />
        </div>
      )}
      {drop && (
        <div className="drop">
          <ImagePlus size={27} />
          松开以导入主视觉
        </div>
      )}
    </div>
  );
});
