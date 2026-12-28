import { project, arrange } from "./scene.mjs";
import { brief, launch, formats, directions, concept } from "./workflow.mjs";
export function showcase() {
  const d = project(false, "粉芭乐 · 上市全案示例");
  const info = {
    ...brief(d),
    product: "粉芭乐柠檬茶",
    asset: "guava",
    point: "粉芭乐，碰上清新柠檬",
    social: "春天有点粉，和你碰个杯",
    goal: "春日上新，突出粉芭乐和清爽的柠檬。",
    training: "试读品名与上新话术，核对当日活动。",
    process: "上新前核对品名、活动规则和物料版本。",
  };
  const choices = directions(info);
  const first = choices.map((t, i) => concept(info, choices, [i, i, i]));
  const master = concept(info, choices, [0, 3, 4]);
  const batch = launch(master, info, formats);
  const boards = [...arrange([...first, master]), ...arrange(batch, 0, 3340)];
  return {
    ...d,
    boards,
    lab: { brief: info, index: 0, mix: [0, 3, 4], tracking: true },
    messages: [
      {
        example: true,
        text: "这是演示项目。左上为五套创意与融合主视觉，下方是八个渠道的 36 张应用。价格、上市日期和实际优惠请按核准资料填写。",
        refs: first.map((b) => b.id),
      },
    ],
  };
}
