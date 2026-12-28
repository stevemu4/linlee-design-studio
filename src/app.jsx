import { Navigator, Darkroom, reviewTarget } from "./Atelier.jsx";
import { Columns2 } from "lucide-react";
import { useProofs, DraftList } from "./useProofs.jsx";
import { rememberUse, confirmReview } from "./private.mjs";
import { showcase } from "./demo.mjs";
import { Hub } from "./Hub.jsx";
import { revision } from "./workflow.mjs";
import { linkMemory, config, newTask } from "./engine.mjs";
import { DirectorSetup, Proof, Report } from "./Creation.jsx";
import { TasteModal } from "./Taste.jsx";
import React, { useEffect, useState, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Layers,
  CloudCheck,
  Check,
  Plus,
  Download,
  Share2,
  LayoutGrid,
  Shapes,
  FilePlus2,
  Copy,
  FileUp,
  Frame,
  MousePointer2,
  Type,
  ImagePlus,
  Trash2,
  SlidersHorizontal,
  Sparkles,
  Image as ImageIcon,
  ArrowUpRight,
  PanelRightOpen,
  BookOpen,
  Square,
  Folder,
  Save,
  Settings,
  Brush,
  CheckCheck,
  CheckCircle2,
  Circle,
  Star,
  SquareDashed,
  LoaderCircle,
  FileDown,
  CloudOff,
  PenLine,
  Expand,
  LayoutTemplate,
} from "lucide-react";
import {
  uid,
  project,
  sizes,
  baseAssets,
  arrange,
  makeBoard,
  newLayer,
  photo,
  title,
  extend,
  creative,
  bounds,
  clamp,
} from "./scene.mjs";
import {
  bridge,
  native,
  isKey,
  boot,
  getProject,
  persist,
  read,
  exportFile,
  loadProject,
  exportPaintKit,
} from "./io.mjs";
import { normalize, srcFor, decode } from "./render.mjs";
import { design, paintInput, editedBoard } from "./assistant.mjs";
import {
  Icon,
  Modal,
  FormatModal,
  Shelf,
  ExportModal,
  Inspector,
  Pic,
} from "./components.jsx";
import { Workspace } from "./Canvas.jsx";
import { Chat, Bloom } from "./Chat.jsx";

import { createPortal } from "react-dom";
function Notice({ text, modal }) {
  const [target, put] = useState(null);
  React.useLayoutEffect(() => {
    put(document.querySelector("dialog[open]"));
  }, [modal, text]);
  const message = (
    <div role="status" className="toast">
      {text}
    </div>
  );
  return target ? createPortal(message, target) : message;
}
function Studio({ initial, list }) {
  const [doc, update] = useState(initial),
    now = useRef(initial),
    projects = useRef(list),
    [saved, setSaved] = useState(0),
    queue = useRef(Promise.resolve());
  const [sel, setSel] = useState({}),
    [side, setSide] = useState(window.innerWidth > 860),
    [tab, setTab] = useState("chat"),
    [tool, setTool] = useState("select");
  const [nav, setNav] = useState(window.innerWidth >= 1190);
  const [hubPage, setHubPage] = useState("director");
  const [, refreshMemory] = useState(0);
  const demo =
    !list.length && window.LINLEE_DEMO && initial.messages.at(-1)?.record;
  const [dialog, content] = useState(demo || null),
    session = useRef({}),
    resume = useRef("");
  const [settings, options] = useState({});
  const [modal, display] = useState(demo ? "report" : list.length ? "" : "hub"),
    [note, notify] = useState(""),
    timer = useRef(),
    [warn, error] = useState(""),
    [projectName, rename] = useState("");
  const [mask, setMask] = useState(null),
    [draft, setDraft] = useState(""),
    [mode, setMode] = useState(demo ? "director" : "local"),
    [online, connected] = useState(false),
    [busy, wait] = useState(""),
    [connecting, linking] = useState(false),
    [quality, setQuality] = useState("medium"),
    [ratio, setRatio] = useState("1024x1024"),
    [attach, attachRef] = useState(null);
  const view = useRef(null),
    input = useRef(null),
    purpose = useRef("board"),
    past = useRef([]),
    future = useRef([]),
    last = useRef({}),
    controller = useRef(null),
    [autoFocus, focusEditor] = useState(false);
  const b = doc.boards.find((b) => b.id === sel.b),
    l = b?.layers.find((l) => l.id === sel.l);
  const toast = (s) => {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 2700);
  };
  const proofs = useProofs({ doc, content, display, wait, controller, toast }),
    { pending, showProof, settle: settleProof } = proofs;
  const lastTrigger = useRef(null),
    wasModal = useRef("");
  const rememberFocus = (e) => {
    if (!modal)
      lastTrigger.current = e.target.closest(
        'button,input,textarea,select,[tabindex="0"]',
      );
  };
  React.useLayoutEffect(() => {
    if (wasModal.current && !modal) {
      const el = lastTrigger.current;
      (el?.isConnected && !el.disabled
        ? el
        : document.querySelector(".hubOpen:not(:disabled),.project")
      )?.focus({ preventScroll: true });
    }
    wasModal.current = modal;
  }, [modal]);
  const close = () => {
    const next = resume.current;
    resume.current = "";
    if (next === "hub" && hubPage === "director")
      session.current.restore = true;
    display(next);
  };
  function profile(board, kind, next = "") {
    resume.current = next;
    content({ board, kind });
    display("taste");
  }
  function visit(page, board) {
    if (board) select(board.id);
    setHubPage(page);
    display("hub");
  }
  function setup() {
    if (busy || mask) return;
    if (mode !== "director") setMode("director");
    display("setup");
  }
  function studioBrief(text, board, label, excluded, explore = false) {
    if (busy || mask) return;
    select();
    attachRef(null);
    setDraft(text.slice(0, 4000));
    options({
      direction: { board, label },
      explore,
      excluded,
      useSource: false,
      typeset: true,
    });
    setSide(true);
    setTab("chat");
    error("");
    setup();
  }
  function leaveSetup() {
    if (settings.direction) {
      session.current.restore = true;
      setHubPage("director");
      display("hub");
    } else close();
  }
  const reuse = (text, board, once = false) => {
    if (busy || mask) return;
    attachRef(null);
    select(board?.id);
    setDraft(text);
    setMode(board ? "director" : "draw");
    setSide(true);
    setTab("chat");
    error("");
    if (board) {
      options({ useSource: true, typeset: false, once });
      display("setup");
    } else close();
  };
  async function resumeDraft(row) {
    if (busy || mask) return;
    try {
      const data = await proofs.resume(row);
      if (now.current.id !== doc.id || !document.querySelector(".draftRow"))
        return;
      setTab("chat");
      setSide(true);
      await send(data.choices, data);
    } catch (e) {
      toast(e.message);
    }
  }
  const select = (bid, lid) => {
    if (!mask) setSel({ b: bid, l: lid });
    focusEditor(false);
  };
  function setDoc(d) {
    now.current = d;
    update(d);
  }
  function commit(fn, merge) {
    const old = now.current,
      d = typeof fn === "function" ? fn(old) : fn;
    if (!d || old === d) return;
    if (
      !merge ||
      last.current.tag !== merge ||
      Date.now() - last.current.at > 550
    ) {
      past.current = [...past.current.slice(-34), old];
    }
    last.current = {
      tag: merge,
      at: Date.now(),
      prev: last.current.tag,
      shared: Date.now() - last.current.at <= 550,
    };
    future.current = [];
    setDoc(
      revision(
        old,
        d,
        !!merge && last.current.prev === merge && !!last.current.shared,
      ),
    );
  }
  function travel(back) {
    if (mask || busy) return;
    const src = back ? past : future,
      dest = back ? future : past;
    if (!src.current.length) return;
    let d = src.current.pop();
    dest.current.push(now.current);
    last.current = {};
    setDoc(d);
    if (!d.boards.some((n) => n.id === sel.b)) select();
    if (d.boards.length !== doc.boards.length)
      requestAnimationFrame(() => view.current.fit(d.boards));
  }
  function jump(d) {
    if (busy) return toast("请先停止当前请求。");
    session.current = {};
    resume.current = "";
    setHubPage("director");
    setMask(null);
    setSel({});
    setDraft("");
    options({});
    attachRef(null);
    error("");
    setTab("chat");
    setTool("select");
    past.current = [];
    future.current = [];
    setDoc(d);
    close();
    requestAnimationFrame(() => view.current.fit(d.boards));
  }
  useEffect(() => {
    setSaved(0);
    let stale = false;
    const timeout = setTimeout(() => {
      queue.current = queue.current
        .catch(() => {})
        .then(async () => {
          projects.current = await persist(doc, projects.current);
          if (!stale) setSaved(1);
        })
        .catch(() => {
          setSaved(-1);
          toast("本地存储不可用，请导出可编辑工程。");
        });
    }, 115);
    return () => {
      clearTimeout(timeout);
      stale = true;
    };
  }, [doc]);
  useEffect(() => {
    if (bridge)
      native("status")
        .then((r) => {
          connected(r.connected);
          if (r.connected) setMode("auto");
        })
        .catch(() => {});
  }, []);
  const editBoard = (changes, id = b?.id, tag = "board") =>
    commit(
      (d) => ({
        ...d,
        boards: d.boards.map((x) => (x.id === id ? { ...x, ...changes } : x)),
      }),
      id + tag + Object.keys(changes)[0],
    );
  const edit = (changes, id = l?.id) => {
    if (!b) return;
    const board = now.current.boards.find((n) => n.id === b.id);
    editBoard(
      {
        layers: board.layers.map((a) =>
          a.id === id ? { ...a, ...changes } : a,
        ),
      },
      b.id,
      id + Object.keys(changes)[0],
    );
  };
  const ins = (bid, li) => {
    if (!bid) {
      show("blank");
      return;
    }
    select(bid, li);
    setTab("layers");
    setSide(true);
    focusEditor(true);
  };
  function focus(boards) {
    if (!boards.length) return;
    if (mask) setMask(null);
    setSel({ b: boards.length === 1 ? boards[0].id : undefined });
    setTool("select");
    if (innerWidth <= 860) setSide(false);
    requestAnimationFrame(() => view.current.fit(boards));
  }
  function add(boards, msg = [], assets = {}, keep = false) {
    const doc = now.current,
      rect = bounds(doc.boards);
    const output = arrange(
      boards,
      doc.boards.length ? rect.x + rect.w + 230 : 0,
      rect.y,
    );
    commit({
      ...doc,
      boards: [...doc.boards, ...output],
      assets: { ...doc.assets, ...assets },
      messages: [...doc.messages, ...msg],
    });
    close();
    if (!keep) focus(output);
  }
  function addLayer(item, board = b, assets = {}) {
    if (!board) {
      toast("请先选中画板");
      return;
    }
    commit((p) => ({
      ...p,
      assets: { ...p.assets, ...assets },
      boards: p.boards.map((a) =>
        a.id === board.id ? { ...a, layers: [...a.layers, item] } : a,
      ),
    }));
    ins(board.id, item.id);
    setTool("select");
    close();
  }
  function duplicate() {
    if (!b) return;
    if (l)
      addLayer({
        ...l,
        id: uid(),
        x: l.x + 0.035,
        y: l.y + 0.035,
        locked: false,
      });
    else
      add([
        {
          ...b,
          id: uid(),
          name: b.name + " 副本",
          layers: b.layers.map((a) => ({ ...a, id: uid() })),
        },
      ]);
  }
  function remove() {
    if (!b) return;
    if (l) {
      if (l.locked) return toast("请先解锁图层");
      commit((d) => ({
        ...d,
        boards: d.boards.map((a) =>
          a === b ? { ...a, layers: a.layers.filter((v) => v !== l) } : a,
        ),
      }));
      select(b.id);
    } else {
      commit((d) => ({ ...d, boards: d.boards.filter((a) => a !== b) }));
      select();
      toast("已移除画板，可撤销");
    }
  }
  function move(step) {
    let layers = [...b.layers],
      i = layers.indexOf(l);
    if (i < 0 || !layers[i + step]) return;
    layers.splice(i, 1);
    layers.splice(i + step, 0, l);
    editBoard({ layers });
  }
  function startMask() {
    if (!doc.boards.length) return toast("请先导入或生成一张图。");
    const board = b || doc.boards[0];
    setSel({ b: board.id });
    setSide(true);
    setTab("chat");
    setTool("select");
    error("");
    attachRef(null);
    setMask({ paths: [], size: 0.095, erase: false });
    requestAnimationFrame(() => view.current.fit([board]));
  }
  function show(kind) {
    if (kind === "kit") {
      if (isKey(draft)) return toast("请从改图说明中移除密钥。");
      paintInput(b, doc.assets, mask)
        .then(({ art, maskCanvas }) =>
          exportPaintKit(b, art, maskCanvas, draft),
        )
        .then((saved) => {
          if (saved) toast("已导出原图、蒙版、选区和改图要求。");
        })
        .catch((e) => toast(e.message || String(e)));
      return;
    }
    if (kind === "place") return pick("place");
    if (mask && ["launch", "extend", "tidy", "assets", "shape"].includes(kind))
      return toast("请先完成或退出局部重绘。");
    if (kind === "draw") {
      setMode("draw");
      setSide(true);
      setTab("chat");
      close();
      return;
    }
    if (kind === "tidy") {
      const boards = arrange(doc.boards);
      commit({ ...doc, boards });
      focus(boards);
      return;
    }
    if (kind === "extend" && !b) {
      if (!doc.boards.length) {
        toast("请先导入主视觉");
        pick("board");
        return;
      }
      if (doc.boards.length === 1) select(doc.boards[0].id);
      else kind = "source";
    }
    if (kind === "projects") rename(doc.name);
    if (kind === "shape" && !b) {
      if (!doc.boards.length) return display("blank");
      select(doc.boards[0].id);
    }
    display(kind);
  }
  function apply(s, options) {
    if (modal === "blank") return add([makeBoard(s[0])]);
    if (modal === "launch") {
      if (isKey(options.product)) return toast("请勿在文案中输入密钥。");
      const boards = s.map((t) => creative(t, options));
      add(boards, [
        { user: true, text: "制作「" + options.product + "」上新物料。" },
        {
          text: "已用所选素材完成本地排版。各画板的文案、产品图和配色都可以继续修改。",
          refs: boards.map((b) => b.id),
        },
      ]);
    } else {
      let boards = s.map((t) => extend(b, t, options.style));
      add(boards, [
        { user: true, text: "延展「" + b.name + "」。" },
        {
          text: "保留了原画板，新增 " + boards.length + " 个尺寸。",
          refs: boards.map((x) => x.id),
        },
      ]);
    }
    setTab("chat");
  }
  function pick(why, files) {
    if (mask && why !== "place") return toast("请先完成或退出局部重绘。");
    if (files?.length) return importFiles(files, why);
    purpose.current = why;
    const el = input.current;
    el.accept =
      why === "project"
        ? ".linlee,application/json"
        : ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
    el.multiple = why === "board" || why === "shelf";
    el.value = "";
    el.click();
  }
  async function importFiles(files, why) {
    try {
      if (why === "project" || files[0].name?.endsWith(".linlee")) {
        jump(await loadProject(files[0]));
        return;
      }
      let assets = {},
        boards = [];
      for (const f of Array.from(files).slice(0, 12)) {
        if (f.size > 32000000 || !/^image\/(png|jpe?g|webp)$/.test(f.type))
          throw Error("请导入不超过 32 MB 的 PNG、JPG 或 WebP。");
        const n = await normalize(await read(f)),
          id = uid(),
          name = f.name.replace(/\.[^.]+$/, "").slice(0, 42) || "图片";
        if (why === "place" && mask && b) {
          const { maskCanvas } = await paintInput(b, doc.assets, mask);
          const out = await editedBoard(b, n.src, maskCanvas);
          const msg = [
            {
              user: true,
              text:
                "导入改图" +
                (draft.trim() && !isKey(draft) ? " · " + draft.trim() : ""),
            },
            { text: out.reply },
          ];
          commit((d) => ({
            ...d,
            assets: { ...d.assets, [out.item.id]: out.item },
            boards: d.boards.map((a) => (a.id === b.id ? out.board : a)),
            messages: [...d.messages, ...msg],
          }));
          setMask(null);
          setDraft("");
          error("");
          toast("已应用选区内的改图。");
          return;
        }
        const a = (assets[id] = {
          ...n,
          id,
          name,
          cutout: f.type === "image/png",
        });
        if (why === "attach") {
          attachRef(a);
          setMode(mode === "local" && online ? "auto" : mode);
          setTab("chat");
          setSide(true);
          close();
          return;
        }
        if (why === "replace" && l) {
          commit((d) => ({
            ...d,
            assets: { ...d.assets, ...assets },
            boards: d.boards.map((z) =>
              z.id === b.id
                ? {
                    ...z,
                    layers: z.layers.map((x) =>
                      x.id === l.id ? { ...x, asset: id, name } : x,
                    ),
                  }
                : z,
            ),
          }));
          return;
        }
        if (why === "layer" && b)
          return addLayer(
            photo(id, {
              name,
              fit: "contain",
              role: "extra",
              w: 0.55,
              h: 0.56,
            }),
            b,
            assets,
          );
        boards.push(
          makeBoard({ name, w: n.w, h: n.h, key: "upload" }, [
            photo(id, { name }),
          ]),
        );
      }
      if (why === "shelf") {
        commit((d) => ({ ...d, assets: { ...d.assets, ...assets } }));
        toast("已导入项目素材库");
        return;
      }
      add(
        boards,
        [
          {
            text:
              "已导入 " +
              boards.length +
              " 张原图。选中画板后可以延展尺寸，双击图片调整取景。",
            refs: boards.map((x) => x.id),
          },
        ],
        assets,
      );
      setTab("chat");
    } catch (e) {
      toast(e.message || "文件无法读取");
    }
  }
  async function useAsset(id) {
    const name = baseAssets[id] || doc.assets[id]?.name;
    const logo = newLayer("logo", "品牌字标", 0.5, 0.5, 0.32, 0.05, {
      color: "#055428",
      role: "logo",
    });
    if (b) {
      addLayer(
        id === "logo"
          ? logo
          : photo(id, {
              fit: "contain",
              role: "extra",
              w: 0.62,
              h: 0.62,
              name,
            }),
      );
      return;
    }
    if (id === "logo") {
      add([makeBoard(sizes[1], [logo])]);
      return;
    }
    const i = await decode(srcFor(id, doc.assets));
    add([
      makeBoard({ key: "asset", name, w: i.width, h: i.height }, [
        photo(id, { name }),
      ]),
    ]);
  }
  async function send(choices, restored = null) {
    const currentMode = restored?.mode ?? (mask ? "ink" : mode);
    const target = restored
      ? doc.boards.find((x) => x.id === restored.resume.boardId)
      : b;
    if (busy || controller.current) return;
    if (!mask && mode === "director" && !choices) return setup();
    const text = restored?.resume.text ?? draft.trim();
    if (!text) return toast("先描述想要的设计或改动");
    if (!mask && currentMode !== "draw" && text.length > 4000)
      return toast("请把这次需求缩短到 4000 字内。");
    if (isKey(text)) {
      setDraft("");
      error("请在原生连接框输入密钥，避免将密钥保存到项目。");
      return;
    }
    if (mask && !mask.paths.length)
      return toast("先用笔刷涂出需要重绘的区域。");
    if ((mask || currentMode !== "local") && !online && !restored) {
      show("connect");
      return;
    }
    display("");
    const active = new AbortController();
    controller.current = active;
    wait("正在排版…");
    error("");
    try {
      const task =
        restored?.task ??
        newTask(currentMode, choices?.limit, choices?.autoFix);
      const out = await design({
        choices,
        task,
        proof: showProof,
        restored,
        recordUse: async (picks, label) => {
          if (!picks.length) return;
          try {
            await rememberUse(
              doc.id,
              { director: "总监策划", auto: "智能创作", chat: "自由对话" }[
                currentMode
              ] +
                " · " +
                label,
              picks,
              task.id,
            );
          } catch {
            toast("本机引用快照保存失败");
          }
        },
        doc,
        board: target,
        layer: restored ? null : l,
        reference: restored ? null : attach,
        mask,
        mode: currentMode,
        text,
        quality: restored?.quality ?? quality,
        ratio: restored?.ratio ?? ratio,
        progress: wait,
        signal: active.signal,
      });
      if (active.signal.aborted && !out.retained) return;
      if (
        now.current.id !== doc.id ||
        (out.board &&
          now.current.boards.find((x) => x.id === target.id) !== target)
      )
        throw Error("原画板已更改，请重新提交。");
      let assets = { ...out.assets };
      if (out.item) assets[out.item.id] = out.item;
      const used =
        !restored &&
        (!choices ||
          (choices.useSource && !choices.librarySource && !choices.composition))
          ? attach
          : null;
      if (used) assets[used.id] = used;
      if (out.record && (out.record.memoryCount || restored?.plannedCount)) {
        out.record.referenceId = task.id;
        if (
          currentMode === "director" &&
          out.record.passes?.some((pass) => pass.review)
        ) {
          try {
            await confirmReview(doc.id, task.id, choices.picks);
          } catch {
            toast("复核完成，本机参考记录未能同步");
          }
        }
      }
      if (out.record)
        out.record.boardId = out.newBoards?.[0]?.id || out.board?.id;
      const conversation = [
        { user: true, text, attach: used?.id, once: choices?.once },
        {
          text: out.reply,
          once: choices?.once,
          record: out.record,
          refs: out.newBoards?.map((v) => v.id),
        },
      ];
      if (out.newBoards) add(out.newBoards, conversation, assets);
      else
        commit((a) => ({
          ...a,
          assets: { ...a.assets, ...assets },
          boards: a.boards.map((n) =>
            out.board && n.id === out.board.id ? out.board : n,
          ),
          messages: [...a.messages, ...conversation],
        }));
      if (mask) {
        setMask(null);
        toast("重绘已添加，双击画板查看图层");
      }
      if (!restored || draft.trim() === text) {
        setDraft("");
        options({});
        attachRef(null);
      }
      if (out.record && currentMode === "director")
        session.current.excluded = [];
      if (out.record)
        proofs.remove(task.id).catch(() => toast("已出图，本机草稿未清理"));
    } catch (e) {
      proofs.refresh();
      if (!active.signal.aborted) error(e.message || String(e));
    } finally {
      if (controller.current === active) {
        controller.current = null;
        wait("");
      }
    }
  }
  const stop = () => {
    if (pending.current) return settleProof();
    controller.current?.abort();
    native("cancel").catch(() => {});
    wait("正在停止…");
  };
  async function connect() {
    linking(true);
    error("");
    try {
      const r = await native(online ? "disconnect" : "connect");
      if (!r.cancelled) {
        connected(r.connected);
        setMode(r.connected ? (mode === "local" ? "auto" : mode) : "local");
        close();
        toast(r.connected ? "已连接 OpenAI" : "已断开连接并清除本次密钥");
      }
    } catch (e) {
      error(e.message || String(e));
    } finally {
      linking(false);
    }
  }
  async function download(boards, fmt, scale) {
    try {
      if (await exportFile(doc, boards, fmt, scale)) {
        close();
        toast(
          "已导出" +
            (fmt === "project"
              ? "可编辑工程"
              : " " + boards.length + " 张设计"),
        );
      }
    } catch (e) {
      toast(e.message || String(e));
    }
  }
  // AppKit and browser shortcuts share the same eligibility checks.
  const available = () => {
    const modes =
      modal || busy || connecting || mask
        ? {}
        : {
            compare: doc.boards.length ? () => show("compare") : null,
            tastes: () => profile(b || null),
          };
    if (
      document.activeElement?.closest(
        "input:not([type=checkbox],[type=radio],[type=file]),textarea,[contenteditable=true]",
      )
    )
      return {
        ...modes,
        undo: () => document.execCommand("undo"),
        redo: () => document.execCommand("redo"),
      };
    if (modal || busy || connecting) return {};
    const viewTools = {
      fit: doc.boards.length
        ? () => view.current.fit(mask ? [b] : doc.boards)
        : null,
      zoomIn: () => view.current.zoom(1.2),
      zoomOut: () => view.current.zoom(1 / 1.2),
    };
    if (mask)
      return {
        ...viewTools,
        undo: mask.paths.length
          ? () => setMask({ ...mask, paths: mask.paths.slice(0, -1) })
          : null,
      };
    return {
      ...viewTools,
      settings: () => {
        setHubPage("settings");
        show("hub");
      },
      hub: () => show("hub"),
      ...modes,
      side: () => setSide(!side),
      newProject: () => jump(project(false)),
      projects: () => show("projects"),
      open: () => pick("project"),
      save: () => download(doc.boards, "project", 1),
      export: doc.boards.length ? () => show("export") : null,
      undo: past.current.length ? () => travel(true) : null,
      redo: future.current.length ? () => travel(false) : null,
      duplicate: b ? duplicate : null,
    };
  };
  const lastMenu = useRef("");
  React.useLayoutEffect(() => {
    if (!window.LINLEE_DESKTOP) return;
    const sync = () => {
      const keys = Object.entries(available())
        .filter(([, v]) => v)
        .map(([k]) => k);
      const token = keys.join();
      if (lastMenu.current === token) return;
      lastMenu.current = token;
      native("commands", { keys }).catch(() => {
        lastMenu.current = "";
      });
    };
    window.studioCommand = (name) => {
      const commands = available();
      if (Object.hasOwn(commands, name)) commands[name]?.();
    };
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    sync();
    return () => {
      delete window.studioCommand;
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
    };
  });
  useEffect(() => {
    const key = (e) => {
      if (e.isComposing || e.defaultPrevented) return;
      const k = e.key.toLowerCase(),
        cmd = e.metaKey || e.ctrlKey;
      if (k === "escape") {
        if (modal === "hub" && document.querySelector(".hbusy")) return;
        if (modal) e.preventDefault();
        if (modal === "setup") return leaveSetup();
        if (modal === "proof") return settleProof();
        if (modal) close();
        else if (mask) setMask(null);
        else {
          setTool("select");
          select();
        }
        return;
      }
      if (
        modal ||
        e.target.closest?.("input,textarea,select,[contenteditable=true]")
      )
        return;
      if (cmd || k === "0") {
        const name = {
          0: "fit",
          1: "hub",
          2: "compare",
          3: "tastes",
          "-": "zoomOut",
          "=": "zoomIn",
          "+": "zoomIn",
          ",": "settings",
          s: "save",
          e: "export",
          z: e.shiftKey ? "redo" : "undo",
          d: "duplicate",
          o: "open",
          n: "newProject",
        }[k];
        if (name && !e.altKey) {
          e.preventDefault();
          available()[name]?.();
        }
        return;
      }
      if (mask || busy) return;
      if (["delete", "backspace"].includes(k)) {
        e.preventDefault();
        remove();
      }
      if (k === "v" || k === "h") setTool(k === "h" ? "hand" : "select");
      if (k === "t") setTool("type");
      if (k === "f") show("blank");
      if (k === "b") startMask();
      if (k === "l") ins((b || doc.boards[0])?.id, l?.id);
      if (k === "i") pick("board");
      if (k === "=" || k === "+") view.current.zoom(1.2);
      if (k === "-") view.current.zoom(0.83);
      if (k.startsWith("arrow") && b && !l?.locked) {
        e.preventDefault();
        const n = e.shiftKey ? 10 : 1;
        const x = n * ((k === "arrowright") - (k === "arrowleft")),
          y = n * ((k === "arrowdown") - (k === "arrowup"));
        if (l) edit({ x: l.x + x / b.w, y: l.y + y / b.h });
        else editBoard({ x: b.x + x, y: b.y + y });
      }
    };
    const paste = (e) => {
      if (
        !modal &&
        !e.target.closest?.("input,textarea") &&
        e.clipboardData.files.length
      )
        pick("board", e.clipboardData.files);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
    };
  });
  const chatProps = {
    doc,
    setup,
    taste: profile,
    showRecord: (r) => {
      content(r);
      display("report");
    },
    settings: () => {
      setHubPage("settings");
      display("hub");
    },
    side,
    collapse: () => setSide(false),
    tab,
    setTab,
    show,
    mask,
    setMask,
    board: b,
    layer: l,
    startMask,
    pick,
    attach,
    resetAttach: () => attachRef(null),
    connect: () => {
      error("");
      show("connect");
    },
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
    clearSel: () => select(),
    warning: warn,
    resetChat: () => {
      if (busy) return;
      setDraft("");
      select();
      setMask(null);
      attachRef(null);
      error("");
      commit({ ...doc, messages: [] });
      toast("已开始新对话，画板已保留，可撤销");
    },
  };
  return (
    <>
      <input
        ref={input}
        hidden
        type="file"
        onChange={(e) =>
          e.target.files?.length && importFiles(e.target.files, purpose.current)
        }
      />
      <header
        inert={modal === "hub"}
        onFocusCapture={rememberFocus}
        onPointerDownCapture={rememberFocus}
      >
        <button
          className="brand"
          aria-label="LINLEE Design Studio · 我的项目"
          onClick={() => show("projects")}
          title="我的项目"
        >
          <i />
          <span>Design Studio</span>
        </button>
        <em />
        <button
          className="project"
          onClick={() => show("projects")}
          aria-label="项目与文件"
          title="项目与文件"
        >
          <span>{doc.name}</span>
          <ChevronDown size={15} />
        </button>
        <div
          className="saveStatus"
          role="status"
          data-state={saved}
          aria-label={
            saved === 1
              ? "已保存在本机"
              : saved === 0
                ? "正在保存"
                : "未保存，本机储存不可用，请导出工程"
          }
          title={
            saved === 1
              ? "已自动保存在这台设备"
              : saved === 0
                ? "正在保存"
                : "本机储存不可用，请导出工程"
          }
        >
          {saved < 0 ? <CloudOff size={16} /> : <CheckCircle2 size={15} />}
          <span>
            {saved === 1 ? "已保存" : saved < 0 ? "未保存" : "保存中"}
          </span>
        </div>
        <span className="grow" />
        {proofs.drafts.length > 0 && (
          <button
            type="button"
            className="draftOpen"
            disabled={!!busy || !!mask}
            onClick={() => show("drafts")}
          >
            草稿 · {proofs.drafts.length}
          </button>
        )}
        <button
          className="reviewOpen"
          aria-label="对比审稿"
          title="对比审稿"
          disabled={!doc.boards.length || !!busy || !!mask}
          onClick={() => show("compare")}
        >
          <Columns2 size={16} /> <span>审稿</span>
        </button>
        <button
          className="hubOpen"
          disabled={!!busy || !!mask}
          onClick={() => show("hub")}
        >
          <Sparkles size={16} />
          创意中心
        </button>
        <button
          className="topBtn"
          title="新品套装"
          onClick={() => show("launch")}
        >
          <Plus size={17} />
          <span>新品套装</span>
        </button>
        <button
          className="topBtn"
          aria-label="品牌素材"
          title="品牌素材"
          onClick={() => show("assets")}
        >
          <LayoutGrid size={17} />
          <span>品牌素材</span>
        </button>
        <button
          className="primary export"
          disabled={!doc.boards.length}
          onClick={() => show("export")}
        >
          <Download size={16} />
          导出
        </button>
      </header>
      <div
        className="base"
        inert={modal === "hub"}
        onFocusCapture={rememberFocus}
        onPointerDownCapture={rememberFocus}
      >
        <Navigator
          doc={doc}
          sel={sel}
          board={b}
          focus={focus}
          ins={ins}
          hub={visit}
          taste={profile}
          show={show}
          open={nav}
          toggle={() => setNav(!nav)}
          disabled={!!busy || !!mask}
        />
        <Workspace
          ref={view}
          {...{
            doc,
            sel,
            select,
            tool,
            setTool,
            commit,
            show,
            addLayer,
            pick,
            mask,
            setMask,
            startMask,
            duplicate,
            remove,
            side,
          }}
          openSide={() => {
            setSide(true);
            setTab("chat");
          }}
          inspector={ins}
          canUndo={!!past.current.length && !mask && !busy}
          canRedo={!!future.current.length && !mask && !busy}
          undo={() => travel(true)}
          redo={() => travel(false)}
        />
        <Chat {...chatProps}>
          {b ? (
            <Inspector
              {...{
                assets: doc.assets,
                board: b,
                current: l,
                edit,
                editBoard,
                select: (id) => select(b.id, id),
                duplicate,
                move,
                remove,
                mask: startMask,
                replace: () => pick("replace"),
                extendBoard: () => show("extend"),
                autoFocus,
              }}
            />
          ) : (
            <div className="inspector">
              <div className="minor">画板 · {doc.boards.length}</div>
              {doc.boards.map((a) => (
                <button
                  key={a.id}
                  className="result"
                  onClick={() => {
                    focus([a]);
                    ins(a.id);
                  }}
                >
                  <div>
                    <Pic b={a} assets={doc.assets} max={135} />
                  </div>
                  <span className="grow">
                    {a.name}
                    <small>
                      {a.w} × {a.h}
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
              <button className="soft wide" onClick={() => show("blank")}>
                ＋ 新建画板
              </button>
            </div>
          )}
        </Chat>
      </div>
      {["extend", "blank", "launch"].includes(modal) && (
        <FormatModal
          mode={modal}
          source={b}
          assets={doc.assets}
          close={close}
          apply={apply}
        />
      )}
      {modal === "hub" && (
        <Hub
          {...{
            doc,
            source: b,
            commit,
            close,
            add,
            show,
            toast,
            online,
            focus,
            select,
            tab: hubPage,
            setTab: setHubPage,
            studioBrief,
            session: session.current,
            profile: (board, kind) => profile(board, kind, "hub"),
          }}
        />
      )}
      {modal === "source" && (
        <Modal title="选择要延展的主视觉" close={close}>
          {doc.boards.map((a) => (
            <button
              key={a.id}
              className="result"
              onClick={() => {
                select(a.id);
                display("extend");
              }}
            >
              <div>
                <Pic b={a} assets={doc.assets} max={145} />
              </div>
              <span className="grow">
                {a.name}
                <small>
                  {a.w} × {a.h}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
          <button className="soft wide" onClick={() => pick("board")}>
            <ImagePlus size={15} />
            导入新的主视觉
          </button>
        </Modal>
      )}
      {modal === "export" && (
        <ExportModal doc={doc} source={b} close={close} onExport={download} />
      )}
      {modal === "assets" && (
        <Shelf
          doc={doc}
          close={close}
          selected={!!b}
          onAdd={useAsset}
          onColor={(c) => {
            if (b) {
              if (l?.color) edit({ color: c });
              else editBoard({ bg: c });
              toast("已应用颜色");
              close();
            } else if (bridge)
              native("copy", { text: c }).then(() => toast("已复制 " + c));
            else
              navigator.clipboard
                .writeText(c)
                .then(() => toast("已复制 " + c))
                .catch(() => toast(c));
          }}
          onImport={() => pick("shelf")}
        />
      )}
      {modal === "shape" && (
        <Modal title="添加到画板" close={close}>
          <div className="choices">
            {[
              ["rect", "矩形", Square],
              ["disc", "椭圆", Circle],
              ["star", "闪光", Sparkles],
              ["extra", "图片", ImageIcon],
            ].map(([k, t, I]) => (
              <button
                key={k}
                onClick={() =>
                  k === "extra"
                    ? pick("layer")
                    : addLayer(
                        newLayer(k, t, 0.5, 0.5, 0.25, (0.25 * b.w) / b.h, {
                          color: "#ffdd38",
                        }),
                      )
                }
              >
                <I />
                {t}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {modal === "compare" && doc.boards.length > 0 && (
        <Darkroom
          doc={doc}
          board={reviewTarget(doc, b)}
          close={close}
          commit={commit}
          toast={toast}
          store={(board) => visit("store", board)}
          revise={(board, notes) => {
            const prompt =
              "根据当前画板修订，保持其余细节不变。\n" +
              notes
                .map((n) => {
                  const point = n.point || n.rect;
                  return (
                    (point
                      ? "左起" +
                        Math.round(point[0] * 100) +
                        "%、上起" +
                        Math.round(point[1] * 100) +
                        "%　"
                      : "") + n.text
                  );
                })
                .join("\n");
            if (prompt.length > 4000 || isKey(prompt))
              return toast("请先精简批注并移除敏感内容。");
            reuse(prompt, board);
          }}
        />
      )}
      {modal === "taste" && (
        <TasteModal
          doc={doc}
          target={dialog}
          revise={(board, text, intent) => {
            if (busy || mask) return toast("请先完成当前任务");
            if (isKey(text)) return toast("请移除疑似密钥");
            resume.current = "";
            reuse(
              (intent === "这张没做好"
                ? "首稿没有做到以下要求，请修正，保持原审美方向。"
                : "仅本次调整，不改长期偏好。") + text.trim(),
              board,
              true,
            );
          }}
          close={close}
          toast={toast}
          notify={() => refreshMemory((n) => n + 1)}
        />
      )}
      {modal === "setup" && (
        <DirectorSetup
          {...{
            doc,
            board: b,
            attach,
            draft,
            setDraft,
            quality,
            setQuality,
            ratio,
            setRatio,
            close: leaveSetup,
            online,
            initial: settings,
          }}
          start={(opts) => {
            options({
              ...opts,
              picks: undefined,
              history: undefined,
              librarySource: undefined,
              composition: undefined,
            });
            send(opts);
          }}
          taste={(opts, kind) => {
            options(opts);
            profile(null, kind, "setup");
          }}
          settings={(opts) => {
            options(opts);
            resume.current = "setup";
            setHubPage("settings");
            display("hub");
          }}
          connect={(opts) => {
            options(opts);
            resume.current = "setup";
            error("");
            show("connect");
          }}
        />
      )}
      {modal === "drafts" && (
        <DraftList
          rows={proofs.drafts}
          close={close}
          online={online}
          open={resumeDraft}
          connect={() => {
            resume.current = "drafts";
            show("connect");
          }}
          remove={async (id) => {
            try {
              await proofs.remove(id);
              if (proofs.drafts.length === 1) close();
            } catch {
              toast("删除失败，请重试");
            }
          }}
        />
      )}
      {modal === "proof" && (
        <Proof
          value={dialog}
          online={online}
          save={proofs.save}
          saveState={proofs.status}
          discard={() => settleProof(null, true)}
          reply={(answer) => online && settleProof(answer)}
          cancel={() => settleProof()}
        />
      )}
      {modal === "report" && (
        <Report
          record={dialog}
          {...{ doc, close, taste: profile, reuse, focus }}
        />
      )}
      {modal === "connect" && (
        <Modal
          title="模型连接"
          close={close}
          foot={
            <>
              <button className="soft" onClick={close}>
                关闭
              </button>
              {bridge && (
                <button
                  className="primary"
                  disabled={connecting || !!busy}
                  onClick={connect}
                >
                  {connecting
                    ? "正在验证…"
                    : online
                      ? "断开并清除密钥"
                      : "输入 API 密钥"}
                </button>
              )}
            </>
          }
        >
          <div className="models">
            <div>
              <Bloom />
              设计与对话<strong>{config().planner}</strong>
            </div>
            <div>
              <ImageIcon />
              生图与重绘<strong>{config().painter}</strong>
            </div>
          </div>
          {bridge ? (
            <>
              <p>
                通过 macOS 安全输入框连接
                OpenAI。密钥只保留在本次应用进程中，退出即清除。
              </p>
              <p>
                快速生图直接提交原话与附件。智能创作和自由对话结合相关记忆、近期对话及参考画面。
                创意总监提交确认的资料和成图做复核，开启精修最多 5
                次请求。OpenAI 按 API 用量计费。
              </p>
            </>
          ) : (
            <p>
              这是离线版。请在 Mac 上打开 LINLEE Design Studio.app，在这里连接
              OpenAI。可通过「导出 → 可编辑工程」在两个版本间转移项目。
            </p>
          )}
          {warn && <div className="error">{warn}</div>}
        </Modal>
      )}
      {modal === "projects" && (
        <Modal title="我的项目" close={close} width={525}>
          <div className="row rename">
            <input
              value={projectName}
              aria-label="项目名称"
              maxLength="36"
              onChange={(e) => rename(e.target.value)}
            />
            <button
              className="soft"
              onClick={() => {
                if (projectName.trim() && !isKey(projectName)) {
                  commit({ ...doc, name: projectName.trim() });
                  close();
                }
              }}
            >
              重命名
            </button>
          </div>
          <div className="row prjbuttons">
            <button onClick={() => jump(project(false))}>
              <Plus size={16} />
              空白项目
            </button>
            <button onClick={() => pick("project")}>
              <FolderOpen size={16} />
              导入工程
            </button>
            <button onClick={() => jump(project(true))}>
              <Sparkles size={16} />
              新建示例
            </button>
          </div>
          <button className="hubOpen wide" onClick={() => jump(showcase())}>
            <Sparkles size={16} />
            新建粉芭乐全案示例 · 42 张
          </button>
          <div className="minor">本机项目</div>
          {projects.current.map((a) => (
            <button
              key={a.id}
              className="prjrow"
              onClick={async () => {
                if (a.id === doc.id) return close();
                let loaded = await getProject(a.id);
                if (loaded) jump(loaded);
              }}
            >
              <Folder size={17} />
              <span className="grow">
                {a.name}
                <small>
                  {a.count} 张画板　{new Date(a.at).toLocaleString("zh-CN")}
                </small>
              </span>
              {a.id === doc.id ? (
                <Check size={17} />
              ) : (
                <ChevronRight size={15} />
              )}
            </button>
          ))}
          <button
            className="soft wide"
            onClick={() => {
              close();
              show("connect");
            }}
          >
            <Settings size={16} />
            模型连接
          </button>
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="使用 LINLEE Design Studio" close={close}>
          <div className="help">
            <h4>创意中心</h4>
            打开顶部的创意中心，管理项目资料和品牌记忆，挑选创意、模拟包装、延展物料或发起审稿。
            <h4>新品套装</h4>
            从品牌素材库挑选产品并填入标题，或在本地排版中输入「做一套粉芭乐柠檬茶上新」。实际印刷前请核对品牌字标、文字、包装尺寸和出血要求。
            <h4>主视觉延展</h4>拖入图片或按 I
            导入，再选中画板点击「延展」。双击文字改文案，双击图片调整取景。单张导入图片内的印刷字仍是像素。
            <h4>AI 创作</h4>在 Mac
            应用连接模型后，可在设计助手下方切换快速生图、智能创作、创意总监和自由对话。选择创意总监，确认本次参考和预算，再修改出图指令。点击创作记录查看复核，选中画板标注喜欢或避开的原因。按
            B 涂抹要修改的区域，输入要求。重绘层可以随时隐藏。
            <h4>离线重绘</h4>
            涂好区域后点击「导出重绘素材」，保留当前选区。用外部工具处理原图，再点「导入改图」放回同一比例的完整画面。只有涂抹区会被替换。
            <h4>画布快捷键</h4>空格拖动画布，触控板双指平移，捏合或 ⌘
            滚轮缩放。按 0 查看全部画板，T 添加文字，L 编辑图层，⌘ D 复制，⌘ Z
            撤销，⌘ S 导出工程。
            <h4>本机存储</h4>
            项目由当前应用本地保存。定稿后可导出可编辑工程备份，或批量导出为图片压缩包。
          </div>
        </Modal>
      )}
      {note && <Notice text={note} modal={modal} />}
    </>
  );
}
document.documentElement.style.setProperty(
  "--logo",
  "url(" + window.ART.logo + ")",
);
Promise.all([boot(), getProject("__brand").catch(() => null)]).then(
  ([[doc, list], mem]) => {
    if (mem) linkMemory(mem);
    createRoot(document.getElementById("root")).render(
      <Studio initial={doc} list={list} />,
    );
  },
);
