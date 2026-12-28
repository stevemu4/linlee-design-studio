import {
  request,
  getProject,
  delProject,
  localGroup,
  removeLocal,
} from "./io.mjs";
import { snapshot, reviewSnapshot, badKey } from "./taste.mjs";
import { uid } from "./scene.mjs";

const prefix = (type, project) => "__studio22/" + type + "/" + project + "/";
const put = (key, value) => request("readwrite", key, value);
export const draftsFor = (id) => localGroup(prefix("draft", id));
export const logFor = (id) => localGroup(prefix("reference", id));
const referenceKey = (id, token) => prefix("reference", id) + token;
export const readLog = (id, token) => getProject(referenceKey(id, token));
export const updateLog = (id, row) => put(referenceKey(id, row.id), row);
export const deleteLog = (id, token) => delProject(referenceKey(id, token));
export async function confirmReview(project, token, picks) {
  const row = await readLog(project, token);
  if (!row) return;
  await updateLog(project, { ...row, items: reviewSnapshot(row.items, picks) });
}
export async function rememberUse(project, title, picks, token = uid()) {
  if (!picks.length) return;
  const row = { id: token, at: Date.now(), title, items: snapshot(picks) };
  await updateLog(project, row);
  return token;
}

// Large planning inputs are written once. Editing only replaces the small fields below.
const draftKey = (id, token) => prefix("draft", id) + token;
const baseKey = (id, token) => prefix("base", id) + token;
export async function savePlan(project, value) {
  const base = {
    ...value,
    plannedCount: value.choices.picks.length,
    choices: {
      ...value.choices,
      picks: value.choices.picks.map(({ thumb, ...item }) => item),
      history: value.choices.history?.map(({ thumb, ...item }) => item),
      librarySource: undefined,
      composition: undefined,
      direction: undefined,
    },
  };
  // The exact approved source, when present, is in resume.source. Never serialize the whole project.
  if (badKey(value.prompt) || badKey(value.resume.text))
    throw Error("检测到疑似密钥");
  await put(baseKey(project, value.task.id), base);
}
export function saveFields(project, value, fields) {
  if (Object.values(fields).some(badKey))
    return Promise.reject(Error("请先移除疑似密钥"));
  return put(draftKey(project, value.task.id), {
    id: value.task.id,
    mode: value.mode,
    at: Date.now(),
    name: value.plan.concept || value.resume.text.slice(0, 40),
    fields,
  });
}
export async function loadPlan(project, row) {
  const value = await getProject(baseKey(project, row.id));
  if (!value || value.task.id !== row.id) throw Error("此草稿的策划内容不可用");
  return { ...value, edited: row.fields };
}
export function removePlan(project, token) {
  return removeLocal([draftKey(project, token), baseKey(project, token)]);
}
