import { uid } from "./scene.mjs";
import { signature } from "./workflow.mjs";
import { raster } from "./render.mjs";
export function sheetHTML(batch, tiles) {
  const content = JSON.stringify({ batch, tiles })
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e");
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><title>LINLEE · 审稿</title><style>
*{box-sizing:border-box} body{font:15px -apple-system,PingFang SC,sans-serif;background:#f4f6f3;color:#193825;margin:0;padding:32px 5%}main{max-width:1030px;margin:auto}h1{font-size:23px}small{color:#64766b}
section{margin:24px 0;background:white;display:grid;grid-template-columns:1.25fr 1fr;gap:25px;padding:24px;border-radius:20px;align-items:center}figure{position:relative;margin:0;cursor:crosshair}img{width:100%;display:block}i{position:absolute;background:#fd6436;display:none;border:2px solid white;box-shadow:0 2px 6px #0003;border-radius:30px;width:20px;height:20px;transform:translate(-50%,-50%)}input,textarea,select,button{padding:10px 14px;border:1px solid #dfe3dd;border-radius:10px;background:white;color:inherit;font:inherit}select,textarea{width:100%;margin-bottom:10px}textarea{height:120px;resize:vertical}button{background:#008942;color:white;border:0;cursor:pointer}footer{position:sticky;bottom:10px;background:white;padding:13px;border-radius:14px;box-shadow:0 4px 20px #0001;display:flex;gap:12px;flex-wrap:wrap} #result{color:#137646;align-self:center}@media(max-width:720px){section{grid-template-columns:1fr}}
</style></head><body><main><h1>LINLEE　/　设计审阅</h1><p>点击画面标出问题位置，填写意见。完成后下载反馈文件，交回发起人。此页不会自动上传或保存。</p><div id="list"></div><footer><input maxlength="50" placeholder="审稿人" id="who"><button id="submit">下载反馈 JSON</button><span id="result"></span></footer></main>
<script>const packet=${content};const make=(p,s,t)=>{const a=document.createElement(s);p.appendChild(a);if(t)a.textContent=t;return a}
for(const [i,t] of packet.tiles.entries()){
const row=make(document.getElementById('list'),'section'),f=make(row,'figure'),img=make(f,'img'),pin=make(f,'i'),right=make(row,'div')
img.src=t.src;make(right,'h2',t.label)
const sel=make(right,'select');for(const opt of ['未评','建议通过','需要修改','建议否决'])make(sel,'option',opt)
const box=make(right,'textarea');box.maxLength=1200;box.placeholder="给设计师的具体意见"
const clear=make(right,'button','清除标记');clear.onclick=()=>{pin.style.display='none';t.point=null}
f.onclick=e=>{const r=f.getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;pin.style.cssText='display:block;left:'+x*100+'%;top:'+y*100+'%';t.point=[x,y]}
t.read=()=>({token:t.token,state:sel.value,text:box.value,point:t.point})
}
document.getElementById('submit').onclick=()=>{
 const who=document.getElementById('who').value.trim(),result=document.getElementById('result'),answers=packet.tiles.map(t=>t.read()).filter(t=>t.state!=='未评'||t.text.trim())
 if(!who||!answers.length){result.textContent='请填写姓名并至少评阅一张。';return}
 const a=document.createElement('a');a.download='LINLEE-'+who+'-反馈.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({batch:packet.batch,who,answers})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);result.textContent='请将下载的 JSON 交回发起人。'
}</script></body></html>`;
}
export async function makeDelivery(boards, assets, blind) {
  const batch = uid(),
    refs = {},
    tiles = [];
  for (const [i, b] of boards.entries()) {
    const token = uid();
    refs[token] = { id: b.id, sign: signature(b), name: b.name };
    tiles.push({
      token,
      label: blind ? "方案 " + (i + 1) : b.name,
      src: (await raster(b, assets, { max: 1360 })).toDataURL(
        "image/jpeg",
        0.91,
      ),
    });
  }
  return { batch, refs, page: sheetHTML(batch, tiles) };
}
export function receive(data, batches) {
  const ref = batches?.[data.batch];
  if (
    !ref ||
    !Array.isArray(data.answers) ||
    !data.who ||
    typeof data.who !== "string" ||
    data.answers.length > 100
  )
    throw Error("项目或批次不一致，请使用本工程发出的审稿页。");
  return data.answers.map((a) => {
    let r = ref[a?.token];
    if (
      !r?.sign ||
      !["未评", "建议通过", "需要修改", "建议否决"].includes(a.state) ||
      typeof a.text !== "string" ||
      (a.point &&
        (!Array.isArray(a.point) ||
          a.point.length !== 2 ||
          a.point.some((n) => typeof n !== "number" || n < 0 || n > 1)))
    )
      throw Error("反馈内容格式异常");
    return {
      id: uid(),
      batch: data.batch,
      token: a.token,
      who: data.who.slice(0, 50),
      bid: r.id,
      sign: r.sign,
      time: Date.now(),
      text: a.text.slice(0, 1200),
      point: a.point || null,
      state: a.state,
    };
  });
}
export const roles = [
  "品牌负责人",
  "创意总监",
  "平面设计师",
  "消费者",
  "社媒运营",
  "门店店长",
  "供应链",
];
export function audit(b, info, blind = true) {
  const ls = b.layers.filter((l) => !l.hidden),
    texts = ls.filter((l) => l.kind === "text"),
    t = texts.find((l) => l.role === "title"),
    mark = ls.find((l) => l.kind === "logo"),
    art = ls.find((l) => l.role === "product"),
    over = ls.filter(
      (l) =>
        ["logo", "text"].includes(l.kind) &&
        Math.min(
          l.x - l.w / 2,
          l.y - l.h / 2,
          1 - l.x - l.w / 2,
          1 - l.y - l.h / 2,
        ) < 0.028,
    ),
    copy = texts.map((l) => l.text).join(" ");
  const title = t?.text || "",
    label = title.length,
    short = Math.round(Math.min(b.w, b.h) * 0.14),
    large = t
      ? Math.round(
          (Math.min(t.h * b.h, (t.w * b.w) / Math.max(1, label)) * 180) / b.w,
        )
      : 0;
  return [
    mark
      ? "独立字标宽约 " +
        Math.round(mark.w * 100) +
        "%。" +
        (mark.locked ? "已锁定。" : "建议锁定，避免误改。")
      : "无独立字标。若品牌已在摄影中，请放大核对。",
    t
      ? label > 11
        ? "主标题较长，试着只留下一个承诺。"
        : "主标题「" + title + "」。再做一版遮掉标题的图，测试主题是否成立。"
      : "没有单独标题层。尝试让一个物件承担主题。",
    over.length
      ? "靠近边缘的元素有 " +
        over.map((l) => l.name).join("、") +
        "，建议留足裁切空间。"
      : "可编辑文字和标志的未旋转外框距边缘超过 2.8%。",
    blind
      ? "只看图，记下第一眼是什么产品，再核对包装。"
      : copy.includes(info.product)
        ? "文字层含产品名，可以继续测试口味识别。"
        : "文字层里没有完整品名，注意顾客能否通过图案识别。",
    t
      ? "缩到 180 px 宽时，标题单字估计 " +
        large +
        " px，" +
        (large < 12 ? "建议减少字数并放大。" : "可放回信息流测试。")
      : "可尝试一张带有短标题的社媒封面。",
    "短边 " +
      Math.min(b.w, b.h) +
      " px。" +
      (texts.length > 4
        ? "文字层较多，远看时只保留品名和利益点。"
        : "在门店预览里检查反光、距离及遮挡。"),
    art
      ? (art.locked ? "产品层已锁定。" : "产品图可能被误改，建议锁定。") +
        " 印刷前核对供应商刀模及打样。"
      : "请确认主图版本、实际印刷尺寸与原图分辨率。",
  ];
}
