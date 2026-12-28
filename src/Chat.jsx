import {
  RecordCard,
  CreatorStrip,
  modeMenu,
  OutputFields,
  CreationPrefs,
} from "./Creation.jsx";
import { config } from "./engine.mjs";
import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Layers,
  Plus,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Paperclip,
  PanelRightClose,
  SquarePen,
  Settings2,
  Expand,
  LayoutGrid,
  Paintbrush,
  ArrowUp,
  LoaderCircle,
  CircleCheck,
  Check,
  ImagePlus,
  Image as ImageIcon,
  Scan,
  BoxSelect,
  Square,
  Trash2,
  Eraser,
  Undo2,
  X,
  Blend,
  SwatchBook,
  Palette,
  ScanLine,
  Box,
  SlidersHorizontal,
  MessageCircle,
  History,
  Frame,
  GalleryVerticalEnd,
  ArrowUpRight,
  Brush,
  WandSparkles,
  SquareDashed,
  Maximize2,
  Link2,
  Shapes,
  LayoutTemplate,
} from "lucide-react";
import { Icon, Pic } from "./components.jsx";
import { modeNames } from "./assistant.mjs";
export function Bloom({ small = false }) {
  return (
    <svg
      className="bloom"
      viewBox="0 0 32 32"
      width={small ? 21 : 26}
      height={small ? 21 : 26}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M14.2 3.2C15.5 10 18.3 13 25 14.5Q27.7 15.1 25 16C18.4 17.6 15.7 20.5 14 27.1Q13.3 30 12.4 27.1C11 20.1 8 17.5 1.8 16Q-1 15.1 1.8 14.5Q10.4 12.7 12.5 3.2Q13.4.4 14.2 3.2"
        fill="#009742"
      />
      <path
        d="M25 1C25.9 5 27 6.1 31 7Q25.9 8.2 25 13Q23.8 8.1 19 7Q23.9 5.9 25 1"
        fill="#65c65b"
      />
      <circle cx="25" cy="24" r="2.7" fill="#f3cb24" />
    </svg>
  );
}
function Message({ m, doc, focus, showRecord, taste, busy }) {
  const boards =
    m.refs?.map((id) => doc.boards.find((b) => b.id === id)).filter(Boolean) ||
    [];
  if (m.user)
    return (
      <div className="ask">
        {m.attach && doc.assets[m.attach] && (
          <img src={doc.assets[m.attach].src} />
        )}
        {m.text}
      </div>
    );
  return (
    <div className="answer">
      <div className="avatar">
        <div className="ava">
          <img alt="" src={window.ART.duck} />
        </div>
        林里设计助手{m.example && <span className="demo">示例</span>}
      </div>
      <div className="reply">{m.text}</div>
      {m.record && (
        <RecordCard
          record={m.record}
          onOpen={() => !busy && showRecord(m.record)}
        />
      )}
      {m.colors && (
        <div className="palette">
          {m.colors.map((c) => (
            <i style={{ background: c }} title={c} key={c} />
          ))}
        </div>
      )}
      {boards.length > 0 && (
        <div className="results">
          <div className="row cap">
            <CircleCheck size={16} />
            已完成 {boards.length} 张设计
            <span className="grow" />
            <button onClick={() => focus(boards)} title="在画布查看">
              <Maximize2 size={14} />
            </button>
          </div>
          {boards.map((b) => (
            <button key={b.id} className="result" onClick={() => focus([b])}>
              <div>
                <Pic b={b} assets={doc.assets} max={190} />
              </div>
              <span className="grow">
                {b.name}
                <small>
                  {b.w} × {b.h} px
                </small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {!busy && m.record && boards.length === 1 && (
            <div className="crReact">
              <button onClick={() => taste(boards[0], "喜欢")}>喜欢这张</button>
              <button onClick={() => taste(boards[0], "避免")}>
                记下不喜欢的地方
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export function Chat({
  doc,
  setup,
  taste,
  showRecord,
  settings,
  side,
  collapse,
  tab,
  setTab,
  show,
  children,
  mask,
  setMask,
  board,
  layer,
  startMask,
  pick,
  attach,
  resetAttach,
  connect,
  online,
  busy,
  stop,
  send,
  draft,
  setDraft,
  mode,
  setMode,
  quality,
  setQuality,
  ratio,
  setRatio,
  focus,
  clearSel,
  warning,
  resetChat,
}) {
  const ref = useRef(),
    box = useRef(),
    [menu, toggle] = useState("");
  const actual = mask ? "ink" : mode;
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tab, doc.messages.length, busy, warning]);
  useEffect(() => {
    if (mask) box.current?.focus();
  }, [!!mask]);
  useEffect(() => {
    if (!menu) return;
    let end = (e) => {
      if (!e.target.closest(".composer")) toggle("");
    };
    document.addEventListener("pointerdown", end);
    return () => document.removeEventListener("pointerdown", end);
  }, [menu]);
  const run = () => {
    toggle("");
    send();
  };
  const change = (m) => {
    setMode(m);
    toggle("");
    box.current?.focus();
  };
  return (
    <aside className={"side " + (side ? "" : "hidden")}>
      <div className="sidehead">
        <button
          className={tab === "chat" ? "on" : ""}
          onClick={() => setTab("chat")}
        >
          <Bloom small />
          设计助手
        </button>
        <button
          className={tab === "layers" ? "on" : ""}
          onClick={() => setTab("layers")}
        >
          <Layers size={16} />
          图层
        </button>
        <span className="grow" />
        <Icon
          i={tab === "chat" ? SquarePen : MessageCircle}
          label={tab === "chat" ? "新对话" : "回到对话"}
          size={17}
          onClick={tab === "chat" ? resetChat : () => setTab("chat")}
        />
        <Icon
          i={PanelRightClose}
          label="收起侧栏"
          size={17}
          onClick={collapse}
        />
      </div>
      {tab === "layers" ? (
        children
      ) : (
        <>
          <div className="transcript" ref={ref}>
            {doc.messages.length === 0 && (
              <div className="chatTip">
                <div className="avatar">
                  <div className="ava">
                    <img src={window.ART.duck} />
                  </div>
                  林里设计助手
                </div>
                <h3>今天想做什么设计？</h3>
                <p>从一句上新需求开始，或带上已有的主视觉继续创作。</p>
                <button onClick={() => show("launch")}>
                  <LayoutTemplate size={17} />
                  做一套新品物料
                  <ArrowUpRight size={14} />
                </button>
                <button onClick={() => pick("board")}>
                  <ImagePlus size={17} />
                  导入已有主视觉
                  <ArrowUpRight size={14} />
                </button>
                <button onClick={() => change("draw")}>
                  <Sparkles size={17} />
                  生成一张新图
                  <ArrowUpRight size={14} />
                </button>
              </div>
            )}
            {doc.messages.map((m, i) => (
              <Message
                m={m}
                key={i}
                {...{ doc, focus, showRecord, taste, busy }}
              />
            ))}
            {busy && (
              <>
                <div className="ask">{draft}</div>
                <div className="thinking" role="status">
                  <LoaderCircle size={16} className="spin" />
                  {busy}
                </div>
              </>
            )}
            {warning && (
              <div className="error" role="alert">
                {warning}
              </div>
            )}
          </div>
          <div className="chatfoot">
            {!mask && (
              <CreatorStrip
                {...{ doc, board, mode, draft, taste, setup, busy: !!busy }}
              />
            )}
            {mask ? (
              <div className="brush">
                <div className="row">
                  <strong>局部重绘</strong>
                  <span className="grow" />
                  <Icon
                    i={Paintbrush}
                    size={16}
                    active={!mask.erase}
                    label="涂抹"
                    onClick={() => setMask({ ...mask, erase: false })}
                  />
                  <Icon
                    i={Eraser}
                    size={16}
                    active={mask.erase}
                    label="擦除选区"
                    onClick={() => setMask({ ...mask, erase: true })}
                  />
                  <Icon
                    i={Undo2}
                    size={16}
                    label="撤销一笔"
                    disabled={!mask.paths.length}
                    onClick={() =>
                      setMask({ ...mask, paths: mask.paths.slice(0, -1) })
                    }
                  />
                  <Icon
                    i={Trash2}
                    size={16}
                    label="清空选区"
                    onClick={() => setMask({ ...mask, paths: [] })}
                  />
                  <Icon
                    i={X}
                    size={15}
                    label="退出局部重绘"
                    onClick={() => setMask(null)}
                  />
                </div>
                <label className="row">
                  笔刷
                  <input
                    type="range"
                    min={1}
                    max={34}
                    value={mask.size * 100}
                    onChange={(e) =>
                      setMask({ ...mask, size: e.target.value / 100 })
                    }
                  />
                  <small>{Math.round(mask.size * board.w)} px</small>
                </label>
                <div className="row modes" style={{ marginTop: 10 }}>
                  <button
                    disabled={!!busy || !mask.paths.length}
                    onClick={() => show("kit")}
                  >
                    导出重绘素材
                  </button>
                  <button
                    disabled={!!busy || !mask.paths.length}
                    onClick={() => show("place")}
                  >
                    导入改图
                  </button>
                </div>
              </div>
            ) : (
              <div className="suggest">
                <button onClick={() => show("launch")}>
                  <LayoutGrid />
                  新品套装
                </button>
                <button onClick={() => show("extend")}>
                  <Expand />
                  延展尺寸
                </button>
                <button onClick={startMask}>
                  <Brush />
                  局部重绘
                </button>
              </div>
            )}
            <div className="composer">
              {!mask && (attach || board) && (
                <div className="row chosenTarget">
                  {attach ? (
                    <img src={attach.src} />
                  ) : (
                    <Pic b={board} max={75} assets={doc.assets} />
                  )}
                  <span>
                    {attach
                      ? "参考 · " + attach.name
                      : board.name + (layer ? " / " + layer.name : "")}
                  </span>
                  <Icon
                    i={X}
                    size={13}
                    label="移除引用"
                    onClick={attach ? resetAttach : clearSel}
                  />
                </div>
              )}
              <textarea
                ref={box}
                aria-label="设计需求"
                placeholder={
                  mask
                    ? "涂好选区后，描述你想怎么改…"
                    : mode === "local"
                      ? "描述设计需求，或选中画面继续修改…"
                      : mode === "chat"
                        ? "聊聊创意、文案或这张画面的修改建议…"
                        : mode === "draw"
                          ? "描述想生成的画面、构图和风格…"
                          : mode === "director"
                            ? "说说这次的产品、渠道和期待，下一步确认创意要求…"
                            : "描述你希望林里设计助手完成的任务…"
                }
                maxLength={mode === "draw" ? 12000 : 4000}
                value={draft}
                disabled={!!busy}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing &&
                    !e.shiftKey &&
                    e.keyCode !== 229
                  ) {
                    e.preventDefault();
                    run();
                  }
                }}
              />
              <div className="row composeTools">
                <Icon
                  i={Plus}
                  size={19}
                  cls="plus"
                  label="添加参考图"
                  disabled={!!mask || !!busy}
                  onClick={() => pick("attach")}
                />
                <button
                  className="mode"
                  disabled={!!mask || !!busy}
                  onClick={() => toggle(menu === "mode" ? "" : "mode")}
                >
                  {modeNames[actual]}
                  {!mask && <ChevronDown size={13} />}
                </button>
                <span className="grow" />
                <Icon
                  i={SlidersHorizontal}
                  size={17}
                  label="模型与生成设置"
                  disabled={!!busy}
                  onClick={() => toggle(menu === "settings" ? "" : "settings")}
                />
                {busy ? (
                  <Icon
                    i={Square}
                    size={14}
                    cls="send"
                    label="停止生成"
                    onClick={stop}
                  />
                ) : (
                  <Icon
                    i={ArrowUp}
                    size={20}
                    label="发送"
                    cls="send"
                    onClick={run}
                  />
                )}
              </div>
              {menu === "mode" && (
                <div className="pop modePop">
                  {modeMenu.map(([m, I, desc], i) => (
                    <button
                      key={m}
                      data-mode={m}
                      onClick={() => change(m)}
                      className={
                        (i === 3 ? "minorMode " : "") +
                        (m === mode ? "activeMode" : "")
                      }
                    >
                      <I size={17} />
                      <span className="grow">
                        {modeNames[m]}
                        <small>{desc}</small>
                      </span>
                      {mode === m && <Check size={16} />}
                    </button>
                  ))}
                </div>
              )}
              {menu === "settings" && (
                <div className="pop settingsPop">
                  <div className="row">
                    <strong>生成设置</strong>
                    <span className="grow" />
                    <Icon
                      i={X}
                      size={15}
                      label="收起设置"
                      onClick={() => toggle("")}
                    />
                  </div>
                  <p>
                    {config().planner}
                    <br />
                    {config().painter}
                  </p>
                  <OutputFields {...{ ratio, setRatio, quality, setQuality }} />
                  <CreationPrefs
                    mode={actual}
                    settings={() => {
                      toggle("");
                      settings();
                    }}
                  />
                  <button
                    className="soft wide"
                    onClick={() => {
                      toggle("");
                      connect();
                    }}
                  >
                    {online ? "管理模型连接" : "连接 OpenAI API"}
                  </button>
                </div>
              )}
            </div>
            <button className="status" aria-live="polite" onClick={connect}>
              <i className={online ? "online" : ""} />
              {online
                ? "OpenAI 已连接 · API 按用量计费"
                : "本地模式 · 连接 OpenAI API"}
              <ChevronRight size={12} />
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
