{
/* ===== src/js/01-core.js ===== */
/* 土台：DOMの道具、HTMLテンプレート、定数 */
/** @type {(s: string) => any} 要素を1つ取る */
const $ = (s) => document.querySelector(s),
  /** @type {(s: string) => any[]} 要素をすべて取る */
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
/* HTMLを組み立てるテンプレート： html`<b>${x}</b>`
   ${} に入れた値は自動でエスケープされる（書き忘れでHTMLが混ざることがない）。
   html`` の結果と raw() で包んだ文字列だけはそのまま入る。配列はつなげて入り、null・undefined・false は何も出さない
   （true/false を文字で出したいときは String(x) で渡す）。
   組み立てた結果どうしを + でつながず、必ず html`` の中に入れること（+ でつなぐと普通の文字列に戻り、次に入れたとき二重にエスケープされる） */
class Raw {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}
const raw = (s) => new Raw(String(s ?? ""));
const hv = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(hv).join("") : v == null || v === false ? "" : esc(v));
/** @returns {any} 文字列として innerHTML に入れられる（Raw） */
const html = (strs, ...vals) => {
  let o = strs[0];
  for (let i = 0; i < vals.length; i++) o += hv(vals[i]) + strs[i + 1];
  return new Raw(o);
};
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  DJ = ["月", "火", "水", "木", "金", "土", "日"],
  WJ = ["日", "月", "火", "水", "木", "金", "土"];
/* 授業の色の名前（読み上げ・色の選択で使う。COLS と同じ順） */
const COLN = ["茜", "紺青", "常盤", "琥珀", "藤紫", "紅梅", "浅葱", "鈍色", "柿茶", "群青", "臙脂", "深緑", "菫", "葡萄", "鴬茶", "灰桜"];
const COLS = [
  /* 印刷された紙面・ダーク地どちらにも馴染み、強調色の朱（#c43018）と競合しない顔料・インク調の16色 */
  "#b8443a",
  "#2b63a8",
  "#237a57",
  "#b88218",
  "#6b4fa8",
  "#b04872",
  "#1f7f8c",
  "#646b75",
  "#c26227",
  "#3b4d99",
  "#872c38",
  "#2d5e3e",
  "#8f6aa8",
  "#7c3468",
  "#7d722c",
  "#9c7078",
];
const P0 = [
  ["08:50", "10:20"],
  ["10:30", "12:00"],
  ["13:00", "14:30"],
  ["14:40", "16:10"],
  ["16:20", "17:50"],
  ["18:00", "19:30"],
];
/* 日付・時刻の確認。形だけでなく、実在する日（2月31日などは不可）と 00:00〜23:59 の時刻だけを通す。
   正規表現と同じく reD.test(s) の形で使う */
const LK = "yoteicho-v1",
  reT = {
    test: (s) => {
      const m = /^(\d{2}):(\d{2})$/.exec(String(s));
      return !!m && +m[1] < 24 && +m[2] < 60;
    },
  },
  reD = {
    test: (s) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
      if (!m) return false;
      const d = new Date(+m[1], +m[2] - 1, +m[3]);
      return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
    },
  };

/* ===== src/data/empty.js ===== */
/* 初期データ（公開用）：空。自分の時間割は 設定 → JSONファイルを読み込む で入れる */
function preset() {
  const t = new Date(),
    y = t.getFullYear(),
    m = t.getMonth();
  return {
    terms: [{ id: "t1", name: "今のQ", start: ymd(new Date(y, m, 1)), end: ymd(new Date(y, m + 3, 0)), classes: {} }],
    off: {},
    exam: [],
    swap: {},
  };
}
const IMPORTS = [];

/* ===== src/js/03-util.js ===== */
/* 日付・時刻・文字列の道具と、状態 S の宣言 */
let S;
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const pd = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addD = (s, n) => {
  const d = pd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const today = () => ymd(new Date());
const nowHM = () => {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
};
const jd = (s) => {
  const d = pd(s);
  return d.getMonth() + 1 + "/" + d.getDate() + "(" + WJ[d.getDay()] + ")";
};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const dayKey = (d) => {
  const g = d.getDay();
  return g === 0 ? "sun" : DAYS[g - 1];
};
const daysLeft = (s) => Math.round((pd(s).getTime() - pd(today()).getTime()) / 864e5);
/* 教室名を升目用に短くする */
const sr = (r) =>
  String(r || "")
    .replace(/^\(情\)/, "")
    .replace(/\s*他$/, "")
    .replace(/^(\d+)講義室/, "$1");
const ovk = (ds, k) => ds + "|" + k;
/* ダイアログなどを開いている間、それ以外の部分を操作できない状態（inert）にする。
   Tab でダイアログの外へフォーカスが抜けず、読み上げも後ろの画面を読まない */
function inertAround(keep, on) {
  for (let n = keep; n && n.parentElement && n !== document.body; n = n.parentElement)
    for (const s of n.parentElement.children)
      if (s !== n && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(s.tagName) && s.id !== "toast") s.inert = on;
}
/* 画面の状態（どの日・週・月を見ているか、一覧の操作中か）。ファイルをまたいで使うものはここにまとめる */
const view = {
  agOff: 0 /* 今日の画面：今日から何日ずらして見ているか */,
  wk0: null /* 週の画面：見ている週の初日 */,
  ttSel: null /* 時間割：選んでいるクオーターのID */,
  ttEdit: false /* 時間割：編集モードか（既定は閲覧表示） */,
  scEdit: false /* タイムスケジュール：編集モードか（既定は閲覧表示） */,
  cm: (() => {
    const d = new Date();
    d.setDate(1);
    return d;
  })() /* カレンダー：見ている月の1日 */,
  sel: today() /* カレンダー：選んでいる日 */,
  ltDown: false /* 一覧：押している最中か（その間は作り直さない） */,
  ltPend: false /* 一覧：作り直しを待っているか */,
  lComp: false /* 一覧：絞り込みで日本語を変換中か */,
  lqT: null /* 一覧：絞り込みの待ちタイマー */,
  lMax: 150 /* 一覧：一度に作る行の上限 */,
  lEdit: false /* 一覧：一括編集モードか（既定は閲覧表示） */,
};
/* ダイアログの状態 */
const dlg = {
  cur: null /* 開いているダイアログの中身（なければ null） */,
  lastF: null /* 開く前にフォーカスがあった要素（閉じたら戻す） */,
  tt: null /* 下の知らせを消すタイマー */,
};

/* ===== src/js/04-look.js ===== */
/* 設定値の読み出し（cf）と見た目の適用（強調の色・紙の色・文字の大きさ・白地/黒地） */
/* ---------- 設定（S.cfg は端末間で共有、文字の大きさ・明るさはこの端末だけ） ---------- */
const CFG0 = {
  mode: "timetable",
  schedId: "",
  cell: "bar",
  start: "today",
  accent: "shu",
  wstart: "0",
  hol: true,
  gaps: true,
  gapMin: 30,
  tmr: true,
  imp: true,
  soonDays: 14,
  hotDays: 2,
  taskTime: "23:59",
  evLen: 60,
  examOff: true,
  preOff: true,
  room: true,
  we: "auto",
  notifyH: 24,
  al1: "-P1D",
  al2: "-PT3H",
};
const cf = (k) => (S && S.cfg && S.cfg[k] !== undefined && S.cfg[k] !== null ? S.cfg[k] : CFG0[k]);
const isSchedMode = () => cf("mode") === "schedule";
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
    soft: ["#eee9dd", "#1e1c17"],
  },
  contrast: {
    bg: ["#fcfcfb", "#0a0b0d"],
    ink: ["#0f1012", "#f2f2ef"],
    sub: ["#2d3035", "#d4d6da"],
    line: ["#72767d", "#888c94"],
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
  const key = [cf("mode"), cf("accent"), cf("cell"), loc("theme"), loc("fs"), loc("paper"), loc("dens")].join("|");
  if (key === lookKey) return;
  lookKey = key;
  document.body.dataset.mode = isSchedMode() ? "schedule" : "timetable";
  const fab = $("#fab");
  if (fab) fab.setAttribute("aria-label", isSchedMode() ? "項目を追加" : "予定・課題を追加");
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
  ["bg", "ink", "sub", "line", "soft"].forEach((k) => {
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
  const th = loc("theme");
  if (th) return th === "dark";
  try {
    const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g);
    if (m && m.length >= 3) return 0.2126 * +m[0] + 0.7152 * +m[1] + 0.0722 * +m[2] < 128;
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

/* ===== src/js/05-color.js ===== */
/* 授業の色の自動割り当て
   科目どうしを「時間割上でどれだけ近くに並ぶか」で重み付けし、近くに並ぶ科目ほど見分けやすい色になるように選ぶ。
   ・色の近さは OKLab（人の目の感じ方に近い色空間）での距離。2型色覚（赤緑の区別がつきにくい見え方）の近似での距離も少し混ぜる
   ・近さの重み：同じ曜日で上下に隣接 4、同じ時限で左右に隣接 3、斜め 1、同じ曜日 0.6、同じ学期 0.3
   ・同じ色を使う罰点：同じ学期 3、別の学期 0.4（色が足りる限り、科目ごとに別の色にする）
   ・パレットの色数より科目が多いときは、離れた所にある科目どうしで同じ色を使う
   ・自分で選んだ色（pick）は動かさない。振り直しでは今の色から始め、変える必要のない色はそのまま残す */
const cFeat = (() => {
  const memo = {},
    lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    lab = (r, g, b) => {
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
        m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
        s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
      ];
    };
  return (hex) => {
    hex = String(hex || "").toLowerCase();
    if (memo[hex]) return memo[hex];
    const m = /^#([0-9a-f]{6})$/.exec(hex),
      [r, g, b] = m ? [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16) / 255)) : [0.5, 0.5, 0.5],
      /* 2型色覚の近似（Viénot ほか 1999） */
      d = 0.29275 * r + 0.70725 * g;
    return (memo[hex] = [lab(r, g, b), lab(d, d, -0.02234 * r + 0.02234 * g + b)]);
  };
})();
const cDist = (a, b) => {
  if (a === b) return 0;
  const [x, xd] = cFeat(a),
    [y, yd] = cFeat(b);
  return 0.75 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) + 0.25 * Math.hypot(xd[0] - yd[0], xd[1] - yd[1], xd[2] - yd[2]);
};
/* 2色が並んだときの紛らわしさ（同じ色で1、OKLab で 0.25 以上離れていれば 0） */
const cClash = (a, b) => (a === b ? 1 : Math.max(0, 1 - cDist(a, b) / 0.25) ** 2);

/* 科目名ごとの近さの重み。extra = { term, key, name } で、まだ置いていない授業を仮に入れて計算できる */
function colorGraph(terms, extra) {
  const W = Object.create(null),
    add = (a, b, w, same) => {
      if (!a || !b || a === b) return;
      const k = a < b ? a + "\u0000" + b : b + "\u0000" + a,
        e = (W[k] = W[k] || [0, 0]);
      e[0] += w;
      e[1] = Math.max(e[1], same || 0);
    },
    names = new Set(),
    per = []; /* 学期ごとの [曜日番号, 時限, 科目名] */
  terms.forEach((t) => {
    const cells = Object.entries(t.classes || {})
      .filter(([k, c]) => c && c.name && !(extra && t === extra.term && k === extra.key))
      .map(([k, c]) => [k, c.name]);
    if (extra && t === extra.term && extra.name) cells.push([extra.key, extra.name]);
    per.push(
      cells.map(([k, n]) => {
        names.add(n);
        const [d, p] = k.split("-");
        return [DAYS.indexOf(d), +p, n];
      }),
    );
  });
  per.forEach((cells, ti) => {
    const inT = new Set(cells.map((c) => c[2]));
    cells.forEach(([d1, p1, a], i) =>
      cells.slice(i + 1).forEach(([d2, p2, b]) => {
        const dd = Math.abs(d1 - d2),
          dp = Math.abs(p1 - p2);
        add(a, b, dd === 0 && dp === 1 ? 4 : dp === 0 && dd === 1 ? 3 : dd === 1 && dp === 1 ? 1 : dd === 0 ? 0.6 : 0);
      }),
    );
    const ns = [...inT];
    ns.forEach((a, i) => ns.slice(i + 1).forEach((b) => add(a, b, 0.3, 3)));
    /* 別の学期にだけある科目とも、なるべく色を分ける */
    per.forEach((o, tj) => {
      if (tj <= ti) return;
      const ns2 = [...new Set(o.map((c) => c[2]))].filter((n) => !inT.has(n));
      ns.forEach((a) => ns2.forEach((b) => add(a, b, 0, 0.4)));
    });
  });
  const nb = Object.create(null);
  Object.entries(W).forEach(([k, [w, sm]]) => {
    const [a, b] = k.split("\u0000");
    (nb[a] = nb[a] || []).push([b, w, sm]);
    (nb[b] = nb[b] || []).push([a, w, sm]);
  });
  return { names: [...names], nb };
}

/* 色を決める本体。cur：今の色、fixed：動かさない科目、vars：決め直す科目。stay：今の色を変えるときの手間（小さな罰点） */
function solveColors(g, cur, fixed, vars, stay) {
  const col = Object.assign(Object.create(null), cur),
    cost = (n, c) =>
      (g.nb[n] || []).reduce((s, [m, w, sm]) => s + (col[m] ? w * cClash(c, col[m]) + (c === col[m] ? sm : 0) : 0), 0) +
      (cur[n] && cur[n] !== c ? stay : 0),
    wsum = (n) => (g.nb[n] || []).reduce((s, x) => s + x[1] + x[2], 0),
    order = [...vars].sort((a, b) => wsum(b) - wsum(a) || (a < b ? -1 : 1)),
    best = (n) => {
      let bc = col[n],
        bv = bc ? cost(n, bc) : Infinity;
      COLS.forEach((c) => {
        const v = cost(n, c);
        if (v < bv - 1e-9) [bc, bv] = [c, v];
      });
      return bc;
    };
  /* stay が 0 なら一から：重みの大きい科目から順に置く。stay があれば今の色から始め、困っている所だけ動かす。
     そのあと、1科目ずつもっと良い色があれば動かすのを、動かなくなるまでくり返す */
  const fresh = order.filter((n) => !stay || !COLS.includes(col[n]));
  fresh.forEach((n) => delete col[n]);
  fresh.forEach((n) => (col[n] = best(n)));
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    order.forEach((n) => {
      const c = best(n);
      if (c !== col[n]) [col[n], moved] = [c, true];
    });
    if (!moved) break;
  }
  Object.keys(fixed).forEach((n) => (col[n] = fixed[n]));
  return col;
}
const nameColors = (terms) => {
  const cur = Object.create(null),
    fixed = Object.create(null);
  terms.forEach((t) =>
    Object.values(t.classes || {}).forEach((c) => {
      if (!c || !c.name) return;
      if (!cur[c.name] || c.pick) cur[c.name] = c.color;
      if (c.pick) fixed[c.name] = c.color;
    }),
  );
  return { cur, fixed };
};

/* すべての授業の色を振り直す。変えた科目の数を返す */
function autoColor(terms, stay) {
  const g = colorGraph(terms),
    { cur, fixed } = nameColors(terms),
    vars = g.names.filter((n) => !(n in fixed)),
    col = solveColors(g, cur, fixed, vars, stay == null ? 0.5 : stay);
  const seen = new Set();
  terms.forEach((t) =>
    Object.values(t.classes || {}).forEach((c) => {
      if (!c || !c.name || !col[c.name] || c.color === col[c.name]) return;
      c.color = col[c.name];
      seen.add(c.name);
    }),
  );
  return seen.size;
}

/* 新しく置く授業（科目名 name、学期 tm の key の升目）にいちばん合う色。ほかの授業の色は変えない */
function bestColor(tm, key, name) {
  const nm = name || "\u0001新しい授業",
    g = colorGraph(S.terms, { term: tm, key, name: nm }),
    { cur } = nameColors(S.terms);
  if (name && cur[name] && sameCls(name, tm, key).length) return cur[name];
  const fixed = Object.assign(Object.create(null), cur);
  delete fixed[nm];
  delete cur[nm];
  return solveColors(g, cur, fixed, [nm], 0)[nm] || COLS[0];
}

/* 学期 tm で、ほかの科目がすでに使っている色 */
const usedColors = (tm, name) =>
  new Set(
    Object.values(tm.classes || {})
      .filter((c) => c && c.name && c.name !== name)
      .map((c) => c.color),
  );

/* ===== src/js/05-rules.js ===== */
/* 暦のきまり：リンク化、日本の祝日、くり返しの名前 */
/* メモの https:// を押せるリンクにする。
   URLに使える半角の文字だけを拾い（「。」や日本語が続いても巻き込まない）、
   末尾の句読点と、対になっていない閉じかっこは外に出す（(https://example.com) など） */
const URLRE = /https:\/\/[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]+/g;
const trimUrl = (u) => {
  for (;;) {
    const c = u.slice(-1);
    if (/[.,;:!?'"]/.test(c)) u = u.slice(0, -1);
    else if ((c === ")" && (u.match(/\(/g) || []).length < (u.match(/\)/g) || []).length) || (c === "]" && (u.match(/\[/g) || []).length < (u.match(/\]/g) || []).length))
      u = u.slice(0, -1);
    else return u;
  }
};
const lk = (t) => {
  const s = String(t ?? ""),
    out = [];
  let i = 0;
  for (const m of s.matchAll(URLRE)) {
    const u = trimUrl(m[0]);
    if (!/^https:\/\/[A-Za-z0-9]/.test(u)) continue;
    out.push(s.slice(i, m.index), html`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
    i = m.index + u.length;
  }
  out.push(s.slice(i));
  return html`${out}`;
};
/* 日本の祝日（2020〜2099年。現行の祝日法＋2020・2021年の五輪特例に対応。振替休日・国民の休日を含む）。表示だけで、授業は消さない */
const HOLC = {};
function holidays(y) {
  if (!Number.isFinite(y) || y < 2020 || y > 2099) return {};
  if (HOLC[y]) return HOLC[y];
  const h = {},
    d = (m, dd) => ymd(new Date(y, m - 1, dd)),
    nthMon = (m, n) => {
      const g = new Date(y, m - 1, 1).getDay();
      return d(m, 1 + ((8 - g) % 7) + 7 * (n - 1));
    };
  const k = y - 1980,
    sp = Math.floor(20.8431 + 0.242194 * k - Math.floor(k / 4)),
    au = Math.floor(23.2488 + 0.242194 * k - Math.floor(k / 4));
  h[d(1, 1)] = "元日";
  h[nthMon(1, 2)] = "成人の日";
  h[d(2, 11)] = "建国記念の日";
  h[d(2, 23)] = "天皇誕生日";
  h[d(3, sp)] = "春分の日";
  h[d(4, 29)] = "昭和の日";
  h[d(5, 3)] = "憲法記念日";
  h[d(5, 4)] = "みどりの日";
  h[d(5, 5)] = "こどもの日";
  h[y === 2020 ? d(7, 23) : y === 2021 ? d(7, 22) : nthMon(7, 3)] = "海の日";
  h[y === 2020 ? d(8, 10) : y === 2021 ? d(8, 8) : d(8, 11)] = "山の日";
  h[nthMon(9, 3)] = "敬老の日";
  h[d(9, au)] = "秋分の日";
  h[y === 2020 ? d(7, 24) : y === 2021 ? d(7, 23) : nthMon(10, 2)] = "スポーツの日";
  h[d(11, 3)] = "文化の日";
  h[d(11, 23)] = "勤労感謝の日";
  Object.keys(h).forEach((x) => {
    const m = addD(x, 1);
    if (h[addD(x, 2)] && !h[m] && pd(m).getDay() !== 0) h[m] = "国民の休日";
  });
  Object.keys(h)
    .sort()
    .forEach((x) => {
      if (pd(x).getDay() === 0) {
        let n = addD(x, 1);
        while (h[n]) n = addD(n, 1);
        h[n] = "振替休日";
      }
    });
  return (HOLC[y] = h);
}
const hol = (ds) => (cf("hol") ? holidays(+ds.slice(0, 4))[ds] || "" : "");
const REP = { weekly: "毎週", biweekly: "隔週" };

/* ===== src/js/06-store.js ===== */
/* 保存・読み込み・データの整形（norm）・元に戻す・サーバーとの同期 */
function applyImports() {
  let ch = false;
  IMPORTS.forEach((im) => {
    if (S.applied.includes(im.id)) return;
    im.events.forEach((e) => S.events.push(Object.assign({ id: uid() }, e)));
    S.applied.push(im.id);
    ch = true;
  });
  return ch;
}
/* ---------- 保存データの版と移行 ----------
   保存データには版（v）を持たせ、古い版を読み込んだときは下の移行を古い順に一度だけ当てる。
   データの形や意味を変えるときは、ここに1行足して DATA_V を上げる（ほかの場所に移行の処理を散らさない）。
   v1 → v2（時間割をクオーターごとに分けた）だけは形が大きく違うので norm の中で扱う */
const eachClass = (o, f) => o.terms.forEach((t) => Object.values(t.classes || {}).forEach((c) => c && f(c)));
/* 移行 v4 で替えた3色：旧い色 → 新しい色 */
const OLDC2 = { "#3d5afe": "#3245b7", "#e0115f": "#a20a01", "#00a884": "#056f15" };
/* 移行 v3 より前の色（同じ位置の COLS の色へ置き換える） */
const OLDC = [
  "#e0452b",
  "#2f6fd6",
  "#2f9d68",
  "#c48a12",
  "#8a4fd1",
  "#d1478f",
  "#2a9bb0",
  "#6b7280",
  "#9c6b30",
  "#5a6acf",
  "#b8456b",
  "#3f8c6f",
];
/* 移行 v6 で替えた旧ネオン16色 → 落ち着いた顔料調の COLS へ */
const OLDC5 = [
  "#ff3b30",
  "#0a7cff",
  "#00b85c",
  "#ffb300",
  "#8e44ff",
  "#ff2d8a",
  "#00b4d8",
  "#6b7280",
  "#ff7a00",
  "#3245b7",
  "#a20a01",
  "#056f15",
  "#e38bfe",
  "#950891",
  "#9f7f12",
  "#c3929c",
];
/* 移行で利用者に知らせることがあれば入る（起動時に toast で出す） */
let migNote = null;
/** @type {[number, string, (o: any) => void][]} [版, 内容, 移行の処理] */
const MIGRATIONS = [
  [
    3,
    "2026-11-28 授業の色を鮮やかにした：旧い色を同じ位置の新しい色へ",
    (o) =>
      eachClass(o, (c) => {
        const i = OLDC.indexOf(String(c.color || "").toLowerCase());
        if (i >= 0) c.color = COLS[i];
      }),
  ],
  [
    4,
    "2026-11-30 見分けにくかった3色を替えた・文章入力をやめた",
    (o) => {
      eachClass(o, (c) => {
        const n = OLDC2[String(c.color || "").toLowerCase()];
        if (n) c.color = n;
      });
      delete o.cfg.ai;
      delete o.cfg.chips;
    },
  ],
  [
    5,
    "2026-11-30 授業の色の決め方を変えた：見分けにくい所だけ一度振り直す（元に戻せる）",
    (o) => {
      /* 版を持つ前にこの振り直しを済ませたデータ（applied に color-v2）は何もしない */
      if (o.applied.includes("color-v2")) return;
      const before = JSON.parse(JSON.stringify(o));
      before.v = DATA_V;
      before.applied = before.applied.concat("color-v2");
      const n = autoColor(o.terms);
      if (n) migNote = { text: "隣り合う授業が見分けやすいよう、" + n + "科目の色を変えました", undo: JSON.stringify(before) };
    },
  ],
  [
    6,
    "2026-12-06 授業の色を紙面に馴染む落ち着いたインク調パレットへ",
    (o) =>
      eachClass(o, (c) => {
        const i = OLDC5.indexOf(String(c.color || "").toLowerCase());
        if (i >= 0) c.color = COLS[i];
      }),
  ],
];
const DATA_V = MIGRATIONS[MIGRATIONS.length - 1][0];
/* 起動時：移行で知らせることがあれば、元に戻せる形で出す */
function showMigNote() {
  if (!migNote) return;
  const m = migNote;
  migNote = null;
  store.undoBuf = m.undo;
  store.undoArm = true;
  setTimeout(() => toast(m.text, true), 0);
}

/* ---------- 保存 ---------- */
/* 保存の状態 */
const store = {
  lsOk: true /* この端末に保存できているか */,
  undoBuf: null /* 元に戻すための直前の状態 */,
  undoArm: false /* 直後の save() では元に戻すを消さない */,
  ndT: null /* 締切通知を確かめるまでの待ちタイマー */,
};
/* ヘッダーの同期状態は平常時は黙り、同期中・エラー・競合など注意が必要なときだけ静かに出す */
const setSync = (t, state) => {
  const el = $("#sync");
  if (!el) return;
  const s = String(t || "");
  el.textContent = s;
  const err =
    state === "err" ||
    (state !== "ok" &&
      state !== "busy" &&
      /失敗|競合|できません|ませんでした|使えません|容量|読み込め|見つかりません|正しくありません|上限|中断|更新されています/.test(s));
  const busy = state === "busy" || (!err && state !== "ok" && /中…|ほかのタブ/.test(s));
  el.classList.toggle("err", err);
  el.hidden = !err && !busy;
};
const byteLen = (s) => (typeof Blob !== "undefined" ? new Blob([s]).size : s.length);
function localSave() {
  const rawS = JSON.stringify(S);
  try {
    localStorage.setItem(LK, rawS);
    store.lsOk = true;
    return;
  } catch (e) {}
  /* 容量不足のときは古い自動の控えを削って本体保存を優先する（全部削っても本体が入らなければ控えを戻す） */
  try {
    const sk = LK + "-snaps",
      origSnaps = localStorage.getItem(sk),
      a = JSON.parse(origSnaps || "[]");
    if (Array.isArray(a) && a.length) {
      while (a.length) {
        a.pop();
        try {
          if (a.length) localStorage.setItem(sk, JSON.stringify(a));
          else localStorage.removeItem(sk);
          localStorage.setItem(LK, rawS);
          store.lsOk = true;
          return;
        } catch (e2) {}
      }
      if (origSnaps != null) {
        try {
          localStorage.setItem(sk, origSnaps);
        } catch (e4) {}
      }
    }
  } catch (e3) {}
  store.lsOk = false;
}
function localLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(LK) || "null");
    if (
      isObj(j) &&
      (j.v ||
        Array.isArray(j.tasks) ||
        Array.isArray(j.events) ||
        Array.isArray(j.terms) ||
        isObj(j.classes) ||
        Array.isArray(j.schedules) ||
        isObj(j.cfg) ||
        isObj(j.off) ||
        Array.isArray(j.exam) ||
        isObj(j.swap) ||
        Array.isArray(j.periods))
    )
      S = norm(j);
  } catch (e) {}
}
/* 読み込んだデータの日付は形だけ確かめる（実在しない日でも捨てずに残し、画面で直せるようにする） */
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const BADK = new Set(["__proto__", "constructor", "prototype"]);
const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const safeKey = (k) => typeof k === "string" && !!k && !BADK.has(k);
const safeRec = (x, ok, clone) => {
  const r = {};
  if (!isObj(x)) return r;
  for (const k of Object.keys(x))
    if (!BADK.has(k) && (!ok || ok(k, x[k]))) r[k] = clone && isObj(x[k]) ? Object.assign({}, x[k]) : x[k];
  return r;
};
const safeCol = (c) => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "")) ? String(c) : COLS[0]);
const reSlot = /^(?:mon|tue|wed|thu|fri|sat|sun)-\d+$/;
const reOvr = /^\d{4}-\d{2}-\d{2}\|(?:mon|tue|wed|thu|fri|sat|sun)-\d+$/;
function norm(j) {
  j = isObj(j) ? j : {};
  migNote = null;
  /* 版のないデータ：時間割を持っていれば v2 時代のもの、何もなければ（初めて開いたとき）今の版 */
  const from = +j.v || (Array.isArray(j.terms) || isObj(j.classes) ? 2 : DATA_V);
  const o = {
    v: DATA_V,
    updatedAt: +j.updatedAt || 0,
    periods: Array.isArray(j.periods) && j.periods.length ? j.periods : P0.map(([s, e]) => ({ s, e })),
    tasks: Array.isArray(j.tasks) ? j.tasks : [],
    events: Array.isArray(j.events) ? j.events : [],
    applied: Array.isArray(j.applied) ? j.applied.slice() : [],
  };
  if (Array.isArray(j.terms)) {
    o.terms = j.terms;
    o.off = isObj(j.off) ? j.off : {};
    o.exam = Array.isArray(j.exam) ? j.exam : [];
    o.swap = isObj(j.swap) ? j.swap : {};
  } else {
    Object.assign(o, preset());
    if (isObj(j.off)) o.off = Object.assign({}, o.off, j.off);
    if (Array.isArray(j.exam)) o.exam = o.exam.concat(j.exam);
    if (isObj(j.swap)) o.swap = Object.assign({}, o.swap, j.swap);
    const old = safeRec(j.classes, (k, v) => reSlot.test(k) && isObj(v), true),
      t = o.terms.find((x) => x.start <= today() && today() <= x.end) || o.terms[0];
    if (t) for (const k in old) if (!t.classes[k] && old[k] && old[k].name) t.classes[k] = old[k];
    if (
      +j.v > 0 ||
      isObj(j.classes) ||
      Array.isArray(j.tasks) ||
      Array.isArray(j.events) ||
      Array.isArray(j.schedules) ||
      isObj(j.cfg) ||
      isObj(j.off) ||
      Array.isArray(j.exam) ||
      isObj(j.swap)
    )
      o.migrated = true;
  }
  /* この日だけの授業の変更（休講・教室）と、科目ごとの出欠 */
  o.cfg = safeRec(j.cfg);
  o.ovr = safeRec(j.ovr, (k, v) => reOvr.test(k) && isObj(v), true);
  o.att = safeRec(j.att, (k, v) => isObj(v), true);
  /* 壊れた項目で描画全体が止まらないよう、日付のない項目は落とし、ID・時刻の書式をそろえる（元の引数は書き換えない） */
  const normId = (id) => (id != null && String(id).trim() ? String(id) : uid());
  const normStr = (s, fb) => (s != null && String(s) ? String(s) : fb);
  const toBool = (v) => v === true || v === "true" || v === 1;
  o.tasks = o.tasks
    .filter((t) => isObj(t) && isYmd(t.due || ""))
    .map((src) => {
      const t = Object.assign({}, src);
      t.id = normId(t.id);
      t.title = normStr(t.title, "（無題）");
      t.done = toBool(t.done);
      if (!reT.test(t.time || "")) t.time = "23:59";
      if (t.plan && !isYmd(t.plan)) t.plan = "";
      return t;
    });
  o.events = o.events
    .filter((e) => isObj(e) && isYmd(e.date || ""))
    .map((src) => {
      const e = Object.assign({}, src);
      e.id = normId(e.id);
      e.title = normStr(e.title, "（無題）");
      e.imp = toBool(e.imp);
      if (e.exam !== undefined && e.exam !== null) e.exam = toBool(e.exam);
      return fixEv(e);
    });
  o.periods = o.periods
    .filter((p) => isObj(p) && reT.test(p.s || "") && reT.test(p.e || ""))
    .map((p) => ({ s: p.s, e: p.e }));
  if (!o.periods.length) o.periods = P0.map(([s, e]) => ({ s, e }));
  o.terms = o.terms
    .filter((t) => isObj(t) && isYmd(t.start || "") && isYmd(t.end || ""))
    .map((src) => {
      const t = Object.assign({}, src);
      if (t.start > t.end) [t.start, t.end] = [t.end, t.start];
      const tid = t.id != null ? String(t.id) : "";
      t.id = !tid || tid.includes("|") ? "t" + uid() : tid;
      t.name = normStr(t.name, "Q");
      t.classes = safeRec(t.classes, (k, v) => reSlot.test(k) && isObj(v), true);
      Object.values(t.classes).forEach((c) => {
        if (c.name != null) c.name = String(c.name);
        c.color = safeCol(c.color);
      });
      return t;
    });
  o.off = safeRec(o.off, (k, v) => isYmd(k) && typeof v === "string" && !!v);
  o.exam = [...new Set((Array.isArray(o.exam) ? o.exam : []).filter((d) => isYmd(d)))];
  o.swap = safeRec(o.swap, (k, v) => isYmd(k) && DAYS.includes(v));
  const reOptCol = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
  o.schedules = (Array.isArray(j.schedules) ? j.schedules : [])
    .filter((sc) => isObj(sc) && isYmd(sc.start || "") && isYmd(sc.end || ""))
    .map((src) => {
      const sc = {
        id: (() => {
          const sid = src.id != null ? String(src.id).trim() : "";
          return !sid || sid.includes("|") ? "sc" + uid() : sid;
        })(),
        name: normStr(src.name, "イベント"),
        start: src.start,
        end: src.end,
        items: [],
      };
      if (sc.start > sc.end) [sc.start, sc.end] = [sc.end, sc.start];
      sc.items = (Array.isArray(src.items) ? src.items : [])
        .filter((it) => isObj(it) && isYmd(it.date || "") && reT.test(it.start || ""))
        .map((itSrc) => {
          const rawId = itSrc.id != null ? String(itSrc.id).trim() : "";
          const endRaw = String(itSrc.end || "");
          const end = endRaw === "24:00" || reT.test(endRaw) ? endRaw : "";
          const col = reOptCol.test(String(itSrc.color || "")) ? String(itSrc.color) : "";
          return {
            id: !rawId || rawId.includes("|") ? "si" + uid() : rawId,
            date: itSrc.date,
            start: itSrc.start,
            end,
            title: normStr(itSrc.title, "（無題）"),
            place: itSrc.place != null ? String(itSrc.place) : "",
            note: itSrc.note != null ? String(itSrc.note) : "",
            color: col,
          };
        });
      return sc;
    });
  MIGRATIONS.forEach(([v, , f]) => {
    if (from < v) f(o);
  });
  if (from < DATA_V) o.migrated = true; /* 新しい版で保存し直す */
  return o;
}
S = norm({});
/* 元に戻す：直前の1操作だけを戻す。別の操作が保存されたら戻せなくする */
function snap() {
  store.undoBuf = JSON.stringify(S);
  store.undoArm = true;
}
function save() {
  if (store.undoArm) store.undoArm = false;
  else if (store.undoBuf) {
    store.undoBuf = null;
    $("#undo").hidden = true;
  }
  if (typeof gget === "function" && gget().auto && gget().tok) {
    clearTimeout(gT);
    gT = setTimeout(() => {
      gT = null;
      gPush(false);
    }, 4000);
  }
  S.updatedAt = Date.now();
  localSave();
  render();
  notifySoon();
  setSync(
    store.lsOk
      ? "この端末に保存済み"
      : "この端末に保存できませんでした（容量の上限かプライベートモード）。JSONを書き出してください",
    store.lsOk ? "ok" : "err",
  );
}
/* タブを閉じる・別のアプリへ切り替えるときは、待ち時間を待たずにすぐ送る */
function flushNow() {
  if (gT && gget().auto && gget().tok) {
    clearTimeout(gT);
    gT = null;
    gPush(false);
  }
}
addEventListener("pagehide", flushNow);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushNow();
});
/* 複数のタブで開いているとき：ほかのタブが保存したら、こちらも読み込み直す（古い内容で上書きしないように） */
addEventListener("storage", (e) => {
  if (e.key !== LK || !e.newValue) return;
  try {
    const j = JSON.parse(e.newValue);
    if ((+j.updatedAt || 0) <= (S.updatedAt || 0)) return;
    S = norm(j);
    delete S.migrated;
    store.undoBuf = null;
    $("#undo").hidden = true;
    render();
    setSync("ほかのタブの変更を読み込みました", "busy");
  } catch (x) {}
});

/* ===== src/js/07-model.js ===== */
/* 予定の整合性（fixEv）、授業がある日の判定（classDay）、クオーター */
/* ---------- 予定の共通処理 ---------- */
const evEnd = (e) => (!e.repeat && e.endDate > e.date ? e.endDate : e.date);
/* くり返し予定は開始日から7日（隔週は14日）ごと。skip の日は除く */
function evOn(e, ds) {
  if (e.repeat) {
    if (ds < e.date || (e.until && ds > e.until) || (Array.isArray(e.skip) && e.skip.includes(ds))) return false;
    const n = Math.round((pd(ds).getTime() - pd(e.date).getTime()) / 864e5);
    return n % (e.repeat === "biweekly" ? 14 : 7) === 0;
  }
  return e.date <= ds && ds <= evEnd(e);
}
/* 予定の整合性をそろえる（モーダル・一覧・読み込みのすべてがここを通る） */
function fixEv(o) {
  if (!REP[o.repeat]) o.repeat = "";
  if (o.repeat) {
    o.endDate = "";
    if (o.until && !(reD.test(o.until) && o.until >= o.date)) o.until = "";
    o.skip = (Array.isArray(o.skip) ? o.skip : []).filter((d) => typeof d === "string" && reD.test(d) && d >= o.date);
  } else {
    if (!(reD.test(o.endDate || "") && o.endDate > o.date)) o.endDate = "";
    delete o.until;
    delete o.skip;
  }
  if (o.start && !reT.test(o.start)) o.start = "";
  if (o.end && !reT.test(o.end)) o.end = "";
  if (!o.start && (o.repeat || !(o.endDate > o.date))) o.end = "";
  return o;
}

/* ---------- 共通の描画 ---------- */
function termOf(ds) {
  return S.terms.find((t) => t.start <= ds && ds <= t.end);
}
/* 試験の予定：「試験」チェックを付けた予定。付け外ししていない古い予定は「試験：」で始まるものを試験とみなす */
const isExam = (e) => (e.exam !== undefined && e.exam !== null ? !!e.exam : /^試験[:：]/.test(e.title || ""));
/* 予定の続く日（開始日〜終了日）。おかしなデータで止まらないよう最大400日 */
const evDays = (e) => {
  const a = [],
    end = evEnd(e);
  for (let d = e.date, n = 0; d <= end && n < 400; d = addD(d, 1), n++) a.push(d);
  return a;
};
/* 試験の日：試験にした予定のある日。複数日の試験は2日目以降も試験日 */
const exDays = () => new Set(S.events.filter((e) => !e.repeat && isExam(e)).flatMap(evDays));
/* ex：試験の日、examSet：試験期間のSet（多くの日を続けて調べるときは、先に作って渡すと毎回作り直さずに済む） */
function classDay(ds, ex, examSet) {
  if (S.off[ds]) return { off: S.off[ds] };
  ex = ex || exDays();
  if (cf("examOff") && ex.has(ds)) return { exam: true };
  if (cf("preOff") && ex.has(addD(ds, 1))) return { pre: true };
  const term = termOf(ds),
    ep = examSet ? examSet.has(ds) : S.exam.includes(ds);
  if (!term) return { ep };
  return { term, k: S.swap[ds] || dayKey(pd(ds)), swap: S.swap[ds], ep };
}
function defTerm() {
  const td = today();
  return (
    termOf(td) ||
    S.terms.filter((t) => t.start > td).sort((a, b) => a.start.localeCompare(b.start))[0] ||
    S.terms[S.terms.length - 1]
  );
}
function curTerm() {
  let t = S.terms.find((x) => x.id === view.ttSel);
  if (!t) {
    t = defTerm();
    view.ttSel = t && t.id;
  }
  return t;
}
/* 日ごとの変更（休講・教室）のうち、その日・その升目に授業がもうないものを消す。消した数を返す */
function pruneOvr() {
  let n = 0;
  for (const key in S.ovr) {
    const [ds, ck] = key.split("|"),
      t = termOf(ds);
    if (!t || !t.classes[ck]) {
      delete S.ovr[key];
      n++;
    }
  }
  return n;
}
/* 出欠の記録のうち、その科目の授業がどのクオーターにもないもの */
const orphanAtt = () => Object.keys(S.att).filter((k) => !sameCls(k).length);
/* 同じ名前の授業（全クオーター）。色をそろえるのに使う */
const sameCls = (n, skipT, skipK) =>
  S.terms.flatMap((t) =>
    Object.entries(t.classes)
      .filter(([k, c]) => c && c.name === n && !(t === skipT && k === skipK))
      .map(([k, c]) => c),
  );
const allNames = () => [
  ...new Set(S.terms.flatMap((t) => Object.values(t.classes).map((c) => c.name)).filter(Boolean)),
];

/* ===== src/js/08-items.js ===== */
/* ある日の項目一覧（itemsOn）、時刻の計算、上の帯（rNow） */
/* 日付ごとの索引：カレンダーのように何十日も続けて描くとき、日ごとに全件を調べ直さないで済むようにする */
function dayIndex() {
  const ev = {},
    rep = [],
    due = {},
    ord = new Map();
  S.events.forEach((e, i) => {
    ord.set(e, i);
    if (e.repeat) rep.push(e);
    else evDays(e).forEach((d) => (ev[d] = ev[d] || []).push(e));
  });
  S.tasks.forEach((t) => (due[t.due] = due[t.due] || []).push(t));
  return {
    ex: exDays(),
    exam: new Set(S.exam),
    /* 元の並び順を保つ（くり返し予定がなければ配列をそのまま返す） */
    events: (ds) => {
      const base = ev[ds] || [];
      if (!rep.length) return base;
      const hit = rep.filter((e) => evOn(e, ds));
      return hit.length ? base.concat(hit).sort((a, b) => ord.get(a) - ord.get(b)) : base;
    },
    due: (ds) => due[ds] || [],
  };
}
/* 1日だけの予定で、終了が開始より前（日をまたいで翌日に終わる） */
const overnight = (e) => !!(e.start && e.end && e.end < e.start && (e.repeat || !(e.endDate > e.date)));
/* ix：dayIndex() の索引（なくてもよい） */
function itemsOn(ds, ix) {
  const cd = classDay(ds, ix && ix.ex, ix && ix.exam),
    out = [];
  if (cd.term && cd.k)
    S.periods.forEach((p, i) => {
      const ck = cd.k + "-" + (i + 1),
        c = cd.term.classes[ck];
      if (!c || !c.name) return;
      const ov = S.ovr[ovk(ds, ck)] || {};
      const at = hasOwn(S.att, c.name) ? S.att[c.name] : null,
        warn = at && at.max > 0 && (at.a || 0) >= at.max - 1 ? (at.a || 0) + "/" + at.max : "";
      out.push({
        kind: "class",
        s: p.s,
        e: p.e,
        title: c.name,
        meta: [
          i + 1 + "限",
          ov.room ? ov.room + "（この日だけ）" : c.room,
          c.teacher,
          c.memo,
        ]
          .filter(Boolean)
          .join("・"),
        c: c.color,
        key: cd.term.id + "|" + ck,
        cancelled: !!ov.cancel,
        warn,
      });
    });
  (ix ? ix.events(ds) : S.events.filter((e) => evOn(e, ds))).forEach((e) => {
      if (e.repeat || !(e.endDate > e.date)) {
        out.push({
          kind: "event",
          s: e.start || "",
          e: e.end || "",
          ov: overnight(e),
          cs: e.start ? e.start + " " : "",
          title: e.title,
          meta: [e.repeat ? REP[e.repeat] : "", e.note].filter(Boolean).join("・"),
          id: e.id,
        });
        return;
      }
      /* 複数日の予定：初日は開始時刻から、途中は終日、最終日は終了時刻まで */
      const fst = ds === e.date,
        lst = ds === e.endDate,
        s = fst ? e.start || "00:00" : "00:00",
        en = lst ? e.end || "24:00" : "24:00";
      const rg =
        jd(e.date) + (e.start ? " " + e.start : "") + "〜" + jd(e.endDate) + (e.end ? " " + e.end : "");
      const tl = fst
        ? html`${e.start || "終日"}<small>から</small>`
        : lst && e.end
          ? html`${e.end}<small>まで</small>`
          : html`終日<small>${lst ? "最終日" : "続き"}</small>`;
      out.push({
        kind: "event",
        s,
        e: en,
        tl,
        rng: rg,
        fst,
        lst,
        allday: s === "00:00" && en === "24:00",
        cs: fst ? (e.start ? e.start + " " : "") : "→ ",
        title: e.title,
        meta: [rg, e.note].filter(Boolean).join("・"),
        id: e.id,
      });
    });
  /* 前の日から日をまたいで続く予定（例：22:00〜02:00）は、この日の 0:00〜終了 に「続き」として出す */
  const pv = addD(ds, -1);
  (ix ? ix.events(pv) : S.events.filter((e) => evOn(e, pv)))
    .filter((e) => overnight(e))
    .forEach((e) =>
      out.push({
        kind: "event",
        s: "00:00",
        e: e.end,
        tl: html`${e.end}<small>まで</small>`,
        rng: jd(pv) + " " + e.start + "〜" + jd(ds) + " " + e.end,
        fst: false,
        lst: true,
        cs: "→ ",
        title: e.title,
        meta: [jd(pv) + " " + e.start + "から", e.repeat ? REP[e.repeat] : "", e.note].filter(Boolean).join("・"),
        id: e.id,
      }),
    );
  (ix ? ix.due(ds) : S.tasks.filter((t) => t.due === ds)).forEach((t) =>
      out.push({
        kind: "task",
        s: t.time || "23:59",
        e: "",
        title: t.title,
        meta: [t.status === "doing" ? "作業中" : "", t.course, t.note].filter(Boolean).join("・"),
        id: t.id,
        done: t.done,
      }),
    );
  /* 取りかかる日：その日の「作業」。今日は、終わっていない過去の作業予定も持ち越して出す */
  const isTd = ds === today();
  S.tasks
    .filter(
      (t) =>
        !t.done && t.plan && t.due !== ds && (isTd ? t.plan <= ds : t.plan === ds) && (isTd || t.due >= ds),
    )
    .forEach((t) =>
      out.push({
        kind: "task",
        plan: true,
        s: "",
        e: "",
        tl: "作業",
        title: t.title,
        meta: [
          t.plan < ds ? jd(t.plan) + "から持ち越し" : "",
          "締切 " + jd(t.due) + " " + (t.time || "23:59"),
          t.course,
        ]
          .filter(Boolean)
          .join("・"),
        id: t.id,
      }),
    );
  /* 並び順：時刻 → 授業・予定・締切 → 件名（同じ時刻でも毎回同じ順） */
  const KO = { class: 0, event: 1, task: 2 };
  return out.sort(
    (a, b) =>
      (a.s || "00:00").localeCompare(b.s || "00:00") ||
      KO[a.kind] - KO[b.kind] ||
      String(a.title).localeCompare(String(b.title), "ja"),
  );
}
const toM = (t) => {
    const [a, b] = t.split(":").map(Number);
    return a * 60 + b;
  },
  fromM = (m) => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
/* 終わりの時刻。未定は設定の長さ（初期値1時間）後、開始と同じなら長さ0、開始より前の終了は日をまたぐ予定とみなしてその日は24:00まで
   （'24:00'は文字列比較でもどの時刻より後。翌日の分は itemsOn が「続き」として出す） */
const endOf = (s, e) => {
  if (!s) return e || "";
  if (e && e >= s) return e;
  if (e && e < s) return "24:00";
  return fromM(Math.min(toM(s) + (+cf("evLen") || 60), 1440));
};
const isNow = (ds, s, e) => !!s && ds === today() && s <= nowHM() && nowHM() < endOf(s, e);
const minsTo = (t) => toM(t) - toM(nowHM());
const minsToNextDay = (t) => 1440 - toM(nowHM()) + toM(t);
const leftEndM = (x) => (x.ov ? 1440 - toM(nowHM()) + toM(x.e) : minsTo(endOf(x.s, x.e)));
const endLabel = (x) => (x.ov ? "翌" + x.e : endOf(x.s, x.e));
const dur = (m) => (m >= 60 ? Math.floor(m / 60) + "時間" + (m % 60 ? (m % 60) + "分" : "") : m + "分");
const firstOf = (ds, ix) =>
  itemsOn(ds, ix).filter((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && !(x.lst && x.s === "00:00"))[0];
let lastNowH = "";
function rNow() {
  const td = today(),
    el = $("#nowbar");
  if (isSchedMode()) {
    const sc = curSched(),
      its = sc ? schedItemsOn(td, sc) : [],
      now = nowHM(),
      cur = its.filter((x) => x.start <= now && now < schedEnd(x)),
      nx = its.find((x) => x.start > now),
      parts = [];
    cur.forEach((x) => {
      const en = schedEnd(x),
        a = toM(x.start),
        b = toM(en),
        p = Math.max(0, Math.min(100, Math.round(((toM(now) - a) / Math.max(1, b - a)) * 100)));
      parts.push(
        html`<a href="#today" class="nb cur"><i class="pg" style="--p:${p}%"></i><b>進行中</b><span class="nt">${x.title}</span><span class="nm">${x.start}〜${en}・終了まで${dur(b - toM(now))}</span></a>`,
      );
    });
    if (nx)
      parts.push(
        html`<a href="#today" class="nb"><b>次</b><span class="nt">${nx.title}</span><span class="nm">${nx.start}から・開始まで${dur(minsTo(nx.start))}</span></a>`,
      );
    else if (!cur.length && sc && curView() !== "today") {
      const tm = addD(td, 1),
        f = schedItemsOn(tm, sc)[0];
      if (f)
        parts.push(
          html`<a href="#today" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.start}から</span></a>`,
        );
    }
    const nextH = String(html`${parts}`);
    if (lastNowH !== nextH) {
      el.innerHTML = nextH;
      lastNowH = nextH;
    }
    el.hidden = !parts.length;
    return;
  }
  const all = itemsOn(td) /* 今日の項目は1回だけ組み立てる */,
    it = all.filter((x) => x.kind !== "task" && x.s && !x.cancelled);
  const cur = it.filter((x) => isNow(td, x.s, x.e)),
    nx = it.filter((x) => x.s > nowHM())[0],
    due = S.tasks.filter((t) => !t.done && t.due === td && (t.time || "23:59") > nowHM()).sort(byDue)[0];
  const pg = (x) => {
    if (x.rng) return "";
    const a = toM(x.s),
      b = x.ov ? 1440 + toM(x.e) : toM(endOf(x.s, x.e)),
      p = Math.max(0, Math.min(100, Math.round(((toM(nowHM()) - a) / Math.max(1, b - a)) * 100)));
    return html`<i class="pg" style="--p:${p}%"></i>`;
  };
  const od = S.tasks
    .filter((t) => !t.done && (t.due < td || (t.due === td && (t.time || "23:59") <= nowHM())))
    .sort(byDue);
  const parts = [];
  if (od.length)
    parts.push(
      html`<a href="#tasks" class="nb hot"><b>期限切れ</b><span class="nt">${od[0].title}${od.length > 1 ? " ほか" + (od.length - 1) + "件" : ""}</span><span class="nm">${jd(od[0].due)} ${od[0].time || "23:59"}</span></a>`,
    );
  all
    .filter((x) => x.kind === "event" && !x.s)
    .forEach((x) =>
      parts.push(html`<a href="#today" class="nb"><b>今日</b><span class="nt">${x.title}</span><span class="nm">終日</span></a>`),
    );
  cur.forEach((x) =>
    parts.push(
      html`<a href="#today" class="nb cur">${pg(x)}<b>進行中</b><span class="nt">${x.title}</span><span class="nm">${
        x.rng ? x.rng : x.s + "〜" + endLabel(x) + "・終了まで" + dur(leftEndM(x))
      }</span></a>`,
    ),
  );
  if (nx)
    parts.push(
      html`<a href="#today" class="nb"><b>次</b><span class="nt">${nx.title}</span><span class="nm">${nx.s}から・開始まで${dur(minsTo(nx.s))}</span></a>`,
    );
  else if (!cur.length && curView() !== "today") {
    const tm = addD(td, 1),
      f = firstOf(tm);
    if (f)
      parts.push(
        html`<a href="#today" class="nb tmr"><b>明日</b><span class="nt">${f.title}</span><span class="nm">${jd(tm)} ${f.s}から・開始まで${dur(minsToNextDay(f.s))}</span></a>`,
      );
  }
  if (due && minsTo(due.time || "23:59") <= 360)
    parts.push(
      html`<a href="#tasks" class="nb hot"><b>締切</b><span class="nt">${due.title}</span><span class="nm">${due.time || "23:59"}締切・残り${dur(minsTo(due.time || "23:59"))}</span></a>`,
    );
  const nextH = String(html`${parts}`);
  if (lastNowH !== nextH) {
    el.innerHTML = nextH;
    lastNowH = nextH;
  }
  el.hidden = !parts.length;
}

/* ===== src/js/09-parts.js ===== */
/* 画面の部品：日の注記、予定の行、小さな一覧、課題の行、大事な予定 */
function dayNote(ds, ex, examSet) {
  const cd = classDay(ds, ex, examSet),
    h = hol(ds),
    n = cd.off
      ? "授業なし：" + cd.off
      : cd.exam
        ? "試験日（授業は表示していません）"
        : cd.pre
          ? "試験の前日（授業は休み）"
          : cd.swap
            ? DJ[DAYS.indexOf(cd.swap)] + "曜日の時間割で授業"
            : "";
  return [
    h && cd.off !== h ? "祝日：" + h : "",
    cd.ep && !cd.exam && !cd.pre ? "試験期間（試験のない日は通常授業）" : "",
    n,
  ]
    .filter(Boolean)
    .join("／");
}
const tagOf = (x) =>
  x.kind === "class"
    ? x.cancelled
      ? html`<span class="tag">休講</span>`
      : html`<span class="tag cls" style="--c:${x.c || "#888"}">授業</span>`
    : x.kind === "task"
      ? x.plan
        ? ""
        : html`<span class="tag due">締切</span>`
      : html`<span class="tag">予定</span>`;
/* 時刻の欄：itemsOn が作った tl（HTML）があればそれ、なければ開始〜終了 */
const timeCell = (x) =>
  x.tl != null ? x.tl : html`${x.s || "終日"}${x.e ? html`<small>〜${x.e}</small>` : ""}`;
function agendaHTML(ds, opt) {
  opt = opt || {};
  const ix = opt.ix,
    it = itemsOn(ds, ix).filter((x) => !(opt.noClass && x.kind === "class")),
    isT = ds === today(),
    n = nowHM(),
    nt = opt.noClass ? "" : dayNote(ds, ix && ix.ex, ix && ix.exam),
    nh = nt ? html`<p class="dnote">${nt}</p>` : "";
  const nextDayRow = () => {
    if (!(opt.gaps && isT)) return "";
    const hasCur = it.some((x) => x.kind !== "task" && !x.cancelled && !x.allday && isNow(ds, x.s, x.e)),
      hasNext = it.some((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday && x.s > n);
    if (hasCur || hasNext) return "";
    const tm = addD(ds, 1),
      f = firstOf(tm, ix);
    if (!f) return "";
    return html`<li class="nextday" tabindex="0" role="button" data-k="${f.kind}" data-id="${f.id || f.key}" data-ds="${tm}"><div class="t">明日<small>${f.s}から</small></div><div><div class="ti">${tagOf(f)}${f.title}</div><div class="meta">開始まで${dur(minsToNextDay(f.s))}</div></div></li>`;
  };
  const ndRow = nextDayRow();
  if (!it.length) return html`${nh}<div class="empty">予定はありません。</div>${ndRow}`;
  let rows = it;
  /* 今日の空き時間（30分以上、これから来るもの）。最初の空きには締切が一番近い課題を添える */
  const rowOrd = (x) => (x.gap ? 2 : x.nowl ? 1 : 0);
  const byRow = (a, b) => (a.s || "00:00").localeCompare(b.s || "00:00") || rowOrd(a) - rowOrd(b);
  if (opt.gaps && isT && cf("gaps")) {
    const tl = it
        .filter((x) => x.kind !== "task" && !x.cancelled && x.s && !x.allday)
        .sort((a, b) => a.s.localeCompare(b.s)),
      gaps = [],
      minGap = +cf("gapMin") || 30,
      maxGap = Math.max(minGap, 240);
    let end = n >= "07:00" && n < "23:00" ? n : "";
    tl.forEach((x) => {
      const st = end && end > n ? end : end ? n : "";
      const diff = st && x.s > st ? toM(x.s) - toM(st) : 0;
      if (diff >= minGap && diff <= maxGap) gaps.push({ gap: true, s: st, from: st, e: x.s });
      const e2 = endOf(x.s, x.e);
      if (!end || e2 > end) end = e2;
    });
    if (gaps.length) {
      gaps[0].sug = S.tasks.filter((t) => !t.done).sort(byDue)[0];
      rows = it.concat(gaps).sort(byRow);
    }
  }
  if (opt.gaps && isT && !it.some((x) => x.kind !== "task" && !x.cancelled && isNow(ds, x.s, x.e)))
    rows = rows.concat([{ nowl: true, s: n }]).sort(byRow);
  return html`${nh}${rows.map((x) => {
    if (x.nowl) return html`<li class="nowl" aria-label="現在時刻 ${x.s}"><span>いま ${x.s}</span></li>`;
    if (x.gap)
      return html`<li class="gap"><div class="t">空き</div><div class="meta">${x.from}〜${x.e}（${dur(toM(x.e) - toM(x.from))}）${
        x.sug
          ? html`・<span class="sug" data-k="task" data-id="${x.sug.id}" tabindex="0" role="button">「${x.sug.title}」（締切 ${jd(x.sug.due)}）に使えます</span>`
          : ""
      }</div></li>`;
    const cur = x.kind !== "task" && !x.cancelled && isNow(ds, x.s, x.e),
      past = isT && x.s && (x.kind === "task" ? x.s : endOf(x.s, x.e)) <= n && !cur;
    return html`<li tabindex="0" class="${(cur ? "now" : past ? "past" : "") + (x.done ? " done" : "") + (x.cancelled ? " cx" : "")}" data-k="${x.kind}" data-id="${x.id || x.key}" data-ds="${ds}"><div class="t">${timeCell(x)}</div><div><div class="ti">${
      cur ? html`<span class="live">${x.rng ? "進行中" : "進行中・終了まで" + dur(leftEndM(x))}</span>` : ""
    }${tagOf(x)}${x.warn ? html`<span class="tag due">欠席 ${x.warn}</span>` : ""}${x.title}</div>${
      x.meta ? html`<div class="meta">${lk(x.meta)}</div>` : ""
    }</div></li>`;
  })}${ndRow}`;
}
/* 明日・週ビュー用の小さな一覧 */
function miniHTML(ds, ix) {
  const it = itemsOn(ds, ix);
  if (!it.length) return html`<li class="none">予定なし</li>`;
  return html`${it.map(
    (x) =>
      html`<li tabindex="0" role="button" class="${(x.cancelled ? "cx" : "") + (x.done ? " done" : "")}" data-k="${x.kind}" data-id="${x.id || x.key}" data-ds="${ds}"><span class="mt${x.kind === "task" && !x.plan ? " k" : ""}">${
        x.plan
          ? "作業"
          : x.kind === "task"
            ? "締 " + x.s
            : x.allday
              ? "終日"
              : x.lst && x.s === "00:00" && x.e && x.e !== "24:00"
                ? "〜" + x.e
                : x.s || "終日"
      }</span><span class="mn">${x.kind === "class" ? html`<i class="dot" style="--c:${x.c || "#888"}"></i>` : ""}${
        x.cancelled ? "休講 " : ""
      }${x.title}</span></li>`,
  )}`;
}
function leftChip(t) {
  const n = daysLeft(t.due);
  if (t.done) return "";
  if (n < 0) return html`<span class="left over">${-n}日超過</span>`;
  if (n === 0) {
    const m = minsTo(t.time || "23:59");
    if (m <= 0) return html`<span class="left over">${m < 0 ? dur(-m) + "超過" : "締切超過"}</span>`;
    return html`<span class="left hot">残り${dur(m)}</span>`;
  }
  return html`<span class="left${n <= +cf("hotDays") ? " hot" : ""}">あと${n}日</span>`;
}
function taskRow(t) {
  return html`<li class="${t.done ? "done" : ""}"><label class="chk-w"><input type="checkbox" data-chk="${t.id}" ${t.done ? "checked" : ""} aria-label="「${t.title}」を${t.done ? "未完了に戻す" : "完了にする"}"></label><div><div class="ti">${
    !t.done
      ? html`<button type="button" class="stb" data-st="${t.id}" aria-pressed="${String(t.status === "doing")}" title="押すと切り替わります">${t.status === "doing" ? "作業中" : "未着手"}</button>`
      : ""
  }<span data-k="task" data-id="${t.id}" tabindex="0" role="button">${t.title}</span></div><div class="meta" data-k="task" data-id="${t.id}">${jd(t.due)} ${t.time || "23:59"}${t.course ? "・" + t.course : ""}${
    t.plan && !t.done ? "・作業予定 " + jd(t.plan) : ""
  }</div></div>${leftChip(t)}</li>`;
}
const byDue = (a, b) => (a.due + (a.time || "23:59")).localeCompare(b.due + (b.time || "23:59"));

function rImp() {
  if (!cf("imp")) {
    $("#imp").innerHTML = "";
    return;
  }
  const td = today(),
    a = S.events
      .filter((e) => (e.imp || isExam(e)) && !e.repeat && evEnd(e) >= td && daysLeft(e.date) <= 60)
      .sort((a, b) => (a.date + (a.start || "")).localeCompare(b.date + (b.start || "")))
      .slice(0, 6);
  $("#imp").innerHTML = a.length
    ? html`<h2 class="h2s">大事な予定</h2><ul class="dl">${a.map((e) => {
        const n = daysLeft(e.date);
        return html`<li class="imp"><div data-k="event" data-id="${e.id}" tabindex="0" role="button"><div class="ti">${e.title}</div><div class="meta">${jd(e.date)}${e.start ? " " + e.start : ""}</div></div><span class="left${n <= 3 ? " hot" : ""}">${n < 0 ? "開催中" : n === 0 ? "今日" : "あと" + n + "日"}</span></li>`;
      })}</ul>`
    : "";
}

/* ===== src/js/10-view-today-week.js ===== */
/* 画面：今日・週 */
function rToday() {
  const t0 = today(),
    t = addD(t0, view.agOff),
    scMode = isSchedMode();
  {
    const d = pd(t),
      rel =
        view.agOff === 0
          ? "今日"
          : view.agOff === 1
            ? "明日"
            : view.agOff === -1
              ? "昨日"
              : Math.abs(view.agOff) + "日" + (view.agOff > 0 ? "後" : "前"),
      el = $("#ag-t");
    el.innerHTML = html`<span class="ag-rel${view.agOff === 0 ? " is-today" : ""}">${rel}</span><span class="ag-main"><b>${d.getDate()}</b><span class="ag-sub">${d.getMonth() + 1}月<br>${WJ[d.getDay()]}曜</span></span>`;
    el.setAttribute("aria-label", rel + " " + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + WJ[d.getDay()] + "曜日");
  }
  $("#agt").hidden = !view.agOff;
  $("#ag").hidden = scMode;
  $("#ag-vt").hidden = !scMode;
  $("#today-side-tt").hidden = scMode;
  $("#today-side-sc").hidden = !scMode;
  $$("#v-today .tt-only").forEach((b) => {
    b.hidden = scMode || !view.agOff;
    b.dataset.ds = t;
  });
  $$("#v-today .sc-only").forEach((b) => (b.hidden = !scMode || !curSched()));
  $("#ag-bar").hidden = scMode ? !curSched() : !view.agOff;
  if (scMode) {
    rTodaySched(t);
    return;
  }
  $("#ag-sc-bar").hidden = true;
  const ix = dayIndex();
  $("#ag").innerHTML = agendaHTML(t, { gaps: true, ix });
  rImp();
  const sd = +cf("soonDays") || 14,
    s = S.tasks.filter((x) => !x.done && daysLeft(x.due) <= sd).sort(byDue);
  $("#soon-wrap").classList.toggle("is-empty", !s.length);
  $("#soon-t").textContent = s.length ? "迫っている締切（" + s.length + "）" : "迫っている締切";
  $("#soon").innerHTML = s.length
    ? html`${s.map(taskRow)}`
    : html`<li class="meta note">${sd}日以内の締切はありません。</li>`;
  const tmOn = !!cf("tmr");
  $("#tm-wrap").hidden = !tmOn;
  if (!tmOn) return;
  const tm = addD(t, 1),
    nt = dayNote(tm, ix.ex, ix.exam);
  $("#tm-t").textContent = (view.agOff ? "次の日 " : "明日 ") + jd(tm);
  $("#tm-n").innerHTML = nt ? html`<p class="dnote">${nt}</p>` : "";
  $("#tm").innerHTML = miniHTML(tm, ix);
}
/* 週の始まり（設定。0=日曜、1=月曜）。週画面・カレンダー・「今週／来週」の解釈で共通 */
const wsDay = () => +cf("wstart") || 0;
const wkOf = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() - wsDay() + 7) % 7));
  return x;
};
function rWeek() {
  /* 設定で週の始まりが変わったら、見ていた週の真ん中の日を含む週に合わせ直す */
  if (!view.wk0) view.wk0 = wkOf(new Date());
  else if (view.wk0.getDay() !== wsDay()) view.wk0 = wkOf(pd(addD(ymd(view.wk0), 3)));
  const td = today(),
    w0 = ymd(view.wk0),
    ds7 = [0, 1, 2, 3, 4, 5, 6].map((i) => addD(w0, i)),
    scMode = isSchedMode();
  $("#wt").textContent = jd(w0) + " 〜 " + jd(addD(w0, 6));
  $("#thisw").hidden = w0 === ymd(wkOf(new Date()));
  $("#wk").hidden = scMode;
  $("#wk-vt").hidden = !scMode;
  if (scMode) {
    rWeekSched(w0, ds7);
    return;
  }
  $("#w-evjump").hidden = true;
  /* 2日以上続く同じ注記（試験期間など）は週の見出しの下に1回だけ出す */
  const ix = dayIndex(),
    nts = ds7.map((d) => dayNote(d, ix.ex, ix.exam).split("／").filter(Boolean)),
    cnt = {};
  nts.forEach((a) => a.forEach((p) => (cnt[p] = (cnt[p] || 0) + 1)));
  const wide = Object.keys(cnt).filter((p) => cnt[p] >= 2),
    md = (d) => {
      const x = pd(d);
      return x.getMonth() + 1 + "/" + x.getDate();
    };
  $("#wnote").innerHTML = html`${wide.map(
    (p) =>
      html`<p class="dnote">${p}（${ds7
        .filter((d, i) => nts[i].includes(p))
        .map(md)
        .join("・")}）</p>`,
  )}`;
  $("#wk").innerHTML = html`${ds7.map((ds, i) => {
    const nt = nts[i].filter((p) => !wide.includes(p)).join("／"),
      g = pd(ds).getDay();
    return html`<div class="wcol${ds === td ? " wtd" : ""}"><div class="wh"><span class="wd-h"><b class="${g === 0 || hol(ds) ? "sun" : g === 6 ? "sat" : ""}">${jd(ds)}</b>${
      ds === td ? html`<span class="wt-tag">今日</span>` : ""
    }</span><button class="ghost wadd" data-new="event" data-ds="${ds}" aria-label="${jd(ds)}に予定を追加">＋</button></div>${
      nt ? html`<p class="dnote">${nt}</p>` : ""
    }<ul class="mini">${miniHTML(ds, ix)}</ul></div>`;
  })}`;
}

/* ===== src/js/11-view-schedule.js ===== */
/* タイムスケジュールモード：バーチカル時間軸、イベント管理、今日・週の専用描画 */
const schedEnd = (it) => {
  if (!it || !it.start) return "";
  if (it.end && (it.end === "24:00" || it.end > it.start)) return it.end;
  return fromM(Math.min(toM(it.start) + (+cf("evLen") || 60), 1440));
};
function curSched() {
  const list = S.schedules || [];
  if (!list.length) return null;
  const sid = cf("schedId");
  if (sid) {
    const hit = list.find((x) => x.id === sid);
    if (hit) return hit;
  }
  const td = today();
  return (
    list.find((x) => x.start <= td && td <= x.end) ||
    list.filter((x) => x.start > td).sort((a, b) => a.start.localeCompare(b.start))[0] ||
    list[list.length - 1]
  );
}
function schedDays(sc) {
  if (!sc) return [];
  const out = [];
  for (let d = sc.start, n = 0; d <= sc.end && n < 31; d = addD(d, 1), n++) out.push(d);
  return out;
}
function schedDayNum(sc, ds) {
  if (!sc || ds < sc.start || ds > sc.end) return 0;
  return Math.round((pd(ds).getTime() - pd(sc.start).getTime()) / 864e5) + 1;
}
function schedItemsOn(ds, sc) {
  sc = sc || curSched();
  if (!sc) return [];
  return sc.items
    .filter((it) => it.date === ds)
    .slice()
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        schedEnd(b).localeCompare(schedEnd(a)) ||
        String(a.title).localeCompare(String(b.title), "ja"),
    );
}
/* 次の項目の既定の開始・終了時刻（その日の最後の項目の直後、なければ 09:00〜10:00。23:59以降に空きがなければ空欄） */
function nextSchedSlot(sc, ds) {
  const its = schedItemsOn(ds, sc);
  if (!its.length) return { start: "09:00", end: "10:00" };
  let lastM = 0;
  its.forEach((it) => {
    const em = toM(schedEnd(it));
    if (em > lastM) lastM = em;
  });
  if (lastM >= 23 * 60 + 59) return { start: "", end: "" };
  const sM = lastM,
    eM = Math.min(sM + (+cf("evLen") || 60), 23 * 60 + 59);
  return { start: fromM(sM), end: fromM(eM) };
}
/* 重なる時間ブロックを横並びに配置する */
function layoutDayBlocks(items) {
  const blocks = items.map((it) => {
    const end = schedEnd(it),
      sM = toM(it.start),
      eM = Math.max(sM + 15, toM(end));
    return { it, end, sM, eM, col: 0, cols: 1 };
  });
  const finish = (cl) => {
    const ends = [];
    cl.forEach((b) => {
      let c = ends.findIndex((e) => e <= b.sM);
      if (c < 0) {
        c = ends.length;
        ends.push(b.eM);
      } else ends[c] = b.eM;
      b.col = c;
    });
    const total = ends.length || 1;
    cl.forEach((b) => (b.cols = total));
  };
  let cl = [],
    maxEnd = -1;
  blocks.forEach((b) => {
    if (cl.length && b.sM >= maxEnd) {
      finish(cl);
      cl = [];
      maxEnd = -1;
    }
    cl.push(b);
    if (b.eM > maxEnd) maxEnd = b.eM;
  });
  if (cl.length) finish(cl);
  return blocks;
}
function calcHourRange(items) {
  if (!items.length) return [8, 22];
  let lo = 24,
    hi = 0;
  items.forEach((it) => {
    const sH = Math.floor(toM(it.start) / 60),
      eH = Math.ceil(toM(schedEnd(it)) / 60);
    if (sH < lo) lo = sH;
    if (eH > hi) hi = eH;
  });
  lo = Math.max(0, lo - 1);
  hi = Math.min(24, hi + 1);
  if (hi - lo < 8) {
    hi = Math.min(24, lo + 8);
    if (hi - lo < 8) lo = Math.max(0, hi - 8);
  }
  return [lo, hi];
}
/* 共通バーチカル時間軸（今日=1列、週=7列、タイムスケジュール=イベント全日程） */
function vtimelineHTML(days, sc, opt) {
  opt = opt || {};
  const mode = opt.mode || "event",
    editable = !!opt.editable,
    showAdd = !!opt.showAdd,
    td = today(),
    now = nowHM(),
    nowM = toM(now),
    byDay = days.map((ds) => schedItemsOn(ds, sc)),
    all = byDay.flat(),
    [loH, hiH] = calcHourRange(all),
    hrs = hiH - loH,
    startM = loH * 60,
    totalM = hrs * 60,
    hourNums = [];
  for (let h = loH; h < hiH; h++) hourNums.push(h);
  const head =
    mode === "day"
      ? ""
      : html`<div class="vt-head"><div class="vt-corner" aria-hidden="true"></div>${days.map((ds) => {
          const g = pd(ds).getDay(),
            dn = schedDayNum(sc, ds),
            cls = (ds === td ? "wtd " : "") + (dn ? "in-ev" : "");
          return html`<div class="vt-dh ${cls}"><div class="vt-dh-t">${
            dn ? html`<span class="vt-dayn">${dn}日目</span>` : ""
          }<b class="${g === 0 || hol(ds) ? "sun" : g === 6 ? "sat" : ""}">${jd(ds)}</b>${
            ds === td ? html`<span class="vt-tdb">今日</span>` : ""
          }</div>${
            showAdd
              ? html`<button type="button" class="ghost wadd" data-new="sched-item" data-ds="${ds}" aria-label="${jd(ds)}に項目を追加">＋</button>`
              : ""
          }</div>`;
        })}</div>`;
  const axis = html`<div class="vt-axis" aria-hidden="true">${hourNums.map(
    (h) => html`<div class="vt-al"><span>${pad(h)}:00</span></div>`,
  )}<span class="vt-al-end">${pad(hiH)}:00</span></div>`;
  const cols = days.map((ds, idx) => {
    const isT = ds === td,
      blocks = layoutDayBlocks(byDay[idx]),
      dn = schedDayNum(sc, ds);
    const slots = hourNums.map((h) => {
      const hm = pad(h) + ":00";
      return editable
        ? html`<button type="button" class="vt-hr vt-slot" data-slot="${ds}|${hm}" aria-label="${jd(ds)} ${hm}に項目を追加"><span>＋ ${hm}</span></button>`
        : html`<div class="vt-hr" aria-hidden="true"></div>`;
    });
    const itemsH = blocks.map((b) => {
      const it = b.it,
        end = b.end,
        durM = Math.max(15, toM(end) - toM(it.start)),
        cur = isT && it.start <= now && now < end,
        past = isT && end <= now && !cur,
        short = durM < 35,
        topPct = ((b.sM - startM) / totalM) * 100,
        hPct = ((b.eM - b.sM) / totalM) * 100,
        lPct = (b.col / b.cols) * 100,
        wPct = 100 / b.cols,
        st =
          "top:" +
          topPct.toFixed(3) +
          "%;height:" +
          hPct.toFixed(3) +
          "%;left:calc(" +
          lPct.toFixed(3) +
          "% + 2px);width:calc(" +
          wPct.toFixed(3) +
          "% - 4px);" +
          (it.color ? "--c:" + it.color + ";" : "");
      return html`<button type="button" class="vtb${(it.color ? " col" : "") + (cur ? " now" : past ? " past" : "") + (short ? " short" : "")}" data-scitem="${sc.id}|${it.id}" data-ds="${ds}"${
        editable ? raw(' data-edit="1"') : ""
      } style="${st}" aria-label="${it.start}から${end} ${it.title}${it.place ? " " + it.place : ""}">${
        cur ? html`<span class="vt-bd">進行中</span>` : ""
      }<span class="vt-tm">${it.start}${short ? "" : "〜" + end}</span><span class="vt-ti">${it.title}</span>${
        it.place && durM >= 40 ? html`<span class="vt-pl">${it.place}</span>` : ""
      }</button>`;
    });
    const nowLine =
      isT && nowM >= startM && nowM <= hiH * 60
        ? html`<div class="vt-now" style="top:${(((nowM - startM) / totalM) * 100).toFixed(3)}%" aria-label="現在時刻 ${now}">${
            mode === "day" ? html`<span>いま ${now}</span>` : ""
          }</div>`
        : "";
    return html`<div class="vt-col${(isT ? " wtd" : "") + (dn ? " in-ev" : "")}">${slots}<div class="vt-items">${itemsH}${nowLine}</div></div>`;
  });
  return html`<div class="vt-wrap"><div class="vt vt-${mode}${editable ? " vt-ed" : ""}" style="--vt-cols:${days.length};--vt-hrs:${hrs}">${head}<div class="vt-body">${axis}<div class="vt-cols">${cols}</div></div></div></div>`;
}
/* タイムスケジュールモード：今日の画面 */
function rTodaySched(t) {
  const sc = curSched(),
    bar = $("#ag-sc-bar"),
    vt = $("#ag-vt"),
    side = $("#today-side-sc");
  if (!sc) {
    bar.hidden = true;
    bar.innerHTML = "";
    vt.innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span><button type="button" class="pri" data-new="sched-event">＋イベントを作成</button></div>`;
    side.innerHTML = html`<h2>イベント日程</h2><p class="empty">イベントを作成すると、日程ごとの概要がここに表示されます。</p>`;
    return;
  }
  const days = schedDays(sc),
    dayItems = schedItemsOn(t, sc);
  bar.hidden = false;
  bar.innerHTML = html`<div class="sc-bar-hd"><strong>${sc.name}</strong><span class="meta">${jd(sc.start)}${
    sc.end !== sc.start ? " 〜 " + jd(sc.end) : ""
  }（${days.length}日間）</span></div><div class="sc-pills">${days.map((ds, i) => {
    const active = ds === t;
    return html`<button type="button" class="sc-pill" data-jump="${ds}" aria-pressed="${String(active)}"><b>${i + 1}日目</b><span>${jd(ds)}</span></button>`;
  })}</div>`;
  if (!dayItems.length) {
    const inEv = t >= sc.start && t <= sc.end;
    vt.innerHTML = html`<div class="empty-act"><span>${
      inEv ? jd(t) + " の項目はまだありません。" : "この日は「" + sc.name + "」の期間外です。"
    }</span><span class="empty-btns">${
      !inEv ? html`<button type="button" class="pri" data-jump="${sc.start}">1日目（${jd(sc.start)}）を見る</button>` : ""
    }<button type="button" data-new="sched-item" data-ds="${t}">＋この日に項目を追加</button></span></div>`;
  } else {
    vt.innerHTML = vtimelineHTML([t], sc, { mode: "day", editable: false, showAdd: false });
  }
  /* 右欄：イベント全日程の概要（1タップで日切替）＋ 次の日の予定 */
  const ovRows = days.map((ds, i) => {
    const its = schedItemsOn(ds, sc),
      maxEnd = its.reduce((m, it) => {
        const e = schedEnd(it);
        return e > m ? e : m;
      }, ""),
      span = its.length ? its[0].start + "〜" + maxEnd : "項目なし",
      cur = ds === t;
    return html`<li class="${cur ? "cur" : ""}"><button type="button" class="sc-ovb" data-jump="${ds}" aria-current="${
      cur ? "date" : "false"
    }"><span class="sc-ovd"><b>${i + 1}日目</b> ${jd(ds)}</span><span class="sc-ovm">${its.length ? its.length + "件・" + span : span}</span></button></li>`;
  });
  const tm = addD(t, 1),
    tmIts = schedItemsOn(tm, sc),
    tmBlock = html`<h2 class="h2s">${view.agOff ? "次の日 " : "明日 "}${jd(tm)}</h2><ul class="mini">${
      tmIts.length
        ? tmIts.map(
            (it) =>
              html`<li tabindex="0" role="button" data-scitem="${sc.id}|${it.id}" data-ds="${tm}"><span class="mt">${it.start}</span><span class="mn">${
                it.color ? html`<i class="dot" style="--c:${it.color}"></i>` : ""
              }${it.title}</span></li>`,
          )
        : html`<li class="none">予定なし</li>`
    }</ul>`;
  side.innerHTML = html`<h2>${sc.name} の日程</h2><ul class="sc-ov">${ovRows}</ul>${tmBlock}`;
}
/* タイムスケジュールモード：週の画面 */
function rWeekSched(w0, ds7) {
  const sc = curSched(),
    box = $("#wk-vt"),
    jb = $("#w-evjump");
  $("#wnote").innerHTML = "";
  if (!sc) {
    jb.hidden = true;
    box.innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span><button type="button" class="pri" data-new="sched-event">＋イベントを作成</button></div>`;
    return;
  }
  const inWeek = ds7.some((d) => d >= sc.start && d <= sc.end);
  jb.hidden = inWeek;
  jb.textContent = "「" + sc.name + "」の週へ";
  box.innerHTML = vtimelineHTML(ds7, sc, { mode: "week", editable: false, showAdd: true });
}
/* タイムスケジュール画面（イベント全日程のバーチカル表示＋編集モード） */
function syncScEditBtn() {
  const b = $("#sc-edit"),
    p = $("#sc-edit-panel"),
    ab = $("#sc-add-item"),
    eb = $("#sc-ev-edit"),
    has = !!(S.schedules && S.schedules.length);
  if (b) {
    b.hidden = !has;
    b.textContent = view.scEdit ? "編集を終了" : "編集";
    b.setAttribute("aria-pressed", String(view.scEdit));
    b.classList.toggle("pri", view.scEdit);
  }
  if (ab) ab.hidden = !has;
  if (eb) eb.hidden = !has;
  if (p) p.hidden = !view.scEdit || !has;
}
function rSchedList(force) {
  const box = $("#sc-list");
  if (!box || (!force && box.contains(document.activeElement))) return;
  box.innerHTML = html`${(S.schedules || []).map(
    (sc) =>
      html`<div class="trow sc-erow" data-scid="${sc.id}"><input data-scf="name" value="${sc.name}" aria-label="イベント名"><input type="date" data-scf="start" value="${sc.start}" aria-label="開始日"><input type="date" data-scf="end" value="${sc.end}" aria-label="終了日"><button type="button" class="danger-btn" data-scdel aria-label="${sc.name}を削除">削除</button></div>`,
  )}`;
}
function rSched() {
  syncScEditBtn();
  const list = S.schedules || [],
    sc = curSched();
  $("#sc-seg").innerHTML = html`${list.map(
    (s) => html`<button type="button" data-sc="${s.id}" aria-pressed="${String(s === sc)}">${s.name}</button>`,
  )}`;
  if (!sc) {
    $("#sc-r").textContent = "合宿・旅行・学園祭など、数日間の特別イベント用タイムスケジュールを作成できます。";
    $("#sc-body").innerHTML = html`<div class="empty-act"><span>タイムスケジュール（イベント）がまだありません。</span><button type="button" class="pri" data-new="sched-event">＋イベントを作成</button></div>`;
    rSchedList();
    return;
  }
  const days = schedDays(sc),
    td = today(),
    live = sc.start <= td && td <= sc.end;
  $("#sc-r").textContent =
    jd(sc.start) +
    (sc.end !== sc.start ? " 〜 " + jd(sc.end) : "") +
    "（" +
    days.length +
    "日間）・項目 " +
    sc.items.length +
    "件" +
    (live ? "（開催中）" : "") +
    (view.scEdit ? "　※時間帯を押すと項目を追加できます" : "");
  $("#sc-body").innerHTML = html`${vtimelineHTML(days, sc, {
    mode: "event",
    editable: view.scEdit,
    showAdd: true,
  })}${
    !view.scEdit && !sc.items.length
      ? html`<div class="empty-act"><span>まだ項目がありません。</span><span class="empty-btns"><button type="button" class="pri" data-new="sched-item" data-ds="${sc.start}">＋項目を追加</button><button type="button" id="sc-go-edit">時間帯から追加する</button></span></div>`
      : ""
  }`;
  rSchedList();
}
/* タイムスケジュール画面の操作 */
$("#sc-edit").addEventListener("click", () => {
  view.scEdit = !view.scEdit;
  keepFocus(rSched);
});
$("#sc-ev-edit").addEventListener("click", () => {
  const sc = curSched();
  if (sc) openMd("sched-event", sc.id, null, { edit: true });
});
$("#sc-body").addEventListener("click", (e) => {
  if (e.target.id === "sc-go-edit") {
    view.scEdit = true;
    keepFocus(rSched);
    return;
  }
  const sl = e.target.closest("[data-slot]");
  if (sl) {
    const [ds, hm] = sl.dataset.slot.split("|"),
      sc = curSched();
    if (!sc) return;
    const endH = Math.min(toM(hm) + (+cf("evLen") || 60), 23 * 60 + 59);
    openMd("sched-item", null, ds, { scId: sc.id, start: hm, end: fromM(endH), edit: true });
  }
});
$("#w-evjump").addEventListener("click", () => {
  const sc = curSched();
  if (!sc) return;
  view.wk0 = wkOf(pd(sc.start));
  keepFocus(rWeek);
});
$("#add-sc").addEventListener("click", () => openMd("sched-event", null));
$("#sc-list").addEventListener("change", (e) => {
  const t = e.target,
    f = t.dataset.scf,
    row = t.closest("[data-scid]");
  if (!f || !row) return;
  const sc = (S.schedules || []).find((x) => x.id === row.dataset.scid);
  if (!sc) return;
  const v = t.value.trim();
  if (f === "name" ? !v : !reD.test(v)) {
    t.value = sc[f];
    return;
  }
  if ((f === "start" && v > sc.end) || (f === "end" && v < sc.start)) {
    t.value = sc[f];
    toast("開始日は終了日以前にしてください", false);
    return;
  }
  const ns = f === "start" ? v : sc.start,
    ne = f === "end" ? v : sc.end,
    span = Math.round((pd(ne).getTime() - pd(ns).getTime()) / 864e5) + 1;
  if (span > 31) {
    t.value = sc[f];
    toast("イベントの期間は31日以内にしてください", false);
    return;
  }
  const out = sc.items.filter((it) => it.date < ns || it.date > ne);
  if (out.length) {
    t.value = sc[f];
    toast("期間外になる項目が " + out.length + "件あります（例：" + jd(out[0].date) + "）。先に項目を移動または削除してください", false);
    return;
  }
  snap();
  sc[f] = v;
  S.schedules.sort((a, b) => a.start.localeCompare(b.start));
  save();
  toast("保存しました", true);
});
$("#sc-list").addEventListener("focusout", (e) => {
  if (!$("#sc-list").contains(e.relatedTarget)) setTimeout(rSchedList, 0);
});
$("#sc-list").addEventListener("click", (e) => {
  const d = e.target.closest("[data-scdel]");
  if (!d) return;
  const id = d.closest("[data-scid]").dataset.scid,
    sc = (S.schedules || []).find((x) => x.id === id);
  if (!sc) return;
  const go = () => {
    snap();
    S.schedules = S.schedules.filter((x) => x.id !== id);
    if (cf("schedId") === id) S.cfg = Object.assign({}, S.cfg, { schedId: "" });
    if (!S.schedules.length) view.scEdit = false;
    save();
    rSchedList(true);
    toast("「" + sc.name + "」を削除しました", true);
  };
  if (sc.items.length)
    ask(
      "「" + sc.name + "」を削除しますか？",
      "このイベントに含まれる " + sc.items.length + "件の項目もすべて削除されます。直後なら「元に戻す」で戻せます。",
      "削除する",
      go,
      null,
      { danger: true },
    );
  else go();
});

/* ===== src/js/11-view-timetable.js ===== */
/* 画面：時間割とクオーター編集 */
function syncTTEditBtn() {
  const b = $("#tt-edit"),
    p = $("#tt-edit-panel");
  if (b) {
    b.textContent = view.ttEdit ? "編集を終了" : "編集モード";
    b.setAttribute("aria-pressed", String(view.ttEdit));
    b.classList.toggle("pri", view.ttEdit);
  }
  if (p) p.hidden = !view.ttEdit;
}
function rTT() {
  syncTTEditBtn();
  const term = curTerm();
  $("#seg").innerHTML = html`${S.terms.map(
    (t) => html`<button data-term="${t.id}" aria-pressed="${String(t === term)}">${t.name}</button>`,
  )}`;
  $("#tt-r").textContent = term
    ? jd(term.start) + " 〜 " + jd(term.end) + (termOf(today()) === term ? "（今のクオーター）" : "")
    : "";
  if (!term) {
    $("#tt").innerHTML = html`<div class="empty">クオーターがありません。${view.ttEdit ? "下の「クオーターの期間」から追加してください。" : "「編集モード」から追加できます。"}</div>`;
    rTerms();
    return;
  }
  const td = today(),
    cd = classDay(td),
    live = cd.term === term && cd.k,
    tk = termOf(td) === term ? cd.k || dayKey(new Date()) : null,
    n = nowHM();
  const cxd = (k) => !!(S.ovr[ovk(td, k)] || {}).cancel,
    oc = Object.create(null);
  S.tasks.forEach((t) => {
    if (!t.done && t.course) oc[t.course] = (oc[t.course] || 0) + 1;
  });
  let nowI = -1,
    nxI = -1;
  if (live) {
    S.periods.forEach((p, i) => {
      if (p.s <= n && n < p.e) nowI = i;
    });
    S.periods.forEach((p, i) => {
      const k = cd.k + "-" + (i + 1);
      if (nxI < 0 && p.s > n && term.classes[k] && !cxd(k)) nxI = i;
    });
    if (nowI >= 0 && term.classes[cd.k + "-" + (nowI + 1)] && !cxd(cd.k + "-" + (nowI + 1))) nxI = -1;
  }
  /* 土日に授業のないクオーターは平日5列（「土日」で切り替え） */
  const hasWE = Object.keys(term.classes).some((k) => /^(sat|sun)-/.test(k)),
    weOn = cf("we") === "always",
    DS = hasWE || weOn ? DAYS : DAYS.slice(0, 5);
  const wb = $("#we");
  wb.checked = hasWE || weOn;
  wb.disabled = hasWE;
  wb.parentElement.title = hasWE ? "このクオーターは土日に授業があるので常に表示します" : "";
  const head = html`<thead><tr><th class="p"></th>${DS.map((k) => {
    const i = DAYS.indexOf(k);
    return html`<th class="${(k === tk ? "today " : "") + (i === 5 ? "sat" : i === 6 ? "sun" : "")}"${
      k === tk ? raw(' aria-current="date"') : ""
    } aria-label="${DJ[i]}曜${k === tk ? "（今日）" : ""}"><span class="wd">${DJ[i]}</span>${
      k === tk ? html`<span class="tt-td">今日</span>` : ""
    }</th>`;
  })}</tr></thead>`;
  let L = 0;
  S.periods.forEach((p, i) => {
    if (DS.some((d) => term.classes[d + "-" + (i + 1)])) L = i + 1;
  });
  const baseN = Math.max(L, 1),
    showN = view.ttEdit ? S.periods.length : baseN;
  const cell = (d, i) => {
    const k = d + "-" + (i + 1),
      c = term.classes[k],
      f = c && c.name,
      isT = d === tk && live,
      cx = isT && f && cxd(k);
    const st = cx ? " cx" : isT && i === nowI && f ? " now" : isT && i === nxI ? " nx" : "";
    /* 同じ授業が続くコマ（1-2限など）は上下をつなげて見せる */
    const pv = term.classes[d + "-" + i],
      nx2 = term.classes[d + "-" + (i + 2)],
      jt = !!(f && i > 0 && pv && pv.name === c.name),
      jb = !!(f && i + 1 < showN && nx2 && nx2.name === c.name),
      jn = (jt ? " jt" : "") + (jb ? " jb" : "");
    if (!view.ttEdit && !f)
      return html`<td class="${d === tk ? "tcol" : ""}"><div class="cell emp" aria-hidden="true"></div></td>`;
    const hasTk = !!(f && !jt && oc[c.name]);
    return html`<td class="${(d === tk ? "tcol" : "") + (jb ? " jb" : "")}"><button class="cell${(f ? " f" : "") + (hasTk ? " has-tk" : "") + st + jn}" data-cell="${term.id}|${k}"${
      view.ttEdit ? raw(' data-edit="1"') : ""
    }${isT ? html` data-ds="${td}"` : ""} style="--c:${(c && c.color) || "#888"}" aria-label="${DJ[DAYS.indexOf(d)]}曜${i + 1}限${f ? " " + c.name : " 空き（追加）"}${cx ? " 休講" : ""}">${
      st === " cx"
        ? html`<span class="bd">休講</span>`
        : st === " now"
          ? html`<span class="bd">授業中</span>`
          : st === " nx"
            ? html`<span class="bd">次</span>`
            : ""
    }${hasTk ? html`<span class="tk" title="未完了の課題 ${oc[c.name]}件"><i>課題</i>${oc[c.name]}</span>` : ""}${
      f
        ? html`${!jt ? html`<span class="n">${c.name}</span>` : view.ttEdit ? html`<span class="n cont" aria-hidden="true">↓ 続き</span>` : ""}${
            /* 上のコマと同じ教室なら上にだけ出す（違う教室なら両方に出す） */
            c.room && cf("room") && !(jt && pv.room === c.room) ? html`<span class="r">${sr(c.room)}</span>` : ""
          }`
        : ""
    }</button></td>`;
  };
  const rows = S.periods.slice(0, showN).map(
    (p, i) =>
      html`<tr><th class="p${live && i === nowI ? " nowp" : ""}"><b>${i + 1}</b><small>${p.s}</small><small>${p.e}</small></th>${DS.map((d) =>
        cell(d, i),
      )}</tr>`,
  );
  $("#tt").innerHTML = html`<table class="tt${(DS.length === 5 ? " c5" : "") + (view.ttEdit ? " editing" : "")}">${head}<tbody>${rows}</tbody></table>${
    !view.ttEdit && L === 0
      ? html`<div class="empty-act"><span>このクオーターにはまだ授業がありません。</span><button type="button" id="tt-go-edit">編集モードで授業を追加</button></div>`
      : ""
  }`;
  if (!$("#pt").contains(document.activeElement))
    $("#pt").innerHTML = html`${S.periods.map(
      (p, i) =>
        html`<label><span>${i + 1}限</span><input type="time" data-ps="${i}" value="${p.s}" aria-label="${i + 1}限の開始"><input type="time" data-pe="${i}" value="${p.e}" aria-label="${i + 1}限の終了"></label>`,
    )}`;
  rTerms();
}
function rTerms(force) {
  if (!force && $("#terms").contains(document.activeElement)) return;
  $("#terms").innerHTML = html`${S.terms.map(
    (t) =>
      html`<div class="trow" data-tid="${t.id}"><input data-tf="name" value="${t.name}" aria-label="名前"><input type="date" data-tf="start" value="${t.start}" aria-label="開始"><input type="date" data-tf="end" value="${t.end}" aria-label="終了"><button type="button" class="danger-btn" data-tdel aria-label="${t.name}を削除">✕</button></div>`,
  )}`;
  const ta = $("#days-off");
  if (document.activeElement !== ta)
    ta.value = Object.keys(S.off)
      .sort()
      .map((d) => d + " " + S.off[d])
      .join("\n");
  const te = $("#days-exam");
  if (document.activeElement !== te) te.value = [...S.exam].sort().join("\n");
  const tw = $("#days-swap");
  if (document.activeElement !== tw)
    tw.value = Object.keys(S.swap)
      .sort()
      .map((d) => d + " " + DJ[DAYS.indexOf(S.swap[d])])
      .join("\n");
}

/* ===== src/js/12-view-tasks.js ===== */
/* 画面：締切・課題 */
function rTasks() {
  const wasOpen = !!$("#tl details")?.open,
    open = S.tasks.filter((t) => !t.done).sort(byDue),
    done = S.tasks
      .filter((t) => t.done)
      .sort(byDue)
      .reverse(),
    n = nowHM(),
    isOver = (t) => {
      const d = daysLeft(t.due);
      return d < 0 || (d === 0 && (t.time || "23:59") <= n);
    };
  const g = [
    ["期限切れ", isOver],
    ["今日", (t) => daysLeft(t.due) === 0 && !isOver(t)],
    [
      "7日以内",
      (t) => {
        const d = daysLeft(t.due);
        return d > 0 && d <= 7;
      },
    ],
    ["それ以降", (t) => daysLeft(t.due) > 7],
  ];
  const groups = g.map(([n, f]) => {
    const a = open.filter(f);
    return a.length ? html`<div class="grp">${n}（${a.length}）</div><ul class="dl">${a.map(taskRow)}</ul>` : "";
  });
  const emptyMsg = done.length
    ? html`<div class="empty">未完了の課題はすべて完了しました。</div>`
    : html`<div class="empty-act"><span>課題はまだありません。</span><button type="button" data-new="task">＋課題を追加</button></div>`;
  $("#tl").innerHTML = html`${open.length ? groups : emptyMsg}${
    done.length
      ? html`<details${wasOpen ? raw(" open") : ""}><summary>完了した課題（${done.length}）</summary><ul class="dl">${done.map(
          taskRow,
        )}</ul><div class="bar"><button id="clr" class="danger-btn">完了済みをすべて削除</button></div></details>`
      : ""
  }`;
}

/* ===== src/js/13-view-calendar.js ===== */
/* 画面：カレンダーと、選んだ日の時間割 */
function rCal() {
  const y = view.cm.getFullYear(),
    m = view.cm.getMonth();
  $("#cm").textContent = y + "年" + (m + 1) + "月";
  const nw = new Date();
  $("#thism").hidden = y === nw.getFullYear() && m === nw.getMonth();
  const w0 = wsDay(),
    lead = (new Date(y, m, 1).getDay() - w0 + 7) % 7,
    dim = new Date(y, m + 1, 0).getDate(),
    total = Math.ceil((lead + dim) / 7) * 7,
    st = new Date(y, m, 1 - lead),
    td = today();
  const head = [0, 1, 2, 3, 4, 5, 6].map((j) => {
    const i = (j + w0) % 7;
    return html`<div class="w ${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${WJ[i]}</div>`;
  });
  const days = [],
    ix = dayIndex();
  const calTag = (ds) => {
    const cd = classDay(ds, ix.ex, ix.exam);
    if (cd.exam) return { k: "exam", t: "試験日" };
    if (cd.pre) return { k: "pre", t: "試験前日" };
    if (cd.ep && !cd.off) return { k: "ep", t: "試験期間" };
    if (cd.off) return { k: "off", t: cd.off };
    if (cd.swap) return { k: "swap", t: DJ[DAYS.indexOf(cd.swap)] + "曜の授業" };
    return null;
  };
  for (let i = 0; i < total; i++) {
    const d = new Date(st);
    d.setDate(st.getDate() + i);
    const ds = ymd(d);
    const ch = itemsOn(ds, ix)
      .filter((x) => x.kind === "event")
      .map(
        (x) =>
          html`<span class="chip${(isNow(ds, x.s, x.e) ? " now" : "") + (x.rng ? " band" + (x.fst ? " bs" : "") + (x.lst ? " be" : "") : "")}">${
            x.cs ? html`<span class="ct">${x.cs}</span>` : ""
          }${x.title}</span>`,
      )
      .concat(
        ix
          .due(ds)
          .filter((t) => !t.done)
          .map((t) => html`<span class="chip k"><span class="ct">締 </span>${t.title}</span>`),
      );
    const hn = hol(ds),
      tg = calTag(ds),
      p1 = tg ? calTag(addD(ds, -1)) : null,
      n1 = tg ? calTag(addD(ds, 1)) : null,
      prevSame = !!(tg && p1 && p1.k === tg.k && p1.t === tg.t),
      nextSame = !!(tg && n1 && n1.k === tg.k && n1.t === tg.t),
      isSpan = prevSame || nextSame,
      rowStart = i % 7 === 0,
      rowEnd = i % 7 === 6;
    if (hn && (!tg || tg.t !== hn)) ch.unshift(html`<span class="dl2 sun">${hn}</span>`);
    if (tg) {
      if (isSpan) {
        const zc =
          "dl2 zband z-" +
          tg.k +
          (!prevSame ? " zbs" : rowStart ? " zrs" : "") +
          (!nextSame ? " zbe" : rowEnd ? " zre" : "");
        ch.unshift(html`<span class="${zc}">${!prevSame || rowStart ? tg.t : raw("&nbsp;")}</span>`);
      } else ch.unshift(html`<span class="dl2">${tg.t}</span>`);
    }
    const dn = ix.due(ds).filter((t) => !t.done).length,
      more = ch.length > 3 ? ch.length - 3 : 0,
      zone = tg && (tg.k === "off" || tg.k === "ep") ? " cal-" + tg.k : "",
      aria = [
        jd(ds),
        ds === td ? "今日" : "",
        ds === view.sel ? "選択中" : "",
        hn && (!tg || tg.t !== hn) ? hn : "",
        tg ? tg.t : "",
      ]
        .filter(Boolean)
        .join(" ");
    days.push(
      html`<button class="day${(dn ? " dd" + Math.min(3, dn) : "") + zone + (d.getMonth() !== m ? " o" : "") + (ds === td ? " td" : "") + (ds === view.sel ? " sel" : "")}" data-day="${ds}" aria-pressed="${String(ds === view.sel)}"${
        ds === td ? raw(' aria-current="date"') : ""
      } aria-label="${aria}"><span class="dh"><span class="d ${d.getDay() === 0 || hn ? "sun" : d.getDay() === 6 ? "sat" : ""}">${d.getDate()}</span>${
        more ? html`<span class="more-m">+${more}</span>` : ""
      }</span>${ch.slice(0, 3)}${more ? html`<span class="meta more">+${more}</span>` : ""}</button>`,
    );
  }
  $("#cal").innerHTML = html`${head}${days}`;
  $("#sel-t").textContent = jd(view.sel) + " の予定・締切";
  $("#sel").innerHTML = agendaHTML(view.sel, { noClass: true, ix });
  rDayTT(view.sel, ix);
}
function rDayTT(ds, ix) {
  const cd = classDay(ds, ix && ix.ex, ix && ix.exam),
    box = $("#sel-tt");
  const term = cd.term,
    k = cd.k;
  $("#sel-tt-t").textContent =
    "時間割" +
    (term && k
      ? "（" + term.name + "・" + DJ[DAYS.indexOf(k)] + "曜" + (cd.swap ? "の時間割で振替" : "") + "）"
      : "");
  if (cd.off) {
    box.innerHTML = html`<p class="dnote">授業なし：${cd.off}</p>`;
    return;
  }
  if (cd.exam || cd.pre) {
    box.innerHTML = html`<p class="dnote">${cd.exam ? "試験日（授業は表示していません）" : "試験の前日（授業は休み）"}</p>`;
    return;
  }
  if (!term || !k) {
    box.innerHTML = html`<p class="dnote">クオーターの期間外です</p>`;
    return;
  }
  const has = S.periods.some((p, i) => term.classes[k + "-" + (i + 1)]);
  if (!has) {
    box.innerHTML = html`<p class="dnote">この日は授業がありません</p>`;
    return;
  }
  const isT = ds === today(),
    n = nowHM();
  box.innerHTML = html`<div class="dtt">${S.periods.map(
    (p, i) => {
      const ck = k + "-" + (i + 1),
        c = term.classes[ck],
        f = c && c.name,
        ov = S.ovr[ovk(ds, ck)] || {},
        cx = f && ov.cancel,
        now = isT && p.s <= n && n < p.e && !cx;
      return html`<div class="dtr${now ? " nowp" : ""}"><div class="dtp"><b>${i + 1}</b><small>${p.s}</small><small>${p.e}</small></div>${
        f
          ? html`<button class="cell f${(now ? " now" : "") + (cx ? " cx" : "")}" data-cell="${term.id}|${ck}" data-ds="${ds}" style="--c:${(c && c.color) || "#888"}" aria-label="${i + 1}限 ${c.name}${cx ? " 休講" : ""}">${
              cx ? html`<span class="bd">休講</span>` : now ? html`<span class="bd">授業中</span>` : ""
            }<span class="n">${c.name}</span>${ov.room || c.room ? html`<span class="r">${ov.room || sr(c.room)}</span>` : ""}</button>`
          : html`<div class="cell emp"><span class="e">空き</span></div>`
      }</div>`;
    },
  )}</div>`;
}

/* ===== src/js/14-view-list.js ===== */
/* 画面：一覧（その場で編集できる表） */
/* 一覧：Safariではボタンを押してもフォーカスが移らないので、押している間は作り直さない */
/* 一覧で一度に作る行の数。件数が多いと入力欄だらけの表を作るのに時間がかかるので、残りは「さらに表示」で */
const LSTEP = 150;
const canRL = () => !view.lEdit || (!view.ltDown && !$("#lt").contains(document.activeElement));
function syncListEditBtn() {
  const b = $("#l-edit");
  if (!b) return;
  b.textContent = view.lEdit ? "編集を終了" : "編集モード";
  b.setAttribute("aria-pressed", String(view.lEdit));
  b.classList.toggle("pri", view.lEdit);
}
function rList() {
  view.ltPend = false;
  syncListEditBtn();
  const box = $("#lt");
  if (!box) return;
  const q = $("#lq").value.trim().toLowerCase(),
    kf = $("#lk").value,
    courseF = $("#lc").value,
    oo = $("#lo").checked,
    past = $("#lp").checked,
    td = today(),
    m0 = td.slice(0, 7);
  const names = [
    ...new Set(
      allNames()
        .concat(S.tasks.map((t) => t.course))
        .filter(Boolean),
    ),
  ];
  $("#clist").innerHTML = html`${names.map((n) => html`<option value="${n}">`)}`;
  const lc = $("#lc");
  if (document.activeElement !== lc) {
    lc.innerHTML = html`<option value="">すべての科目</option>${names.map((n) => html`<option value="${n}">${n}</option>`)}`;
    lc.value = names.includes(courseF) ? courseF : "";
  }
  const nowIds = new Set(
    itemsOn(td)
      .filter((x) => x.kind === "event" && isNow(td, x.s, x.e))
      .map((x) => x.id),
  );
  /* 過去の月の判定は「終わり」で見る（月をまたぐ複数日予定・続いているくり返し予定を隠さない） */
  const lastOf = (r) => (r.k === "task" ? r.date : r.o.repeat ? r.o.until || "9999-12-31" : evEnd(r.o));
  let rs = S.events
    .map((e) => ({ k: "event", id: e.id, date: e.date, s: e.start || "", o: e }))
    .concat(S.tasks.map((t) => ({ k: "task", id: t.id, date: t.due, s: t.time || "23:59", o: t })))
    .filter(
      (r) =>
        (!kf || r.k === kf) &&
        (past || lastOf(r).slice(0, 7) >= m0) &&
        (!q || [r.o.title, r.o.course, r.o.note].join(" ").toLowerCase().includes(q)) &&
        (!courseF || (r.k === "task" && r.o.course === courseF)) &&
        (!oo || r.k !== "task" || !r.o.done),
    );
  rs.forEach((r) => {
    r.g = !past && r.date.slice(0, 7) < m0 ? td : r.date;
  });
  rs.sort((a, b) => (a.g + (a.s || "00:00")).localeCompare(b.g + (b.s || "00:00")));
  if (!rs.length) {
    const hasAny = S.events.length + S.tasks.length > 0,
      filtered = !!(q || kf || courseF || oo);
    box.innerHTML = hasAny
      ? html`<div class="empty-act"><span>${filtered ? "条件に合う予定・課題はありません。" : "今月以降の予定・課題はありません。"}</span>${
          filtered
            ? html`<button type="button" id="l-clear">絞り込みを解除</button>`
            : !past
              ? html`<button type="button" id="l-past">過去の月も表示</button>`
              : ""
        }</div>`
      : html`<div class="empty-act"><span>まだ予定・課題がありません。</span><span class="empty-btns"><button type="button" data-new="event">＋予定を追加</button><button type="button" data-new="task">＋課題を追加</button></span></div>`;
    return;
  }
  const total = rs.length,
    cnt = {};
  rs.forEach((r) => {
    const m = r.g.slice(0, 7),
      c = (cnt[m] = cnt[m] || [0, 0]);
    c[r.k === "task" ? 1 : 0]++;
  });
  rs = rs.slice(0, view.lMax);
  const gs = {};
  rs.forEach((r) => (gs[r.g.slice(0, 7)] = gs[r.g.slice(0, 7)] || []).push(r));
  let head, row;
  if (!view.lEdit) {
    const showCourse = rs.some((r) => r.k === "task" && r.o.course);
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">時刻／締切</th><th>内容</th>${
      showCourse ? html`<th class="h-course">科目</th>` : ""
    }<th class="h-note">メモ</th></tr></thead>`;
    row = (r) => {
      const o = r.o,
        t = r.k === "task",
        on = t ? r.date === td : evOn(o, td),
        doing = o.status === "doing" && !o.done,
        multi = !t && !o.repeat && !!(o.endDate && o.endDate !== r.date);
      const dateStr = t
        ? jd(r.date)
        : o.repeat
          ? jd(r.date) + (o.until ? " 〜 " + jd(o.until) : "")
          : jd(r.date) + (multi ? " 〜 " + jd(o.endDate) : "");
      const timeCell = t
        ? (o.time || "23:59") + "締切"
        : multi
          ? o.start && o.end
            ? html`${o.start}<small>から</small><span class="tm-br">〜${o.end}<small>まで</small></span>`
            : o.start
              ? html`${o.start}<small>から</small>`
              : o.end
                ? html`〜${o.end}<small>まで</small>`
                : "終日"
          : o.start
            ? o.start + (o.end ? "〜" + (overnight(o) ? "翌" : "") + o.end : "")
            : "終日";
      return html`<tr tabindex="0" data-k="${r.k}" data-lk="${r.k}" data-id="${r.id}" class="${(t && o.done ? "done " : "") + (lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (!t && nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag">${
        t
          ? html`<span class="tag ${doing ? "doing" : "due"}">${doing ? "作業中" : "課題"}</span><label class="chk-w"><input type="checkbox" data-lchk ${o.done ? "checked" : ""} aria-label="「${o.title}」を${o.done ? "未完了に戻す" : "完了にする"}"></label>`
          : html`<span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span>`
      }</td><td class="c-date">${dateStr}</td><td class="c-s">${timeCell}</td><td class="c-title"${showCourse && !t ? raw(' colspan="2"') : ""}>${o.title}</td>${
        showCourse && t ? html`<td class="c-course">${o.course || ""}</td>` : ""
      }<td class="c-note">${o.note ? lk(o.note) : ""}</td></tr>`;
    };
  } else {
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">開始／締切</th><th class="h-time">終了</th><th>内容</th><th class="h-course">科目</th><th class="h-note">メモ</th><th class="h-del"></th></tr></thead>`;
    const inp = (f, v, type, ph, extra) =>
      html`<input data-f="${f}"${type ? html` type="${type}"` : ""} value="${v}"${v ? html` title="${v}"` : ""}${
        ph ? html` placeholder="${ph}" aria-label="${ph}"` : ""
      }${extra || ""}>`;
    /* 終了日（くり返しの終わり）は値があるときだけ欄を出す */
    const edC = (o) => {
      const rp = !!o.repeat,
        v = rp ? o.until : o.endDate,
        lb = rp ? "くり返しの終わり" : "終了日";
      return v
        ? html`<div class="dc">${inp("ed", v, "date", lb, html` min="${o.date}"`)}<button type="button" class="clr" data-lclr aria-label="${lb}を消す">✕</button></div>`
        : "";
    };
    const addB = (o) => {
      const lb = o.repeat ? "くり返しの終わり" : "終了日";
      return (o.repeat ? o.until : o.endDate)
        ? ""
        : html`<button type="button" class="addend" data-addend title="${lb}を入れる" aria-label="${lb}を入れる">〜</button>`;
    };
    row = (r) => {
      const o = r.o,
        t = r.k === "task",
        on = t ? r.date === td : evOn(o, td),
        doing = o.status === "doing" && !o.done;
      return html`<tr data-lk="${r.k}" data-id="${r.id}" class="${(t && o.done ? "done " : "") + (lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (!t && nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag">${
        t
          ? html`<span class="tag ${doing ? "doing" : "due"}">${doing ? "作業中" : "課題"}</span><label class="chk-w"><input type="checkbox" data-lchk ${o.done ? "checked" : ""} aria-label="「${o.title}」を${o.done ? "未完了に戻す" : "完了にする"}"></label>`
          : html`<span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span>`
      }</td><td class="c-date"><div class="dc">${inp("date", r.date, "date", o.repeat ? "くり返しの開始日" : "日付", raw(" required"))}${t ? "" : addB(o)}</div>${
        t ? "" : edC(o)
      }</td><td class="c-s">${inp("s", t ? o.time || "23:59" : o.start || "", "time", t ? "締切時刻" : "開始")}</td><td class="c-e">${
        t ? "" : inp("e", o.end || "", "time", "終了")
      }</td><td class="c-title"${t ? "" : raw(' colspan="2"')}>${inp("title", o.title, "", "内容")}</td>${
        t ? html`<td class="c-course">${inp("course", o.course || "", "", "科目", raw(' list="clist"'))}</td>` : ""
      }<td class="c-note">${inp("note", o.note || "", "", "メモ")}</td><td class="c-del"><button type="button" class="danger-btn" data-ldel aria-label="「${o.title}」を削除">✕</button></td></tr>`;
    };
  }
  box.innerHTML = html`${Object.entries(gs).map(([m, a]) => {
    const [y, mm] = m.split("-"),
      sum = [cnt[m][0] ? "予定 " + cnt[m][0] + "件" : "", cnt[m][1] ? "課題 " + cnt[m][1] + "件" : ""]
        .filter(Boolean)
        .join("・");
    return html`<div class="mh${m === m0 ? " cur" : ""}">${y}年${+mm}月<small>${sum}</small></div><div class="lw"><table class="lt${view.lEdit ? "" : " ro"}">${head}<tbody>${a.map(
      row,
    )}</tbody></table></div>`;
  })}${
    total > rs.length
      ? html`<div class="lmore"><button type="button" id="lmore">さらに表示（残り ${total - rs.length}件）</button></div>`
      : ""
  }`;
}

/* ===== src/js/15-render.js ===== */
/* 描き直しと画面の切り替え（#hash） */
let lastHdr = "";
function hdr() {
  const t = new Date(),
    s = t.getMonth() + 1 + "月" + t.getDate() + "日（" + WJ[t.getDay()] + "）";
  if (s === lastHdr) return;
  lastHdr = s;
  $("#today").innerHTML = html`<b>${s}</b>`;
}
/* 描き直しでフォーカスが消えないよう、フォーカスのある要素の「印」（data-* と id）を覚えて、描き直した後に同じ印の要素へ戻す */
const FATTR = ["id", "data-chk", "data-st", "data-lchk", "data-ldel", "data-f", "data-k", "data-id", "data-cell", "data-day", "data-term", "data-sc", "data-scitem", "data-jump", "data-slot", "data-new", "data-ds", "data-snap"];
function focusSel() {
  const a = document.activeElement;
  if (!a || a === document.body || a.closest("#ov")) return "";
  const one = (el) =>
    el.tagName.toLowerCase() +
    FATTR.filter((k) => el.hasAttribute(k))
      .map((k) => "[" + k + '="' + CSS.escape(el.getAttribute(k)) + '"]')
      .join("");
  const me = one(a);
  if (me === a.tagName.toLowerCase()) return "";
  /* 一覧の入力欄などは、どの行のものかも含める */
  const row = a.closest("tr[data-id]");
  return row && !a.matches("tr") ? one(row) + " " + me : me;
}
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])";
const canFocus = (el) => {
  if (!el || el.disabled || el.hidden || el.closest("[hidden],[inert]")) return false;
  const det = el.closest("details");
  if (det && !det.open && !el.closest("summary")) return false;
  return true;
};
let inKF = false;
function keepFocus(fn) {
  if (inKF) {
    fn();
    return;
  }
  inKF = true;
  try {
    const s = focusSel(),
      a = document.activeElement,
      box = s && a.parentElement && a.parentElement.closest("[id]"),
      boxId = box ? box.id : "",
      idx = box ? $$("#" + CSS.escape(boxId) + " :is(" + FOCUSABLE + ")").filter(canFocus).indexOf(a) : -1;
    fn();
    if (!s || (document.activeElement && document.activeElement !== document.body && canFocus(document.activeElement))) return;
    /* 同じ枠の中を優先して探し、なければ同じ枠の同じ順番の可視要素 → 同じ画面内の安定要素へ */
    const scope = boxId && $("#" + CSS.escape(boxId));
    let el = (scope && scope.querySelector(s)) || $(s);
    if (el && !canFocus(el)) el = null;
    if (!el && scope && idx >= 0) {
      const list = $$("#" + CSS.escape(boxId) + " :is(" + FOCUSABLE + ")").filter(canFocus);
      el = list[Math.min(idx, list.length - 1)];
    }
    if (!el && scope) {
      const sec = scope.closest("section[id]");
      if (sec) el = $$("#" + CSS.escape(sec.id) + " :is(" + FOCUSABLE + ")").find(canFocus) || null;
    }
    if (el)
      try {
        el.focus({ preventScroll: true });
      } catch (e) {}
  } finally {
    inKF = false;
  }
}
/* 表示中のタブと上の帯だけを描き直す（タブを切り替えたときに、そのタブを描く） */
function render() {
  keepFocus(renderNow);
}
const syncNav = (v) => {
  const act = !isSchedMode() && (v === "week" || v === "list") ? "calendar" : v;
  $$("#nav a").forEach((a) =>
    a.getAttribute("href") === "#" + act
      ? a.setAttribute("aria-current", "page")
      : a.removeAttribute("aria-current"),
  );
};
function renderNow() {
  applyLook();
  hdr();
  rNow();
  const v = curView();
  if (document.body.dataset.view !== v) {
    document.body.dataset.view = v;
    VIEWS.forEach((x) => ($("#v-" + x).hidden = x !== v));
    syncNav(v);
  }
  if (v === "prefs") {
    rPrefs();
    rSnaps();
    return;
  }
  if (v === "today") rToday();
  else if (v === "week") rWeek();
  else if (v === "timetable") rTT();
  else if (v === "schedule") rSched();
  else if (v === "tasks") rTasks();
  else if (v === "calendar") rCal();
  else if (v === "list") {
    if (canRL()) rList();
    else view.ltPend = true;
  }
}

/* ---------- 画面切替（#hash） ---------- */
const VIEWS = ["today", "week", "timetable", "schedule", "tasks", "calendar", "list", "prefs"];
const visibleViews = () =>
  isSchedMode()
    ? ["today", "week", "schedule", "prefs"]
    : ["today", "calendar", "timetable", "tasks", "prefs"];
const allowedViews = () =>
  isSchedMode()
    ? ["today", "week", "schedule", "prefs"]
    : ["today", "week", "calendar", "list", "timetable", "tasks", "prefs"];
const curView = () => {
  const h = location.hash.slice(1),
    ok = allowedViews();
  if (ok.includes(h)) return h;
  if (h === "timetable" && isSchedMode()) return "schedule";
  if (h === "schedule" && !isSchedMode()) return "timetable";
  return "today";
};
function route() {
  applyLook();
  const v = curView();
  if (v !== "list") view.lEdit = false;
  if (v !== "timetable") view.ttEdit = false;
  if (v !== "schedule") view.scEdit = false;
  document.body.dataset.view = v;
  VIEWS.forEach((x) => ($("#v-" + x).hidden = x !== v));
  syncNav(v);
  render();
}
addEventListener("hashchange", route);

/* ===== src/js/16-dialog.js ===== */
/* 編集ダイアログ（予定・課題・授業）の組み立て、確認ダイアログ、閉じる */
/* ---------- 編集ダイアログ ---------- */
/* ダイアログを見せる（後ろの画面は操作できなくする） */
const showOv = () => {
  $("#ov").classList.add("on");
  inertAround($("#ov"), true);
};
const attRow = (k, l, n) =>
  html`<div class="atr"><span>${l}</span><button type="button" data-att="${k}" data-d="-1" aria-label="${l}を1回減らす">−</button><b id="att-${k}">${n || 0}</b><span>回</span><button type="button" data-att="${k}" data-d="1" aria-label="${l}を1回増やす">＋</button></div>`;
/* 授業中か、終わって30分以内の授業（課題の科目の初期値に使う） */
function nearClass() {
  const n = toM(nowHM()),
    c = itemsOn(today()).filter(
      (x) => x.kind === "class" && !x.cancelled && toM(x.s) <= n && n <= toM(x.e) + 30,
    );
  return c.length ? c[c.length - 1].title : "";
}
const SHIFT = html`<button type="button" data-shift="1">＋1日</button><button type="button" data-shift="7">＋7日</button>`;
const DUP = html`<button type="button" id="f-dup">1週間後に複製</button>`;
/* 課題の入力欄 */
const taskForm = (o, names) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><label for="f-course">科目</label><input id="f-course" list="cl" value="${o.course}"><datalist id="cl">${names.map(
    (n) => html`<option value="${n}">`,
  )}</datalist><div class="row2"><div><label for="f-date">締切日<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.due}"></div><div><label for="f-time">締切時刻</label><input id="f-time" type="time" value="${o.time}"></div></div><label for="f-plan">作業予定日</label><input id="f-plan" type="date" value="${o.plan}"><p class="hint">設定した日の予定に「作業」として表示されます。</p><label for="f-st">状態</label><select id="f-st"><option value="">未着手</option><option value="doing">作業中</option></select><label for="f-note">メモ</label><textarea id="f-note" rows="2">${o.note}</textarea>`;
/* 予定の入力欄 */
const eventForm = (o, ex) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><div class="row2"><div><label for="f-date">${
    o.repeat ? "くり返しの開始日" : "開始日"
  }<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.date}"></div><div id="f-edw"${o.repeat ? raw(" hidden") : ""}><label for="f-edate">終了日</label><div class="dc"><input id="f-edate" type="date" min="${o.date}" value="${
    o.endDate
  }"><button type="button" class="clr" data-clr="f-edate" aria-label="終了日を消す">✕</button></div></div><div id="f-uw"${
    o.repeat ? "" : raw(" hidden")
  }><label for="f-until">くり返しの終わり</label><div class="dc"><input id="f-until" type="date" min="${o.date}" value="${
    o.until
  }"><button type="button" class="clr" data-clr="f-until" aria-label="くり返しの終わりを消す">✕</button></div></div></div><div class="row2"><div><label for="f-start">開始時刻</label><input id="f-start" type="time" value="${
    o.start
  }"></div><div><label for="f-end">終了時刻</label><input id="f-end" type="time" value="${
    o.end
  }"></div></div><label for="f-rep">くり返し</label><select id="f-rep"><option value="">なし</option><option value="weekly">毎週</option><option value="biweekly">隔週</option></select><label class="lp"><input type="checkbox" id="f-exam"${
    ex && isExam(ex) ? raw(" checked") : ""
  }> 試験<small class="lps">授業を休みにする</small></label><label class="lp"><input type="checkbox" id="f-imp"${
    o.imp ? raw(" checked") : ""
  }> 大事な予定<small class="lps">今日の画面に残り日数を表示</small></label><label for="f-note">場所・メモ</label><textarea id="f-note" rows="2" placeholder="URLを入れるとリンクになります">${o.note}</textarea>`;
/* 授業の入力欄（色の選択を含む） */
const classForm = (o, used) =>
  html`<label for="f-title">科目名</label><input id="f-title" value="${o.name}"><div class="row2"><div><label for="f-room">教室</label><input id="f-room" value="${
    o.room
  }"></div><div><label for="f-teacher">担当</label><input id="f-teacher" value="${
    o.teacher
  }"></div></div><label for="f-memo">メモ</label><input id="f-memo" value="${o.memo}" placeholder="持ち物など（今日の予定に表示）"><label>色</label><div class="cols">${COLS.map(
    (c) =>
      html`<button type="button" style="--c:${c}" data-col="${c}" title="${COLN[COLS.indexOf(c)] || c}"${used.has(c) ? raw(' class="used"') : ""} aria-pressed="${String(o.color === c)}" aria-label="${COLN[COLS.indexOf(c)] || c}${
        used.has(c) ? "（このクオーターのほかの科目で使用中）" : ""
      }"></button>`,
  )}</div><p class="hint">同じ科目名の授業も同じ色になります。点の付いた色は、このクオーターのほかの科目が使っています。</p>`;
/* タイムスケジュール項目の入力欄 */
const schedItemForm = (o) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><div class="row2"><div><label for="f-date">日付<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.date}"></div><div><label for="f-place">場所</label><input id="f-place" value="${o.place}" placeholder="会場・部屋など"></div></div><div class="row2"><div><label for="f-start">開始時刻<span class="req">必須</span></label><input id="f-start" type="time" required value="${o.start}"></div><div><label for="f-end">終了時刻<span class="req">必須</span></label><input id="f-end" type="time" required value="${o.end}"></div></div><label for="f-note">メモ</label><textarea id="f-note" rows="2" placeholder="持ち物やURLなど（URLはリンクになります）">${o.note}</textarea><label>色</label><div class="cols"><button type="button" class="nocol" data-col="" title="色なし" aria-pressed="${String(!o.color)}" aria-label="色なし">／</button>${COLS.map(
    (c) =>
      html`<button type="button" style="--c:${c}" data-col="${c}" title="${COLN[COLS.indexOf(c)] || c}" aria-pressed="${String(o.color === c)}" aria-label="${COLN[COLS.indexOf(c)] || c}"></button>`,
  )}</div>`;
/* タイムスケジュール（イベント）作成の入力欄 */
const schedEventForm = (o) =>
  html`<label for="f-title">イベント名<span class="req">必須</span></label><input id="f-title" required value="${o.name}" placeholder="例：夏合宿・学園祭・旅行"><div class="row2"><div><label for="f-date">開始日<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.start}"></div><div><label for="f-edate">終了日<span class="req">必須</span></label><input id="f-edate" type="date" required min="${o.start}" value="${o.end}"></div></div><p class="hint">既定で3日間に設定しています。1日〜31日まで設定できます。</p>`;
function openMd(kind, id, preset, ctx) {
  ctx = ctx || {};
  if (kind === "sched-item" && !id) {
    const sc0 = (ctx.scId && (S.schedules || []).find((x) => x.id === ctx.scId)) || curSched();
    if (!sc0) {
      openMd("sched-event", null);
      return;
    }
  }
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  const md = $("#md");
  /* 既存の予定・課題・授業はまず閲覧モーダルで開き、「編集」ボタンから編集画面へ入る */
  if (!ctx.edit) {
    if (kind === "sched-item" && id) {
      const [scId, itId] = id.split("|"),
        sc0 = (S.schedules || []).find((x) => x.id === scId),
        ex = sc0 && sc0.items.find((x) => x.id === itId);
      if (ex) {
        const end = schedEnd(ex),
          dn = schedDayNum(sc0, ex.date),
          durM = Math.max(0, toM(end) - toM(ex.start));
        dlg.cur = { kind, id, scId, ds: ctx.ds || ex.date, view: true };
        md.innerHTML = html`<h3 id="md-h" class="dvh">${
          ex.color ? html`<i class="dot" style="--c:${ex.color}"></i>` : html`<span class="tag">予定</span>`
        }<span>${ex.title}</span></h3><dl class="dv"><div><dt>日時</dt><dd class="dvt">${jd(ex.date)}　${ex.start}〜${end}${
          durM ? "（" + dur(durM) + "）" : ""
        }</dd></div><div><dt>イベント</dt><dd>${sc0.name}${dn ? "・" + dn + "日目" : ""}</dd></div>${
          ex.place ? html`<div><dt>場所</dt><dd>${ex.place}</dd></div>` : ""
        }${ex.note ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""}</dl><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "task" && id) {
      const ex = S.tasks.find((t) => t.id === id);
      if (ex) {
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true };
        const stLabel = ex.done ? "完了" : ex.status === "doing" ? "作業中" : "未着手";
        md.innerHTML = html`<h3 id="md-h" class="dvh"><span class="tag ${ex.done ? "" : "due"}">課題</span><span>${ex.title}</span></h3><dl class="dv"><div><dt>締切</dt><dd class="dvt">${jd(ex.due)} ${ex.time || "23:59"} ${leftChip(ex)}</dd></div>${
          ex.course ? html`<div><dt>科目</dt><dd>${ex.course}</dd></div>` : ""
        }${ex.plan ? html`<div><dt>作業予定日</dt><dd>${jd(ex.plan)}</dd></div>` : ""}<div><dt>状態</dt><dd>${stLabel}</dd></div>${
          ex.note ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""
        }</dl><div class="acts"><button type="button" id="f-done">${ex.done ? "未完了に戻す" : "完了にする"}</button><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "event" && id) {
      const ex = S.events.find((e) => e.id === id);
      if (ex) {
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true };
        const dateStr =
          jd(ex.date) + (!ex.repeat && ex.endDate && ex.endDate !== ex.date ? " 〜 " + jd(ex.endDate) : "");
        const timeStr = ex.start ? ex.start + (ex.end ? "〜" + ex.end : "") : "終日";
        const flags = [isExam(ex) ? "試験" : "", ex.imp ? "大事な予定" : ""].filter(Boolean).join("・");
        md.innerHTML = html`<h3 id="md-h" class="dvh"><span class="tag">予定</span><span>${ex.title}</span></h3><dl class="dv"><div><dt>日時</dt><dd class="dvt">${dateStr}　${timeStr}</dd></div>${
          ex.repeat
            ? html`<div><dt>くり返し</dt><dd>${REP[ex.repeat]}${ex.until ? "（" + jd(ex.until) + "まで）" : ""}</dd></div>`
            : ""
        }${flags ? html`<div><dt>区分</dt><dd>${flags}</dd></div>` : ""}${
          ex.note ? html`<div><dt>場所・メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""
        }</dl><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "class" && id) {
      const [tid, ck0] = id.split("|"),
        tm0 = S.terms.find((t) => t.id === tid),
        ex = tm0 && tm0.classes[ck0];
      if (ex) {
        const [d, p] = ck0.split("-"),
          per = S.periods[+p - 1],
          cd = ctx.ds ? classDay(ctx.ds) : null,
          okd = !!(cd && cd.term === tm0 && cd.k === d),
          ov = okd ? S.ovr[ovk(ctx.ds, ck0)] || {} : {},
          ovText = [ov.cancel ? "休講" : "", ov.room ? "教室 " + ov.room : ""].filter(Boolean).join("・"),
          ts = ex.name ? S.tasks.filter((t) => !t.done && t.course === ex.name).sort(byDue) : [],
          at = ex.name && hasOwn(S.att, ex.name) ? S.att[ex.name] : {};
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true, cls: ex.name || "" };
        md.innerHTML = html`<h3 id="md-h" class="dvh"><i class="dot" style="--c:${ex.color || "#888"}"></i><span>${ex.name}</span></h3><dl class="dv"><div><dt>時限</dt><dd class="dvt">${tm0.name}・${DJ[DAYS.indexOf(d)]}曜 ${p}限${per ? "（" + per.s + "〜" + per.e + "）" : ""}</dd></div>${
          ovText ? html`<div><dt>${jd(ctx.ds)}</dt><dd>${ovText}</dd></div>` : ""
        }${ex.room ? html`<div><dt>教室</dt><dd>${ex.room}</dd></div>` : ""}${
          ex.teacher ? html`<div><dt>担当</dt><dd>${ex.teacher}</dd></div>` : ""
        }${ex.memo ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.memo)}</dd></div>` : ""}</dl>${
          ex.name
            ? html`<div class="ext"><h4>この科目の課題</h4>${
                ts.length ? html`<ul class="dl">${ts.map(taskRow)}</ul>` : html`<p class="meta">未完了の課題はありません。</p>`
              }</div><div class="ext"><h4>出欠の記録</h4><p class="dvt">欠席 ${at.a || 0}回・遅刻 ${at.l || 0}回${at.max ? "（上限 " + at.max + "回）" : ""}</p></div>`
            : ""
        }<div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
  }
  dlg.cur = { kind, id, ds: ctx.ds || "" };
  let o = {},
    h = [],
    extra = "";
  const names = allNames();
  if (kind === "task") {
    const ex = S.tasks.find((t) => t.id === id);
    o = ex || {
      due: preset || today(),
      time: cf("taskTime"),
      course: ctx.course || (preset ? "" : nearClass()),
    };
    h.push(html`<h3 id="md-h">${ex ? "課題を編集" : "課題を追加"}</h3>`, taskForm(o, names));
    extra = html`${SHIFT}${ex ? DUP : ""}`;
  }
  if (kind === "event") {
    const ex = S.events.find((e) => e.id === id);
    o = ex || { date: preset || today() };
    h.push(html`<h3 id="md-h">${ex ? "予定を編集" : "予定を追加"}</h3>`, eventForm(o, ex));
    extra = html`${SHIFT}${
      ex && ex.repeat && ctx.ds && evOn(ex, ctx.ds)
        ? html`<button type="button" id="f-skip">${jd(ctx.ds)}の回だけ削除</button>`
        : ex && !ex.repeat
          ? DUP
          : ""
    }`;
  }
  let tm = null,
    ck = "";
  if (kind === "class") {
    [tm, ck] = [S.terms.find((t) => t.id === id.split("|")[0]), id.split("|")[1]];
    if (!tm) {
      document.body.classList.remove("mdopen");
      dlg.cur = null;
      dlg.lastF = null;
      return;
    }
    const ex = tm.classes[ck];
    o = ex || { color: bestColor(tm, ck, "") };
    const used = usedColors(tm, o.name);
    const [d, p] = ck.split("-");
    h.push(html`<h3 id="md-h">${tm.name}　${DJ[DAYS.indexOf(d)]}曜 ${p}限</h3>`, classForm(o, used));
    const cd = ctx.ds ? classDay(ctx.ds) : null;
    dlg.cur.okd = !!(ex && cd && cd.term === tm && cd.k === d);
    if (dlg.cur.okd) {
      const ov = S.ovr[ovk(ctx.ds, ck)] || {};
      h.push(
        html`<div class="ext"><h4>${jd(ctx.ds)} だけの変更</h4><label class="lp"><input type="checkbox" id="f-cx"${
          ov.cancel ? raw(" checked") : ""
        }> 休講</label><label for="f-oroom">教室</label><input id="f-oroom" value="${ov.room}" placeholder="${o.room || ""}"></div>`,
      );
    }
    if (ex && ex.name) {
      dlg.cur.cls = ex.name;
      const ts = S.tasks.filter((t) => !t.done && t.course === ex.name).sort(byDue),
        at = hasOwn(S.att, ex.name) ? S.att[ex.name] : {};
      h.push(
        html`<div class="ext"><h4>この科目の課題</h4>${
          ts.length ? html`<ul class="dl">${ts.map(taskRow)}</ul>` : html`<p class="meta">未完了の課題はありません。</p>`
        }<div class="bar"><button type="button" data-new="task" data-course="${ex.name}">＋この科目の課題</button></div></div><div class="ext"><h4>出欠の記録</h4><div class="att">${attRow("a", "欠席", at.a)}${attRow(
          "l",
          "遅刻",
          at.l,
        )}</div><label for="f-amax">欠席の上限</label><input id="f-amax" type="number" min="0" max="99" inputmode="numeric" placeholder="回数（空欄で警告なし）" value="${
          at.max || ""
        }"><p class="hint">上限の1回手前から、今日の予定に警告を出します。</p></div>`,
      );
    }
  }
  if (kind === "sched-event") {
    const ex = id ? (S.schedules || []).find((x) => x.id === id) : null;
    const td = today(),
      last = (S.schedules || [])[(S.schedules || []).length - 1],
      st = last && last.end >= td ? addD(last.end, 1) : td;
    o = ex || { name: "", start: st, end: addD(st, 2) };
    h.push(html`<h3 id="md-h">${ex ? "イベントを編集" : "イベントを作成"}</h3>`, schedEventForm(o));
  }
  let scCur = null;
  if (kind === "sched-item") {
    const scId = id ? id.split("|")[0] : ctx.scId,
      itId = id ? id.split("|")[1] : null;
    scCur = (scId && (S.schedules || []).find((x) => x.id === scId)) || curSched();
    if (!scCur) {
      document.body.classList.remove("mdopen");
      dlg.cur = null;
      dlg.lastF = null;
      return;
    }
    dlg.cur.scId = scCur.id;
    const ex = itId ? scCur.items.find((x) => x.id === itId) : null;
    const d0 =
      preset ||
      (curView() === "today"
        ? addD(today(), view.agOff)
        : today() >= scCur.start && today() <= scCur.end
          ? today()
          : scCur.start);
    const slot = nextSchedSlot(scCur, d0);
    o = ex
      ? Object.assign({}, ex, { end: schedEnd(ex) === "24:00" ? "23:59" : schedEnd(ex) })
      : { title: "", date: d0, start: ctx.start || slot.start, end: ctx.end || slot.end, place: "", note: "", color: "" };
    h.push(html`<h3 id="md-h">${ex ? "項目を編集" : "項目を追加"}（${scCur.name}）</h3>`, schedItemForm(o));
    extra = html`<button type="button" data-shift="1">＋1日</button>${
      ex ? html`<button type="button" id="f-dup-sc">翌日に複製</button>` : ""
    }`;
  }
  const exists =
    kind === "class"
      ? !!tm.classes[ck]
      : kind === "sched-event"
        ? !!(id && (S.schedules || []).some((x) => x.id === id))
        : kind === "sched-item"
          ? !!(scCur && id && scCur.items.some((x) => x.id === id.split("|")[1]))
          : (kind === "task" ? S.tasks : S.events).some((x) => x.id === id);
  h.push(
    html`${extra ? html`<div class="bar">${extra}</div>` : ""}<div class="acts">${
      exists ? html`<button type="button" class="del" id="f-del">削除</button>` : html`<span class="sp"></span>`
    }<button type="button" class="ghost" id="f-x">閉じる</button><button class="pri">保存</button></div>`,
  );
  md.innerHTML = html`${h}`;
  md.dataset.col = o.color || "";
  md.dataset.picked = "";
  if (kind === "task") $("#f-st").value = o.status === "doing" ? "doing" : "";
  if (kind === "event") $("#f-rep").value = o.repeat || "";
  showOv();
  setTimeout(() => $("#f-title")?.focus(), 30);
}
/* 確認ダイアログ（破壊的操作は注意色にし、誤操作防止のため安全な「キャンセル」へ初期フォーカス） */
function ask(title, body, ok, fn, alt, opt) {
  opt = opt || {};
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "confirm", fn, alt: alt && alt.fn };
  $("#md").innerHTML = html`<h3 id="md-h">${title}</h3><p>${body}</p><div class="acts"><button type="button" class="ghost sp" id="f-x">キャンセル</button>${
    alt ? html`<button type="button" id="f-alt">${alt.label}</button>` : ""
  }<button class="pri${opt.danger ? " danger" : ""}">${ok}</button></div>`;
  showOv();
  setTimeout(() => $(opt.danger ? "#f-x" : "#md .pri")?.focus(), 30);
}
const closeMd = () => {
  $("#ov").classList.remove("on");
  inertAround($("#ov"), false);
  document.body.classList.remove("mdopen");
  dlg.cur = null;
  if (dlg.lastF && dlg.lastF.isConnected)
    try {
      dlg.lastF.focus();
    } catch (e) {}
  dlg.lastF = null;
  if (typeof gAutoPull === "function") gAutoPull(5000);
};

/* ===== src/js/16-save.js ===== */
/* 編集ダイアログの操作（色・出欠・日付送り・複製・削除の確認）と保存 */
$("#md").addEventListener("click", (e) => {
  const c = e.target.closest("[data-col]");
  if (c) {
    $("#md").dataset.col = c.dataset.col;
    $("#md").dataset.picked = "1";
    $$("[data-col]").forEach((b) => b.setAttribute("aria-pressed", String(b === c)));
  }
  const a = e.target.closest("[data-att]");
  if (a && dlg.cur && dlg.cur.cls && safeKey(dlg.cur.cls)) {
    const r = hasOwn(S.att, dlg.cur.cls) ? S.att[dlg.cur.cls] : (S.att[dlg.cur.cls] = { a: 0, l: 0 }),
      k = a.dataset.att;
    r[k] = Math.max(0, (+r[k] || 0) + +a.dataset.d);
    $("#att-" + k).textContent = r[k];
    save();
    return;
  }
  const cl = e.target.closest("[data-clr]");
  if (cl) {
    const x = $("#" + cl.dataset.clr);
    if (x) {
      x.value = "";
      x.focus();
    }
    return;
  }
  const sh = e.target.closest("[data-shift]");
  if (sh) {
    const n = +sh.dataset.shift;
    ["f-date", "f-edate", "f-until", "f-plan"].forEach((i) => {
      const x = $("#" + i);
      if (x && reD.test(x.value)) x.value = addD(x.value, n);
    });
    const fd = $("#f-date");
    ["f-edate", "f-until"].forEach((i) => {
      const x = $("#" + i);
      if (x) x.min = fd.value;
    });
    toast("日付を" + n + "日後ろへずらしました（保存で確定）", false);
    return;
  }
  if (e.target.id === "f-x") closeMd();
  if (e.target.id === "f-edit" && dlg.cur) {
    openMd(dlg.cur.kind, dlg.cur.id, null, { ds: dlg.cur.ds, edit: true });
    return;
  }
  if (e.target.id === "f-done" && dlg.cur && dlg.cur.kind === "task") {
    const x = S.tasks.find((t) => t.id === dlg.cur.id);
    if (!x) return;
    snap();
    x.done = !x.done;
    save();
    openMd("task", x.id, null, { ds: dlg.cur.ds });
    toast(x.done ? "「" + x.title + "」を完了にしました" : "未完了に戻しました", true);
    return;
  }
  if (e.target.id === "f-del") del();
  if (e.target.id === "f-alt" && dlg.cur && dlg.cur.alt) {
    const f = dlg.cur.alt;
    closeMd();
    f();
  }
  if (e.target.id === "f-skip" && dlg.cur) {
    const ev = S.events.find((x) => x.id === dlg.cur.id),
      ds = dlg.cur.ds;
    if (!ev) return;
    snap();
    ev.skip = (ev.skip || []).concat(ds);
    closeMd();
    save();
    toast(jd(ds) + "の回を削除しました", true);
  }
  if (e.target.id === "f-dup-sc" && dlg.cur && dlg.cur.kind === "sched-item") {
    const [scId, itId] = String(dlg.cur.id || "").split("|"),
      sc = (S.schedules || []).find((x) => x.id === scId),
      it = sc && sc.items.find((x) => x.id === itId);
    if (!sc || !it) return;
    const nd = addD(it.date, 1);
    if (nd > sc.end && Math.round((pd(nd).getTime() - pd(sc.start).getTime()) / 864e5) >= 31) {
      toast("イベントの期間（最大31日）を超えるため翌日に複製できません", false);
      return;
    }
    snap();
    sc.items.push(Object.assign({}, it, { id: "si" + uid(), date: nd }));
    if (nd > sc.end) sc.end = nd;
    closeMd();
    save();
    toast(jd(nd) + "に複製しました", true);
    return;
  }
  if (e.target.id === "f-dup" && dlg.cur) {
    const { kind, id } = dlg.cur;
    snap();
    let msg = "";
    if (kind === "task") {
      const t = S.tasks.find((x) => x.id === id);
      if (!t) return;
      const n = Object.assign({}, t, {
        id: uid(),
        due: addD(t.due, 7),
        plan: t.plan ? addD(t.plan, 7) : "",
        done: false,
        status: "",
      });
      S.tasks.push(n);
      msg = jd(n.due) + "締切で複製しました";
    }
    if (kind === "event") {
      const v = S.events.find((x) => x.id === id);
      if (!v) return;
      const n = fixEv(
        Object.assign({}, v, {
          id: uid(),
          date: addD(v.date, 7),
          endDate: v.endDate ? addD(v.endDate, 7) : "",
        }),
      );
      S.events.push(n);
      msg = jd(n.date) + "に複製しました";
    }
    closeMd();
    save();
    toast(msg, true);
  }
});
$("#md").addEventListener("input", (e) => {
  if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid"))
    e.target.removeAttribute("aria-invalid");
});
$("#md").addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "f-rep") {
    const r = !!t.value;
    $("#f-edw").hidden = r;
    $("#f-uw").hidden = !r;
  }
  if (t.id === "f-date") {
    ["f-edate", "f-until"].forEach((i) => {
      const x = $("#" + i);
      if (x) {
        x.min = t.value;
        if (x.value && x.value < t.value)
          x.value = dlg.cur && dlg.cur.kind === "sched-event" && reD.test(t.value) ? addD(t.value, 2) : "";
      }
    });
  }
});
$("#ov").addEventListener("click", (e) => {
  if (e.target.id === "ov") closeMd();
});
$("#md").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!dlg.cur || dlg.cur.kind === "search" || dlg.cur.kind === "info" || dlg.cur.view) return;
  if (dlg.cur.kind === "confirm") {
    const f = dlg.cur.fn;
    closeMd();
    f();
    return;
  }
  const v = (id) => ($("#" + id)?.value || "").trim();
  const { kind, id } = dlg.cur;
  const badField = (fid, msg) => {
    const el = $("#" + fid);
    if (el) {
      el.setAttribute("aria-invalid", "true");
      el.focus();
    }
    toast(msg, false);
  };
  if (kind === "task") {
    const old = S.tasks.find((t) => t.id === id) || {};
    const title = v("f-title"),
      due = v("f-date"),
      plan = v("f-plan"),
      tmVal = v("f-time");
    if (!title) {
      badField("f-title", "内容が空欄です。課題の内容を入力してください");
      return;
    }
    if (!reD.test(due)) {
      badField("f-date", "締切日の形式が正しくありません。日付を選び直してください");
      return;
    }
    if (tmVal && !reT.test(tmVal)) {
      badField("f-time", "締切時刻の形式が正しくありません");
      return;
    }
    if (plan && !reD.test(plan)) {
      badField("f-plan", "作業予定日の形式が正しくありません。日付を選び直してください");
      return;
    }
    snap();
    const o = {
      id: id || uid(),
      title,
      course: v("f-course"),
      due,
      time: tmVal || cf("taskTime") || "23:59",
      note: v("f-note"),
      status: v("f-st") === "doing" ? "doing" : "",
      plan,
      done: old.done || false,
    };
    const i = S.tasks.findIndex((t) => t.id === o.id);
    i < 0 ? S.tasks.push(o) : (S.tasks[i] = o);
  }
  if (kind === "event") {
    const old = S.events.find((x) => x.id === id) || {};
    const title = v("f-title"),
      date = v("f-date"),
      endDate = v("f-edate"),
      repeat = v("f-rep"),
      until = v("f-until"),
      start = v("f-start"),
      end = v("f-end");
    if (!title) {
      badField("f-title", "内容が空欄です。予定の内容を入力してください");
      return;
    }
    if (!reD.test(date)) {
      badField("f-date", "開始日の形式が正しくありません。日付を選び直してください");
      return;
    }
    if (!repeat && endDate && (!reD.test(endDate) || endDate <= date)) {
      badField("f-edate", "終了日は開始日より後の日にしてください");
      return;
    }
    if (repeat && until && (!reD.test(until) || until < date)) {
      badField("f-until", "くり返しの終わりは開始日以降にしてください");
      return;
    }
    if (start && !reT.test(start)) {
      badField("f-start", "開始時刻の形式が正しくありません");
      return;
    }
    if (end && !reT.test(end)) {
      badField("f-end", "終了時刻の形式が正しくありません");
      return;
    }
    if (!start && end && (repeat || !(endDate > date))) {
      badField("f-start", "終了時刻を入れるときは開始時刻も入力してください");
      return;
    }
    if (start && end && start === end && (repeat || !(endDate > date))) {
      badField("f-end", "終了時刻は開始時刻と異なる時刻にしてください（不要なら空欄にできます）");
      return;
    }
    snap();
    const o = fixEv({
      id: id || uid(),
      title,
      date,
      endDate,
      repeat,
      until,
      skip: old.skip || [],
      start,
      end,
      note: v("f-note"),
      imp: $("#f-imp").checked,
      exam: $("#f-exam").checked,
    });
    const i = S.events.findIndex((x) => x.id === o.id);
    i < 0 ? S.events.push(o) : (S.events[i] = o);
  }
  let classRemoved = false;
  if (kind === "class") {
    const tm = S.terms.find((t) => t.id === id.split("|")[0]),
      ck = id.split("|")[1];
    if (!tm) return;
    snap();
    const n = v("f-title"),
      old = tm.classes[ck],
      md = $("#md");
    if (!n && old && old.name) classRemoved = true;
    if (n) {
      let col = md.dataset.col || COLS[0];
      const same = sameCls(n, tm, ck),
        pick = !!md.dataset.picked || (!!old && old.name === n && !!old.pick);
      /* 色を選び直したら同じ授業もすべてその色に（自分で選んだ色として、振り直しでも変えない）。
         新しく置いた授業は、色を選ばなければ同じ授業の色を引き継ぎ、初めての科目なら周りと見分けやすい色にする */
      if (md.dataset.picked)
        same.forEach((c) => {
          c.color = col;
          c.pick = true;
        });
      else if (same.length && (!old || old.name !== n)) col = same[0].color;
      else if (!old || old.name !== n) col = bestColor(tm, ck, n);
      tm.classes[ck] = { name: n, room: v("f-room"), teacher: v("f-teacher"), memo: v("f-memo"), color: col };
      if (pick || (!md.dataset.picked && same.some((c) => c.pick))) tm.classes[ck].pick = true;
    } else delete tm.classes[ck];
    /* 科目名を変えたら、出欠の記録も新しい名前へ移す（同じ旧名の授業が残っていれば旧名の記録も残す） */
    if (dlg.cur.cls && safeKey(n) && n !== dlg.cur.cls && hasOwn(S.att, dlg.cur.cls) && !hasOwn(S.att, n)) {
      S.att[n] = Object.assign({}, S.att[dlg.cur.cls]);
      if (!sameCls(dlg.cur.cls).length) delete S.att[dlg.cur.cls];
    }
    /* 旧名の授業がどこにも残っていなければ、課題の「科目」も新しい名前に直す（時間割の課題数・授業の課題一覧から外れないように） */
    if (dlg.cur.cls && n && n !== dlg.cur.cls && !sameCls(dlg.cur.cls).length)
      S.tasks.forEach((t) => {
        if (t.course === dlg.cur.cls) t.course = n;
      });
    /* 授業を消したら、その升目の日ごとの変更（休講・教室）も消す */
    if (!n) pruneOvr();
    if (dlg.cur.cls && safeKey(n) && $("#f-amax")) {
      const mx = parseInt(v("f-amax"), 10),
        mv = mx > 0 ? mx : 0,
        cur = hasOwn(S.att, n) ? S.att[n] : null;
      if (mv > 0 || (cur && ((cur.a || 0) > 0 || (cur.l || 0) > 0))) {
        const r = (S.att[n] = cur || { a: 0, l: 0 });
        r.max = mv;
      } else delete S.att[n];
    }
    if (dlg.cur.okd) {
      const key = ovk(dlg.cur.ds, ck),
        ov = {};
      if ($("#f-cx").checked) ov.cancel = true;
      if (v("f-oroom")) ov.room = v("f-oroom");
      if (n && Object.keys(ov).length) S.ovr[key] = ov;
      else delete S.ovr[key];
    }
  }
  if (kind === "sched-event") {
    const name = v("f-title"),
      start = v("f-date"),
      end = v("f-edate");
    if (!name) {
      badField("f-title", "イベント名が空欄です。名前を入力してください");
      return;
    }
    if (!reD.test(start)) {
      badField("f-date", "開始日の形式が正しくありません");
      return;
    }
    if (!reD.test(end) || end < start) {
      badField("f-edate", "終了日は開始日以降にしてください");
      return;
    }
    const span = Math.round((pd(end).getTime() - pd(start).getTime()) / 864e5) + 1;
    if (span > 31) {
      badField("f-edate", "イベントの期間は31日以内にしてください");
      return;
    }
    const ex = id ? (S.schedules || []).find((x) => x.id === id) : null;
    if (ex) {
      const out = ex.items.filter((it) => it.date < start || it.date > end);
      if (out.length) {
        badField(
          out[0].date < start ? "f-date" : "f-edate",
          "期間外になる項目が " + out.length + "件あります（例：" + jd(out[0].date) + "）。先に項目を移動または削除してください",
        );
        return;
      }
      snap();
      ex.name = name;
      ex.start = start;
      ex.end = end;
      S.schedules.sort((a, b) => a.start.localeCompare(b.start));
      closeMd();
      save();
      toast("保存しました", true);
      return;
    }
    snap();
    const sc = { id: "sc" + uid(), name, start, end, items: [] };
    S.schedules.push(sc);
    S.schedules.sort((a, b) => a.start.localeCompare(b.start));
    S.cfg = Object.assign({}, S.cfg, { schedId: sc.id });
    closeMd();
    save();
    toast("「" + name + "」を作成しました", true);
    return;
  }
  if (kind === "sched-item") {
    const sc = (S.schedules || []).find((x) => x.id === dlg.cur.scId) || curSched();
    if (!sc) return;
    const title = v("f-title"),
      date = v("f-date"),
      start = v("f-start"),
      rawEnd = v("f-end"),
      place = v("f-place"),
      note = v("f-note"),
      color = $("#md").dataset.col || "";
    if (!title) {
      badField("f-title", "内容が空欄です。予定の内容を入力してください");
      return;
    }
    if (!reD.test(date)) {
      badField("f-date", "日付の形式が正しくありません");
      return;
    }
    if (!reT.test(start)) {
      badField("f-start", "開始時刻を入力してください");
      return;
    }
    const end = rawEnd ? rawEnd : fromM(Math.min(toM(start) + (+cf("evLen") || 60), 1440));
    if (!(end === "24:00" || reT.test(end)) || end <= start) {
      badField("f-end", "終了時刻は開始時刻より後にしてください");
      return;
    }
    const newStart = date < sc.start ? date : sc.start,
      newEnd = date > sc.end ? date : sc.end,
      span = Math.round((pd(newEnd).getTime() - pd(newStart).getTime()) / 864e5) + 1;
    if (span > 31) {
      badField("f-date", "イベントの期間（最大31日）に収まる日付にしてください");
      return;
    }
    snap();
    const itId = id ? id.split("|")[1] : "si" + uid(),
      o = { id: itId, date, start, end, title, place, note, color },
      idx = sc.items.findIndex((x) => x.id === itId);
    idx < 0 ? sc.items.push(o) : (sc.items[idx] = o);
    sc.start = newStart;
    sc.end = newEnd;
  }
  closeMd();
  save();
  if (classRemoved) toast("授業を削除しました", true);
});

/* ===== src/js/16-toast.js ===== */
/* 下に出る知らせ（toast）と、元に戻す・削除 */
function toast(t, undo) {
  $("#toast-t").textContent = t;
  $("#undo").hidden = !undo;
  $("#toast").classList.add("on");
  /* 操作した要素が消えてフォーカスの行き場がないときは、次にしそうな「元に戻す」へ */
  if (undo && (!document.activeElement || document.activeElement === document.body) && !dlg.cur)
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) $("#undo").focus();
    }, 0);
  clearTimeout(dlg.tt);
  dlg.tt = setTimeout(() => {
    $("#toast").classList.remove("on");
    if (undo) {
      store.undoBuf = null;
    }
  }, 6000);
}
function del() {
  if (!dlg.cur) return;
  const { kind, id } = dlg.cur;
  if (kind === "sched-event") {
    const sc = (S.schedules || []).find((x) => x.id === id);
    if (!sc) return;
    const go = (close) => {
      snap();
      S.schedules = S.schedules.filter((x) => x.id !== id);
      if (cf("schedId") === id) S.cfg = Object.assign({}, S.cfg, { schedId: "" });
      if (!S.schedules.length) view.scEdit = false;
      if (close) closeMd();
      save();
      toast("「" + sc.name + "」を削除しました", true);
    };
    if (sc.items.length) {
      ask(
        "「" + sc.name + "」を削除しますか？",
        "このイベントに含まれる " + sc.items.length + "件の項目もすべて削除されます。直後なら「元に戻す」で戻せます。",
        "削除する",
        () => go(false),
        null,
        { danger: true },
      );
      return;
    }
    go(true);
    return;
  }
  snap();
  if (kind === "task") S.tasks = S.tasks.filter((t) => t.id !== id);
  if (kind === "event") S.events = S.events.filter((x) => x.id !== id);
  if (kind === "class") {
    const tm = S.terms.find((t) => t.id === id.split("|")[0]);
    if (tm) delete tm.classes[id.split("|")[1]];
    pruneOvr();
  }
  if (kind === "sched-item") {
    const [scId, itId] = String(id || "").split("|"),
      sc = (S.schedules || []).find((x) => x.id === scId);
    if (sc) sc.items = sc.items.filter((x) => x.id !== itId);
  }
  closeMd();
  save();
  toast("削除しました", true);
}
$("#undo").onclick = () => {
  if (!store.undoBuf) return;
  const b = store.undoBuf;
  store.undoBuf = null;
  /* Safariではボタンを押しても一覧の入力欄からフォーカスが外れないため、ここで外して一覧も描き直す */
  const ae = document.activeElement;
  if (ae instanceof HTMLElement && $("#lt").contains(ae)) ae.blur();
  S = norm(JSON.parse(b));
  save();
  if (dlg.cur && dlg.cur.view) openMd(dlg.cur.kind, dlg.cur.id, null, { ds: dlg.cur.ds });
  $("#toast").classList.remove("on");
};

/* ===== src/js/17-events.js ===== */
/* 全体のクリック・キーボード操作と、今日・週の前後移動 */
/* ---------- クリック・キーボード操作 ---------- */
document.addEventListener("click", (e) => {
  if (e.target.closest('a[href]:not([href^="#"])')) return;
  const n = e.target.closest("[data-new]");
  if (n) {
    openMd(n.dataset.new, null, n.dataset.ds || null, { course: n.dataset.course });
    return;
  }
  const scb = e.target.closest("[data-sc]");
  if (scb) {
    S.cfg = Object.assign({}, S.cfg, { schedId: scb.dataset.sc });
    save();
    return;
  }
  const jp = e.target.closest("[data-jump]");
  if (jp && reD.test(jp.dataset.jump || "")) {
    view.agOff = Math.round((pd(jp.dataset.jump).getTime() - pd(today()).getTime()) / 864e5);
    keepFocus(rToday);
    return;
  }
  const sci = e.target.closest("[data-scitem]");
  if (sci) {
    openMd("sched-item", sci.dataset.scitem, null, { ds: sci.dataset.ds, edit: sci.dataset.edit === "1" });
    return;
  }
  const c = e.target.closest("[data-cell]");
  if (c) {
    openMd("class", c.dataset.cell, null, { ds: c.dataset.ds, edit: c.dataset.edit === "1" });
    return;
  }
  const d = e.target.closest("[data-day]");
  if (d) {
    if (d.dataset.day === view.sel) return;
    view.sel = d.dataset.day;
    const x = pd(view.sel);
    if (x.getMonth() !== view.cm.getMonth() || x.getFullYear() !== view.cm.getFullYear())
      view.cm = new Date(x.getFullYear(), x.getMonth(), 1);
    keepFocus(rCal);
    return;
  }
  if (e.target.id === "clr") {
    snap();
    S.tasks = S.tasks.filter((t) => !t.done);
    save();
    toast("完了済みを削除しました", true);
    return;
  }
  if (e.target.closest(".chk-w,[data-chk],[data-lchk]")) return;
  const sb = e.target.closest("[data-st]");
  if (sb) {
    const x = S.tasks.find((t) => t.id === sb.dataset.st);
    if (x) {
      x.status = x.status === "doing" ? "" : "doing";
      if (sb.closest("#md")) {
        sb.textContent = x.status === "doing" ? "作業中" : "未着手";
        sb.setAttribute("aria-pressed", String(x.status === "doing"));
      }
      save();
      toast("「" + x.title + "」を" + (x.status ? "作業中" : "未着手") + "にしました", false);
    }
    return;
  }
  const it = e.target.closest("[data-k]");
  if (it) openMd(it.dataset.k, it.dataset.id, null, { ds: it.dataset.ds });
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && dlg.cur) {
    closeMd();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (dlg.cur) closeMd();
    openSearch();
    return;
  }
  const t = e.target,
    typing = !!(t && t.matches && t.matches("input,textarea,select,[contenteditable]"));
  if ((e.key === "Enter" || e.key === " ") && !typing && t && t.matches && t.matches("[data-k][tabindex], [data-cell][tabindex], [data-scitem][tabindex]")) {
    e.preventDefault();
    t.click();
    return;
  }
  if (typing || dlg.cur || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "?") {
    keyHelp();
    return;
  }
  if (e.key === "e") {
    openMd(isSchedMode() ? "sched-item" : "event", null);
    return;
  }
  if (e.key === "t" && !isSchedMode()) {
    openMd("task", null);
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const s = e.key === "ArrowLeft" ? -1 : 1,
      v = curView();
    if (v === "today") {
      view.agOff += s;
      keepFocus(rToday);
    } else if (v === "week") {
      view.wk0.setDate(view.wk0.getDate() + 7 * s);
      keepFocus(rWeek);
    } else if (v === "calendar") {
      view.cm.setMonth(view.cm.getMonth() + s);
      keepFocus(rCal);
    }
    return;
  }
  const n = +e.key,
    vis = visibleViews();
  if (n >= 1 && n <= vis.length) location.hash = vis[n - 1];
});
$("#agp").onclick = () => {
  view.agOff--;
  keepFocus(rToday);
};
$("#agn").onclick = () => {
  view.agOff++;
  keepFocus(rToday);
};
$("#agt").onclick = () => {
  view.agOff = 0;
  keepFocus(rToday);
};
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("[data-chk]")) {
    const x = S.tasks.find((a) => a.id === t.dataset.chk);
    if (x) {
      snap();
      x.done = t.checked;
      const li = t.closest("#md li");
      if (li) {
        const wasF = document.activeElement === t;
        li.outerHTML = String(taskRow(x));
        if (wasF) $('#md [data-chk="' + CSS.escape(x.id) + '"]')?.focus();
      }
      save();
      toast(x.done ? "「" + x.title + "」を完了にしました" : "未完了に戻しました", true);
    }
  }
  if (t instanceof HTMLInputElement && t.matches("[data-ps],[data-pe]")) {
    const i = +(t.dataset.ps ?? t.dataset.pe),
      p = S.periods[i],
      key = t.dataset.ps != null ? "s" : "e";
    if (!p) return;
    if (!reT.test(t.value)) {
      t.value = p[key];
      return;
    }
    const ns = key === "s" ? t.value : p.s,
      ne = key === "e" ? t.value : p.e;
    if (ns >= ne) {
      t.value = p[key];
      t.setAttribute("aria-invalid", "true");
      toast(i + 1 + "限の開始時刻は終了時刻より前にしてください", false);
      return;
    }
    t.removeAttribute("aria-invalid");
    if (p[key] === t.value) return;
    snap();
    p[key] = t.value;
    save();
  }
});

/* ===== src/js/17-list-edit.js ===== */
/* 一覧の表でのその場編集・削除・絞り込み */
document.addEventListener("change", (e) => {
  const t = e.target,
    tr = t.closest("#lt tr[data-id]");
  if (!tr) return;
  const isT = tr.dataset.lk === "task",
    o = (isT ? S.tasks : S.events).find((x) => x.id === tr.dataset.id);
  if (!o) return;
  if (t.matches("[data-lchk]")) {
    snap();
    o.done = t.checked;
    tr.classList.toggle("done", t.checked);
    save();
    toast(o.done ? "「" + o.title + "」を完了にしました" : "未完了に戻しました", true);
    return;
  }
  const f = t.dataset.f;
  if (!f) return;
  const v = t.value.trim();
  if (f === "ed") {
    const lb = o.repeat ? "くり返しの終わり" : "終了日";
    if (v === ((o.repeat ? o.until : o.endDate) || "")) return;
    /* 開始日より前（非くり返しは同日も不可）の終了日は受け付けず、元の値に戻して知らせる（黙って消さない） */
    if (v && (!reD.test(v) || (o.repeat ? v < o.date : v <= o.date))) {
      t.value = (o.repeat ? o.until : o.endDate) || "";
      toast(
        !reD.test(v)
          ? lb + "を正しく入れてください"
          : lb + "は開始日（" + jd(o.date) + "）" + (o.repeat ? "以降" : "より後") + "の日にしてください",
        false,
      );
      return;
    }
    snap();
    if (o.repeat) o.until = v;
    else o.endDate = v;
    fixEv(o);
    t.value = o.repeat ? o.until || "" : o.endDate;
    save();
    toast(lb + "を変えました", true);
    return;
  }
  const key = {
    date: isT ? "due" : "date",
    s: isT ? "time" : "start",
    e: "end",
    title: "title",
    course: "course",
    note: "note",
  }[f];
  if ((f === "date" && !reD.test(v)) || (f === "title" && !v)) {
    t.value = o[key] || "";
    return;
  }
  if ((f === "s" || f === "e") && v && !reT.test(v)) {
    t.value = o[key] || "";
    return;
  }
  if ((o[key] || "") === v) return;
  snap();
  const hadEnd = !isT && (o.repeat ? o.until : o.endDate),
    defTkTime = cf("taskTime") || "23:59";
  o[key] = f === "s" && isT && !v ? defTkTime : v;
  if (f === "s" && isT && !v) t.value = defTkTime;
  if (!isT) fixEv(o);
  save();
  /* 開始日を終了日より後にしたときは、終了日が消えたことを知らせる */
  if (hadEnd && !(o.repeat ? o.until : o.endDate))
    toast("開始日が" + (o.repeat ? "くり返しの終わり" : "終了日") + "より後になったので、そちらを消しました", true);
  else toast("「" + o.title + "」を変えました", true);
});
$("#lt").addEventListener("pointerdown", () => {
  view.ltDown = true;
});
addEventListener("pointerup", () => {
  if (!view.ltDown) return;
  setTimeout(() => {
    view.ltDown = false;
    if (view.ltPend && canRL()) {
      view.ltPend = false;
      rList();
    }
  }, 0);
});
addEventListener("pointercancel", () => {
  view.ltDown = false;
});
$("#lt").addEventListener("focusout", (e) => {
  if (!$("#lt").contains(e.relatedTarget))
    setTimeout(() => {
      if (canRL()) rList();
      else view.ltPend = true;
    }, 0);
});
$("#lt").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input:not([type=checkbox])")) e.target.blur();
});
$("#lt").addEventListener("click", (e) => {
  const ae = e.target.closest("[data-addend]"),
    lc = e.target.closest("[data-lclr]");
  if (ae || lc) {
    const tr = (ae || lc).closest("tr"),
      o = S.events.find((x) => x.id === tr.dataset.id);
    if (!o) return;
    if (lc) {
      const lb = o.repeat ? "くり返しの終わり" : "終了日",
        id = tr.dataset.id;
      snap();
      if (o.repeat) o.until = "";
      else o.endDate = "";
      fixEv(o);
      lc.blur();
      view.ltDown = false;
      save();
      const nx = $('#lt tr[data-id="' + CSS.escape(id) + '"] [data-f="date"]');
      if (nx) nx.focus();
      toast(lb + "を消しました", true);
      return;
    }
    const lb = o.repeat ? "くり返しの終わり" : "終了日",
      x = document.createElement("input");
    x.type = "date";
    x.dataset.f = "ed";
    x.min = o.date;
    x.setAttribute("aria-label", lb);
    x.title = lb;
    ae.closest("td").appendChild(x);
    ae.remove();
    x.focus();
    try {
      x.showPicker();
    } catch (er) {}
    return;
  }
  const b = e.target.closest("[data-ldel]");
  if (!b) return;
  const tr = b.closest("tr"),
    /* 削除のあとは、次の行（なければ前の行）の削除ボタンへフォーカスを移す */
    nb = (tr.nextElementSibling || tr.previousElementSibling || {}).dataset;
  snap();
  if (tr.dataset.lk === "task") S.tasks = S.tasks.filter((x) => x.id !== tr.dataset.id);
  else S.events = S.events.filter((x) => x.id !== tr.dataset.id);
  b.blur();
  view.ltDown = false;
  save();
  rList();
  const nx = nb && nb.id && $('#lt tr[data-id="' + CSS.escape(nb.id) + '"] [data-ldel]');
  (nx || $("#lq")).focus();
  toast("削除しました", true);
});
/* 絞り込み：日本語の変換中は描き直さない */
$("#lq").addEventListener("compositionstart", () => {
  view.lComp = true;
});
$("#lq").addEventListener("compositionend", () => {
  view.lComp = false;
  view.lMax = LSTEP;
  rList();
});
$("#lq").addEventListener("input", () => {
  if (view.lComp) return;
  clearTimeout(view.lqT);
  view.lMax = LSTEP;
  view.lqT = setTimeout(rList, 120);
});
["lk", "lc", "lo", "lp"].forEach((i) =>
  $("#" + i).addEventListener("change", () => {
    view.lMax = LSTEP;
    rList();
  }),
);
$("#l-edit").addEventListener("click", () => {
  view.lEdit = !view.lEdit;
  keepFocus(rList);
});
$("#lt").addEventListener("click", (e) => {
  if (e.target.id === "lmore") {
    view.lMax += LSTEP;
    keepFocus(rList);
    return;
  }
  if (e.target.id === "l-clear") {
    $("#lq").value = "";
    $("#lk").value = "";
    $("#lc").value = "";
    $("#lo").checked = false;
    view.lMax = LSTEP;
    rList();
    $("#lq").focus();
    return;
  }
  if (e.target.id === "l-past") {
    $("#lp").checked = true;
    view.lMax = LSTEP;
    rList();
  }
});

/* ===== src/js/17-terms-edit.js ===== */
/* 時間割の設定：土日の列、クオーター・時限・休業日・試験期間・振替の編集 */
$("#we").addEventListener("change", (e) => {
  S.cfg = Object.assign({}, S.cfg, { we: e.target.checked ? "always" : "auto" });
  save();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-term]");
  if (b) {
    view.ttSel = b.dataset.term;
    keepFocus(rTT);
  }
  const d = e.target.closest("[data-tdel]");
  if (d) {
    const id = d.closest("[data-tid]").dataset.tid,
      i = S.terms.findIndex((x) => x.id === id);
    if (i < 0) return;
    snap();
    const t = S.terms.splice(i, 1)[0];
    if (t.id === view.ttSel) view.ttSel = null;
    pruneOvr();
    d.blur();
    save();
    rTerms(true);
    toast(t.name + "を削除しました", true);
  }
});
$("#addt").onclick = () => {
  snap();
  const l = S.terms[S.terms.length - 1],
    st = l ? pd(l.end) : new Date();
  st.setDate(st.getDate() + 1);
  const en = new Date(st);
  en.setDate(en.getDate() + 60);
  const t = { id: "t" + uid(), name: "新しいQ", start: ymd(st), end: ymd(en), classes: {} };
  S.terms.push(t);
  view.ttSel = t.id;
  save();
  toast(t.name + "を追加しました", true);
};
$("#terms").addEventListener("change", (e) => {
  const t = e.target,
    f = t.dataset.tf,
    row = t.closest("[data-tid]");
  if (!f || !row) return;
  const tm = S.terms.find((x) => x.id === row.dataset.tid);
  if (!tm) return;
  const v = t.value.trim();
  if (f === "name" ? !v : !reD.test(v)) {
    t.value = tm[f];
    return;
  }
  if ((f === "start" && v > tm.end) || (f === "end" && v < tm.start)) {
    t.value = tm[f];
    toast("開始日は終了日以前にしてください", false);
    return;
  }
  if (tm[f] === v) return;
  snap();
  tm[f] = v;
  S.terms.sort((a, b) => a.start.localeCompare(b.start));
  save();
  const ov = S.terms.find((x) => x !== tm && x.start <= tm.end && tm.start <= x.end);
  if (ov) toast(tm.name + "の期間が" + ov.name + "と重なっています（重なる日は先の方を使います）", true);
  else toast("クオーターを保存しました", true);
});
$("#terms").addEventListener("focusout", (e) => {
  if (!$("#terms").contains(e.relatedTarget)) setTimeout(rTerms, 0);
});
const lines = (v) =>
  v
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
/* 2026/12/1・2026年12月1日なども YYYY-MM-DD に直す。読めない行は知らせる */
const normD = (x) => {
  const m = /^(\d{4})[-\/年.](\d{1,2})[-\/月.](\d{1,2})日?$/.exec(x || "");
  const s = m ? m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]) : "";
  return reD.test(s) ? s : "";
};
const badLines = (b) => {
  if (b.length) toast("読めなかった行（「2026-12-01」の形で書いてください）：" + b.join("／"), true);
  else toast("保存しました", true);
};
$("#days-off").addEventListener("change", (e) => {
  const o = {},
    b = [];
  lines(e.target.value).forEach((l) => {
    const [d, ...r] = l.split(/\s+/),
      k = normD(d);
    if (k) o[k] = r.join(" ") || "休講";
    else b.push(l);
  });
  snap();
  S.off = o;
  save();
  badLines(b);
});
$("#days-exam").addEventListener("change", (e) => {
  const b = [],
    a = [];
  lines(e.target.value).forEach((l) => {
    const k = normD(l.split(/\s+/)[0]);
    k ? a.push(k) : b.push(l);
  });
  snap();
  S.exam = [...new Set(a)];
  save();
  badLines(b);
});
$("#days-swap").addEventListener("change", (e) => {
  const o = {},
    b = [];
  lines(e.target.value).forEach((l) => {
    const [d, w] = l.split(/\s+/),
      dk = normD(d),
      wj = (w || "").replace(/曜日?/, ""),
      wl = wj.toLowerCase();
    const k = DJ.indexOf(wj) >= 0 ? DAYS[DJ.indexOf(wj)] : DAYS.includes(wl) ? wl : null;
    if (dk && k) o[dk] = k;
    else b.push(l);
  });
  snap();
  S.swap = o;
  save();
  badLines(b);
});
/* 新しい時限は直前の時限の10分後から90分 */
$("#addp").onclick = () => {
  const l = S.periods[S.periods.length - 1],
    sM = l ? toM(l.e) + 10 : 9 * 60;
  if (sM >= 1430) {
    toast("これ以上遅い時刻に時限を追加できません", false);
    return;
  }
  const s = fromM(sM);
  snap();
  S.periods.push({ s, e: fromM(Math.min(sM + 90, 1439)) });
  save();
  toast(S.periods.length + "限を追加しました", true);
};
/* 最後の時限の削除：その時限に授業が入っているクオーターがあれば、件数を見せて確かめる */
$("#rmp").onclick = () => {
  if (S.periods.length <= 1) return;
  const n = S.periods.length,
    hit = S.terms.flatMap((t) =>
      DAYS.filter((d) => t.classes[d + "-" + n]).map(
        (d) => t.name + " " + DJ[DAYS.indexOf(d)] + "曜「" + t.classes[d + "-" + n].name + "」",
      ),
    );
  const go = () => {
    snap();
    S.periods.pop();
    S.terms.forEach((t) => DAYS.forEach((d) => delete t.classes[d + "-" + n]));
    pruneOvr();
    save();
    toast(n + "限を削除しました", true);
  };
  if (hit.length)
    ask(
      n + "限を削除しますか？",
      n +
        "限に入っている授業 " +
        hit.length +
        "件（" +
        hit.slice(0, 4).join("、") +
        (hit.length > 4 ? " ほか" : "") +
        "）も、すべてのクオーターから消えます。",
      "削除する",
      go,
      null,
      { danger: true },
    );
  else go();
};
$("#prev").onclick = () => {
  view.cm.setMonth(view.cm.getMonth() - 1);
  keepFocus(rCal);
};
$("#next").onclick = () => {
  view.cm.setMonth(view.cm.getMonth() + 1);
  keepFocus(rCal);
};
$("#thism").onclick = () => {
  view.cm = new Date();
  view.cm.setDate(1);
  view.sel = today();
  keepFocus(rCal);
};
$("#wprev").onclick = () => {
  view.wk0.setDate(view.wk0.getDate() - 7);
  keepFocus(rWeek);
};
$("#wnext").onclick = () => {
  view.wk0.setDate(view.wk0.getDate() + 7);
  keepFocus(rWeek);
};
$("#thisw").onclick = () => {
  view.wk0 = wkOf(new Date());
  keepFocus(rWeek);
};
$("#sel-ev").onclick = () => openMd("event", null, view.sel);
$("#sel-tk").onclick = () => openMd("task", null, view.sel);

/* ===== src/js/18-search.js ===== */
/* 全体検索とキーボード操作の一覧 */
/* ---------- 全体検索（予定・課題・授業・教室・担当・メモ） ---------- */
function openSearch() {
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "search" };
  const ph = isSchedMode() ? "タイムスケジュールの内容・場所・メモ" : "予定・課題・授業・教室・担当・メモ";
  $("#md").innerHTML = html`<h3 id="md-h">検索</h3><input id="sq" type="search" placeholder="${ph}" aria-label="検索する言葉" autocomplete="off"><ul class="sr" id="sr"></ul><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button></div>`;
  showOv();
  setTimeout(() => $("#sq").focus(), 30);
  srch();
}
function srch() {
  const q = ($("#sq")?.value || "").trim().toLowerCase(),
    box = $("#sr");
  if (!box) return;
  if (!q) {
    box.innerHTML = html`<li class="meta note">${
      isSchedMode() ? "タイムスケジュールの項目を検索できます。" : "予定・課題・時間割をまとめて検索できます。"
    }</li>`;
    return;
  }
  const hit = (...a) => a.join(" ").toLowerCase().includes(q),
    out = [];
  if (isSchedMode()) {
    (S.schedules || []).forEach((sc) =>
      sc.items.forEach((it) => {
        if (hit(it.title, it.place, it.note, sc.name))
          out.push({
            scitem: sc.id + "|" + it.id,
            ds: it.date,
            d: it.date + " " + it.start,
            h: html`${it.color ? html`<i class="dot" style="--c:${it.color}"></i>` : ""}<span class="tag">${sc.name}</span>${it.title}`,
            m: [jd(it.date) + " " + it.start + "〜" + schedEnd(it), it.place, it.note].filter(Boolean).join("・"),
          });
      }),
    );
    out.sort((a, b) => a.d.localeCompare(b.d));
    box.innerHTML = out.length
      ? html`${out
          .slice(0, 60)
          .map(
            (x) =>
              html`<li tabindex="0" role="button" data-scitem="${x.scitem}" data-ds="${x.ds}"><div class="ti">${x.h}</div><div class="meta">${x.m}</div></li>`,
          )}${
          out.length > 60
            ? html`<li class="meta note">ほか ${out.length - 60}件。言葉を足して絞ってください。</li>`
            : ""
        }`
      : html`<li class="meta note">見つかりませんでした。</li>`;
    return;
  }
  S.tasks.forEach((t) => {
    if (hit(t.title, t.course, t.note))
      out.push({
        k: "task",
        id: t.id,
        d: t.due,
        h: html`<span class="tag due">課題</span>${t.title}`,
        m: jd(t.due) + " " + (t.time || "") + (t.course ? "・" + t.course : "") + (t.done ? "・完了" : ""),
      });
  });
  S.events.forEach((e) => {
    if (hit(e.title, e.note))
      out.push({
        k: "event",
        id: e.id,
        d: e.date,
        h: html`<span class="tag">${e.repeat ? REP[e.repeat] : "予定"}</span>${e.title}`,
        m: jd(e.date) + (e.start ? " " + e.start : "") + (e.note ? "・" + e.note : ""),
      });
  });
  S.terms.forEach((t) =>
    Object.entries(t.classes).forEach(([k, c]) => {
      if (c && hit(c.name, c.room, c.teacher, c.memo)) {
        const [d, pp] = k.split("-");
        out.push({
          cell: t.id + "|" + k,
          d: "0",
          h: html`<span class="tag cls" style="--c:${c.color || "#888"}">授業</span>${c.name}`,
          m: [t.name + " " + DJ[DAYS.indexOf(d)] + "曜" + pp + "限", c.room, c.teacher, c.memo]
            .filter(Boolean)
            .join("・"),
        });
      }
    }),
  );
  out.sort((a, b) => b.d.localeCompare(a.d));
  box.innerHTML = out.length
    ? html`${out
        .slice(0, 60)
        .map(
          (x) =>
            html`<li tabindex="0" role="button" ${x.cell ? html`data-cell="${x.cell}"` : html`data-k="${x.k}" data-id="${x.id}"`}><div class="ti">${x.h}</div><div class="meta">${x.m}</div></li>`,
        )}${
        out.length > 60
          ? html`<li class="meta note">ほか ${out.length - 60}件。言葉を足して絞ってください。</li>`
          : ""
      }`
    : html`<li class="meta note">見つかりませんでした。</li>`;
}
$("#md").addEventListener("input", (e) => {
  if (e.target.id === "sq") srch();
});
/* 検索：↓↑で入力欄と候補のあいだを移り、Enter で開く（Enter は全体のキー操作が受け持つ） */
$("#md").addEventListener("keydown", (e) => {
  if (!dlg.cur || dlg.cur.kind !== "search" || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
  const items = $$("#sr li[tabindex]"),
    i = items.indexOf(document.activeElement);
  if (!items.length) return;
  e.preventDefault();
  if (e.key === "ArrowDown") (items[i + 1] || items[i < 0 ? 0 : i]).focus();
  else if (i <= 0) $("#sq").focus();
  else items[i - 1].focus();
});
$("#srch").onclick = openSearch;
/* キーボード操作の一覧 */
function keyHelp() {
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "info" };
  const K = isSchedMode()
    ? [
        ["e", "項目を追加"],
        ["1〜4", "画面を切り替え"],
        ["← →", "前後の日・週へ"],
        ["Ctrl+K", "検索"],
        ["Esc", "閉じる"],
        ["?", "この一覧"],
      ]
    : [
        ["e", "予定を追加"],
        ["t", "課題を追加"],
        ["1〜5", "画面を切り替え"],
        ["← →", "前後の日・週・月へ"],
        ["Ctrl+K", "検索"],
        ["Esc", "閉じる"],
        ["?", "この一覧"],
      ];
  $("#md").innerHTML = html`<h3 id="md-h">キーボード操作</h3><div class="kb">${K.map(
    ([k, d]) => html`<kbd>${k}</kbd><span>${d}</span>`,
  )}</div><div class="acts"><span class="sp"></span><button class="pri" type="button" id="f-x">閉じる</button></div>`;
  showOv();
  setTimeout(() => $("#f-x").focus(), 30);
}
$("#kbh").onclick = keyHelp;
$("#tt-edit").addEventListener("click", () => {
  view.ttEdit = !view.ttEdit;
  keepFocus(rTT);
});
$("#tt").addEventListener("click", (e) => {
  if (e.target.id === "tt-go-edit") {
    view.ttEdit = true;
    keepFocus(rTT);
  }
});

/* ===== src/js/19-gist.js ===== */
/* Gist同期 */
const GK = LK + "-gist";
const gget = () => {
  try {
    return JSON.parse(localStorage.getItem(GK) || "{}") || {};
  } catch (e) {
    return {};
  }
};
const gset = (o) => {
  try {
    localStorage.setItem(GK, JSON.stringify(Object.assign(gget(), o)));
  } catch (e) {}
};
const gst = (t, syncAlso, isErr) => {
  const el = $("#g-st");
  if (el) el.textContent = t;
  if (syncAlso && (gget().auto || isErr))
    setSync("同期：" + t, isErr ? "err" : /中…/.test(t) ? "busy" : "ok");
};
let gT = null,
  gBusy = false,
  gDirty = false,
  gLastPull = 0;
const gDefaultPeriods = () =>
  S.periods.length === P0.length && S.periods.every((p, i) => p.s === P0[i][0] && p.e === P0[i][1]);
const gDefaultTerms = () =>
  S.terms.length === 1 &&
  S.terms[0].id === "t1" &&
  S.terms[0].name === "今のQ" &&
  !Object.keys(S.terms[0].classes || {}).length;
const gLocalEmpty = () =>
  !S.events.length &&
  !S.tasks.length &&
  !(S.schedules && S.schedules.length) &&
  !Object.keys(S.off || {}).length &&
  !(S.exam && S.exam.length) &&
  !Object.keys(S.swap || {}).length &&
  !Object.keys(S.ovr || {}).length &&
  !Object.keys(S.att || {}).length &&
  !Object.keys(S.cfg || {}).length &&
  gDefaultPeriods() &&
  gDefaultTerms();
const parseGistId = (s) =>
  String(s || "")
    .trim()
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "")
    .replace(/^.*\//, "");
const gSaveInputs = () => {
  const prev = gget(),
    id = parseGistId($("#g-id").value),
    upd = { tok: $("#g-tok").value.trim(), id };
  if (id !== (prev.id || "")) upd.base = 0;
  gset(upd);
};
function gSetBusy(on, label) {
  gBusy = on;
  ["#g-push", "#g-pull"].forEach((s) => {
    const b = $(s);
    if (b) {
      b.disabled = on;
      if (on) b.setAttribute("aria-busy", "true");
      else b.removeAttribute("aria-busy");
    }
  });
  if (on && label) gst(label, true);
}
function rGist() {
  const g = gget();
  ["#g-push", "#g-pull"].forEach((s) => ($(s).disabled = gBusy));
  if (document.activeElement !== $("#g-tok")) $("#g-tok").value = g.tok || "";
  if (document.activeElement !== $("#g-id")) $("#g-id").value = g.id || "";
  $("#g-auto").checked = !!g.auto;
}
async function gapi(method, path, body) {
  const g = gget(),
    bodyStr = body ? JSON.stringify(body) : undefined;
  const r = await fetch("https://api.github.com" + path, {
    method,
    cache: "no-store",
    headers: Object.assign(
      { Accept: "application/vnd.github+json", Authorization: "Bearer " + g.tok },
      bodyStr ? { "Content-Type": "application/json" } : {},
    ),
    body: bodyStr,
    /* タブを閉じる直前に送るときも途中で切られないように（ブラウザの上限64KBまで。UTF-8バイト数で判定） */
    keepalive: !!bodyStr && byteLen(bodyStr) < 60000,
  });
  if (!r.ok)
    throw new Error(
      r.status === 401
        ? "トークンが正しくありません"
        : r.status === 404
          ? "Gistが見つかりません（IDかトークンの権限を確認）"
          : "HTTP " + r.status,
    );
  return r.json();
}
async function gRemote() {
  const g = gget(),
    r = await gapi("GET", "/gists/" + encodeURIComponent(g.id)),
    f = r.files && r.files["yoteicho.json"];
  if (!f) throw new Error("Gistに yoteicho.json がありません");
  let d;
  if (f.truncated && f.raw_url) {
    /* 大きいファイルは本文が省かれて届くので、元の場所から取り直す */
    const r2 = await fetch(f.raw_url, { cache: "no-store" });
    if (!r2.ok) throw new Error("Gistの本文を取れませんでした（HTTP " + r2.status + "）");
    d = JSON.parse(await r2.text());
  } else d = JSON.parse(f.content);
  if (!isObj(d) || !(Array.isArray(d.tasks) || Array.isArray(d.events) || Array.isArray(d.terms) || Array.isArray(d.schedules)))
    throw new Error("Gistの yoteicho.json が予定帳のデータではありません");
  return d;
}
/* 送る：自動または確認付き（!force）のときは、ほかの端末が後から送った内容を上書きしない */
async function gPush(force, askConflict) {
  const g = gget();
  if (!g.tok) return;
  if (gT) {
    clearTimeout(gT);
    gT = null;
  }
  if (gBusy) {
    gDirty = true;
    return;
  }
  gSetBusy(true, "送信中…");
  gDirty = false;
  let ok = false,
    conflict = false;
  try {
    if (!S.updatedAt) {
      S.updatedAt = Date.now();
      localSave();
    }
    const sentAt = S.updatedAt,
      files = { "yoteicho.json": { content: JSON.stringify(S) } };
    if (g.id) {
      if (!force) {
        const d = await gRemote();
        if ((+d.updatedAt || 0) > (g.base || 0)) {
          gDirty = false;
          conflict = true;
          gst("ほかの端末で新しく更新されています。「取り込む」か「送る」（上書き）を選んでください。", true, true);
          return;
        }
      }
      await gapi("PATCH", "/gists/" + encodeURIComponent(g.id), { files });
    } else {
      const r = await gapi("POST", "/gists", { description: "予定帳のデータ", public: false, files });
      gset({ id: r.id });
      $("#g-id").value = r.id;
    }
    const upd = { base: sentAt };
    if (g.auto === undefined) {
      upd.auto = true;
      $("#g-auto").checked = true;
    }
    gset(upd);
    ok = true;
    gst("送りました（" + nowHM() + "）", true);
  } catch (e) {
    gst("送れませんでした：" + e.message, true, true);
  } finally {
    gSetBusy(false);
    if (conflict && askConflict) {
      ask(
        "ほかの端末で新しく更新されています",
        "Gist上に、この端末が最後に取り込んだ後で更新されたデータがあります。この端末の内容で上書きするか、Gistから取り込むかを選んでください。",
        "この端末の内容で上書き",
        () => gPush(true),
        { label: "Gistから取り込む", fn: () => gPull(false) },
        { danger: true },
      );
    } else if (gDirty && ok) {
      gDirty = false;
      gPush(false);
    }
  }
}
async function gPull(auto) {
  const g = gget();
  if (!g.tok || !g.id || gBusy) return;
  gSetBusy(true, auto ? "" : "取り込み中…");
  gLastPull = Date.now();
  try {
    const d = await gRemote();
    /* 自動取り込みの待ち時間中にローカル編集やダイアログ表示が起きたら上書きしない */
    if (auto && (gT || gDirty || dlg.cur)) return;
    const firstEmpty = !g.base && gLocalEmpty(),
      remAt = +d.updatedAt || 0,
      locAt = S.updatedAt || 0,
      base = g.base || 0;
    if (auto && !firstEmpty) {
      if (base === 0) {
        gst("この端末とGistの両方にデータがあります。設定のGist同期から「取り込む」か「送る」を選んでください。", true, true);
        return;
      }
      if (locAt > base) {
        if (remAt > base) {
          gst("ほかの端末でも更新されています。「取り込む」か「送る」（上書き）を選んでください。", true, true);
          return;
        }
        /* タブ終了直前の送信漏れなど、ローカルにだけ未送信の変更が残っていれば自動で送る */
        gDirty = true;
        return;
      }
      if (remAt <= locAt) {
        gset({ base: Math.max(base, remAt) });
        gst("最新です（" + nowHM() + "）", true);
        return;
      }
    }
    if (!firstEmpty) snap();
    else {
      store.undoBuf = null;
      $("#undo").hidden = true;
    }
    S = norm(d);
    const mig = !!S.migrated;
    delete S.migrated;
    if (mig) {
      S.updatedAt = Math.max(Date.now(), remAt + 1);
      gDirty = true;
    }
    localSave();
    const upd = { base: +d.updatedAt || 0 };
    if (!auto && g.auto === undefined) {
      upd.auto = true;
      $("#g-auto").checked = true;
    }
    gset(upd);
    render();
    notifySoon();
    const hadMigNote = !!migNote;
    showMigNote();
    gst("取り込みました（" + nowHM() + "）", true);
    if (!auto) toast("Gistから取り込みました", true);
    else if (!firstEmpty && !hadMigNote) toast("Gistから最新のデータを取り込みました", true);
  } catch (e) {
    gst("取り込めませんでした：" + e.message, true, true);
  } finally {
    gSetBusy(false);
    if (gDirty) {
      const need = (S.updatedAt || 0) > (gget().base || 0);
      gDirty = false;
      if (need) gPush(false);
    }
  }
}
function gAutoPull(minGap) {
  const g = gget();
  if (!g.auto || !g.tok || !g.id || gBusy || gT || dlg.cur) return;
  if (minGap && Date.now() - gLastPull < minGap) return;
  gPull(true);
}
["#g-tok", "#g-id"].forEach((sel) => {
  $(sel).addEventListener("input", gSaveInputs);
  $(sel).addEventListener("change", () => {
    gSaveInputs();
    if (sel === "#g-id") $("#g-id").value = gget().id || "";
    gAutoPull(0);
  });
});
$("#g-auto").addEventListener("change", (e) => {
  gSaveInputs();
  gset({ auto: e.target.checked });
  if (e.target.checked) gAutoPull(0);
});
$("#g-push").onclick = () => {
  gSaveInputs();
  if (!gget().tok) {
    gst("GitHubのトークンを入れてください");
    return;
  }
  gPush(false, true);
};
$("#g-pull").onclick = () => {
  gSaveInputs();
  if (!gget().tok) {
    gst("GitHubのトークンを入れてください");
    return;
  }
  if (!gget().id) {
    gst("GistのIDを入れてください");
    return;
  }
  gPull(false);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) gAutoPull(5000);
});
addEventListener("focus", () => gAutoPull(5000));
addEventListener("pageshow", () => gAutoPull(5000));
addEventListener("online", () => gAutoPull(0));

/* ===== src/js/20-prefs.js ===== */
/* 設定画面、スマホの＋ボタンとスワイプ */
/* ---------- 設定画面 ---------- */
function rPrefs() {
  $$("[data-cfg]").forEach((el) => {
    if (document.activeElement === el) return;
    const v = cf(el.dataset.cfg);
    if (el.type === "checkbox") el.checked = !!v;
    else el.value = String(v);
  });
  $$("[data-loc]").forEach((el) => {
    el.value = loc(el.dataset.loc) || (el.dataset.loc === "fs" ? "m" : "");
  });
  rGist();
}
$("#v-prefs").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.loc) {
    try {
      localStorage.setItem(LK + "-" + t.dataset.loc, t.value);
    } catch (x) {}
    applyLook();
    toast("この端末の表示を変えました", false);
    return;
  }
  const k = t.dataset.cfg;
  if (!k) return;
  let v;
  if (t.type === "checkbox") v = t.checked;
  else if (t.type === "number") {
    const n = parseInt(t.value, 10),
      lo = +t.min,
      hi = +t.max;
    if (!(n >= lo && n <= hi)) {
      t.value = cf(k);
      toast(lo + "〜" + hi + "の数で入れてください", false);
      return;
    }
    v = n;
  } else if (t.type === "time") {
    if (!reT.test(t.value)) {
      t.value = cf(k);
      return;
    }
    v = t.value;
  } else v = t.value;
  S.cfg = Object.assign({}, S.cfg, { [k]: v });
  save();
  if (k === "mode") {
    route();
    toast(v === "schedule" ? "タイムスケジュールに切り替えました" : "時間割に切り替えました", false);
  } else toast("設定を保存しました", false);
});
$("#cfg-reset").onclick = () =>
  ask(
    "設定を初期値に戻しますか？",
    "予定・課題・時間割はそのままで、共有設定とこの端末の表示設定（文字の大きさ・紙の色・詰め具合・明るさ）を初期値に戻します。",
    "初期値に戻す",
    () => {
      snap();
      S.cfg = {};
      ["theme", "fs", "paper", "dens"].forEach((k) => {
        try {
          localStorage.removeItem(LK + "-" + k);
        } catch (e) {}
      });
      lookKey = "";
      save();
      route();
      toast("設定を初期値に戻しました", true);
    },
    null,
    { danger: true },
  );
/* 授業の色を振り直す（自分で選んだ色は残す。変える必要のない色も残す） */
$("#recolor").onclick = () => {
  snap();
  const n = autoColor(S.terms);
  if (!n) {
    store.undoArm = false;
    store.undoBuf = null;
    toast("今の色のままで見分けやすくなっています", false);
    return;
  }
  save();
  toast(n + "科目の色を変えました", true);
};
/* スマホ：右下の＋で、予定か課題かを選んで追加する（カレンダーでは選んでいる日に。タイムスケジュールモードでは項目を追加） */
$("#fab").onclick = () => {
  if (isSchedMode()) {
    openMd("sched-item", null);
    return;
  }
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "info" };
  const cv = curView(),
    fabDate = cv === "calendar" ? view.sel : cv === "today" && view.agOff ? addD(today(), view.agOff) : "",
    ds = fabDate ? html` data-ds="${fabDate}"` : "";
  $("#md").innerHTML = html`<h3 id="md-h">追加する</h3><div class="addch"><button type="button" data-new="event"${ds}>予定</button><button type="button" data-new="task"${ds}>課題</button></div><div class="acts"><button type="button" class="ghost end" id="f-x">閉じる</button></div>`;
  showOv();
  setTimeout(() => $("#md [data-new]").focus(), 30);
};
/* スマホ：今日・週・カレンダーは左右のスワイプで前後へ（横スクロール領域内では奪わない） */
{
  let x0 = null,
    y0 = 0;
  const inHScroll = (node, stop) => {
    for (let cur = node instanceof Element ? node : node && node.parentElement; cur && cur !== stop; cur = cur.parentElement) {
      if (cur.matches("input, textarea, select")) return true;
      if (cur.matches(".vt-wrap, .sc-pills, .lw") && cur.scrollWidth > cur.clientWidth + 1) return true;
    }
    return false;
  };
  ["#v-today", "#v-week", "#v-calendar"].forEach((id) => {
    const el = $(id);
    el.addEventListener(
      "touchstart",
      (e) => {
        if (inHScroll(e.target, el)) {
          x0 = null;
          return;
        }
        const t = e.touches[0];
        x0 = t.clientX;
        y0 = t.clientY;
      },
      { passive: true },
    );
    el.addEventListener(
      "touchend",
      (e) => {
        if (x0 == null) return;
        const t = e.changedTouches[0],
          dx = t.clientX - x0,
          dy = t.clientY - y0;
        x0 = null;
        if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
        const s = dx < 0 ? 1 : -1,
          v = curView();
        if (v === "today") {
          view.agOff += s;
          keepFocus(rToday);
        } else if (v === "week") {
          view.wk0.setDate(view.wk0.getDate() + 7 * s);
          keepFocus(rWeek);
        } else if (v === "calendar") {
          view.cm.setMonth(view.cm.getMonth() + s);
          keepFocus(rCal);
        }
      },
      { passive: true },
    );
  });
}

/* ===== src/js/21-files.js ===== */
/* ファイルの保存（ブラウザのダウンロード） */
async function saveFile(name, data, mime) {
  try {
    const u = URL.createObjectURL(new Blob([data], { type: mime }));
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
    return "ok";
  } catch (e) {
    return "fail";
  }
}
const stampD = () => today().replace(/-/g, "");


/* ===== src/js/21-ics.js ===== */
/* iPhoneのカレンダー用 .ics の書き出し */
function icsText(opt) {
  const L = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//yoteicho//JA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:予定帳",
    "X-WR-TIMEZONE:Asia/Tokyo",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Tokyo",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0900",
    "TZOFFSETTO:+0900",
    "TZNAME:JST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
    cnt = { ev: 0, tk: 0, cl: 0, sc: 0 };
  const tx = (s) =>
    String(s || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n");
  const uidHash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  };
  const uidSafe = (s) => {
    const rawS = String(s || ""),
      clean = rawS.replace(/[^A-Za-z0-9._-]/g, "");
    return clean && clean === rawS ? clean : (clean ? clean + "-" : "u-") + uidHash(rawS);
  };
  const reTrig = /^-P(?:T\d+[HMS]|\d+D)$/;
  const dd = (ds) => ds.replace(/-/g, ""),
    dt = (ds, hm) =>
      hm === "24:00"
        ? "TZID=Asia/Tokyo:" + dd(addD(ds, 1)) + "T000000"
        : "TZID=Asia/Tokyo:" + dd(ds) + "T" + hm.replace(":", "") + "00";
  /* 終わりの日時。終了が開始より前なら翌日に終わる予定、同じ時刻ならRFC 5545準拠のため1分後 */
  const endDT = (ds, s, e) =>
    e && e < s ? dt(addD(ds, 1), e) : e && e === s ? dt(ds, fromM(toM(s) + 1)) : dt(ds, endOf(s, e));
  const ve = (u, sum, lines) => {
    L.push(
      "BEGIN:VEVENT",
      "UID:" + uidSafe(u) + "@yoteicho",
      "DTSTAMP:" + stamp,
      "SUMMARY:" + tx(sum),
      ...lines,
      "END:VEVENT",
    );
  };
  if (opt.ev)
    S.events.forEach((e) => {
      const ln = [];
      if (e.note) ln.push("DESCRIPTION:" + tx(e.note));
      if (e.repeat) {
        const iv = e.repeat === "biweekly" ? ";INTERVAL=2" : "";
        if (e.start) {
          ln.push(
            "DTSTART;" + dt(e.date, e.start),
            "DTEND;" + endDT(e.date, e.start, e.end),
            "RRULE:FREQ=WEEKLY" + iv + (e.until ? ";UNTIL=" + dd(e.until) + "T145959Z" : ""),
          );
          (e.skip || []).forEach((d) => ln.push("EXDATE;" + dt(d, e.start)));
        } else {
          ln.push(
            "DTSTART;VALUE=DATE:" + dd(e.date),
            "DTEND;VALUE=DATE:" + dd(addD(e.date, 1)),
            "RRULE:FREQ=WEEKLY" + iv + (e.until ? ";UNTIL=" + dd(e.until) : ""),
          );
          (e.skip || []).forEach((d) => ln.push("EXDATE;VALUE=DATE:" + dd(d)));
        }
      } else if (e.endDate > e.date) {
        if (e.start || e.end)
          ln.push("DTSTART;" + dt(e.date, e.start || "00:00"), "DTEND;" + dt(e.endDate, e.end || "24:00"));
        else ln.push("DTSTART;VALUE=DATE:" + dd(e.date), "DTEND;VALUE=DATE:" + dd(addD(e.endDate, 1)));
      } else if (e.start) {
        ln.push("DTSTART;" + dt(e.date, e.start), "DTEND;" + endDT(e.date, e.start, e.end));
      } else ln.push("DTSTART;VALUE=DATE:" + dd(e.date), "DTEND;VALUE=DATE:" + dd(addD(e.date, 1)));
      ve("e-" + e.id, e.title, ln);
      cnt.ev++;
    });
  if (opt.tk)
    S.tasks
      .filter((t) => !t.done)
      .forEach((t) => {
        const tm = t.time || "23:59",
          endTm = fromM(toM(tm) + 1),
          ln = ["DTSTART;" + dt(t.due, tm), "DTEND;" + dt(t.due, endTm)];
        const d = [t.course, t.note].filter(Boolean).join("\n");
        if (d) ln.push("DESCRIPTION:" + tx(d));
        [cf("al1"), cf("al2")]
          .filter((g, i, a) => g && reTrig.test(g) && a.indexOf(g) === i)
          .forEach((g) =>
            ln.push(
              "BEGIN:VALARM",
              "ACTION:DISPLAY",
              "DESCRIPTION:" + tx("締切：" + t.title),
              "TRIGGER:" + g,
              "END:VALARM",
            ),
          );
        ve("t-" + t.id, "締切：" + t.title, ln);
        cnt.tk++;
      });
  if (opt.cl) {
    const td = today(),
      last = S.terms.reduce((m, t) => (t.end > m ? t.end : m), td),
      ex = exDays(),
      examSet = new Set(S.exam);
    for (let ds = td, n = 0; ds <= last && n < 800; ds = addD(ds, 1), n++) {
      const cd = classDay(ds, ex, examSet);
      if (!cd.term || !cd.k) continue;
      S.periods.forEach((p, i) => {
        const ck = cd.k + "-" + (i + 1),
          c = cd.term.classes[ck];
        if (!c || !c.name) return;
        const ov = S.ovr[ovk(ds, ck)] || {};
        if (ov.cancel) return;
        const ln = ["DTSTART;" + dt(ds, p.s), "DTEND;" + endDT(ds, p.s, p.e)];
        if (ov.room || c.room) ln.push("LOCATION:" + tx(ov.room || c.room));
        ln.push("DESCRIPTION:" + tx(i + 1 + "限" + (c.teacher ? " " + c.teacher : "")));
        ve("c-" + dd(ds) + "-" + ck, c.name, ln);
        cnt.cl++;
      });
    }
  }
  if (opt.sc)
    (S.schedules || []).forEach((sc) =>
      sc.items.forEach((it) => {
        const end = schedEnd(it),
          ln = ["DTSTART;" + dt(it.date, it.start), "DTEND;" + dt(it.date, end)];
        if (it.place) ln.push("LOCATION:" + tx(it.place));
        const desc = [sc.name, it.note].filter(Boolean).join("\n");
        if (desc) ln.push("DESCRIPTION:" + tx(desc));
        ve("sc-" + sc.id + "-" + it.id, it.title, ln);
        cnt.sc++;
      }),
    );
  L.push("END:VCALENDAR");
  /* 1行は75バイトまで。超える分は空白で始まる次の行へ折り返す */
  const enc = new TextEncoder(),
    fold = (l) => {
      let out = "",
        buf = "",
        n = 0;
      for (const ch of l) {
        const b = enc.encode(ch).length;
        if (n + b > 74) {
          out += buf + "\r\n ";
          buf = "";
          n = 1;
        }
        buf += ch;
        n += b;
      }
      return out + buf;
    };
  return { text: L.map(fold).join("\r\n") + "\r\n", cnt };
}
$("#ics-dl").onclick = async () => {
  const opt = {
    ev: $("#ix-ev").checked,
    tk: $("#ix-tk").checked,
    cl: $("#ix-cl").checked,
    sc: !!$("#ix-sc")?.checked,
  };
  if (!opt.ev && !opt.tk && !opt.cl && !opt.sc) {
    toast("書き出すものを選んでください", false);
    return;
  }
  const r = icsText(opt),
    n = r.cnt.ev + r.cnt.tk + r.cnt.cl + r.cnt.sc;
  if (!n) {
    toast("書き出す予定がありません", false);
    return;
  }
  const st = await saveFile("yoteicho-" + stampD() + ".ics", r.text, "text/calendar");
  const parts = [
    r.cnt.ev ? "予定" + r.cnt.ev : "",
    r.cnt.tk ? "課題" + r.cnt.tk : "",
    r.cnt.cl ? "授業" + r.cnt.cl : "",
    r.cnt.sc ? "タイムスケジュール" + r.cnt.sc : "",
  ].filter(Boolean);
  toast(
    st === "ok" ? "書き出しました（" + parts.join("・") + "）" : "この画面ではファイルを保存できませんでした",
    false,
  );
};


/* ===== src/js/21-json.js ===== */
/* JSONのバックアップと読み込み、自動の控え、古いデータの整理 */
const backup = () =>
  JSON.stringify(Object.assign({ app: "yoteicho", exportedAt: new Date().toISOString() }, S), null, 1);
$("#js-dl").onclick = async () => {
  const st = await saveFile("yoteicho-backup-" + stampD() + ".json", backup(), "application/json");
  toast(
    st === "ok" ? "バックアップを書き出しました" : "保存できませんでした。「JSONをコピー」をお使いください",
    false,
  );
};
$("#js-cp").onclick = async () => {
  const t = backup();
  try {
    await navigator.clipboard.writeText(t);
    toast("JSONをコピーしました", false);
  } catch (e) {
    const ta = $("#js-paste"),
      det = ta.closest("details");
    if (det) det.open = true;
    ta.value = t;
    ta.focus();
    ta.select();
    toast("下の欄に出しました。全体を選択してコピーしてください", false);
  }
};
function importJSON(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch (e) {
    toast("JSONとして読めませんでした", false);
    return;
  }
  if (
    !j ||
    typeof j !== "object" ||
    !(Array.isArray(j.tasks) || Array.isArray(j.events) || Array.isArray(j.terms) || Array.isArray(j.schedules))
  ) {
    toast("予定帳のデータではないようです", false);
    return;
  }
  const n = norm(j);
  delete n.migrated;
  ask(
    "データを読み込みますか？",
    "読み込むデータ：予定 " +
      n.events.length +
      "件・課題 " +
      n.tasks.length +
      "件・クオーター " +
      n.terms.length +
      "件" +
      (n.schedules.length ? "・イベント " + n.schedules.length + "件" : "") +
      "。今のデータ（予定 " +
      S.events.length +
      "件・課題 " +
      S.tasks.length +
      "件）を置き換えるか、足し合わせるかを選んでください。足し合わせると、予定・課題・クオーター・タイムスケジュール・休業日・試験期間・振替・休講などのうち、今のデータにないものだけを加えます。",
    "置き換える",
    () => {
      snap();
      S = n;
      S.events.forEach(fixEv);
      view.ttSel = null;
      save();
      toast("読み込みました（置き換え）", true);
    },
    {
      label: "今のデータに足す",
      fn: () => {
        snap();
        const hasEv = new Set(S.events.map((e) => e.id)),
          hasTk = new Set(S.tasks.map((t) => t.id));
        let addEv = 0,
          addTk = 0,
          addTm = 0,
          addSc = 0,
          skip = 0;
        n.events.forEach((e) => {
          if (!hasEv.has(e.id)) {
            S.events.push(fixEv(e));
            hasEv.add(e.id);
            addEv++;
          } else skip++;
        });
        n.tasks.forEach((t) => {
          if (!hasTk.has(t.id)) {
            S.tasks.push(t);
            hasTk.add(t.id);
            addTk++;
          } else skip++;
        });
        Object.keys(n.ovr).forEach((k) => {
          if (!hasOwn(S.ovr, k)) S.ovr[k] = n.ovr[k];
        });
        Object.keys(n.att).forEach((k) => {
          if (!hasOwn(S.att, k)) S.att[k] = n.att[k];
        });
        /* クオーターは同じIDがなければ加える。既存の空クオーターと同じID（例: 初期の t1）なら取り込む側で置き換える */
        const byId = new Map(S.terms.map((t) => [t.id, t]));
        n.terms.forEach((t) => {
          const ex = byId.get(t.id);
          if (!ex) {
            S.terms.push(t);
            byId.set(t.id, t);
            addTm++;
          } else if (!Object.keys(ex.classes || {}).length && Object.keys(t.classes || {}).length) {
            Object.assign(ex, t);
            addTm++;
          } else skip++;
        });
        S.terms.sort((a, b) => a.start.localeCompare(b.start));
        Object.keys(n.off).forEach((k) => {
          if (!hasOwn(S.off, k)) S.off[k] = n.off[k];
        });
        Object.keys(n.swap).forEach((k) => {
          if (!hasOwn(S.swap, k)) S.swap[k] = n.swap[k];
        });
        S.exam = [...new Set(S.exam.concat(n.exam))].sort();
        S.applied = [...new Set(S.applied.concat(n.applied))];
        const scById = new Map((S.schedules || []).map((s) => [s.id, s]));
        (n.schedules || []).forEach((sc) => {
          const ex = scById.get(sc.id);
          if (!ex) {
            S.schedules.push(sc);
            scById.set(sc.id, sc);
            addSc += sc.items.length || 1;
          } else {
            const hasIt = new Set(ex.items.map((x) => x.id));
            sc.items.forEach((it) => {
              if (!hasIt.has(it.id)) {
                ex.items.push(it);
                hasIt.add(it.id);
                addSc++;
              } else skip++;
            });
          }
        });
        S.schedules.sort((a, b) => a.start.localeCompare(b.start));
        save();
        const added = [
          addEv ? "予定 " + addEv + "件" : "",
          addTk ? "課題 " + addTk + "件" : "",
          addTm ? "クオーター " + addTm + "件" : "",
          addSc ? "タイムスケジュール " + addSc + "件" : "",
        ].filter(Boolean);
        toast(
          added.length
            ? added.join("・") + "を追加しました" + (skip ? "（同一ID " + skip + "件はスキップ）" : "")
            : "新しく追加する項目はありませんでした" + (skip ? "（同一ID " + skip + "件）" : ""),
          true,
        );
      },
    },
    { danger: true },
  );
}
$("#js-in-btn").onclick = () => $("#js-in").click();
$("#js-in").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try {
    importJSON(await f.text());
  } catch (err) {
    toast("ファイルを読めませんでした", false);
  }
  e.target.value = "";
});
$("#js-pin").onclick = () => {
  const t = $("#js-paste").value.trim();
  if (t) importJSON(t);
};
/* 自動の控え：毎日最初に開いたときの状態を、この端末に7日分 */
const SK = LK + "-snaps";
const getSnaps = () => {
  try {
    const a = JSON.parse(localStorage.getItem(SK) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
};
function dailySnap() {
  const td = today(),
    a = getSnaps();
  if (a[0] && a[0].d === td) return;
  if (gLocalEmpty()) return;
  a.unshift({ d: td, t: Date.now(), data: JSON.parse(JSON.stringify(S)) });
  try {
    localStorage.setItem(SK, JSON.stringify(a.slice(0, 7)));
  } catch (e) {}
}
function rSnaps() {
  const a = getSnaps();
  $("#snaps").innerHTML = a.length
    ? html`${a.map((x, i) => {
        const t = new Date(x.t),
          dd = x.data || {};
        return html`<li><span>${jd(x.d)} ${pad(t.getHours())}:${pad(t.getMinutes())} 時点・予定 ${(dd.events || []).length}件・課題 ${
          (dd.tasks || []).length
        }件</span><button type="button" data-snap="${i}">この時点に戻す</button></li>`;
      })}`
    : html`<li class="meta">まだありません（毎日最初に開いたときに作ります）</li>`;
}

$("#snaps").addEventListener("click", (e) => {
  const b = e.target.closest("[data-snap]");
  if (!b) return;
  const x = getSnaps()[+b.dataset.snap];
  if (!x) return;
  ask(
    "この時点に戻しますか？",
    jd(x.d) + "の控えの内容で、今のデータを置き換えます。直後なら「元に戻す」で取り消せます。",
    "この時点に戻す",
    () => {
      snap();
      S = norm(x.data);
      delete S.migrated;
      view.ttSel = null;
      save();
      toast(jd(x.d) + "の時点に戻しました", true);
    },
    null,
    { danger: true },
  );
});
/* 古いデータの整理 */
$("#cl-d").value = addD(today(), -180);
$("#cl-go").onclick = () => {
  const d = $("#cl-d").value;
  if (!reD.test(d)) return;
  const oe = (e) => (e.repeat ? e.until && e.until < d : evEnd(e) < d),
    ot = (t) => t.done && t.due < d,
    /* 日ごとの変更（休講・教室）は、その日が過ぎたもの */
    oo = (k) => k.split("|")[0] < d,
    ne = S.events.filter(oe).length,
    nt = S.tasks.filter(ot).length,
    no = Object.keys(S.ovr).filter(oo).length,
    na = orphanAtt().length;
  if (!ne && !nt && !no && !na) {
    toast(jd(d) + "より前に終わったものはありません", false);
    return;
  }
  ask(
    "古いデータを削除しますか？",
    jd(d) +
      "より前に終わった予定 " +
      ne +
      "件と、完了済みの課題 " +
      nt +
      "件、過ぎた日の休講・教室の変更 " +
      no +
      "件を削除します。" +
      (na ? "時間割にもうない科目の出欠の記録 " + na + "件も消します。" : ""),
    "削除する",
    () => {
      snap();
      S.events = S.events.filter((e) => !oe(e));
      S.tasks = S.tasks.filter((t) => !ot(t));
      for (const k in S.ovr) if (oo(k)) delete S.ovr[k];
      pruneOvr();
      orphanAtt().forEach((k) => delete S.att[k]);
      save();
      pruneNotified();
      toast("予定" + ne + "件・課題" + nt + "件などを削除しました", true);
    },
    null,
    { danger: true },
  );
};

/* ===== src/js/22-notify.js ===== */
/* 締切の通知（ブラウザ Notification API） */
function urgent() {
  const d = Math.ceil((+cf("notifyH") || 24) / 24);
  return S.tasks.filter((t) => !t.done && daysLeft(t.due) <= d);
}
/* 通知済みの記録（この端末）から、消した課題・完了した課題の分を消す */
function pruneNotified() {
  try {
    const seen = JSON.parse(localStorage.getItem(LK + "-n") || "{}"),
      live = new Set(S.tasks.filter((t) => !t.done).map((t) => t.id));
    let ch = false;
    for (const id in seen)
      if (!live.has(id)) {
        delete seen[id];
        ch = true;
      }
    if (ch) localStorage.setItem(LK + "-n", JSON.stringify(seen));
  } catch (e) {}
}
let notifUnsupported = false;
const webNote = () => !notifUnsupported && typeof Notification !== "undefined" && Notification.permission === "granted";
async function showWebNote(body) {
  try {
    new Notification("予定帳", { body });
    return true;
  } catch (e) {
    try {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification("予定帳", { body });
        return true;
      }
    } catch (e2) {}
    notifUnsupported = true;
    const b = $("#notif");
    if (b) b.textContent = "締切通知：この環境では非対応";
    return false;
  }
}
async function notifyDue() {
  if (!webNote()) return;
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(LK + "-n") || "{}");
  } catch (e) {}
  const now = Date.now();
  for (const t of urgent()) {
    const due = pd(t.due);
    const [h, m] = (t.time || "23:59").split(":").map(Number);
    due.setHours(h, m);
    const left = due.getTime() - now,
      key = t.due + " " + (t.time || "23:59");
    if (left < 0 || left > (+cf("notifyH") || 24) * 36e5) continue;
    /* 旧形式（1）は通知済みとして今の締切に置き換える。締切を変えたときだけ再通知 */
    if (seen[t.id] === 1) {
      seen[t.id] = key;
      continue;
    }
    if (seen[t.id] === key) continue;
    const body = "締切が近い課題：" + t.title + "（" + jd(t.due) + " " + (t.time || "23:59") + "）";
    if (!(await showWebNote(body))) break;
    seen[t.id] = key;
  }
  try {
    localStorage.setItem(LK + "-n", JSON.stringify(seen));
  } catch (e) {}
}
function initWebNote() {
  const row = $("#notif-row"),
    b = $("#notif");
  if (typeof Notification === "undefined") {
    if (row) row.hidden = true;
    return;
  }
  const lab = () => {
    if (row) row.hidden = false;
    b.hidden = false;
    b.textContent = notifUnsupported
      ? "締切通知：この環境では非対応"
      : Notification.permission === "granted"
        ? "締切通知：オン"
        : Notification.permission === "denied"
          ? "締切通知：オフ"
          : "締切通知をオン";
  };
  lab();
  b.onclick = async () => {
    if (notifUnsupported) {
      toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
      return;
    }
    const prev = Notification.permission;
    if (prev === "default") {
      try {
        await Notification.requestPermission();
      } catch (e) {}
      if (Notification.permission === "granted") {
        const ok = await showWebNote("締切通知をオンにしました");
        if (!ok) {
          lab();
          toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
          return;
        }
      }
    } else {
      toast(
        prev === "granted"
          ? "締切の通知はオンです（オフにするにはブラウザのサイト設定から変更してください）"
          : "通知がブロックされています（ブラウザのサイト設定から許可してください）",
        false,
      );
    }
    lab();
    await notifyDue();
    if (notifUnsupported)
      toast("このブラウザでは直接通知できないため、下の .ics 書き出しからカレンダー通知をお使いください", false);
  };
  setInterval(notifyDue, 6e5);
  notifyDue();
}
/* 課題を足したり締切を変えたりした直後にも確かめる（10分ごとを待たない）。続けて保存しても1回にまとめる */
function notifySoon() {
  clearTimeout(store.ndT);
  store.ndT = setTimeout(() => notifyDue().catch(() => {}), 1500);
}

/* ===== src/js/24-boot.js ===== */
/* 起動：読み込み、最初の描画、毎分の更新、テスト用の入口 */
/* ---------- 起動 ---------- */
localLoad();
{
  const ch = applyImports();
  if (S.migrated || ch) {
    delete S.migrated;
    S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
    localSave();
  }
  showMigNote();
}
dailySnap();
pruneNotified();
if (!location.hash && cf("start") !== "today" && allowedViews().includes(cf("start"))) {
  try {
    history.replaceState(null, "", "#" + cf("start"));
  } catch (e) {
    location.hash = cf("start");
  }
}
route();
/* 毎分00秒にそろえて描き直す */
gAutoPull(0);
/* 見えていない間（別のタブ・最小化）は描き直さず、戻ってきたときにまとめて描き直す */
let stale = false,
  lastDay = today();
/* 開いたまま日付が変わったら、昨日（とその週・月）を見ていた所だけ今日に合わせる。ほかの日を見ている所はそのまま */
function rollDay() {
  const td = today(),
    yd = lastDay;
  if (td === yd) return;
  lastDay = td;
  if (view.sel === yd) view.sel = td;
  if (view.cm.getFullYear() === pd(yd).getFullYear() && view.cm.getMonth() === pd(yd).getMonth()) {
    view.cm = pd(td);
    view.cm.setDate(1);
  }
  if (view.wk0 && ymd(view.wk0) === ymd(wkOf(pd(yd)))) view.wk0 = wkOf(new Date());
  const cl = $("#cl-d");
  if (cl.value === addD(yd, -180)) cl.value = addD(td, -180);
}
const tick = () => {
  if (document.hidden) {
    stale = true;
    return;
  }
  rollDay();
  render();
  dailySnap();
  gAutoPull(60000);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && stale) {
    stale = false;
    tick();
  }
});
setTimeout(
  () => {
    tick();
    setInterval(tick, 60000);
  },
  60000 - (Date.now() % 60000) + 300,
);
initWebNote();
{
  const g = gget();
  if (!(g.auto && g.tok && g.id)) setSync("この端末に保存済み");
}
/* テスト用の入口（tests/test.js が window.__YT=true にしてから読み込む） */
if (window.__YT === true)
  window.__YT = {
    classDay,
    dayNote,
    holidays,
    hol,
    icsText,
    itemsOn,
    norm,
    fixEv,
    endOf,
    evOn,
    isExam,
    DATA_V,
    pruneOvr,
    orphanAtt,
    reD,
    reT,
    lk,
    save,
    localLoad,
    localSave,
    setSync,
    nextSchedSlot,
    render,
    html,
    raw,
    wkOf,
    rWeek,
    rTT,
    rSched,
    curSched,
    schedItemsOn,
    layoutDayBlocks,
    isSchedMode,
    route,
    rTasks,
    rList,
    agendaHTML,
    miniHTML,
    rNow,
    importJSON,
    openMd,
    closeMd,
    del,
    gPush,
    gPull,
    gapi,
    gset,
    gget,
    parseGistId,
    autoColor,
    bestColor,
    colorGraph,
    cDist,
    COLS,
    get S() {
      return S;
    },
    set S(v) {
      S = v;
    },
  };
}
