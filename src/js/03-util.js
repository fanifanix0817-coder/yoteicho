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
const daysDiff = (from, to) => Math.round((pd(to).getTime() - pd(from).getTime()) / 864e5);
const daysLeft = (s) => daysDiff(today(), s);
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
      if (s !== n && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(s.tagName)) s.inert = on;
}
/* テキスト・日時入力中や IME 変換中かどうか（自動同期や他タブ反映で入力中の内容を壊さないため） */
function isEditingNow(ignoreSel) {
  if (view.lComp || view.imeComp) return true;
  const ae = document.activeElement;
  if (!(ae instanceof Element)) return false;
  if (ignoreSel && ae.matches(ignoreSel)) return false;
  return ae.matches(
    'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"], [contenteditable=""]',
  );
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
  imeComp: false /* 全体：日本語などを変換中か */,
  lqT: null /* 一覧：絞り込みの待ちタイマー */,
  lMax: 150 /* 一覧：一度に作る行の上限 */,
  lEdit: false /* 一覧：一括編集モードか（既定は閲覧表示） */,
};
/* ダイアログの状態 */
const dlg = {
  cur: null /* 開いているダイアログの中身（なければ null） */,
  stack: [] /* 確認や子ダイアログを開く前に退避した直前のダイアログ状態 */,
  lastF: null /* 開く前にフォーカスがあった要素（閉じたら戻す） */,
  tt: null /* 下の知らせを消すタイマー */,
};
