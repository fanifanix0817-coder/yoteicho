#!/usr/bin/env node
/* 予定帳の組み立て（Node.js だけで動く。追加のパッケージは不要）

   node build.js
     dist/public/ … GitHub Pages 用。index.html・style.css・app.js に分け、個人データなし（src/data/empty.js）

   src/js/ のファイルは番号順に1つの { } の中へつなげる。関数や変数はファイルをまたいで使える。
   02 番の位置には初期データ（src/data/empty.js）が入る。 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const write = (p, s) => {
  fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, p), s);
};
const hash8 = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 8);

/* src/js/*.js を番号順に並べ、01 の直後に初期データを入れる */
function script(dataFile) {
  const files = fs.readdirSync(path.join(ROOT, "src/js")).filter((f) => /^\d\d-.+\.js$/.test(f)).sort();
  const parts = [];
  for (const f of files) {
    parts.push("/* ===== src/js/" + f + " ===== */\n" + read("src/js/" + f));
    if (f.startsWith("01-")) parts.push("/* ===== src/data/" + dataFile + " ===== */\n" + read("src/data/" + dataFile));
  }
  return "{\n" + parts.join("\n") + "}\n";
}

const template = read("src/index.html");
const css = read("src/style.css");
for (const mark of ["<!--STYLE-->", "<!--SCRIPT-->"]) {
  if (!template.includes(mark)) throw new Error("src/index.html にプレースホルダがありません: " + mark);
}
/* 置き換えには関数を渡す（文字列だとコード中の $$ や $& が特別な意味に化けるため） */
const fill = (html, style, js, headExtra) =>
  html
    .replace("<!--HEAD_EXTRA-->\n", () => (headExtra ? headExtra + "\n" : ""))
    .replace("<!--HEAD_EXTRA-->", () => headExtra || "")
    .replace("<!--STYLE-->", () => style)
    .replace("<!--SCRIPT-->", () => js);

/* GitHub Pages 用：分割・個人データなし・キャッシュ対策ハッシュ付与 */
/* 古い生成物が残って公開されないよう、書き出す前に dist/public を作り直す */
fs.rmSync(path.join(ROOT, "dist/public"), { recursive: true, force: true });
const pubJs = script("empty.js");
const cssV = hash8(css);
const jsV = hash8(pubJs);
const fileHash8 = (rel) => {
  const abs = path.join(ROOT, rel);
  return fs.existsSync(abs) ? hash8(fs.readFileSync(abs)) : "1";
};
const pubAssetsDir = path.join(ROOT, "src/public");
if (fs.existsSync(pubAssetsDir)) {
  fs.cpSync(pubAssetsDir, path.join(ROOT, "dist/public"), { recursive: true });
}
const iconSvgV = fileHash8("src/public/icon.svg");
const icon192V = fileHash8("src/public/icon-192.png");
const icon512V = fileHash8("src/public/icon-512.png");
const appleIconV = fileHash8("src/public/apple-touch-icon.png");
let manifestV = iconSvgV;
const manifestPath = path.join(ROOT, "dist/public/manifest.json");
if (fs.existsSync(manifestPath)) {
  const mf = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (Array.isArray(mf.icons)) {
    mf.icons = mf.icons.map((ic) => {
      if (!ic || typeof ic.src !== "string") return ic;
      const baseSrc = ic.src.replace(/\?.*$/, "");
      return Object.assign({}, ic, { src: baseSrc + "?v=" + fileHash8(path.join("src/public", baseSrc)) });
    });
  }
  const mfStr = JSON.stringify(mf, null, 2) + "\n";
  fs.writeFileSync(manifestPath, mfStr);
  manifestV = hash8(mfStr);
}
const pubHead = [
  `<link rel="manifest" href="manifest.json?v=${manifestV}">`,
  `<link rel="icon" type="image/svg+xml" href="icon.svg?v=${iconSvgV}">`,
  `<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png?v=${icon192V}">`,
  `<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png?v=${appleIconV}">`,
].join("\n");
const pubHtml = fill(
  template,
  `<link rel="stylesheet" href="style.css?v=${cssV}">`,
  `<script src="app.js?v=${jsV}"></script>`,
  pubHead,
);
write("dist/public/index.html", pubHtml);
write("dist/public/style.css", css);
write("dist/public/app.js", pubJs);
const swTemplate = read("src/sw.js");
for (const mark of ["__CACHE_NAME__", "__PRECACHE_URLS__"]) {
  if (!swTemplate.includes(mark)) throw new Error("src/sw.js にプレースホルダがありません: " + mark);
}
const precacheUrls = [
  "index.html",
  `style.css?v=${cssV}`,
  `app.js?v=${jsV}`,
  `manifest.json?v=${manifestV}`,
  `icon.svg?v=${iconSvgV}`,
  `icon-192.png?v=${icon192V}`,
  `icon-512.png?v=${icon512V}`,
  `apple-touch-icon.png?v=${appleIconV}`,
];
const swV = hash8([pubHtml, swTemplate, ...precacheUrls].join("\n"));
const swJs = swTemplate
  .replaceAll("__CACHE_NAME__", () => JSON.stringify(`yoteicho-${swV}`))
  .replaceAll("__PRECACHE_URLS__", () => JSON.stringify(precacheUrls));
write("dist/public/sw.js", swJs);
write("dist/public/.nojekyll", "");

/* 公開版に個人データ（src/data/kit-2026.js の科目・教員・教室・予定・学期・休業日など）が混入していないか確認する */
const kitPath = path.join(ROOT, "src/data/kit-2026.js");
if (!fs.existsSync(kitPath)) {
  if (process.env.REQUIRE_LEAK_CHECK === "1") throw new Error("kit-2026.js が見つからないため個人データ検査を実行できません");
  console.warn("注意：src/data/kit-2026.js がないため個人データ混入検査をスキップしました");
} else {
  const kit = read("src/data/kit-2026.js");
  const cleanSrc = [
    template,
    css,
    read("src/data/empty.js"),
    ...fs
      .readdirSync(path.join(ROOT, "src/js"))
      .filter((f) => /^\d\d-.+\.js$/.test(f))
      .map((f) => read("src/js/" + f)),
  ].join("\n");
  const genericRe = /^(?:\d{4}-\d{2}-\d{2}|\d{2}:\d{2}|#[0-9a-f]{3,6}|(?:mon|tue|wed|thu|fri|sat|sun)-\d+|mon|tue|wed|thu|fri|sat|sun|weekly|biweekly|t\d+|q\d+)$/i;
  const kitStrings = [...kit.matchAll(/"([^"\\\n]{2,})"/g)]
    .map((m) => m[1])
    .filter((s) => !genericRe.test(s) && !cleanSrc.includes(s));
  const personalWords = [...new Set([...kitStrings, "src/data/kit-2026.js"])];
  if (personalWords.length <= 1) throw new Error("個人データチェックの対象を kit-2026.js から取得できませんでした");
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
      const p = path.join(dir, ent.name);
      return ent.isDirectory() ? walk(p) : [p];
    });
  for (const abs of walk(path.join(ROOT, "dist/public"))) {
    const buf = fs.readFileSync(abs);
    if (buf.includes(0)) continue; /* PNG などのバイナリは除外 */
    const target = path.relative(ROOT, abs),
      body = buf.toString("utf8");
    for (const w of personalWords) {
      if (body.includes(w)) throw new Error(`公開版（${target}）に個人データが残っています: ` + w);
    }
  }
}
console.log("組み立てました：dist/public/");
