import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  LockKeyhole,
  Camera,
  ArrowRight,
  Sparkles,
  Sun,
  Moon,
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
  ask,
  upload,
  savePNG,
  screenShot,
  picture,
  Answer,
} from "./ui.jsx";
import {
  uid,
  photo,
  makeBoard,
  newLayer,
  title,
  sizes,
  clamp,
} from "./scene.mjs";
import { pictureNames } from "./workflow.mjs";
import { examples } from "./Ideas.jsx";
import {
  normalize,
  makeCanvas,
  decode,
  srcFor,
  png,
  raster,
} from "./render.mjs";
import { native, exportFile } from "./io.mjs";
const sets = [
  ["日光棚拍", "studio"],
  ["原料摄影", "fruit"],
  ["生活方式", "coast"],
  ["社交种草", "studio"],
  ["巨物水花", "splash"],
  ["电商白底", ""],
  ["透明底", ""],
  ["双杯组合", "coast"],
];
const size = { key: "photo", w: 1500, h: 1500 };
function shoot(asset, i, z, dx, dy, scene) {
  let [name, bg] = sets[i],
    layers = [];
  if (scene || bg)
    layers.push(photo(scene || bg, { name: "布景 · " + name, role: "base" }));
  const y =
    i === 0 || i === 1
      ? 0.851
      : i === 2 || i === 7
        ? 0.906
        : i === 4
          ? 0.94
          : 0.87;
  function cup(x, h, r) {
    x += dx;
    h *= z;
    const bottom = y + dy;
    if (i !== 6)
      layers.push(
        newLayer("disc", "接触投影", x, bottom - 0.016, h * 0.64, h * 0.063, {
          color: "#28230d",
          alpha: 0.13,
        }),
      );
    layers.push(
      photo(asset, {
        w: h * 1.14,
        h,
        x,
        y: bottom - h / 2,
        fit: "contain",
        role: "product",
        name: "产品原图 · 锁定",
        locked: true,
        rotation: r,
      }),
    );
  }
  if (i === 7) {
    cup(0.343, 0.644, -6);
    cup(0.65, 0.742, 7);
  } else
    cup(
      0.5,
      i === 4 ? 0.984 : i === 3 ? 0.79 : i === 5 || i === 6 ? 0.75 : 0.682,
      i === 3 ? -12 : i === 4 ? 15 : 0,
    );
  if (i === 3)
    layers.push(
      newLayer("star", "星光", 0.84, 0.21, 0.115, 0.115, { color: "#ffffff" }),
      title("fresh!", 0.217, 0.153, 0.31, 0.114, "serif", "#0b5832", "en", {
        rotation: -13,
      }),
    );
  return {
    ...makeBoard({ ...size, name }, layers),
    transparent: i === 6 && !scene,
  };
}
export function PhotoStudio() {
  const { info, doc, send, addAsset, run, online, open } = useH();
  const [i, pick] = useState(0),
    [s, change] = useState({ z: 1, x: 0, y: 0 }),
    [custom, apply] = useState(""),
    [prompt, set] = useState("午后阳光下的海边小店，木桌，胶片质感");
  const boards = useMemo(
      () =>
        sets.map((a, j) =>
          shoot(info.asset, j, s.z, s.x, s.y, i === j ? custom : null),
        ),
      [s, info.asset, custom, i],
    ),
    cur = boards[i];
  return (
    <>
      <div className="split">
        <Panel cls="stage checkers">
          <Thumb board={cur} max={1140} />
        </Panel>
        <div className="stack">
          <Panel
            title="摄影设置"
            extra={
              <span className="tag">
                <LockKeyhole size={13} />
                原图锁定
              </span>
            }
          >
            <Product />
            <small>
              优先使用透明底产品图。上传的实拍背景会保留。锁定层不送入底图重绘。
            </small>
            {[
              ["z", "比例", 0.45, 1.4],
              ["x", "左右", -0.45, 0.45],
              ["y", "高低", -0.43, 0.32],
            ].map(([k, t, min, max]) => (
              <Field
                type="range"
                key={k}
                label={t + "　" + Math.round(s[k] * 100) + "%"}
                min={min}
                max={max}
                step=".01"
                value={s[k]}
                on={(v) => change({ ...s, [k]: +v })}
              />
            ))}
            <Bar>
              <button className="cta" onClick={() => send([cur])}>
                加入画布
              </button>
              <button
                onClick={() => run(() => exportFile(doc, [cur], "png", 1))}
              >
                导出 PNG
              </button>
              <button
                onClick={() => {
                  change({ z: 1, x: 0, y: 0 });
                  apply("");
                }}
              >
                复位
              </button>
            </Bar>
          </Panel>
          <Panel title="自定义布景">
            <Field label="" value={prompt} on={set} />
            <Bar>
              <FileBtn
                on={async (f) => {
                  const a = await upload(f);
                  addAsset(a);
                  apply(a.id);
                }}
              >
                上传布景
              </FileBtn>
              <button
                onClick={() =>
                  online
                    ? run(async () => {
                        let { src } = await native("image", {
                            prompt:
                              "只生成空场景，禁止饮料、杯子、文字，桌面在下方 15% 处，主体中心留空。" +
                              prompt,
                            size: "1024x1024",
                          }),
                          a = {
                            id: uid(),
                            name: "生成布景",
                            ...(await normalize(src)),
                          };
                        addAsset(a);
                        apply(a.id);
                      }, "正在生成空景…")
                    : open("settings")
                }
              >
                <Sparkles size={14} />
                {online ? "生成背景" : "连接 AI"}
              </button>
            </Bar>
          </Panel>
        </div>
      </div>
      <Panel
        title="选择布景"
        extra={<button onClick={() => send(boards)}>整组加入画布</button>}
      >
        <div className="strips">
          {boards.map((b, j) => (
            <button
              key={j}
              className={j === i ? "on" : ""}
              onClick={() => {
                pick(j);
                apply("");
              }}
            >
              <Thumb board={b} max={300} />
              {b.name}
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}
const poses = ["duck", "pose2", "pose3", "pose4", "pose5", "pose6", "pose7"];
const wear = ["日常", "春日芭乐", "海边度假", "新春限定"];
export function Duck() {
  const {
    doc,
    send,
    run,
    open,
    online,
    lab,
    setLab,
    info,
    addAsset: ctxAdd,
  } = useH();
  const [pose, pick] = useState("pose6"),
    [costume, dress] = useState("日常"),
    [expression, feel] = useState("开心"),
    [use, select] = useState("挂件"),
    [event, write] = useState(info.product),
    [angle, turn] = useState(false);
  const id = lab.duck || pose,
    outfit = wear.indexOf(costume);
  const subject = outfit
    ? photo("outfits", {
        w: 0.436,
        h: 0.872,
        x: 0.5,
        y: 0.507,
        fit: "cover",
        offsetX: [0, 1, 0, -1][outfit],
        role: "product",
        name: costume,
        locked: true,
      })
    : photo(id, {
        y: 0.5,
        w: 0.8,
        h: 0.78,
        role: "product",
        name: "角色原稿",
        fit: "contain",
        locked: true,
      });
  const card = makeBoard(
    { ...size, name: "林里鸭 · " + costume + " · " + use },
    [
      newLayer("disc", "装饰", 0.5, 0.51, 0.802, 0.802, { color: "#f9edb1" }),
      subject,
      title(event, 0.5, 0.906, 0.85, 0.073, "heavy", "#135937"),
      title(
        "LINLEE    DUCK    /    " + use,
        0.5,
        0.075,
        0.65,
        0.028,
        "heavy",
        "#135937",
        "en",
      ),
      title(
        { 开心: "✦", 惊喜: "!", 爱心: "♡", 困倦: "zzz" }[expression],
        0.825,
        0.245,
        0.18,
        0.135,
        "serif",
        "#ff765c",
        "tag",
        { rotation: 12 },
      ),
    ],
    "#fff9ec",
  );
  const source = angle
    ? picture("views", "林里鸭 · 基础三视图", 1800, 1200)
    : card;
  const prompt =
    "使用参考图中的林里鸭标准体比例、眼距、嘴型、手套和鞋子，" +
    costume +
    "造型，表情" +
    expression +
    "，动作参考" +
    (pictureNames[pose] || "站立") +
    "，主题或已授权联名 " +
    event +
    "，开发" +
    use +
    "。" +
    (angle
      ? "制作同一角色正面、侧面、背面三视图，同一基线和比例，白背景，横向排成一行。"
      : "白色背景，单个完整形象，产品级样品效果图。") +
    "不增加未授权图案，不虚构标志。";
  async function generate() {
    const res = await native("image", {
      prompt,
      image: png(
        await raster(picture(id, "参考角色"), doc.assets, { max: 1024 }),
      ),
      size: angle ? "1536x1024" : "1024x1024",
    });
    const a = {
      id: uid(),
      name: "角色生成参考",
      ...(await normalize(res.src)),
    };
    send([picture(a.id, costume + " · " + use, a.w, a.h)], { [a.id]: a });
  }
  return (
    <>
      <div className="split">
        <Panel cls="stage">
          <Thumb board={source} max={1100} />
        </Panel>
        <Panel title="角色设定">
          <Bar>
            <FileBtn
              on={async (f) => {
                const a = await upload(f);
                setLab({ duck: a.id });
                /* stored in project */ ctxAdd(a);
              }}
            >
              上传标准角色
            </FileBtn>
            <button onClick={() => turn(!angle)}>
              {angle ? "返回造型" : "基础三视图"}
            </button>
          </Bar>
          <Field label="节日、新品或授权联名" value={event} on={write} />
          <Field
            label="应用"
            value={use}
            on={select}
            options={[
              "挂件",
              "立牌",
              "搪胶公仔",
              "毛绒玩具",
              "冰箱贴",
              "徽章",
              "帆布袋",
              "礼盒",
            ]}
          />
          <Tags
            items={wear}
            value={costume}
            on={(v) => {
              dress(v);
              turn(false);
            }}
          />
          <Tags
            items={["开心", "惊喜", "爱心", "困倦"]}
            value={expression}
            on={feel}
          />
          <small>
            日常支持替换角色和动作。限定装为独立概念图，情绪用符号预览。基础三视图仅供造型参考，实际表情和换装三视图可连接模型生成。
          </small>
          <Bar>
            <button className="cta" onClick={() => send([source])}>
              加入画布
            </button>
            <button
              onClick={() =>
                online ? run(generate, "正在制作角色参考…") : open("settings")
              }
            >
              {online ? "AI 生成当前设定" : "连接 AI"}
            </button>
          </Bar>
        </Panel>
      </div>
      <Panel title="标准动作与表情">
        <div className="strips">
          {poses.map((id) => (
            <button
              key={id}
              className={pose === id && !lab.duck ? "on" : ""}
              onClick={() => {
                pick(id);
                setLab({ duck: "" });
                turn(false);
                dress("日常");
              }}
            >
              <Asset id={id} />
              {pictureNames[id] || "基础款"}
            </button>
          ))}
        </div>
        <Answer>{prompt}</Answer>
      </Panel>
    </>
  );
}
const targets = ["灯箱", "玻璃门", "柜台", "菜单屏"];
const ports = {
  street: [
    [0.085, 0.322, 0.181, 0.423],
    [0.36, 0.355, 0.105, 0.35],
    [0.654, 0.702, 0.285, 0.145],
    [0.672, 0.319, 0.263, 0.11],
  ],
  mall: [
    [0.066, 0.22, 0.203, 0.554],
    [0.304, 0.29, 0.085, 0.29],
    [0.456, 0.675, 0.366, 0.121],
    [0.597, 0.345, 0.277, 0.131],
  ],
};
export function StorePreview() {
  const { doc, b, run, addAsset, lab, setLab, toast } = useH(),
    [mode, pick] = useState("street"),
    [target, place] = useState(0),
    [night, light] = useState(false),
    [both, pair] = useState(false),
    [power, adjust] = useState(100),
    [range, distance] = useState(3),
    [fit, stretch] = useState("完整显示"),
    [placements, update] = useState(lab.placements || {}),
    [turn, rotate] = useState(0);
  const canvas = useRef(),
    second = useRef(),
    drag = useRef(),
    key = mode + ":" + target;
  const val = placements[key],
    rect = val?.rect || ports[mode]?.[target] || [0.25, 0.25, 0.24, 0.43],
    active = { id: b.id, rect, turn, fit },
    all = { ...placements, [key]: active };
  const pin = (patch) => {
    const next = { ...placements, [key]: { ...active, ...patch } };
    update(next);
    return next;
  };
  function setAxis(i, v) {
    pin({ rect: rect.map((n, j) => (j === i ? v : n)) });
  }
  useEffect(() => {
    rotate(val?.turn || 0);
    stretch(val?.fit || "完整显示");
  }, [mode, target]);
  useEffect(() => {
    let stale = false;
    (async () => {
      const img = await decode(srcFor(mode, doc.assets));
      const scans = new Map();
      const render = async (night, destination) => {
        const c = makeCanvas(1536, (1536 * img.height) / img.width),
          g = c.getContext("2d");
        g.fillStyle = night ? "#122440" : "#edece8";
        g.fillRect(0, 0, c.width, c.height);
        if (night) g.globalAlpha = 0.46;
        g.drawImage(img, 0, 0, c.width, c.height);
        g.globalAlpha = 1;
        for (let [k, item] of Object.entries(all)) {
          if (!k.startsWith(mode + ":")) continue;
          const source = doc.boards.find((b) => b.id === item.id);
          if (!source) continue;
          if (!scans.has(source.id))
            scans.set(
              source.id,
              await raster(source, doc.assets, { max: 1040 }),
            );
          let t = scans.get(source.id),
            [x, y, w, h] = item.rect.map(
              (v, i) => v * (i % 2 ? c.height : c.width),
            ),
            sc =
              item.fit === "满铺"
                ? Math.max(w / t.width, h / t.height)
                : Math.min(w / t.width, h / t.height);
          g.save();
          g.translate(x + w / 2, y + h / 2);
          g.rotate((item.turn * Math.PI) / 180);
          const lit = night && /:(0|3)$/.test(k);
          if (lit) {
            g.shadowColor = "#fffddd";
            g.shadowBlur = (18 * power) / 100;
          }
          g.fillStyle = source.bg;
          g.fillRect(-w / 2, -h / 2, w, h);
          g.shadowBlur = 0;
          g.beginPath();
          g.rect(-w / 2, -h / 2, w, h);
          g.clip();
          g.drawImage(
            t,
            (-t.width * sc) / 2,
            (-t.height * sc) / 2,
            t.width * sc,
            t.height * sc,
          );
          if (night) {
            g.fillStyle = lit && power > 100 ? "#fffce4" : "#0b1930";
            g.globalAlpha = lit ? Math.abs(power - 100) / 150 : 0.38;
            g.fillRect(-w / 2, -h / 2, w, h);
          }
          g.restore();
        }
        if (stale || !destination.current) return;
        destination.current.width = c.width;
        destination.current.height = c.height;
        destination.current.getContext("2d").drawImage(c, 0, 0);
      };
      await render(both ? false : night, canvas);
      if (both && !stale) await render(true, second);
    })().catch((e) => toast(e.message));
    return () => {
      stale = true;
    };
  }, [mode, target, b, placements, night, turn, fit, both, power]);
  return (
    <>
      <Panel extra={<BoardPick />} title="上墙模拟">
        <Bar>
          <Tags
            items={["街边店", "商场店", ...(lab.store ? ["我的门店"] : [])]}
            value={
              mode === "street"
                ? "街边店"
                : mode === "mall"
                  ? "商场店"
                  : "我的门店"
            }
            on={(k) =>
              pick(
                k === "街边店" ? "street" : k === "商场店" ? "mall" : lab.store,
              )
            }
          />
          <FileBtn
            on={async (f) => {
              const a = await upload(f);
              addAsset(a);
              setLab({ store: a.id });
              pick(a.id);
            }}
          >
            上传门店照片
          </FileBtn>
          <button
            onClick={() => {
              pair(false);
              light(!night);
            }}
          >
            {night ? <Sun size={16} /> : <Moon size={16} />}
            {night ? "白天" : "夜晚"}
          </button>
          <button
            aria-pressed={both}
            className={both ? "on" : ""}
            onClick={() => pair(!both)}
          >
            昼夜对照
          </button>
          <div className="grow" />
          <Tags
            items={["近看", "中距", "远看"]}
            value={range === 3 ? "近看" : range === 6 ? "中距" : "远看"}
            on={(v) => distance(v === "近看" ? 3 : v === "中距" ? 6 : 10)}
          />
        </Bar>
      </Panel>
      <div className="split">
        <div
          className={"storeView" + (both ? " both" : "")}
          style={{
            background: both ? "var(--faint)" : night ? "#102033" : "#e5e9e5",
          }}
        >
          {both && <small>白天 · 拖动调整两张图的广告位</small>}
          <canvas
            ref={canvas}
            style={{ width: (3 / range) * 100 + "%" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX, e.clientY, ...rect];
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onPointerMove={(e) => {
              if (!drag.current) return;
              let [cx, cy, x, y, w, h] = drag.current,
                box = e.currentTarget.getBoundingClientRect();
              pin({
                rect: [
                  clamp(x + (e.clientX - cx) / box.width, 0, 1 - w),
                  clamp(y + (e.clientY - cy) / box.height, 0, 1 - h),
                  w,
                  h,
                ],
              });
            }}
          />
          {both && (
            <>
              <small>夜晚 · 灯箱与菜单屏发光模拟</small>
              <canvas
                aria-label="夜间对照"
                ref={second}
                style={{ width: (3 / range) * 100 + "%", cursor: "default" }}
              />
            </>
          )}
        </div>
        <Panel title="广告位">
          {(both || night) && (
            <Field
              type="range"
              min="40"
              max="140"
              step="5"
              label={"灯箱与菜单屏相对亮度　" + power + "%"}
              value={power}
              on={(v) => adjust(+v)}
            />
          )}

          <Tags
            items={targets}
            value={targets[target]}
            on={(k) => place(targets.indexOf(k))}
          />
          <Tags items={["满铺", "完整显示"]} value={fit} on={stretch} />
          {["水平", "垂直", "宽度", "高度"].map((t, j) => (
            <Field
              key={t}
              type="range"
              min={j < 2 ? 0 : 0.03}
              step=".001"
              max="1"
              value={rect[j]}
              label={t + "　" + (100 * rect[j]).toFixed(1) + "%"}
              on={(v) => setAxis(j, +v)}
            />
          ))}
          <Field
            type="range"
            label={"旋转　" + turn + "°"}
            min="-90"
            max="90"
            value={turn}
            on={(v) => rotate(+v)}
          />
          <Bar>
            <button
              className="cta"
              onClick={() => {
                setLab({ placements: pin({}) });
                toast("已保存广告位，可切换画板放置下一张");
              }}
            >
              固定广告位
            </button>
            <button
              onClick={() =>
                run(() => {
                  const day = canvas.current;
                  if (!both) return savePNG("门店模拟-" + targets[target], day);
                  const c = makeCanvas(day.width, day.height * 2 + 8),
                    g = c.getContext("2d");
                  g.fillStyle = "#fff";
                  g.fillRect(0, 0, c.width, c.height);
                  g.drawImage(day, 0, 0);
                  g.drawImage(second.current, 0, day.height + 8);
                  return savePNG("门店昼夜对照-" + targets[target], c);
                })
              }
            >
              导出图片
            </button>
            <button
              onClick={() => {
                update({});
                setLab({ placements: {} });
                rotate(0);
              }}
            >
              重置
            </button>
          </Bar>
        </Panel>
      </div>
      <small>
        拖动画面调整当前广告位。固定后再切换其他位置。距离和光照均为相对模拟，内置店铺为
        AI 示意图，导出保留全尺寸。
      </small>
    </>
  );
}
export function Consumer() {
  const { doc, b, lab, setLab, addAsset, info } = useH();
  const [feed, mode] = useState("小红书"),
    [idx, pos] = useState(1),
    [n, next] = useState(0),
    [hide, blind] = useState(false);
  let group = [...(lab.rivals || []), ...examples.slice(n, n + 5)].slice(0, 5);
  group.splice(idx, 0, {
    ours: true,
    name: info.headline || info.product,
    brand: "LINLEE 林里",
  });
  return (
    <div className="split">
      <Panel cls="devicePane">
        <div className={"phone " + (feed === "小红书" ? "feed" : "delivery")}>
          <div
            className="phoneTitle"
            style={{
              borderTop:
                feed === "小红书"
                  ? "none"
                  : feed === "美团"
                    ? "6px solid #ffd23e"
                    : "6px solid #1485ff",
            }}
          >
            {feed === "小红书"
              ? "关注　　 发现　　 附近"
              : feed + "　人气饮品　　 综合排序⌄"}
          </div>
          <div className="feeditems">
            {group.map((t, i) => (
              <div key={i} className="feedcard">
                {t.ours ? <Thumb board={b} /> : <Asset id={t.asset} />}
                <div>
                  <b>{hide ? "饮品推荐 " + (i + 1) : t.name}</b>
                  <small>{hide ? "匿名" : t.brand}</small>
                  {feed !== "小红书" && (
                    <strong>
                      {t.ours && info.price && !hide
                        ? "¥" + info.price
                        : "查看详情"}{" "}
                      <i>＋</i>
                    </strong>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Panel>
      <Panel title="缩略图测试">
        <BoardPick />
        <Tags value={feed} on={mode} items={["小红书", "美团", "饿了么"]} />
        <Field
          label="位置"
          type="range"
          value={idx + 1}
          min="1"
          max="6"
          on={(v) => pos(+v - 1)}
        />
        <Bar>
          <button onClick={() => next((n + 5) % (examples.length - 5))}>
            换一组案例
          </button>
          <button className={hide ? "on" : ""} onClick={() => blind(!hide)}>
            隐藏说明文字
          </button>
          <FileBtn
            on={async (f) => {
              let a = await upload(f);
              addAsset(a);
              setLab({
                rivals: [
                  { asset: a.id, name: a.name, brand: "导入对照" },
                  ...(lab.rivals || []),
                ].slice(0, 5),
              });
            }}
          >
            添加对照
          </FileBtn>
          <button onClick={() => setLab({ rivals: [] })}>清除对照</button>
        </Bar>
        <p>
          模拟界面使用归档图片或自选素材。观察缩小后能否分辨杯型、口味和文字。图内品牌标志保留，列表没有真实排名和用户行为数据。
        </p>
      </Panel>
    </div>
  );
}
