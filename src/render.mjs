import { clamp } from "./scene.mjs";
export const face = {
  heavy:
    '900 1px "Alibaba PuHuiTi 3.0","HarmonyOS Sans SC","PingFang SC",sans-serif',
  soft: '500 1px "PingFang SC",sans-serif',
  brush:
    '1px "Alimama DongFangDaKai","Alimama DongFangDaKai Regular","STKaiti","Kaiti SC",serif',
  song: 'bold 1px "Songti SC","STSong",serif',
  pen: '1px "Dymon-ShouXieTi","HanyiSentyRubber","Kaiti SC","STKaiti",serif',
  script: 'bold 1px "Snell Roundhand","Brush Script MT",cursive',
  serif: "italic bold 1px Georgia,serif",
  slant: 'italic 900 1px "PingFang SC",sans-serif',
};
const cache = new Map(),
  loaded = new Map();
export const makeCanvas = (w, h) => {
  const a = document.createElement("canvas");
  a.width = Math.max(1, Math.round(w));
  a.height = Math.max(1, Math.round(h));
  return a;
};
export async function decode(src) {
  if (!src) throw new Error("缺少图片素材");
  if (!cache.has(src)) {
    const img = new Image();
    img.src = src;
    cache.set(
      src,
      img
        .decode()
        .then(() => {
          loaded.set(src, img);
          return img;
        })
        .catch(() => {
          throw Error("无法读取图片，请换一张 PNG、JPG 或 WebP。");
        }),
    );
    if (cache.size > 86) {
      const key = cache.keys().next().value;
      cache.delete(key);
      loaded.delete(key);
    }
  }
  return cache.get(src);
}
export const srcFor = (id, assets) => window.ART[id] || assets[id]?.src;
export async function prepare(b, assets) {
  const map = {};
  await Promise.all(
    b.layers.map(async (l) => {
      if (l.asset || l.kind === "logo") {
        const a = l.asset || "logo";
        map[a] = await decode(srcFor(a, assets));
      }
    }),
  );
  return map;
}
export function geometry(b, l) {
  const w = l.w * b.w,
    h = l.kind === "logo" ? (w * 62) / 438 : l.h * b.h;
  return { x: l.x * b.w, y: l.y * b.h, w, h };
}
export function hit(b, px, py) {
  for (const l of [...b.layers].reverse()) {
    if (l.hidden || l.locked || ["fade", "wash"].includes(l.kind)) continue;
    const { x, y, w, h } = geometry(b, l),
      u = px - x,
      v = py - y,
      r = (-l.rotation * Math.PI) / 180;
    const X = u * Math.cos(r) - v * Math.sin(r),
      Y = u * Math.sin(r) + v * Math.cos(r);
    if (Math.abs(X) <= w / 2 && Math.abs(Y) <= h / 2) return l;
  }
}
function drawPhoto(ctx, l, img, w, h) {
  if (!img) return;
  const ratio = Math.max(w / img.width, h / img.height);
  const scale =
    (l.fit === "cover" ? ratio : Math.min(w / img.width, h / img.height)) *
    (l.zoom || 1);
  const width = l.fit === "stretch" ? w : img.width * scale,
    height = l.fit === "stretch" ? h : img.height * scale;
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  if (l.fit === "ambient") {
    const dw = img.width * ratio * 1.35,
      dh = img.height * ratio * 1.35;
    ctx.save();
    ctx.filter = "blur(32px)";
    ctx.globalAlpha *= 0.57;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }
  ctx.filter =
    (l.bright || 100) === 100 && (l.sat ?? 100) === 100
      ? "none"
      : "brightness(" +
        (l.bright || 100) +
        "%) saturate(" +
        (l.sat ?? 100) +
        "%)";
  ctx.drawImage(
    img,
    -width / 2 + ((l.offsetX || 0) * (width - w)) / 2,
    -height / 2 + ((l.offsetY || 0) * (height - h)) / 2,
    width,
    height,
  );
}
function drawText(ctx, l, w, h) {
  const lines = (l.text || "").split("\n"),
    limit = h / lines.length;
  const font = face[l.font] || face.soft;
  let size = limit * 0.96;
  ctx.letterSpacing = (l.spacing || 0) + "px";
  ctx.font = font.replace("1px", size + "px");
  const m = Math.max(...lines.map((a) => ctx.measureText(a).width), 1);
  if (m > w) size *= w / m;
  ctx.font = font.replace("1px", size + "px");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = l.color;
  ctx.lineJoin = "round";
  lines.forEach((s, i) => {
    let yy =
      (i - (lines.length - 1) / 2) * limit +
      (l.font === "script" ? 0 : 0.024) * size;
    if (l.stroke) {
      ctx.lineWidth = l.stroke;
      ctx.strokeText(s, 0, yy, w);
    }
    ctx.fillText(s, 0, yy, w);
  });
}
function drawLogo(ctx, img, w, h, col) {
  if (!img) return;
  let tile = makeCanvas(img.width, img.height),
    g = tile.getContext("2d");
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = col;
  g.fillRect(0, 0, img.width, img.height);
  ctx.drawImage(tile, -w / 2, -h / 2, w, h);
}
// A new mask layer must not rasterize the entire canvas again. Repainting
// untouched vector type can change antialiasing by a channel value in Chrome.
export function updatePreview(canvas, b, map, previous) {
  const prior = previous?.b;
  const compatible =
    prior &&
    prior.id === b.id &&
    prior.w === b.w &&
    prior.h === b.h &&
    prior.bg === b.bg &&
    prior.transparent === b.transparent &&
    previous.w === canvas.width &&
    previous.h === canvas.height &&
    Object.keys(previous.map).every((k) => previous.map[k] === map[k]);
  if (compatible && prior.layers === b.layers) return previous;
  const next = { b, map, w: canvas.width, h: canvas.height };
  const patch =
    compatible &&
    b.layers.length === prior.layers.length + 1 &&
    b.layers.find((l) => l.role === "patch" && !prior.layers.includes(l));
  if (
    !patch ||
    !b.layers
      .filter((l) => l !== patch)
      .every((l, i) => prior.layers[i] === l) ||
    patch.x !== 0.5 ||
    patch.y !== 0.5 ||
    patch.w !== 1 ||
    patch.h !== 1 ||
    patch.rotation ||
    patch.fit !== "stretch" ||
    patch.zoom ||
    patch.offsetX ||
    patch.offsetY
  ) {
    draw(canvas, b, map);
    return next;
  }
  const { width: w, height: h } = canvas;
  const tile = makeCanvas(w, h),
    g = tile.getContext("2d");
  g.drawImage(map[patch.asset], 0, 0, w, h);
  const alpha = g.getImageData(0, 0, w, h).data;
  // Clip in native pixels. Drawing the whole layer stack under the clip keeps
  // overlaid type and locked products on top, including at the mask boundary.
  const path = new Path2D();
  for (let y = 0; y < h; y++) {
    let start = -1;
    for (let x = 0; x <= w; x++) {
      if (x < w && alpha[(y * w + x) * 4 + 3]) {
        if (start < 0) start = x;
      } else if (start >= 0) {
        path.rect(start, y, x - start, 1);
        start = -1;
      }
    }
  }
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.resetTransform();
  ctx.clip(path);
  try {
    draw(canvas, b, map);
  } finally {
    ctx.restore();
  }
  return next;
}
export function draw(canvas, b, map, opts = {}) {
  const ctx = canvas.getContext("2d"),
    scale = canvas.width / b.w;
  ctx.setTransform(scale, 0, 0, canvas.height / b.h, 0, 0);
  ctx.clearRect(0, 0, b.w, b.h);
  ctx.fillStyle = b.bg;
  if (!b.transparent) ctx.fillRect(0, 0, b.w, b.h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const l of b.layers) {
    if (
      l.hidden ||
      (opts.artOnly && (l.locked || ["text", "logo"].includes(l.kind)))
    )
      continue;
    const { w, h, x, y } = geometry(b, l);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((l.rotation * Math.PI) / 180);
    ctx.globalAlpha = l.alpha ?? 1;
    ctx.fillStyle = l.color || "#fff";
    switch (l.kind) {
      case "photo":
        drawPhoto(ctx, l, map[l.asset], w, h);
        break;
      case "logo":
        drawLogo(ctx, map.logo, w, h, l.color);
        break;
      case "text":
        drawText(ctx, l, w, h);
        break;
      case "wash":
      case "disc":
      case "arrow": {
        ctx.scale(w / 2, h / 2);
        if (l.kind === "wash") {
          let gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          gr.addColorStop(0, l.color);
          gr.addColorStop(1, l.color + "00");
          ctx.fillStyle = gr;
        }
        if (l.kind === "arrow") ctx.fillStyle = l.fill;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, 2 * Math.PI);
        ctx.fill();
        if (l.kind === "arrow") {
          ctx.lineWidth = 0.065;
          ctx.strokeStyle = l.color;
          ctx.beginPath();
          ctx.moveTo(-0.43, 0);
          ctx.lineTo(0.43, 0);
          ctx.moveTo(0.12, -0.32);
          ctx.lineTo(0.43, 0);
          ctx.lineTo(0.12, 0.32);
          ctx.stroke();
        }
        break;
      }
      case "fade": {
        const g = l.vertical
          ? ctx.createLinearGradient(0, -h / 2, 0, h / 2)
          : ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        g.addColorStop(0, l.color);
        g.addColorStop(0.38, l.color);
        g.addColorStop(1, l.color + "00");
        ctx.fillStyle = g;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        break;
      }
      case "rays": {
        ctx.scale(w, h);
        ctx.lineWidth = 0.087;
        ctx.lineCap = "round";
        ctx.strokeStyle = l.color;
        ctx.beginPath();
        ctx.moveTo(-0.4, 0.15);
        ctx.quadraticCurveTo(-0.46, 0, -0.31, -0.42);
        ctx.moveTo(-0.14, 0.2);
        ctx.quadraticCurveTo(0.04, -0.09, 0.23, -0.16);
        ctx.moveTo(0.04, 0.44);
        ctx.lineTo(0.46, 0.29);
        ctx.stroke();
        break;
      }
      case "star": {
        ctx.scale(w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(0, -1);
        for (let n = 0; n < 4; n++) {
          ctx.quadraticCurveTo(0.09, -0.09, 1, 0);
          ctx.rotate(Math.PI / 2);
        }
        ctx.fill();
        break;
      }
      default:
        ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }
}
export async function raster(
  b,
  assets,
  { max = 5000, scale = 1, artOnly = false } = {},
) {
  const k = Math.min(scale, max / Math.max(b.w, b.h));
  const c = makeCanvas(b.w * k, b.h * k);
  draw(c, b, await prepare(b, assets), { artOnly });
  return c;
}
export const png = (c) => c.toDataURL("image/png");
export async function normalize(src, limit = 4096) {
  const img = await decode(src);
  if (Math.max(img.width, img.height) <= limit)
    return { src, w: img.width, h: img.height };
  const k = Math.min(1, limit / Math.max(img.width, img.height)),
    c = makeCanvas(img.width * k, img.height * k);
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, c.width, c.height);
  return { src: c.toDataURL("image/png"), w: c.width, h: c.height };
}
export function strokeMask(canvas, strokes, preview = false) {
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!preview) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = preview ? "#21f891" : "#fff";
  for (let s of strokes) {
    g.globalCompositeOperation =
      !!preview !== !!s.erase ? "source-over" : "destination-out";
    g.lineWidth = s.size * canvas.width;
    g.beginPath();
    let [x, y] = s.points[0];
    g.moveTo(x * canvas.width, y * canvas.height);
    g.lineTo(x * canvas.width + 0.02, y * canvas.height + 0.02);
    for (let [x, y] of s.points) g.lineTo(x * canvas.width, y * canvas.height);
    g.stroke();
  }
  g.globalCompositeOperation = "source-over";
}
export async function patchOnly(img, mask) {
  const bitmap = await decode(img);
  const a = makeCanvas(mask.width, mask.height),
    ctx = a.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, a.width, a.height);
  const alpha = mask
    .getContext("2d")
    .getImageData(0, 0, a.width, a.height).data;
  const patch = ctx.getImageData(0, 0, a.width, a.height);
  for (let i = 3; i < patch.data.length; i += 4)
    patch.data[i] = Math.round((patch.data[i] * (255 - alpha[i])) / 255);
  ctx.putImageData(patch, 0, 0);
  return png(a);
}
