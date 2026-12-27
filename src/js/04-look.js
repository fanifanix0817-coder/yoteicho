/* 設定値の読み出し（cf）と見た目の適用（S.cfg は端末間で共有、強調色・紙色・文字の大きさ・明るさのうち端末表示はこの端末だけ） */
const CFG0 = {
  mode: "timetable",
  editMode: false,
  classDetail: false,
  schedId: "",
  cell: "bar",
  start: "today",
  accent: "shu",
  wstart: "0",
  hol: true,
  gaps: true,
  gapMin: 30,
  evLen: 60,
  examOff: true,
  preOff: true,
  room: true,
  we: "auto",
};
const cf = (k) => (S && S.cfg && S.cfg[k] !== undefined && S.cfg[k] !== null ? S.cfg[k] : CFG0[k]);
const isSchedMode = () => cf("mode") === "schedule";
const isEditOn = () => !!cf("editMode");
const isClassDetailOn = () => !!cf("classDetail");
const loc = (k) => {
  try {
    return localStorage.getItem(LK + "-" + k) || "";
  } catch (e) {
    return "";
  }
};
const PAPER = {
  kinari: {
    bg: ["#f7f4ec", "#151411"],
    ink: ["#1f1d19", "#e8e3d8"],
    sub: ["#5c564a", "#a59e91"],
    line: ["#dcd5c6", "#302d26"],
    "line-strong": ["#847e72", "#756f64"],
    soft: ["#eee9dd", "#1e1c17"],
  },
  contrast: {
    bg: ["#fcfcfb", "#0a0b0d"],
    ink: ["#0f1012", "#f2f2ef"],
    sub: ["#2d3035", "#d4d6da"],
    line: ["#72767d", "#888c94"],
    "line-strong": ["#575b63", "#9ca0a8"],
    soft: ["#ededeb", "#16181c"],
  },
};
const ACC = {
  shu: ["#c43018", "#ff6b52", "#faeeeb", "#2c1714"],
  mono: ["#1c1e21", "#e6e6e2", "#eceef0", "#1f2228"],
  ao: ["#1a58b8", "#72adff", "#ebf2fc", "#122238"],
  midori: ["#187047", "#54c78f", "#e8f4ee", "#11291d"],
  murasaki: ["#643ac0", "#ad8fff", "#f1ecfc", "#211738"],
};
/* 見た目の設定。描き直しのたびに呼ばれるので、設定が前回と同じなら何もしない（スタイルの計算を繰り返さない） */
let lookKey = "";
function applyLook() {
  const key = [cf("mode"), cf("editMode"), cf("accent"), cf("cell"), loc("theme"), loc("fs"), loc("paper"), loc("dens")].join("|");
  if (key === lookKey) return;
  lookKey = key;
  document.body.dataset.mode = isSchedMode() ? "schedule" : "timetable";
  document.body.dataset.edit = isEditOn() ? "on" : "off";
  const fab = $("#fab");
  if (fab) fab.setAttribute("aria-label", isSchedMode() ? "項目を追加" : "予定を追加");
  const r = document.documentElement,
    a = ACC[cf("accent")] || ACC.shu;
  r.style.setProperty("--shu", "light-dark(" + a[0] + "," + a[1] + ")");
  r.style.setProperty("--shu-bg", "light-dark(" + a[2] + "," + a[3] + ")");
  const th = loc("theme");
  if (th) r.dataset.scheme = th;
  else delete r.dataset.scheme;
  /* 文字の大きさ：文字だけを rem で拡縮する（画面全体の拡大はしない） */
  r.style.fontSize = { s: "14.5px", l: "17.5px" }[loc("fs")] || "";
  /* 紙の色 */
  const P = PAPER[loc("paper")];
  ["bg", "ink", "sub", "line", "line-strong", "soft"].forEach((k) => {
    if (P) r.style.setProperty("--" + k, "light-dark(" + P[k][0] + "," + P[k][1] + ")");
    else r.style.removeProperty("--" + k);
  });
  document.body.dataset.cls = cf("cell");
  document.body.classList.toggle("cmp", loc("dens") === "cmp");
  themeLabel();
}
function themeLabel() {
  const tb = $("#theme-tg"),
    dk = isDarkNow();
  const P = PAPER[loc("paper")],
    tc = P ? P.bg[dk ? 1 : 0] : dk ? "#121417" : "#fafaf8",
    tm = $('meta[name="theme-color"]');
  if (tm && tm.getAttribute("content") !== tc) tm.setAttribute("content", tc);
  if (!tb) return;
  const lb = dk ? "白地に切り替える" : "黒地に切り替える";
  if (tb.getAttribute("aria-label") !== lb) {
    tb.setAttribute("aria-label", lb);
    tb.title = lb;
    tb.innerHTML = dk
      ? '<svg class="hic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>'
      : '<svg class="hic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
  }
}
/* 表示元があとから明るさを指定しても、ボタンの文言を合わせる */
new MutationObserver(() => themeLabel()).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme", "class"],
});
addEventListener("load", () => themeLabel());
try {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => themeLabel());
} catch (e) {}
/* いま黒地か：この端末の設定があればそれ、なければ実際に塗られている背景色の明るさで判断する */
function isDarkNow() {
  const th = loc("theme") || document.documentElement.dataset.theme || "";
  if (th === "dark" || th === "light") return th === "dark";
  try {
    const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g);
    if (m && m.length >= 3 && !(m.length >= 4 && +m[3] === 0))
      return 0.2126 * +m[0] + 0.7152 * +m[1] + 0.0722 * +m[2] < 128;
  } catch (e) {}
  return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
}

/* 白地/黒地の切り替え（この端末だけ） */
$("#theme-tg").onclick = () => {
  try {
    localStorage.setItem(LK + "-theme", isDarkNow() ? "light" : "dark");
  } catch (e) {}
  applyLook();
  if (curView() === "prefs") rPrefs();
};
