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
