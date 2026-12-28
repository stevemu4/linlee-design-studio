import { uid } from "./scene.mjs";
import { badKey, shortlist, requireReady, memoryText } from "./taste.mjs";
const prefKey = globalThis.LINLEE_DEMO ? "ls2.example21" : "ls2.engine";
export const defaults = {
  planner: "gpt-6.3-astra",
  painter: "gpt-image-2.6-sunburst",
  report: "gpt-6.3-astra",
  unit: "",
  imageCost: "",
  limit: "",
  count: "",
  taskLimit: "",
  proof: true,
  log: [],
};
export function config() {
  try {
    const raw = JSON.parse(localStorage.getItem(prefKey) || "{}"),
      log = raw.log || [];
    const tasks = raw.tasks || {};
    if (!raw.tasks)
      for (const r of log)
        if (r.taskId) tasks[r.taskId] = addUsage(tasks[r.taskId], r.cost);
    return {
      ...defaults,
      ...raw,
      log: log.slice(0, 300),
      tasks,
      totals: raw.totals || { calls: log.length, cost: spent(log) },
    };
  } catch {
    return {
      ...defaults,
      log: [],
      tasks: {},
      totals: { calls: 0, cost: 0 },
      storageError: true,
    };
  }
}
const addUsage = (prev, cost) => ({
  calls: (prev?.calls || 0) + 1,
  cost: Math.round(((prev?.cost || 0) + (+cost || 0)) * 1e6) / 1e6,
});
export const taskUsage = (id) => config().tasks[id] || { calls: 0, cost: 0 };
export const setConfig = (p) => {
  const before = config();
  if (before.storageError) throw Error("无法读取本机预算，请检查本机储存。");
  const next = { ...before, ...p };
  if (p.log?.length === 0 && !p.totals) next.totals = { calls: 0, cost: 0 };
  localStorage.setItem(prefKey, JSON.stringify(next));
};
export const spent = (list) => list.reduce((v, r) => v + (+r.cost || 0), 0);
const amount = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num < 0) throw Error("请填写有效的预算金额。");
  return num;
};
export function newTask(mode, limit = config().taskLimit, repeat = false) {
  return {
    id: uid(),
    mode,
    limit: amount(limit),
    cost: 0,
    calls: 0,
    max: mode === "director" ? (repeat ? 5 : 3) : mode === "auto" ? 2 : 1,
  };
}
export function estimate(text, images, prefs = config()) {
  const u = amount(prefs.unit),
    v = amount(prefs.imageCost);
  const known = (!text || u > 0) && (!images || v > 0);
  const cost = Math.round((text * u + images * v) * 1e6) / 1e6;
  return {
    known,
    cost,
    label: known ? "预估 ¥" + cost.toFixed(2) : "单价未填",
  };
}
export function checkBudget(task, text, images, p = config()) {
  const n = text + images,
    q = estimate(text, images, p);
  if (p.storageError) throw Error("无法核对本机预算，未发送。");
  if (+p.count > 0 && (p.totals?.calls ?? p.log.length) + n > +p.count)
    throw Error("本机请求次数上限不足，请在模型与费用中调整。");
  if (task && task.calls + n > task.max)
    throw Error("已达本次任务的请求上限。");
  if ((+p.limit > 0 || task?.limit > 0) && !q.known)
    throw Error("已设金额上限，请先在模型与费用中填写所需的预估单价。");
  if (
    +p.limit > 0 &&
    (p.totals?.cost ?? spent(p.log)) + q.cost > +p.limit + 1e-8
  )
    throw Error("超过本机预估预算，请检查模型与费用。");
  if (task?.limit > 0 && task.cost + q.cost > task.limit + 1e-8)
    throw Error("超过单次任务预算，请调整上限或关闭自动精修。");
  return q;
}
export async function callModel(op, args, bridge, task) {
  const prefs = config(),
    draw = op === "image";
  const model = draw
    ? prefs.painter
    : op === "consult" || op === "critique"
      ? prefs.report
      : prefs.planner;
  if (badKey(args.text) || badKey(args.prompt))
    throw Error("提交内容中含疑似密钥，请移除后再试。");
  const { cost, known } = checkBudget(task, +!draw, +draw, prefs);
  const record = {
    id: uid(),
    time: Date.now(),
    model,
    op,
    cost,
    known,
    ...(task ? { taskId: task.id, mode: task.mode } : {}),
  };
  // Reserve before crossing the native bridge. Updating status cannot charge twice.
  const log = (status) => {
    const current = config();
    if (current.log.some((r) => r.id === record.id))
      setConfig({
        log: current.log.map((r) =>
          r.id === record.id ? { ...r, status } : r,
        ),
      });
  };
  setConfig({
    totals: addUsage(prefs.totals, cost),
    ...(task
      ? {
          tasks: {
            ...prefs.tasks,
            [task.id]: addUsage(prefs.tasks[task.id], cost),
          },
        }
      : {}),
    log: [{ ...record, status: "请求中" }, ...prefs.log].slice(0, 300),
  });
  if (task) {
    task.calls++;
    task.cost += cost;
  }
  try {
    const res = await bridge.postMessage({ ...args, op, model });
    log("完成");
    return res;
  } catch (e) {
    log("未完成");
    throw e;
  }
}
export let memory = { notes: [], files: [], tastes: [] };
export function linkMemory(m) {
  memory = { notes: [], files: [], tastes: [], ...m };
}
export function preferences(id, context = "", options = {}) {
  return memoryText(requireReady(shortlist(memory, id, context, options)));
}
