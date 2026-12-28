import React, { useEffect, useRef, useState } from "react";
import {
  draftsFor,
  savePlan,
  saveFields,
  loadPlan,
  removePlan,
} from "./private.mjs";
import { contextFor } from "./direction.mjs";
import { memory, config } from "./engine.mjs";
import { shortlist, lineFor } from "./taste.mjs";
import { Modal } from "./components.jsx";

export function useProofs({ doc, content, display, wait, controller, toast }) {
  const [drafts, set] = useState([]),
    [status, mark] = useState(""),
    pending = useRef(null),
    owner = useRef(doc.id);
  owner.current = doc.id;
  const refresh = async () => {
    try {
      const rows = await draftsFor(doc.id);
      if (owner.current === doc.id) set(rows);
    } catch {
      if (owner.current === doc.id) mark("本机草稿不可用");
    }
  };
  useEffect(() => {
    set([]);
    refresh();
  }, [doc.id]);
  function showProof(data) {
    return new Promise((resolve, reject) => {
      const base = data.edited
        ? Promise.resolve(true)
        : savePlan(doc.id, data).then(
            () => true,
            () => false,
          );
      pending.current = { resolve, reject, base, data };
      content(data);
      display("proof");
      wait("等待确认出图指令…");
    });
  }
  function save(data) {
    const cur = pending.current;
    if (!cur) return;
    mark("正在保存草稿…");
    const writing = cur.base
      .then((ok) =>
        ok ? saveFields(doc.id, cur.data, data).then(() => true) : false,
      )
      .catch(() => false);
    cur.writing = writing;
    writing.then((ok) => {
      if (pending.current === cur && writing === cur.writing)
        mark(ok ? "草稿已存本机" : "草稿未保存，请检查内容或本机空间");
    });
  }
  async function remove(token) {
    await removePlan(doc.id, token);
    await refresh();
  }
  async function settle(answer, discard = false) {
    const cur = pending.current;
    if (!cur || cur.settling) return;
    cur.settling = true;
    let stored, write;
    do {
      write = cur.writing;
      stored = await write;
    } while (write !== cur.writing);
    if (!answer && !stored && !discard) {
      cur.settling = false;
      mark("未能暂存。请先复制改稿，或选择丢弃草稿。");
      return;
    }
    if (!answer && discard) {
      try {
        await remove(cur.data.task.id);
      } catch {
        mark("删除失败，请重试");
        cur.settling = false;
        return;
      }
    }
    pending.current = null;
    display("");
    if (answer) cur.resolve(answer);
    else {
      controller.current?.abort();
      cur.reject(Error("已取消出图"));
      if (!discard) refresh();
      toast(discard ? "已丢弃草稿" : "草稿已存本机，可从顶部继续改稿");
    }
  }
  async function resume(row) {
    const value = await loadPlan(doc.id, row);
    // If an earlier image request failed after submission, keep its cost and request count.
    const logged = config().log.filter((c) => c.taskId === value.task.id);
    if (logged.length > value.task.calls) {
      const extra = logged.length - value.task.calls;
      value.task.calls = logged.length;
      value.task.cost = Math.max(
        value.task.cost,
        logged.reduce((n, r) => n + (r.cost || 0), 0),
      );
      value.task.max += extra;
      value.retry = true;
    }
    const active = shortlist(
      memory,
      doc.id,
      contextFor(doc, value.resume.text),
    ).picks;
    const valid = value.choices.picks.filter((t) =>
      active.some((a) => a.id === t.id && lineFor(a) === lineFor(t)),
    );
    // A resumed request must not silently reuse a paused/deleted sample.
    if (
      valid.length !== value.choices.picks.length ||
      value.choices.history?.some(
        (h) => !memory.files.some((f) => "archive-" + f.id === h.id),
      )
    ) {
      value.stale = true;
      value.choices.picks = valid;
      value.choices.history = [];
      const n = value.hasSource ? 1 : 0;
      for (const field of ["imgs", "labels"])
        if (value.resume[field])
          value.resume[field] = value.resume[field].slice(0, n);
    }
    return value;
  }
  return {
    drafts,
    status,
    pending,
    save,
    showProof,
    settle,
    remove,
    resume,
    refresh,
  };
}
export function DraftList({ rows, close, open, remove, online, connect }) {
  const [confirm, ask] = useState(null);
  return (
    <Modal title="本机草稿" close={close} width={600}>
      <p>
        仅保存在当前项目的本机工作区，不随工程导出。
        {online
          ? "继续修改不会重新策划，出图前仍需确认。"
          : "未连接模型，仍然可以继续改稿。"}
      </p>
      {!online && (
        <button className="soft" onClick={connect}>
          连接模型
        </button>
      )}
      {rows.map((d) => (
        <div key={d.id} className="draftRow">
          <div>
            <b>{d.fields.headline || d.name}</b>
            <small>
              {new Date(d.at).toLocaleString("zh-CN")} ·{" "}
              {d.fields.prompt.slice(0, 55)}
            </small>
          </div>
          <button
            className="soft"
            onClick={() => (confirm === d.id ? remove(d.id) : ask(d.id))}
          >
            {confirm === d.id ? "确认删除" : "删除"}
          </button>
          <button className="primary" onClick={() => open(d)}>
            继续改稿
          </button>
        </div>
      ))}
    </Modal>
  );
}
