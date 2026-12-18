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
const MAX_EV_DAYS = 400;
/* 予定の入力検証（モーダルと一覧のその場編集で共通） */
function validateEv(o) {
  const title = String(o.title || "").trim(),
    date = String(o.date || ""),
    endDate = String(o.endDate || ""),
    repeat = String(o.repeat || ""),
    until = String(o.until || ""),
    start = String(o.start || ""),
    end = String(o.end || "");
  if (!title) return { field: "title", fid: "f-title", msg: "内容が空欄です。予定の内容を入力してください" };
  if (!reD.test(date)) return { field: "date", fid: "f-date", msg: "開始日の形式が正しくありません。日付を選び直してください" };
  if (!repeat && endDate) {
    if (!reD.test(endDate) || endDate <= date)
      return { field: "endDate", fid: "f-edate", msg: "終了日は開始日より後の日にしてください" };
    const span = Math.round((pd(endDate).getTime() - pd(date).getTime()) / 864e5) + 1;
    if (span > MAX_EV_DAYS)
      return { field: "endDate", fid: "f-edate", msg: "複数日の予定は" + MAX_EV_DAYS + "日以内にしてください" };
  }
  if (repeat && until && (!reD.test(until) || until < date))
    return { field: "until", fid: "f-until", msg: "くり返しの終わりは開始日以降にしてください" };
  if (start && !reT.test(start)) return { field: "start", fid: "f-start", msg: "開始時刻の形式が正しくありません" };
  if (end && !reT.test(end)) return { field: "end", fid: "f-end", msg: "終了時刻の形式が正しくありません" };
  if (!start && end && (repeat || !(endDate > date)))
    return { field: "start", fid: "f-start", msg: "終了時刻を入れるときは開始時刻も入力してください" };
  if (start && end && start === end && (repeat || !(endDate > date)))
    return { field: "end", fid: "f-end", msg: "終了時刻は開始時刻と異なる時刻にしてください（不要なら空欄にできます）" };
  return null;
}
/* 予定の整合性をそろえる（モーダル・一覧・読み込みのすべてがここを通る） */
function fixEv(o) {
  if (!REP[o.repeat]) o.repeat = "";
  if (o.repeat) {
    o.endDate = "";
    if (o.until && !(reD.test(o.until) && o.until >= o.date)) o.until = "";
    o.skip = (Array.isArray(o.skip) ? o.skip : []).filter((d) => typeof d === "string" && reD.test(d) && d >= o.date);
    o.exam = false;
  } else {
    if (!(reD.test(o.endDate || "") && o.endDate > o.date)) o.endDate = "";
    else {
      const maxEnd = addD(o.date, MAX_EV_DAYS - 1);
      if (o.endDate > maxEnd) o.endDate = maxEnd;
    }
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
  for (let d = e.date, n = 0; d <= end && n < MAX_EV_DAYS; d = addD(d, 1), n++) a.push(d);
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
