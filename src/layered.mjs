import { writePsd } from "ag-psd";
import { makeCanvas, draw, face, prepare, geometry } from "./render.mjs";
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
function typography(b, l, canvas) {
  if (l?.kind !== "text" || !l.text) return;
  const g = canvas.getContext("2d"),
    { x, y, w, h } = geometry(b, l),
    lines = l.text.split("\n"),
    lim = h / lines.length,
    scale = canvas.width / b.w;
  let size = lim * 0.96;
  g.letterSpacing = (Number(l.spacing) || 0) + "px";
  g.font = (face[l.font] || face.soft).replace("1px", size + "px");
  size *= Math.min(
    1,
    w / Math.max(1, ...lines.map((s) => g.measureText(s).width)),
  );
  const fonts = {
    heavy: "PingFangSC-Semibold",
    soft: "PingFangSC-Medium",
    song: "STSongti-SC-Bold",
    brush: "STKaiti",
    pen: "STKaiti",
    serif: "Georgia-BoldItalic",
    script: "SnellRoundhand-Bold",
    slant: "PingFangSC-Semibold",
  };
  const a = (l.rotation * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    dy = size * 0.357 - (lim * (lines.length - 1)) / 2;
  const rgb = parseInt((l.color || "#222222").slice(1), 16);
  return {
    text: l.text,
    orientation: "horizontal",
    transform: [c, s, -s, c, (x - s * dy) * scale, (y + c * dy) * scale],
    paragraphStyle: { justification: "center" },
    style: {
      font: { name: fonts[l.font] || fonts.soft },
      fontSize: Math.max(0.5, size * scale),
      autoLeading: false,
      leading: lim * scale,
      tracking: Math.round(((l.spacing || 0) * 1000) / size),
      fauxItalic: l.font === "slant",
      fillColor: { r: (rgb >> 16) & 255, g: (rgb >> 8) & 255, b: rgb & 255 },
    },
  };
}
export async function layered(b, assets, out, type) {
  const { width, height } = out;
  if (type === "psd" && width * height * (b.layers.length + 1) > 65000000)
    throw Error("PSD 图层较多，请使用原始尺寸或分开导出。");
  const psd = { width, height, canvas: out, children: [] },
    map = await prepare(b, assets);
  const xml = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      b.w +
      " " +
      b.h +
      '">',
  ];
  for (const l of [...(b.transparent ? [] : [null]), ...b.layers]) {
    const c = makeCanvas(width, height);
    draw(
      c,
      { ...b, transparent: !!l, layers: l ? [{ ...l, hidden: false }] : [] },
      map,
    );
    if (type === "psd") {
      psd.children.push({
        canvas: c,
        text: typography(b, l, c),
        name: l?.kind === "text" ? l.text : l?.name || "底色",
        hidden: !!l?.hidden,
      });
      continue;
    }
    xml.push(
      '<g id="layer-' +
        xml.length +
        '" aria-label="' +
        esc(l?.name || "纸张") +
        '"' +
        (l?.hidden ? ' display="none"' : "") +
        ">",
    );
    if (l?.kind === "text") {
      const g = c.getContext("2d"),
        { x, y, w, h } = geometry(b, l),
        lines = l.text.split("\n"),
        lim = h / lines.length;
      let size = lim * 0.96;
      g.letterSpacing = (Number(l.spacing) || 0) + "px";
      const ff = face[l.font] || face.soft;
      g.font = ff.replace("1px", size + "px");
      size *= Math.min(
        1,
        w / Math.max(1, ...lines.map((s) => g.measureText(s).width)),
      );
      xml.push(
        '<text transform="translate(' +
          x +
          " " +
          y +
          ") rotate(" +
          l.rotation +
          ')" text-anchor="middle" dominant-baseline="central" xml:space="preserve" fill="' +
          esc(l.color) +
          '" opacity="' +
          l.alpha +
          '" letter-spacing="' +
          (+l.spacing || 0) +
          '" style="font:' +
          esc(ff.replace("1px", size + "px")) +
          '">' +
          lines
            .map(
              (s, i) =>
                '<tspan x="0" y="' +
                ((i - (lines.length - 1) / 2) * lim + size * 0.024) +
                '">' +
                esc(s) +
                "</tspan>",
            )
            .join("") +
          "</text>",
      );
    } else if (!l)
      xml.push('<rect width="100%" height="100%" fill="' + esc(b.bg) + '"/>');
    else
      xml.push(
        '<image width="' +
          b.w +
          '" height="' +
          b.h +
          '" xlink:href="' +
          c.toDataURL("image/png") +
          '"/>',
      );
    xml.push("</g>");
    c.width = 1;
  }
  if (type === "svg")
    return new Blob([...xml, "</svg>"], { type: "image/svg+xml" });
  let bytes = writePsd(psd, { trimImageData: true, noBackground: true });
  for (const layer of psd.children) layer.canvas.width = 1;
  return new Blob([bytes], { type: "image/vnd.adobe.photoshop" });
}
