const fs = require("node:fs"),
  esbuild = require("esbuild");
const sampleFile = process.argv[2];
const demo = sampleFile
  ? JSON.parse(fs.readFileSync(sampleFile, "utf8"))
  : null;
if (
  demo &&
  (!demo.messages?.at(-1)?.example ||
    demo.id !== "linlee-demo-21" ||
    /sk-[a-zA-Z0-9_-]{16,}/.test(JSON.stringify(demo)))
)
  throw Error("只能打包不含密钥的内置演示工程");
const data = {};
for (const f of fs.readdirSync("art").filter((f) => /\.(webp|png)$/.test(f))) {
  const [k, ext] = f.split(".");
  data[k] =
    "data:image/" +
    ext +
    ";base64," +
    fs.readFileSync("art/" + f).toString("base64");
}
const { outputFiles } = esbuild.buildSync({
  entryPoints: ["src/app.jsx"],
  bundle: true,
  write: false,
  charset: "utf8",
  define: { "process.env.NODE_ENV": '"production"' },
  format: "iife",
  target: "safari17",
  minify: true,
  legalComments: "eof",
});
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  demo ? "dist/preview.html" : "dist/index.html",
  `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>LINLEE Design Studio · 林里设计工作台</title><style>${fs.readFileSync("src/style.css", "utf8") + fs.readFileSync("src/forms.css", "utf8") + fs.readFileSync("src/hub.css", "utf8") + fs.readFileSync("src/creation.css", "utf8") + fs.readFileSync("src/upgrade.css", "utf8") + fs.readFileSync("src/studio.css", "utf8")}</style></head><body><main id="root"></main><script>window.ART=${JSON.stringify(data)};${demo ? "window.LINLEE_DEMO=" + JSON.stringify(demo).replaceAll("<", "\\u003c") + ";" : ""}</script><script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`,
);
