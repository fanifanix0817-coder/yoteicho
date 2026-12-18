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
