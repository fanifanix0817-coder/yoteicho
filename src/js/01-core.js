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
