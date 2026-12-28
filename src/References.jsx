import React, { useEffect, useState } from "react";
import { checkExecution } from "./calibration.mjs";
import { readLog, logFor, updateLog, deleteLog } from "./private.mjs";

const time = (n) =>
  new Date(n).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function References({ project, token, archive = false }) {
  const [rows, set] = useState([]),
    [issue, warn] = useState(""),
    [confirm, ask] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let current = true;
    if (!token && !archive) return;
    (archive
      ? logFor(project)
      : readLog(project, token).then((r) => (r ? [r] : []))
    )
      .then((data) => {
        if (current) set(data);
      })
      .catch(() => warn("本机引用记录读取失败"));
    return () => {
      current = false;
    };
  }, [project, token, archive]);
  async function revise(row, index, miss = false) {
    wait(true);
    try {
      const next = {
        ...row,
        items: row.items.map((v, i) =>
          i === index
            ? checkExecution(
                v,
                miss ? (v.missed ? "" : "miss") : v.checked ? "" : "pass",
              )
            : v,
        ),
      };
      if (index < 0) {
        await deleteLog(project, row.id);
        set((old) => old.filter((v) => v.id !== row.id));
      } else {
        set((old) => old.map((v) => (v.id === row.id ? next : v)));
        await updateLog(project, next);
      }
      ask("");
      warn("");
    } catch {
      set((old) => old.map((v) => (v.id === row.id ? row : v)));
      warn("未能更新本机记录，请检查储存空间。");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="crDetail receipts">
      <summary>
        {archive
          ? "本项目引用记录 · " + rows.length
          : "查看当时发送的参考"}{" "}
      </summary>
      {issue && <p role="alert">{issue}</p>}
      <p>
        {rows.length
          ? "下面保留发送时的原文。确认成稿符合某条要求后再勾选，核对只记录执行情况，不改变个人喜好。"
          : "这台设备上没有对应的引用快照。"}
      </p>
      {rows.map((row) => (
        <details key={row.id} open={!archive} className="receipt">
          <summary>
            {row.title} · {time(row.at)} · 已核对{" "}
            {row.items.filter((i) => i.checked).length}/{row.items.length}
          </summary>
          {row.items.map((t, i) => (
            <div className="receiptCheck" key={i}>
              <label className="crChoice">
                <input
                  type="checkbox"
                  checked={t.checked}
                  disabled={busy}
                  onChange={() => revise(row, i)}
                />
                <span>
                  {t.line}
                  <small>
                    {[
                      t.inReview === true
                        ? "策划和复核均已发送"
                        : t.inReview === false
                          ? "仅策划时发送"
                          : null,
                      t.origin,
                      t.scope,
                      t.reason,
                      t.source,
                      t.version ? "记录于 " + time(t.version) : "",
                    ]
                      .filter((v, k, a) => v && a.indexOf(v) === k)
                      .join(" · ")}
                  </small>
                </span>
              </label>
              <button
                className="crLink"
                type="button"
                aria-pressed={!!t.missed}
                disabled={busy}
                onClick={() => revise(row, i, true)}
              >
                {t.missed ? "已标记未做到 · 撤回" : "这张没做到"}
              </button>
            </div>
          ))}
          {archive && (
            <button
              type="button"
              className="crLink"
              disabled={busy}
              onClick={() =>
                confirm === row.id ? revise(row, -1) : ask(row.id)
              }
            >
              {confirm === row.id ? "确认删除这份快照" : "删除引用快照"}
            </button>
          )}
        </details>
      ))}
    </details>
  );
}
