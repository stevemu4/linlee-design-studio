// Endpoints describe a single visual choice. Unobserved axes have no score.
export const axes = {
  minimalism: [
    "留白",
    "满屏",
    "留白",
    /满屏|满版|丰富道具|密集构图/,
    /留白|极简|空旷/,
  ],
  focus: [
    "景别",
    "环境全景",
    "杯身特写",
    /环境全景|远景|场景全景/,
    /特写|杯身突出|微距/,
  ],
  light: [
    "光线",
    "硬闪",
    "柔光",
    /硬闪|硬光|闪光灯/,
    /柔光|自然侧光|自然光|柔和光/,
  ],
  chroma: [
    "色彩",
    "低饱和",
    "高饱和",
    /低饱和|克制的配色|淡雅/,
    /高饱和|过度饱和|撞色|浓烈色/,
  ],
  warmth: ["色温", "冷调", "暖调", /冷调|冷色|冷光/, /暖调|暖色|暖光/],
  realism: [
    "质感",
    "插画",
    "实拍",
    /插画|卡通|手绘/,
    /实拍|写实|真实果肉|纪实/,
  ],
  type: ["标题", "小字", "大字", /小字|小标题|细字/, /大字|巨型标题|粗字/],
  energy: ["动势", "静物", "动态", /静物|静谧|静态/, /飞溅|跃动|动感|动态/],
};
export const pairChange = (chosen, other) =>
  Math.sign(chosen - other) *
  Math.round(Math.min(100, Math.abs(chosen - other)) / 8);
function opposite(t) {
  return (
    ["避免", "禁忌", "否决"].includes(t.kind) ||
    /^(不要|拒绝|禁止|不使用|禁用|请勿|不可|不允许|不能|避免|别用|不喜欢|不得)/.test(
      t.text.trim(),
    )
  );
}
function signal(t, k) {
  if (t.axis && t.delta) return t.axis === k ? t.delta : 0;
  const [, , , low, high] = axes[k];
  const sign = Number(high.test(t.text)) - Number(low.test(t.text));
  return sign * (opposite(t) ? -5 : 5);
}
export function profileFor(picks) {
  const amounts = {};
  for (const t of picks) {
    if (t.paused || !["喜欢", "避免"].includes(t.kind)) continue;
    for (const k of Object.keys(axes)) {
      const d = signal(t, k);
      if (d) amounts[k] = (amounts[k] || 0) + d * Math.min(t.votes || 1, 6);
    }
  }
  return Object.fromEntries(
    Object.entries(amounts).map(([k, n]) => [
      k,
      50 + Math.round(45 * Math.tanh(n / 45)),
    ]),
  );
}
export function profileText(picks) {
  return Object.entries(profileFor(picks))
    .filter(([, v]) => v !== 50)
    .map(([k, v]) => axes[k][v > 50 ? 2 : 1])
    .join("、");
}
export function checkExecution(item, status) {
  return { ...item, checked: status === "pass", missed: status === "miss" };
}
function subject(t) {
  return t.text
    .toLowerCase()
    .replace(/[\s，。！、；,.!;]+/g, "")
    .replace(
      /^(?:我|林里|品牌|个人|本次|强制|禁止|不得|不要|不能|不可|不允许|必须|要求|务必|不使用|禁用|不喜欢|喜欢|偏好|避免|请勿|严禁|使用|采用|添加|保留|加入|保持|请|用)+/,
      "",
    );
}
export function contradicts(a, b) {
  const s = subject(a),
    t = subject(b);
  if (s && t && opposite(a) !== opposite(b)) {
    if (s === t) return true;
    const ban = opposite(a) ? s : t,
      requested = opposite(a) ? t : s;
    if (ban.length >= 4 && requested.includes(ban)) return true;
  }
  return Object.keys(axes).some((k) => signal(a, k) * signal(b, k) < 0);
}
