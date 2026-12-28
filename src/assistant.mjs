import { memory, checkBudget, config } from "./engine.mjs";
import { shortlist, memoryText, requireReady } from "./taste.mjs";
import {
  direct,
  projectContext,
  contextFor,
  renderTask,
  useText,
  recent,
} from "./direction.mjs";
import {
  readBrief,
  uid,
  sizes,
  creative,
  extend,
  makeBoard,
  photo,
  recipes,
  title,
} from "./scene.mjs";
import {
  decode,
  raster,
  makeCanvas,
  patchOnly,
  png,
  strokeMask,
} from "./render.mjs";
import { native, sizeFor, preview } from "./io.mjs";
export const modeNames = {
  local: "本地排版",
  auto: "智能创作",
  director: "创意总监",
  chat: "自由对话",
  draw: "快速生图",
  ink: "局部重绘",
};
export const colorOf = (s) => (/^#[a-fA-F0-9]{6}$/.test(s) ? s : undefined);
export function actionFor(text, board, layer, reference) {
  const words = [
    "海报|主视觉",
    "小红书|方图|社交",
    "横幅|小程序|banner",
    "小红书竖",
    "竖屏",
    "横屏",
    "公众号",
    "商品图",
    "杯套",
  ];
  const formats = sizes.filter(
    (s, i) =>
      new RegExp(words[i], "i").test(text) &&
      !(i === 1 && /小红书竖/.test(text)),
  );
  const pack = formats.length >= 2 || /整套|一组|一套|套装|全套/.test(text);
  const ask = readBrief(text);
  const fields = Object.entries({
    黑: "#1a211b",
    白: "#ffffff",
    深绿: "#154726",
    绿: "#009b3a",
    粉: "#ffb8d7",
    黄: "#ffe448",
    蓝: "#a2d8ff",
    红: "#b62141",
    奶油: "#fff4d8",
  });
  const color =
    text.match(/#[0-9a-f]{6}/i)?.[0] ||
    fields.find(([k]) => text.includes(k))?.[1];
  const edit = text.match(
    /(副标题|主标题|标题|文字|文案)(?:文字)?[改换设成作写变为到：:「“\s]+(.+)/,
  );
  if (board && !reference) {
    if (/延展|适配|改成横|做成横|改成竖|出个横|加一张/.test(text)) {
      const arr = formats.length
        ? formats
        : [/竖/.test(text) ? sizes[4] : sizes[5]];
      return {
        newBoards: arr.map((s) => extend(board, s, "smart")),
        reply:
          "从「" +
          board.name +
          "」延展了 " +
          arr.length +
          " 张画板，原稿已保留。",
      };
    }
    if (
      (edit ||
        /标题|文字|底色|背景色|字色|字体|放大|缩小|饱和|亮度/.test(text)) &&
      !pack
    ) {
      let target = /副标题/.test(text)
        ? board.layers.find((l) => l.role === "sub")
        : /标题/.test(text)
          ? board.layers.find((l) => l.role === "title")
          : layer || board.layers.find((l) => l.role === "title");
      if (/底色|背景色/.test(text) && color)
        return {
          board: {
            ...board,
            bg: color,
            layers: board.layers.map((l) =>
              l.role === "base" && !l.locked ? { ...l, alpha: 0.79 } : l,
            ),
          },
          reply: "已设置画板底色。",
        };
      let delta = {};
      if (edit && (!color || edit[2].length > 5))
        delta.text = edit[2].replace(/[」”"。]+$/, "");
      if (color && !delta.text) delta.color = color;
      if (!target && delta.text)
        return {
          board: {
            ...board,
            layers: [
              ...board.layers,
              title(delta.text, 0.5, 0.18, 0.88, 0.13, "heavy", "#135736"),
            ],
          },
          reply: "已添加独立标题图层。",
        };
      if (target?.locked) return { reply: "该图层已锁定。" };
      if (target) {
        if (/放大|缩小/.test(text)) {
          let k = /放大/.test(text) ? 1.15 : 0.85;
          delta.h = Math.min(3, target.h * k);
          delta.w = Math.min(3, target.w * k);
        }
        if (/宋体|黑体|手写/.test(text))
          delta.font = /宋体/.test(text)
            ? "song"
            : /黑体/.test(text)
              ? "heavy"
              : "pen";
        if (Object.keys(delta).length)
          return {
            board: {
              ...board,
              layers: board.layers.map((l) =>
                l === target ? { ...l, ...delta } : l,
              ),
            },
            reply: "已调整「" + target.name + "」。",
          };
      }
    }
  }
  if (
    reference ||
    formats.length ||
    pack ||
    /新品|上新|做|上市|制作|柠檬茶|生成.*物料/.test(text)
  ) {
    const arr =
      formats.length && (!pack || formats.length > 1)
        ? formats
        : sizes.slice(0, 3);
    const opts = {
      ...ask,
      asset: reference?.id || ask.asset,
      scene: !!reference && !reference.cutout,
    };
    return {
      newBoards: arr.map((s) => creative(s, opts)),
      reply:
        "已按「" +
        ask.product +
        "」排版。" +
        (ask.asset === "duck" && !reference
          ? "这款产品还没有实拍图，先用林里鸭占位，可在图层中替换。"
          : "使用现有素材，可以继续修改文字和配色。"),
    };
  }
  return {
    reply:
      "本地排版支持「做一套粉芭乐柠檬茶上新」「标题改为春天见」「延展门店横屏」。自由对话或生成新图需要连接模型。",
  };
}
export async function paintInput(board, assets, mask) {
  const art = await raster(board, assets, { max: 4096, artOnly: true });
  let maskCanvas;
  if (mask) {
    maskCanvas = makeCanvas(art.width, art.height);
    strokeMask(maskCanvas, mask.paths);
    const alpha = maskCanvas
      .getContext("2d")
      .getImageData(0, 0, art.width, art.height).data;
    if (!alpha.some((n, i) => i % 4 === 3 && n < 255))
      throw Error("请先在画板上涂出需要重绘的区域。");
  }
  return { art, maskCanvas };
}
export async function editedBoard(board, source, maskCanvas) {
  const image = await decode(source);
  if (
    maskCanvas &&
    Math.abs(image.width / image.height / (board.w / board.h) - 1) > 0.035
  )
    throw Error("改图和原稿比例不一致，请导入与原稿比例相同的完整画面。");
  const src = maskCanvas ? await patchOnly(source, maskCanvas) : source;
  const img = await decode(src);
  const item = {
    id: uid(),
    name: maskCanvas ? "局部重绘" : "新主图",
    src,
    w: img.width,
    h: img.height,
  };
  const layer = photo(item.id, {
    name: item.name,
    role: maskCanvas ? "patch" : "base",
    fit: "stretch",
  });
  const layers = board.layers.map((a) =>
    maskCanvas || a.locked || a.kind === "text" || a.kind === "logo"
      ? a
      : { ...a, hidden: true },
  );
  const at = maskCanvas
    ? layers.findLastIndex((a) => a.kind === "photo" && !a.locked) + 1
    : 0;
  layers.splice(at, 0, layer);
  if (maskCanvas) {
    const before = maskCanvas
        .getContext("2d")
        .getImageData(0, 0, img.width, img.height).data,
      c = makeCanvas(img.width, img.height),
      g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const after = g.getImageData(0, 0, img.width, img.height).data;
    for (let i = 3; i < before.length; i += 4)
      if (before[i] === 255 && after[i] !== 0)
        throw Error("选区外有像素变化，已中止应用。");
  }
  return {
    item,
    board: { ...board, layers },
    reply: maskCanvas
      ? "选区内的修改已放入「局部重绘」图层，已校验选区外补丁透明，原图和文字仍可编辑。"
      : "新主图已放到文字下方，原版图层已隐藏。",
  };
}
export async function design({
  doc,
  board,
  layer,
  reference,
  mask,
  mode,
  text,
  quality,
  ratio,
  progress,
  signal,
  task,
  choices,
  restored,
  recordUse,
  proof,
}) {
  const check = () => {
    if (signal.aborted) throw Error("已取消");
  };
  if (!mask && mode === "local")
    return actionFor(text, board, layer, reference);
  if (mode === "director" && !mask) {
    return direct({
      doc,
      board,
      reference,
      text,
      quality,
      ratio,
      progress,
      signal,
      task,
      choices,
      restored,
      recordUse,
      proof,
    });
  }
  const picked = restored
    ? restored.choices.picks
    : mode === "auto" || mode === "chat"
      ? requireReady(
          shortlist(memory, doc.id, contextFor(doc, text), doc.lab?.brief),
        )
      : [];
  let step = restored?.plan ?? { action: "draw", prompt: text, reply: "" };
  if (!restored && !mask && (mode === "auto" || mode === "chat")) {
    progress("正在分析需求与画面…");
    let context = reference
      ? await preview(reference.src)
      : board
        ? (await raster(board, doc.assets, { max: 768 })).toDataURL(
            "image/jpeg",
            0.84,
          )
        : undefined;
    const info = {
      当前模式: modeNames[mode],
      品牌记忆: memoryText(picked),
      项目资料: projectContext(doc),
      目标尺寸: ratio,
      画板: board ? [board.name, board.w, board.h] : null,
      当前图层: layer?.name,
      文字: board?.layers
        .filter((a) => a.kind === "text")
        .map((a) => a.text.slice(0, 190))
        .slice(0, 10),
      近期对话: recent(doc),
      用户最新要求: text,
    };
    check();
    step = await native(
      "plan",
      {
        text: JSON.stringify(info),
        reference: context,
        smart: mode === "auto",
      },
      task,
    );
    check();
    await recordUse?.(picked, step.headline || text.slice(0, 32));
    if (mode === "chat" || step.action === "chat") return { reply: step.reply };
  }
  if (mask) step = { action: "patch", prompt: text };
  const requested = sizes.filter((s) => step.formats?.includes(s.key));
  if (step.action === "extend") {
    if (!board) throw Error("请先选中要延展的画板。");
    const picked = requested.length
      ? requested
      : [sizes[1], sizes[2], sizes[4]];
    return {
      newBoards: picked.map((s) => extend(board, s, "smart")),
      reply: step.reply + " 已生成延展画板。",
    };
  }
  if (step.action === "edit" && board) {
    let found = false;
    const layers = board.layers.map((l) => {
      if (l.kind !== "text" || l.locked) return l;
      const replace =
        layer?.kind === "text" ? layer.id === l.id : l.role === "title";
      if (replace) found = true;
      const t =
        l.role === "sub" && step.sub
          ? step.sub
          : replace && step.headline
            ? step.headline
            : l.text;
      return { ...l, text: t, color: colorOf(step.ink) || l.color };
    });
    if (!found && step.headline)
      layers.push(
        title(
          step.headline,
          0.5,
          0.16,
          0.9,
          0.13,
          "heavy",
          colorOf(step.ink) || "#26532b",
        ),
      );
    return {
      board: { ...board, layers, bg: colorOf(step.bg) || board.bg },
      reply: step.reply + " 已更新画板。",
    };
  }
  const params = {
    prompt: step.prompt || text,
    size: ratio,
    quality,
  };
  const edit = step.action === "patch" || step.action === "redraw";
  let maskCanvas;
  if (restored) {
    params.image = restored.preview;
    params.size = restored.ratio;
    if (edit && (!board || JSON.stringify(board) !== restored.resume.original))
      throw Error("原画板已更改，无法覆盖。请重新选择画板再创作。");
  } else if (edit) {
    if (!board) throw Error("请选中要修改的画板。");
    const inputs = await paintInput(board, doc.assets, mask);
    const art = inputs.art;
    params.image = png(art);
    params.size = sizeFor(board);
    if (mask) {
      maskCanvas = inputs.maskCanvas;
      params.mask = png(maskCanvas);
      params.prompt =
        "只改透明蒙版区域，保持原构图、光照、色彩和其他物体位置，返回完整相同构图。" +
        text;
    }
  } else if (reference) params.image = await preview(reference.src, 1600);
  if (step.action === "pack") params.size = "960x1280";
  progress(edit ? "正在重绘图像…" : "正在生成视觉素材…");
  check();
  if (
    !mask &&
    (mode === "auto" || mode === "draw") &&
    proof &&
    (restored || (mode === "auto" ? config().proof : config().quickProof))
  ) {
    const checked = await proof(
      restored ?? {
        resume: {
          text,
          boardId: board?.id,
          original: edit ? JSON.stringify(board) : undefined,
        },
        mode,
        plan: step,
        prompt: params.prompt,
        task,
        quality,
        ratio: params.size,
        choices: { picks: picked },
        preview: params.image,
        hasSource: !!params.image,
      },
    );
    check();
    params.prompt = checked.prompt;
  }
  params.prompt = useText(params.prompt);
  checkBudget(task, 0, 1);
  const result = await native("image", params, task);
  const record = renderTask(
    mode,
    params.prompt,
    quality,
    params.size,
    task?.calls || 1,
    { memoryCount: picked.length },
  );
  check();
  if (edit)
    return { ...(await editedBoard(board, result.src, maskCanvas)), record };
  const src = result.src;
  const img = await decode(src);
  const item = {
    id: uid(),
    name: mask ? "局部重绘" : (step.headline || text).slice(0, 16),
    src,
    w: img.width,
    h: img.height,
  };
  if (step.action === "pack") {
    const opts = {
      asset: item.id,
      product: step.headline || "鲜柠上新",
      sub: step.sub || "当季尝鲜",
      palette: step.palette,
      scene: true,
      ink: colorOf(step.ink),
      bg: colorOf(step.bg),
    };
    const arr = requested.length ? requested : sizes.slice(0, 3);
    return {
      item,
      record,
      newBoards: arr.map((s) => creative(s, opts)),
      reply: step.reply + " 已完成图片生成和分层排版。",
    };
  }
  return {
    item,
    record,
    newBoards: [
      makeBoard({ name: item.name, w: item.w, h: item.h, key: "image" }, [
        photo(item.id, { name: "AI 生图" }),
      ]),
    ],
    reply: step.reply || "图片已添加到画布，可以继续改图或延展尺寸。",
  };
}
