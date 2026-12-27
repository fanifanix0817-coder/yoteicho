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
    if (!isEditOn()) return;
    const id = d.closest("[data-tid]").dataset.tid,
      tm = S.terms.find((x) => x.id === id);
    if (!tm) return;
    const clsCnt = Object.values(tm.classes || {}).filter((c) => c && c.name).length,
      go = () => {
        const idx = S.terms.findIndex((x) => x.id === id);
        if (idx < 0) return;
        snap();
        const t = S.terms.splice(idx, 1)[0];
        if (t.id === view.ttSel) view.ttSel = null;
        pruneOvr();
        d.blur();
        save();
        rTerms(true);
        toast(t.name + "を削除しました", true);
      };
    if (clsCnt)
      ask(
        "「" + tm.name + "」を削除しますか？",
        "このクオーターに登録されている授業 " + clsCnt + "コマも削除されます。直後なら「元に戻す」で戻せます。",
        "削除する",
        go,
        null,
        { danger: true },
      );
    else go();
  }
});
$("#addt").onclick = () => {
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
  if (!isEditOn()) return;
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
$("#prev").onclick = () => shiftCalMonth(-1);
$("#next").onclick = () => shiftCalMonth(1);
$("#thism").onclick = () => {
  view.cm = new Date();
  view.cm.setDate(1);
  view.sel = today();
  keepFocus(rCal);
};
$("#wprev").onclick = () => {
  if (!view.wk0) view.wk0 = wkOf(new Date());
  view.wk0.setDate(view.wk0.getDate() - 7);
  keepFocus(rWeek);
};
$("#wnext").onclick = () => {
  if (!view.wk0) view.wk0 = wkOf(new Date());
  view.wk0.setDate(view.wk0.getDate() + 7);
  keepFocus(rWeek);
};
$("#thisw").onclick = () => {
  view.wk0 = wkOf(new Date());
  keepFocus(rWeek);
};
