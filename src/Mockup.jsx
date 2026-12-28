import React, { useEffect, useRef, useState } from "react";
import * as T from "three";
import {
  Panel,
  Bar,
  Field,
  BoardPick,
  Asset,
  Thumb,
  useH,
  Tags,
  upload,
  FileBtn,
  savePNG,
  marked,
} from "./ui.jsx";
import { makeCanvas, raster, decode, srcFor, geometry } from "./render.mjs";
import { save, fileName } from "./io.mjs";
const kinds = [
  "杯套",
  "冷饮杯",
  "热饮杯",
  "纸袋",
  "外卖袋",
  "封口膜",
  "贴纸",
  "杯塞",
  "吸管套",
  "挂件",
  "立牌",
  "冰箱贴",
  "徽章",
  "帆布袋",
  "礼盒",
  "毛绒玩具",
  "林里鸭公仔",
];
const finishes = [
  "哑光",
  "磨砂",
  "半透明",
  "镭射",
  "局部 UV",
  "烫金",
  "烫银",
  "压纹",
  "模切开窗",
];
function finishMap(c, finish) {
  const g = c.getContext("2d"),
    w = c.width,
    h = c.height;
  if (["镭射", "烫金", "烫银", "局部 UV"].includes(finish)) {
    const grad = g.createLinearGradient(0, 0, w, h);
    const stops =
      finish === "镭射"
        ? ["#ffaee9", "#8deeff", "#ffeea7", "#a1bafe", "#c6ffca", "#f5a1ff"]
        : finish === "烫金"
          ? ["#a1691b", "#ffea97", "#efce68", "#956029", "#fff3aa"]
          : finish === "烫银"
            ? ["#8490a2", "#f8fbff", "#ced8dd", "#a2b3be", "#ffffff"]
            : ["#00000000", "#ffffff00", "#ffffffff", "#ffffff00", "#ffffff00"];
    stops.forEach((v, i) => grad.addColorStop(i / (stops.length - 1), v));
    g.globalAlpha = 0.5;
    g.fillStyle = grad;
    if (finish === "局部 UV") {
      g.beginPath();
      g.ellipse(0.5 * w, 0.46 * h, w * 0.29, h * 0.31, 0, 0, Math.PI * 2);
      g.fill();
    } else g.fillRect(0, 0, w, h);
  } else if (finish === "模切开窗") {
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.ellipse(
      w * 0.5,
      h * 0.62,
      Math.min(w, h) * 0.18,
      Math.min(w, h) * 0.19,
      0,
      0,
      Math.PI * 2,
    );
    g.fill();
  } else if (finish === "磨砂") {
    g.fillStyle = "#ffffff22";
    g.fillRect(0, 0, w, h);
    for (let t = 0; t < 10000; t++)
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
}
function model(render, k, finish, art) {
  const scene = new T.Scene(),
    group = new T.Group(),
    camera = new T.PerspectiveCamera(29, 1, 0.1, 80);
  camera.position.set(0, 0.35, 7.3);
  camera.lookAt(0, 0, 0);
  const studio = new T.HemisphereLight(0xfffdf7, 0xe3e6ee, 1.75),
    sun = new T.DirectionalLight(0xfff8ee, 2.7),
    rim = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-4, 5, 6);
  rim.position.set(4, 3, -4);
  scene.add(group, studio, sun, rim);
  const wrap = [0, 1, 2, 7, 8].includes(k),
    c = makeCanvas(
      1536,
      wrap
        ? k === 0
          ? 480
          : k === 8
            ? 1700
            : 865
        : Math.min(2700, Math.round((1536 * art.height) / art.width)),
    );
  c.height = Math.min(2700, c.height);
  const g = c.getContext("2d");
  g.fillStyle = "#faf9f0";
  g.fillRect(0, 0, c.width, c.height);
  const nt = wrap && art.width / art.height < 1.6 ? 3 : 1;
  for (let j = 0; j < nt; j++) {
    let w = c.width / nt,
      ratio = Math.min(w / art.width, c.height / art.height),
      ww = art.width * ratio,
      hh = art.height * ratio;
    g.drawImage(art, (j + 0.5) * w - ww / 2, (c.height - hh) / 2, ww, hh);
  }
  finishMap(c, finish);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = (color, opt = {}) =>
    new T.MeshStandardMaterial({ color, roughness: 0.7, ...opt });
  let m = mat(0xffffff, {
    map: tex,
    roughness: finish === "哑光" ? 0.76 : 0.33,
    metalness: ["烫金", "烫银"].includes(finish) ? 0.24 : 0,
    bumpMap: finish === "压纹" ? tex : null,
    bumpScale: 0.05,
    transparent: finish === "半透明" || finish === "模切开窗",
    opacity: finish === "半透明" ? 0.62 : 1,
    alphaTest: 0.02,
    side: T.DoubleSide,
  });
  const cream = mat(0xfff9ea),
    grey = mat(0xe4e8e4),
    tea = mat(0xf7a272),
    yellow = mat(0xffc420),
    orange = mat(0xff8a00);
  function add(geo, material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  const cyl = (a, b, h, mat, y = 0) =>
    add(new T.CylinderGeometry(a, b, h, 96, 1, false, -Math.PI), mat, 0, y, 0);
  const box = (w, h, d, m, y = 0, z = 0) =>
    add(new T.BoxGeometry(w, h, d), m, 0, y, z);
  const oval = (x, y, z, rx, ry, rz, m) => {
    let mesh = add(new T.SphereGeometry(1, 48, 32), m, x, y, z);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  };
  if (k <= 2) {
    const hot = k === 2;
    cyl(0.87, 0.615, 2.42, k === 0 ? tea : m);
    if (!k) cyl(0.82, 0.716, 1, m, -0.01);
    cyl(0.891, 0.876, 0.056, grey, 1.234);
    cyl(0.898, 0.898, 0.109, hot ? mat(0x243127) : cream, 1.301);
    cyl(0.786, 0.88, 0.083, hot ? mat(0x243127) : grey, 1.388);
    cyl(0.632, 0.626, 0.04, cream, -1.216);
    if (!hot)
      add(
        new T.CylinderGeometry(0.048, 0.048, 0.67, 24),
        mat(0xf7faf0),
        0.32,
        1.642,
        0,
      ).rotation.z = -0.135;
    group.position.y = -0.21;
  } else if ([3, 4, 13, 14].includes(k)) {
    let bag = k !== 14,
      w = k === 4 ? 2.36 : 1.9,
      h = bag ? 2.05 : 1.5,
      d = k === 13 ? 0.28 : 1.02,
      y = bag ? -0.32 : 0;
    box(w, h, d, [cream, cream, grey, cream, m, m], y);
    if (bag) {
      for (let z of [1, -1])
        add(
          new T.TorusGeometry(0.476, k === 13 ? 0.065 : 0.024, 16, 70, Math.PI),
          k === 13 ? cream : mat(0x886541),
          0,
          y + h / 2 - 0.012,
          z * d * 0.48,
        ).scale.y = 1.48;
    } else {
      box(w + 0.069, 0.26, d + 0.069, cream, 0.7);
      box(0.174, 1.59, d + 0.08, mat(0xb83846));
    }
  } else if ([5, 6, 12, 7].includes(k)) {
    const disk = add(new T.CylinderGeometry(1.13, 1.13, 0.086, 96), [
      grey,
      m,
      cream,
    ]);
    disk.rotation.x = Math.PI / 2;
    if (k === 7) {
      disk.scale.set(0.74, 1, 0.74);
      box(0.14, 1.17, 0.09, cream, -0.83);
      group.position.y = 0.23;
    }
  } else if (k === 8) {
    cyl(0.284, 0.284, 2.86, m);
    cyl(0.105, 0.105, 3.14, cream);
  } else if (k === 15 || k === 16) {
    const plush = k === 15;
    oval(0, -0.24, 0, 0.934, 0.96, 0.78, yellow);
    oval(0, 0.57, 0, 0.775, 0.82, 0.71, yellow);
    for (const x of [-1, 1]) {
      oval(x * 0.25, 0.658, 0.678, 0.057, 0.086, 0.036, mat(0x2b2218));
      oval(x * 0.342, -1.173, 0.132, 0.307, 0.183, 0.47, orange);
      oval(x * 0.794, -0.13, 0.326, 0.225, 0.33, 0.213, yellow);
    }
    oval(0, 0.385, 0.723, 0.39, 0.132, 0.18, orange);
    if (plush)
      for (let x of [-1, 1]) oval(x * 0.6, 1.01, 0, 0.245, 0.242, 0.2, yellow);
    box(0.97, 0.68, 0.069, m, -0.287, 0.775);
  } else {
    box(1.68, 2, 0.119, [grey, grey, grey, grey, m, cream]);
    if (k === 9)
      add(new T.TorusGeometry(0.24, 0.038, 16, 54), mat(0x888a81), 0, 1.16);
    if (k === 10) box(2, 0.105, 0.7, grey, -1.046);
  }
  return {
    draw(a, p) {
      group.rotation.set((p * Math.PI) / 180, (a * Math.PI) / 180, 0, "YXZ");
      render.render(scene, camera);
    },
    dispose() {
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) for (let m of [o.material].flat()) m.dispose();
      });
      tex.dispose();
    },
  };
}
function fallback(canvas, img, rot, k) {
  const c = canvas.getContext("2d"),
    w = canvas.width;
  c.clearRect(0, 0, w, w);
  c.save();
  c.scale(w / 600, w / 600);
  c.translate(300, 300);
  if (k <= 2) {
    c.fillStyle = "#faf7e9";
    c.fillRect(-134, -187, 268, 374);
    let h = k ? 370 : 157;
    for (let i = -135; i <= 135; i++) {
      let theta = Math.asin(i / 135),
        u = ((theta / (2 * Math.PI) - rot / 360 + 0.5) * 3 + 5) % 1;
      c.drawImage(
        img,
        u * (img.width - 2),
        0,
        2,
        img.height,
        i,
        -h / 2,
        1.5,
        h,
      );
      c.fillStyle = "rgba(0,0,0," + 0.35 * (1 - Math.cos(theta)) + ")";
      c.fillRect(i, -h / 2, 1, h);
    }
  } else {
    c.scale(Math.cos((rot * Math.PI) / 180), 1);
    c.drawImage(img, -190, -210, 380, 420);
  }
  c.restore();
}
export function Mockup() {
  const { doc, b, run, toast, addAsset, lab, setLab } = useH(),
    [kind, type] = useState(kinds[0]),
    [finish, set] = useState(finishes[0]),
    [angle, turn] = useState(-14),
    [pitch, tilt] = useState(7),
    [low, reduced] = useState(false),
    [dims, change] = useState(lab.dims || [256, 90, 3, 5, 8]),
    [die, overlay] = useState(lab.die || "");
  const k = kinds.indexOf(kind),
    canvas = useRef(),
    drag = useRef(),
    renderer = useRef(),
    scene = useRef(),
    flat = useRef(),
    angles = useRef();
  angles.current = [angle, pitch];
  useEffect(() => {
    const el = canvas.current;
    try {
      const ctx = el.getContext("webgl2", {
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      if (!ctx) throw Error();
      renderer.current = new T.WebGLRenderer({
        canvas: el,
        context: ctx,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.current.setSize(1120, 1120, false);
    } catch {
      reduced(true);
      el.width = el.height = 950;
    }
    return () => {
      scene.current?.dispose?.();
      renderer.current?.dispose();
    };
  }, []);
  useEffect(() => {
    let stale = false;
    raster(b, doc.assets, { max: 1600 })
      .then((art) => {
        if (stale) return;
        scene.current?.dispose?.();
        scene.current = renderer.current
          ? model(renderer.current, k, finish, art)
          : { draw: (a) => fallback(canvas.current, art, a, k) };
        scene.current.draw(...angles.current);
      })
      .catch((e) => toast(e.message));
    return () => {
      stale = true;
    };
  }, [b, k, finish]);
  useEffect(() => {
    scene.current?.draw(angle, pitch);
  }, [angle, pitch]);
  const [w, h, bleed, safe, seam] = dims,
    ok =
      w > 0 &&
      h > 0 &&
      w > 2 * safe + seam &&
      h > 2 * safe &&
      dims.every((d) => d >= 0 && d <= 2000);
  const dpi = Math.floor(
    Math.min(b.w / (w + bleed * 2), b.h / (h + bleed * 2)) * 25.4,
  );
  const hazards = b.layers
    .filter((l) => {
      if (!["text", "logo"].includes(l.kind) || l.hidden) return false;
      const a = geometry(b, l),
        t = (l.rotation * Math.PI) / 180,
        c = Math.abs(Math.cos(t)),
        s = Math.abs(Math.sin(t)),
        rx = (a.w * c + a.h * s) / 2 / b.w,
        ry = (a.w * s + a.h * c) / 2 / b.h;
      return (
        (l.x - rx) * (w + 2 * bleed) < safe + bleed ||
        (1 - l.x - rx) * (w + 2 * bleed) < safe + bleed + seam ||
        Math.min(l.y - ry, 1 - l.y - ry) * (h + 2 * bleed) < safe + bleed
      );
    })
    .map((l) => l.name);
  const ratio = ok ? (w + bleed * 2) / (h + bleed * 2) : 1;
  async function dieline() {
    const art = await raster(b, doc.assets),
      W = w + 2 * bleed,
      H = h + 2 * bleed;
    const xml =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W +
      'mm" height="' +
      H +
      'mm" viewBox="0 0 ' +
      W +
      " " +
      H +
      '"><image href="' +
      art.toDataURL() +
      '" width="' +
      W +
      '" height="' +
      H +
      '" preserveAspectRatio="xMidYMid meet"/>' +
      (die
        ? '<image href="' +
          srcFor(die, doc.assets) +
          '" width="' +
          W +
          '" height="' +
          H +
          '"/>'
        : "") +
      '<g stroke-width=".2" fill="none"><rect stroke="magenta" x="' +
      bleed +
      '" y="' +
      bleed +
      '" width="' +
      w +
      '" height="' +
      h +
      '"/><rect stroke="green" stroke-dasharray="2 1" x="' +
      (bleed + safe) +
      '" y="' +
      (bleed + safe) +
      '" width="' +
      (w - 2 * safe - seam) +
      '" height="' +
      (h - 2 * safe) +
      '"/><rect stroke="orange" x="' +
      (w + bleed - seam) +
      '" y="' +
      bleed +
      '" width="' +
      seam +
      '" height="' +
      h +
      '"/></g></svg>';
    await save(
      fileName(b.name) + "-尺寸核对.svg",
      new Blob([xml], { type: "image/svg+xml" }),
    );
  }
  return (
    <>
      <div className="split">
        <div className="mockstage">
          <canvas
            ref={canvas}
            onPointerDown={(e) => {
              drag.current = [e.clientX, e.clientY, angle, pitch];
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onPointerMove={(e) => {
              let v = drag.current;
              if (v) {
                turn((v[2] + (e.clientX - v[0]) * 0.65) % 360);
                tilt(
                  Math.max(-85, Math.min(85, v[3] + (e.clientY - v[1]) * 0.35)),
                );
              }
            }}
          />
          <span>
            {low ? "平面近似预览" : "拖动旋转 · 3D"}　{kind}
          </span>
        </div>
        <Panel title="样机设置">
          <BoardPick label="印刷画面" />
          <Field label="实物模型" options={kinds} value={kind} on={type} />
          <Field label="工艺模拟" options={finishes} value={finish} on={set} />
          <Field
            label={"旋转　" + Math.round(angle) + "°"}
            type="range"
            min="-360"
            max="360"
            value={angle}
            on={(v) => turn(+v)}
          />
          <Field
            label={"俯仰　" + Math.round(pitch) + "°"}
            type="range"
            disabled={low}
            min="-85"
            max="85"
            value={pitch}
            on={(v) => tilt(+v)}
          />
          <Bar>
            <button
              className="cta"
              onClick={() =>
                run(() => savePNG(kind + "-" + finish, canvas.current))
              }
            >
              保存效果图
            </button>
            <button
              onClick={() => {
                turn(0);
                tilt(0);
              }}
            >
              看正面
            </button>
          </Bar>
          <p>
            通用样机使用示意比例，窄图会在杯身重复排布。工艺与公仔为造型示意，需用供应商刀模和实物打样确认。
          </p>
        </Panel>
      </div>
      <Panel
        title="平面印前检查 · 毫米"
        extra={
          <Bar>
            <FileBtn
              on={async (f) => {
                let a = await upload(f);
                addAsset(a);
                overlay(a.id);
                setLab({ die: a.id });
              }}
            >
              叠加刀模图
            </FileBtn>
            {die && (
              <button
                onClick={() => {
                  overlay("");
                  setLab({ die: "" });
                }}
              >
                移除
              </button>
            )}
            <button disabled={!ok} onClick={() => run(dieline)}>
              导出尺寸核对 SVG
            </button>
          </Bar>
        }
      >
        <div className="g5">
          {["成品宽", "成品高", "四边出血", "安全边距", "右侧接缝"].map(
            (t, j) => (
              <Field
                key={t}
                type="number"
                min="0"
                max="2000"
                label={t}
                value={dims[j]}
                on={(v) => {
                  const d = dims.map((n, i) => (i === j ? +v : n));
                  change(d);
                  setLab({ dims: d });
                }}
              />
            ),
          )}
        </div>
        {ok ? (
          <>
            <div
              className="die"
              style={{
                aspectRatio: ratio,
                width: "min(100%," + 350 * ratio + "px)",
              }}
            >
              <Thumb board={b} />
              {die && <Asset id={die} />}
              <div
                style={{
                  inset:
                    (bleed / (h + 2 * bleed)) * 100 +
                    "% " +
                    (bleed / (w + 2 * bleed)) * 100 +
                    "%",
                  border: "1px solid magenta",
                }}
              />
              <div
                style={{
                  inset:
                    ((safe + bleed) / (h + 2 * bleed)) * 100 +
                    "% " +
                    ((bleed + safe + seam) / (w + 2 * bleed)) * 100 +
                    "% " +
                    ((safe + bleed) / (h + 2 * bleed)) * 100 +
                    "% " +
                    ((bleed + safe) / (w + 2 * bleed)) * 100 +
                    "%",
                  border: "1px dashed green",
                }}
              />
              <div
                style={{
                  right: (bleed / (w + 2 * bleed)) * 100 + "%",
                  width: (seam / (w + 2 * bleed)) * 100 + "%",
                  background: "#ff850048",
                  height: "100%",
                }}
              />
            </div>
            <div className="tip">
              画板标称 {dpi} dpi　{dpi < 300 ? "建议核对印刷清晰度。" : ""}{" "}
              {Math.abs(b.w / b.h / ratio - 1) > 0.02
                ? "画幅比例与含出血尺寸不符，请重新排版。"
                : ""}
              {hazards.length
                ? "按满版计算可能越过安全区的图层有 " + hazards.join("、")
                : "按满版计算文字与标志未触及安全边界。"}
            </div>
          </>
        ) : (
          <p>请检查尺寸和安全边距。</p>
        )}
        <small>
          示例参数可替换。品红为裁切边，绿色虚线为安全区，橙色为接缝。检查按矩形外框估算，上传透明刀模图可核对异形轮廓。生产前另查原图分辨率、出血延伸、色彩和专色。
        </small>
      </Panel>
    </>
  );
}
