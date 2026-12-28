import React, { useEffect, useState, useRef } from "react";
import {
  ChartNoAxesCombined,
  Layers,
  ArrowLeft,
  Archive,
  ClipboardList,
  PackageOpen,
  ScanEye,
  Store,
  Lightbulb,
  Feather,
  Camera,
  SwatchBook,
  Compass,
  ClipboardCheck,
  Send,
  Settings2,
  Sparkles,
  X,
  LoaderCircle,
} from "lucide-react";
import { cycleFocus } from "./components.jsx";
import { H, useH } from "./ui.jsx";
import { brief, saveBrief } from "./workflow.mjs";
import { getProject, request, native, isKey } from "./io.mjs";
import { memory, linkMemory } from "./engine.mjs";
import { Director, Campaign, Study, Identity, Collection } from "./Ideas.jsx";
import { PhotoStudio, StorePreview, Consumer, Duck } from "./Shoot.jsx";
import { Mockup } from "./Mockup.jsx";
import { Review, Versions, Team, Results, Settings } from "./Review.jsx";
const pages = [
  [
    "director",
    "创意总监",
    Lightbulb,
    Director,
    "先比较五个方向，或带上审美档案，让总监为新品策划、出图和复核。",
  ],
  [
    "brief",
    "上市项目",
    ClipboardList,
    Campaign,
    "填写上市信息，或读取品牌工作坊导出的项目。",
  ],
  [
    "identity",
    "品牌记忆",
    SwatchBook,
    Identity,
    "在这台设备的不同项目之间复用资产和已确认的偏好。",
  ],
  [
    "study",
    "灵感研究",
    Compass,
    Study,
    "查询 AUSPEX 本地资料，追溯案例，寻找创意机会。",
  ],
  [
    "photo",
    "产品摄影棚",
    Camera,
    PhotoStudio,
    "让产品保留在独立图层，切换布景和构图。",
  ],
  [
    "duck",
    "林里鸭工坊",
    Feather,
    Duck,
    "用角色素材试动作与造型，制作周边和三视图参考。",
  ],
  [
    "pack",
    "包装与周边",
    PackageOpen,
    Mockup,
    "在立体模型上检查图案、接缝和工艺效果。",
    true,
  ],
  [
    "collection",
    "上市物料",
    Layers,
    Collection,
    "用同一主视觉编排各渠道物料，统一关联产品资料。",
    true,
  ],
  [
    "store",
    "门店预览",
    Store,
    StorePreview,
    "看看灯箱、玻璃门、柜台和菜单屏在店内的实际比例。",
    true,
  ],
  [
    "consumer",
    "消费者视角",
    ScanEye,
    Consumer,
    "把画稿放回信息流和点单列表，检查缩略图辨识度。",
    true,
  ],
  [
    "review",
    "设计评审",
    ClipboardCheck,
    Review,
    "对照多张画稿，从七个视角提出修改建议。",
    true,
  ],
  [
    "versions",
    "版本与批注",
    Archive,
    Versions,
    "比较修改、记录决策、回看定稿。",
    true,
  ],
  [
    "team",
    "团队审稿",
    Send,
    Team,
    "把画稿交给同事审阅，再把意见收回原版本。",
    true,
  ],
  [
    "results",
    "上市复盘",
    ChartNoAxesCombined,
    Results,
    "将销量、内容表现与实际使用的画稿关联。",
  ],
  [
    "settings",
    "模型与费用",
    Settings2,
    Settings,
    "按任务选择模型，管理本机调用预算。",
  ],
];
export function Hub({
  doc,
  source,
  commit,
  close,
  add,
  show,
  toast,
  online,
  focus,
  select,
  tab,
  setTab,
  studioBrief,
  session,
  profile,
}) {
  const [id, choose] = useState(source?.id || doc.boards[0]?.id),
    [mem, store] = useState(memory),
    [busy, wait] = useState(""),
    scroller = useRef(),
    running = useRef(false);
  React.useLayoutEffect(() => {
    const root = scroller.current.closest(".hub");
    if (busy) root.querySelector(".hbusy button")?.focus();
    else if (!root.contains(document.activeElement))
      root.querySelector("[aria-current]")?.focus({ preventScroll: true });
  }, [!!busy, tab]);
  React.useLayoutEffect(() => {
    if (tab === "director" && session.restore) {
      scroller.current.scrollTop = session.top || 0;
      scroller.current
        .querySelector(".proceed")
        ?.focus({ preventScroll: true });
      session.restore = false;
    }
  }, [tab]);
  const b = doc.boards.find((a) => a.id === id) || doc.boards[0],
    lab = doc.lab || {},
    info = brief(doc);
  const [, name, Icon, Page, desc, need] =
    pages.find((r) => r[0] === tab) || pages[0];
  const setLab = (data, tag) =>
    commit((d) => ({ ...d, lab: { ...d.lab, tracking: true, ...data } }), tag);
  const setBrief = (data) =>
    commit(
      (d) => saveBrief(d, { ...brief(d), ...data }),
      "brief" + Object.keys(data)[0],
    );
  const addAsset = (a) =>
    commit((d) => ({ ...d, assets: { ...d.assets, [a.id]: a } }));
  const open = (k, board) => {
    if (board) choose(board.id);
    if (k !== "director") session.view = null;
    setTab(k);
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  const goto = (board) => {
    select(board.id);
    close();
    focus([board]);
  };
  async function remember(patch) {
    const m = { ...memory, ...patch };
    await request("readwrite", "__brand", m);
    linkMemory(m);
    store(m);
  }
  const note = async (kind, text) => {
    if (!text?.trim() || isKey(text)) throw Error("请输入有效的品牌记录");
    await remember({
      notes: [
        { kind, text: text.trim().slice(0, 800), date: Date.now() },
        ...memory.notes,
      ],
    });
    toast("已确认并加入品牌记忆");
  };
  async function run(fn, msg = "处理中…") {
    if (running.current) return;
    running.current = true;
    wait(msg);
    try {
      return await fn();
    } catch (e) {
      toast(e?.message || String(e));
    } finally {
      running.current = false;
      wait("");
    }
  }
  useEffect(() => {
    getProject("__brand")
      .then((data) => {
        if (data) {
          linkMemory(data);
          store(data);
        }
      })
      .catch(() => {});
  }, []);
  function send(list, assets = {}) {
    if (list.length + doc.boards.length > 350)
      throw Error("当前工程最多保留 350 张画板，请拆分项目。");
    add(list, [], assets);
    toast("已加入画布 · " + list.length + " 张");
  }
  const ctx = {
    doc,
    studioBrief,
    session,
    profile,
    lab,
    commit,
    b,
    choose,
    mem,
    remember,
    note,
    info,
    setLab,
    setBrief,
    open,
    show,
    run,
    toast,
    addAsset,
    send,
    goto,
    online,
  };
  return (
    <H.Provider value={ctx}>
      <div
        className="hub"
        onKeyDown={cycleFocus}
        data-tab={tab}
        role="region"
        aria-label="林里创意中心"
      >
        <div className="hubNav" inert={!!busy}>
          <div className="hlogo" role="img" aria-label="LINLEE Design Studio">
            <i />
            <span>Design Studio</span>
          </div>
          <div className="navscroll">
            {pages.map(([k, t, I], i) => (
              <React.Fragment key={k}>
                {[0, 4, 8].includes(i) && (
                  <div className="hlabel">
                    {i === 0
                      ? "企划与研究"
                      : i === 4
                        ? "设计与制作"
                        : "测试与交付"}
                  </div>
                )}
                <button
                  data-page={k}
                  aria-current={tab === k ? "page" : undefined}
                  className={tab === k ? "active" : ""}
                  onClick={() => open(k)}
                >
                  <I size={17} strokeWidth={1.8} />
                  {t}
                </button>
              </React.Fragment>
            ))}
          </div>
          <button className="back" onClick={close}>
            <ArrowLeft size={17} />
            返回画布<span>{doc.boards.length}</span>
          </button>
        </div>
        <div className="hmain" inert={!!busy}>
          <div className="htop">
            <button
              className="crumb quiet"
              onClick={() => show("projects")}
              title="切换、导入或新建示例项目"
            >
              创意中心 <span>/</span> <b>{doc.name}</b> ▾
            </button>
            <div className="grow" />
            <button className="quiet" onClick={() => open("settings")}>
              <i className={"bulb " + (online ? "live" : "")} />
              {online ? "模型已连接" : "本地模式"}
            </button>
            <button className="hclose" onClick={close} title="回到画布">
              <X size={19} />
            </button>
          </div>
          <div className="hscroll" ref={scroller}>
            <div className="hbody">
              {tab !== "director" && (
                <div className="htitle">
                  <div>
                    <h1>{name}</h1>
                    <p>{desc}</p>
                  </div>
                  {need && b && (
                    <button onClick={() => goto(b)}>
                      编辑当前画板 <ArrowLeft size={15} />
                    </button>
                  )}
                </div>
              )}
              {need && !b ? (
                <div className="pane">
                  <p>先在创意总监中选一个方案，或回到画布导入你的设计。</p>
                  <button className="cta" onClick={() => open("director")}>
                    挑选方向
                  </button>
                </div>
              ) : (
                <Page key={tab} />
              )}
            </div>
          </div>
        </div>
        {busy && (
          <div className="hbusy">
            <div className="bar">
              <LoaderCircle className="spin2" size={18} />
              {busy}
              <button onClick={() => native("cancel").catch(() => {})}>
                取消模型请求
              </button>
            </div>
          </div>
        )}
      </div>
    </H.Provider>
  );
}
