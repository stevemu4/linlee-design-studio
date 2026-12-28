import { MemoryPanel } from "./MemoryPanel.jsx";
import { contextFor } from "./direction.mjs";
import { References } from "./References.jsx";
import React, { useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  Heart,
  PencilLine,
  Play,
  Pause,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Modal, Pic, Icon } from "./components.jsx";
import { raster } from "./render.mjs";
import { memory, linkMemory } from "./engine.mjs";
import { request, getProject } from "./io.mjs";
import {
  shortlist,
  signals,
  facets,
  isRule,
  reasonHints,
  scopeLabel,
  saveTaste,
  trendList,
  clean,
} from "./taste.mjs";

const toggle = (a, v) => (a.includes(v) ? a.filter((t) => t !== v) : [...a, v]);
export function TasteModal({ doc, target, close, toast, notify, revise }) {
  const board = target.board;
  const [list, setList] = useState(memory.tastes || []),
    [filter, setFilter] = useState("全部"),
    [removeId, remove] = useState(""),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const draft = (kind = "喜欢") => ({
    kind,
    text: "",
    facets: [],
    scope: "global",
    topic: "",
    channel: "",
    source: board?.name || "",
    board: board?.id || "",
    projectId: doc.id,
    projectName: doc.name,
    keep: !!board,
  });
  const [intent, intend] = useState("这张没做好");
  const [value, set] = useState(target.kind ? draft(target.kind) : null);
  const patch = (p) => {
    set((v) => ({ ...v, ...p }));
    warn("");
  };
  const cancel = () => {
    if (!busy) {
      warn("");
      remove("");
      set(null);
    }
  };
  const enabled = list.filter((t) => !t.paused);
  const pool = shortlist(
    { ...memory, tastes: list },
    doc.id,
    contextFor(doc, ""),
    doc.lab?.brief,
  );
  const trends = trendList(pool.picks);
  const temporary = !!(
    value &&
    !value.id &&
    board &&
    !value.axis &&
    value.kind === "避免"
  );
  const once = temporary && intent !== "以后都这样";
  const visible = list.filter(
    (t) =>
      filter === "全部" ||
      (filter === "已暂停"
        ? t.paused
        : !t.paused &&
          (filter === "林里规范" ? isRule(t.kind) : !isRule(t.kind))),
  );
  async function change(fn, message) {
    if (busy) return;
    warn("");
    setBusy(true);
    try {
      const current = (await getProject("__brand")) || memory;
      const tastes = await fn(current.tastes || []);
      const data = { ...current, tastes };
      await request("readwrite", "__brand", data);
      linkMemory(data);
      setList(tastes);
      notify();
      toast(message);
      set(null);
      intend("以后都这样");
      remove("");
      setFilter("全部");
    } catch (e) {
      warn(e.message || "无法写入本机审美档案。");
    } finally {
      setBusy(false);
    }
  }
  async function submit(rows) {
    let v = { ...value };
    if (!v.keep) v.thumb = "";
    else if (!v.id && board)
      v.thumb = (await raster(board, doc.assets, { max: 360 })).toDataURL(
        "image/jpeg",
        0.78,
      );
    if (v.axis && v.text !== value.originalText) {
      delete v.axis;
      delete v.delta;
    }
    return saveTaste(rows, v);
  }
  const alert = error && (
    <div role="alert" className="crError">
      {error}
    </div>
  );
  if (value)
    return (
      <Modal
        title={
          value.id
            ? "编辑审美记录"
            : board
              ? "记住这张图的取舍"
              : "新增审美记录"
        }
        width={720}
        close={() => !busy && close()}
        foot={
          <>
            <button className="soft" onClick={cancel} disabled={busy}>
              <ChevronLeft size={14} />
              审美档案
            </button>
            <span className="grow" />
            <button
              className="primary"
              disabled={busy || !value.text.trim()}
              onClick={() =>
                once
                  ? revise(board, value.text, intent)
                  : change(submit, "已保存，后续创作会按适用范围参考")
              }
            >
              <Check size={16} />
              {once ? "带到本次改稿" : "确认记住"}
            </button>
          </>
        }
      >
        <div className="cr tasteEdit">
          {((board && !value.id && !value.axis) || value.thumb) && (
            <div className="tastePicture">
              {value.id ? (
                <img src={value.thumb} />
              ) : (
                <Pic b={board} assets={doc.assets} max={460} />
              )}
              <strong>{value.source}</strong>
              {!once && (
                <label>
                  <input
                    type="checkbox"
                    checked={value.keep}
                    onChange={(e) => patch({ keep: e.target.checked })}
                  />
                  保留本机缩略图
                </label>
              )}
              {!once && (
                <small>
                  只有在创意总监中勾选后，才会把这张缩略图用于策划和复核。
                </small>
              )}
            </div>
          )}
          <div className="crStack">
            <div className="crGroup">
              {signals.map((k) => (
                <button
                  key={k}
                  aria-pressed={k === value.kind}
                  onClick={() => patch({ kind: k })}
                >
                  {isRule(k) ? "林里" : "我"}
                  {k}
                </button>
              ))}
            </div>
            {temporary && (
              <>
                <div className="crGroup">
                  {["这张没做好", "只改这一次", "以后都这样"].map((k) => (
                    <button
                      key={k}
                      aria-pressed={intent === k}
                      onClick={() => intend(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <small>
                  {once
                    ? "只带到这次改稿，不写入审美档案。提交前可以继续编辑。"
                    : "确认后才会作为偏好保存，可选择适用范围。"}
                </small>
              </>
            )}
            <label className="crField">
              {once
                ? intent === "这张没做好"
                  ? "哪一点没有按要求做到？"
                  : "只想这次怎么改？"
                : isRule(value.kind)
                  ? "这条品牌要求是什么？"
                  : "具体哪里打动你，或让你不满意？"}
              <textarea
                aria-label="审美理由"
                rows={3}
                maxLength={360}
                placeholder="例如，喜欢透明杯壁上细密的冷凝水，别把茶汤调得太黄。"
                value={value.text}
                onChange={(e) => patch({ text: e.target.value })}
              />
            </label>
            <div className="crPills">
              {reasonHints[value.kind].map((h) => (
                <button
                  key={h}
                  onClick={() => {
                    const values = value.text
                      .split("、")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    patch({ text: toggle(values, h).join("、").slice(0, 360) });
                  }}
                  aria-pressed={value.text.split("、").includes(h)}
                >
                  {h}
                </button>
              ))}
            </div>
            {!once && (
              <>
                <div>
                  <b>关注的细节</b>
                  <div className="crPills">
                    {facets.map((f) => (
                      <button
                        key={f}
                        aria-pressed={value.facets.includes(f)}
                        onClick={() =>
                          patch({ facets: toggle(value.facets, f) })
                        }
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="crRow">
                  <label className="crField">
                    适用范围
                    <select
                      value={value.scope}
                      onChange={(e) =>
                        patch({
                          scope: e.target.value,
                          ...(e.target.value === "project"
                            ? { projectId: doc.id, projectName: doc.name }
                            : {}),
                        })
                      }
                    >
                      <option value="global">所有项目</option>
                      <option value="keyword">产品或场景关键词</option>
                      <option value="project">
                        {value.scope === "project"
                          ? "仅 " + value.projectName
                          : "仅当前项目"}
                      </option>
                    </select>
                  </label>
                  {value.scope === "keyword" && (
                    <label className="crField">
                      匹配关键词
                      <input
                        value={value.topic}
                        placeholder="白桃 / 灯箱，填一个"
                        maxLength={40}
                        onChange={(e) => patch({ topic: e.target.value })}
                      />
                    </label>
                  )}
                </div>
                <div className="scopeInput">
                  <label className="crField">
                    限定产品（可选）
                    <input
                      placeholder="与项目产品名完全一致"
                      maxLength={100}
                      value={value.product || ""}
                      onChange={(e) => patch({ product: e.target.value })}
                    />
                  </label>
                  <label className="crField">
                    适用渠道（可选）
                    <input
                      placeholder="留空不限，例如门店灯箱"
                      maxLength={40}
                      value={value.channel || ""}
                      onChange={(e) => patch({ channel: e.target.value })}
                    />
                  </label>
                </div>
                <small>
                  限定产品和渠道时，须与上市项目中的字段一致。林里规范和禁忌优先。
                </small>
              </>
            )}
            {alert}
          </div>
        </div>
      </Modal>
    );
  return (
    <Modal
      title="审美档案"
      width={720}
      close={() => !busy && close()}
      foot={
        <>
          <button className="soft" disabled={busy} onClick={close}>
            返回
          </button>
          <span className="grow" />
          <button
            className="primary"
            disabled={busy}
            onClick={() => {
              warn("");
              set(draft());
            }}
          >
            <BookmarkPlus size={16} />
            {board ? "记下当前画板" : "新增记录"}
          </button>
        </>
      }
    >
      <div className="cr crStack">
        <div className="crIntro">
          <div>
            <strong>我与林里</strong>
            <small>
              仅在本机保存 · {enabled.length} 条启用 · {memCount()} 条品牌库记录
            </small>
          </div>
          <div className="crMetric">
            <Heart size={16} />
            {enabled.filter((t) => !isRule(t.kind)).length} 个人偏好
          </div>
          <div className="crMetric">
            <ShieldCheck size={16} />
            {enabled.filter((t) => isRule(t.kind)).length} 品牌要求
          </div>
        </div>
        <MemoryPanel
          pool={pool}
          onDraft={(p) => {
            intend("以后都这样");
            set({ ...draft(), ...p, originalText: p.text });
          }}
        />
        <References project={doc.id} archive />
        {trends.length > 0 && (
          <div className="crPills">
            {trends.map(([label, count]) => (
              <span key={label} title={label}>
                {label.slice(0, 22)}
                {label.length > 22 ? "…" : ""} × {count}
              </span>
            ))}
          </div>
        )}
        <div className="crGroup">
          {["全部", "个人偏好", "林里规范", "已暂停"].map((k) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
            >
              {k}
            </button>
          ))}
        </div>
        {visible.length === 0 && (
          <div className="crEmpty">
            <Heart size={24} />
            <b>{list.length ? "这里暂无记录" : "从一次取舍开始"}</b>
            <p>
              选中画板说说你喜欢的光线或想避开的构图。不同作品中反复确认的取舍会优先用于后续创作。
            </p>
          </div>
        )}
        {visible.map((t) => (
          <div key={t.id} className={"tasteRow" + (t.paused ? " muted" : "")}>
            {t.thumb && <img src={t.thumb} />}
            <div className="grow">
              <small>
                {isRule(t.kind) ? "林里" : "我"}
                {t.kind} · {scopeLabel(t)}
                {t.paused ? " · 已暂停" : ""}
              </small>
              <strong>{t.text}</strong>
              {t.previous && (
                <details className="priorTaste">
                  <summary>查看上一版</summary>
                  <small>
                    {t.previous.text} · {scopeLabel(t.previous)}
                  </small>
                  <button
                    className="crLink"
                    disabled={busy}
                    onClick={() =>
                      change(
                        (rows) => saveTaste(rows, t.previous),
                        "已恢复上一版",
                      )
                    }
                  >
                    恢复上一版
                  </button>
                </details>
              )}
              <small>
                {[
                  ...t.facets,
                  clean(t.source, 20),
                  new Date(t.date).toLocaleDateString("zh-CN"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            <div className="crRow">
              {removeId === t.id ? (
                <>
                  <button className="soft" onClick={() => remove("")}>
                    取消
                  </button>
                  <button
                    className="crRed"
                    disabled={busy}
                    onClick={() =>
                      change(
                        (rows) => rows.filter((x) => x.id !== t.id),
                        "已移除这条审美记忆",
                      )
                    }
                  >
                    确认移除
                  </button>
                </>
              ) : (
                <>
                  <Icon
                    i={PencilLine}
                    label="编辑记录"
                    disabled={busy}
                    onClick={() =>
                      set({ ...t, originalText: t.text, keep: !!t.thumb })
                    }
                  />
                  <Icon
                    i={t.paused ? Play : Pause}
                    label={t.paused ? "恢复使用" : "暂停使用"}
                    disabled={busy}
                    onClick={() =>
                      change(
                        (rows) =>
                          rows.map((x) =>
                            x.id === t.id ? { ...x, paused: !x.paused } : x,
                          ),
                        t.paused ? "已恢复" : "已暂停，后续创作不再引用",
                      )
                    }
                  />
                  <Icon
                    i={Trash2}
                    label="删除记录"
                    disabled={busy}
                    onClick={() => remove(t.id)}
                  />
                </>
              )}
            </div>
          </div>
        ))}
        {alert}
        <small>
          此处管理画板反馈。品牌库的文字偏好在「品牌记忆」中管理。备份品牌库时一并保存本档案和缩略图。
        </small>
      </div>
    </Modal>
  );
}
const memCount = () => memory.notes.length;
