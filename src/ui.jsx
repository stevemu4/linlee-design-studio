import React, { createContext, useContext, useRef } from "react";
import { Upload, ArrowUpRight, Check } from "lucide-react";
import { uid, photo, makeBoard } from "./scene.mjs";
import { normalize, srcFor, raster, decode } from "./render.mjs";
import { save, native, bridge, isKey, read, fileName } from "./io.mjs";
import { Pic } from "./components.jsx";
import { memory } from "./engine.mjs";
import { requireReady, shortlist, memoryText } from "./taste.mjs";
import { contextFor } from "./direction.mjs";
import { rememberUse } from "./private.mjs";
import { recipeFor } from "./product.mjs";
export const H = createContext(null);
export const useH = () => useContext(H);
export const clean = (s) =>
  String(s ?? "")
    .trim()
    .slice(0, 2000);
export async function upload(f, name = f.name) {
  if (f.size > 28e6 || !/^image\/(png|jpeg|webp)$/.test(f.type))
    throw Error("请选择 28 MB 以内的 PNG、JPG 或 WebP 图片。");
  return { id: uid(), name, ...(await normalize(await read(f))) };
}
export async function json(f, max = 30000000) {
  if (f.size > max) throw Error("文件过大");
  const text = await f.text();
  if (isKey(text)) throw Error("文件中似乎有密钥，请移除后再试。");
  return JSON.parse(text);
}
export const saveJSON = (name, data) =>
  save(
    fileName(name) + ".json",
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
export const savePNG = (name, c) =>
  save(
    fileName(name) + ".png",
    new Blob(
      [
        Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) =>
          x.charCodeAt(0),
        ),
      ],
      { type: "image/png" },
    ),
  );
export const picture = (asset, name, w = 1200, h = 1200) =>
  makeBoard({ name, w, h, key: "image" }, [
    photo(asset, { name, fit: "contain" }),
  ]);
export function Field({
  label,
  value,
  on,
  options,
  area = false,
  type = "text",
  className = "",
  ...rest
}) {
  const props = {
    value: value ?? "",
    onChange: (e) => {
      if (!isKey(e.target.value)) on(e.target.value);
    },
    "aria-label": label,
    ...rest,
  };
  return (
    <label className={"hf " + className}>
      {label && <span>{label}</span>}
      {options ? (
        <select {...props}>
          {options.map((i) => {
            let [k, t] = Array.isArray(i) ? i : [i, i];
            return (
              <option value={k} key={k}>
                {t}
              </option>
            );
          })}
        </select>
      ) : area ? (
        <textarea rows={3} maxLength={1500} {...props} />
      ) : (
        <input type={type} maxLength={180} {...props} />
      )}
    </label>
  );
}
export function FileBtn({
  on,
  accept = "image/jpeg,image/png,image/webp",
  children = "导入图片",
  many = false,
  ...rest
}) {
  const { run } = useH(),
    ref = useRef();
  return (
    <>
      <input
        type="file"
        hidden
        ref={ref}
        multiple={many}
        accept={accept}
        onChange={(e) => {
          let list = [...e.target.files];
          e.target.value = "";
          if (list[0]) run(() => on(many ? list : list[0]));
        }}
      />
      <button {...rest} onClick={() => ref.current.click()}>
        <Upload size={15} />
        {children}
      </button>
    </>
  );
}
export function BoardPick({ value, on, label = "画板", filter = () => true }) {
  let { doc, b, choose } = useH();
  return (
    <Field
      label={label}
      value={value || b?.id}
      on={on || choose}
      options={doc.boards
        .filter(filter)
        .map((x, i) => [x.id, i + 1 + " · " + x.name])}
    />
  );
}
export function Thumb({ board, max = 550, ...props }) {
  const { doc } = useH();
  return board ? (
    <Pic b={board} max={max} assets={doc.assets} {...props} />
  ) : null;
}
export function Bar({ children }) {
  return <div className="bar">{children}</div>;
}
export function Panel({ title, extra, children, cls = "" }) {
  return (
    <div className={"pane " + cls}>
      {(title || extra) && (
        <div className="ptitle">
          <strong>{title}</strong>
          {extra}
        </div>
      )}
      {children}
    </div>
  );
}
export function Asset({ id, alt = "", src, ...props }) {
  const { doc } = useH(),
    data = src || srcFor(id, doc.assets),
    ref = useRef();
  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !bridge) return;
    let valid = true;
    decode(data)
      .then((img) => {
        if (!valid) return;
        const k = Math.min(1, 768 / Math.max(img.height, img.width));
        canvas.width = Math.max(1, Math.round(img.width * k));
        canvas.height = Math.max(1, Math.round(img.height * k));
        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);
      })
      .catch(() => {
        canvas.title = "图片载入失败";
      });
    return () => {
      valid = false;
    };
  }, [data]);
  return bridge ? (
    <canvas data-asset="" aria-label={alt} ref={ref} {...props} />
  ) : (
    <img alt={alt} decoding="sync" src={data} draggable={false} {...props} />
  );
}
export function Product({ label = "产品原图" }) {
  const { doc, info, setBrief, addAsset, mem } = useH();
  const options = [
    ["guava", "粉芭乐柠檬茶"],
    ["tea", "手打柠檬茶"],
    ["duck", "林里鸭 · 占位，待换图"],
    ...Object.values(doc.assets).map((a) => [a.id, a.name]),
    ...mem.files
      .filter((a) => a.src && !doc.assets[a.id] && a.type === "产品")
      .map((a) => [a.id, a.name]),
  ];
  return (
    <Bar>
      <Field
        className="stretch"
        label={label}
        value={info.asset}
        options={options}
        on={(asset) => {
          const a = mem.files.find((i) => i.id === asset);
          if (a) addAsset(a);
          setBrief({ asset });
        }}
      />
      <FileBtn
        on={async (f) => {
          let a = await upload(f);
          addAsset(a);
          setBrief({ asset: a.id });
        }}
      >
        换原图
      </FileBtn>
    </Bar>
  );
}
export function Tags({ items, value, on }) {
  return (
    <Bar>
      {items.map((i) => (
        <button
          key={i}
          className={value === i ? "on" : ""}
          onClick={() => on(i)}
        >
          {i}
        </button>
      ))}
    </Bar>
  );
}
export function Chips({ colors, on }) {
  return (
    <div className="chips">
      {colors.map((c, i) => (
        <button
          key={i}
          style={{ background: c }}
          title={c}
          onClick={() => on?.(c)}
        />
      ))}
    </div>
  );
}
export function RefLink({ url }) {
  const { run } = useH();
  if (!/^https:\/\/[^ ]+$/i.test(url)) return null;
  return (
    <button
      title={url}
      onClick={() =>
        run(async () => {
          if (bridge) await native("source", { url });
          else window.open(url, "_blank", "noopener,noreferrer");
        })
      }
    >
      出处 <ArrowUpRight size={14} />
    </button>
  );
}
export async function ask(
  prompt,
  images = [],
  blind = false,
  doc = {},
  label = "提案评审",
) {
  const brief = doc.lab?.brief || {};
  // Do not match topics against untrusted research snippets or past projects.
  const picks = blind
    ? []
    : requireReady(shortlist(memory, doc.id, contextFor(doc, label), brief));
  const content = blind
    ? prompt
    : [
        prompt,
        recipeFor({ ...brief, recipe: doc.lab?.recipe }),
        "已确认的品牌记忆",
        memoryText(picks),
      ]
        .filter(Boolean)
        .join("\n");
  if (content.length > 16000)
    throw Error("保留完整品牌规范后内容过长，请缩减本次输入。");
  const { text } = await native("consult", { text: content, images });
  if (doc.id && picks.length)
    try {
      await rememberUse(doc.id, label, picks);
    } catch {
      return text + "\n（本机引用快照未能保存）";
    }
  return text;
}
export const screenShot = async (b, doc, max = 768) =>
  (await raster(b, doc.assets, { max })).toDataURL("image/jpeg", 0.84);
export function Answer({ children }) {
  return children ? <div className="answer">{children}</div> : null;
}
export function marked(s) {
  return String(s).replace(
    /[&<>"']/g,
    (v) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        v
      ],
  );
}
