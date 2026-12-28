import { uid } from "./scene.mjs";
import { badKey } from "./taste.mjs";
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
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(prefKey) || "{}"),
    };
  } catch {
    return { ...defaults, log: [] };
  }
}
export const setConfig = (p) =>
  localStorage.setItem(prefKey, JSON.stringify({ ...config(), ...p }));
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
  if (+p.count > 0 && p.log.length + n > +p.count)
    throw Error("本机请求次数上限不足，请在模型与费用中调整。");
  if (task && task.calls + n > task.max)
    throw Error("已达本次任务的请求上限。");
  if ((+p.limit > 0 || task?.limit > 0) && !q.known)
    throw Error("已设金额上限，请先在模型与费用中填写所需的预估单价。");
  if (+p.limit > 0 && spent(p.log) + q.cost > +p.limit + 1e-8)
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
  const log = (status) =>
    setConfig({
      log: [
        { ...record, status },
        ...config().log.filter((t) => t.id !== record.id),
      ],
    });
  log("请求中");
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
export function preferences() {
  return (
    memory.notes
      ?.filter((n) => !badKey(n.text))
      .slice(0, 20)
      .map((n) => n.kind + " / " + n.text)
      .join("\n")
      .slice(0, 1800) || ""
  );
}
