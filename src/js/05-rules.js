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
