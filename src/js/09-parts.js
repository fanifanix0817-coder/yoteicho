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
  if (opt.gaps && isT && !it.some((x) => x.kind !== "task" && !x.cancelled && !x.allday && isNow(ds, x.s, x.e)))
    rows = rows.concat([{ nowl: true, s: n }]).sort(byRow);
  return html`${nh}${rows.map((x) => {
    if (x.nowl) return html`<li class="nowl" aria-label="現在時刻 ${x.s}"><span>いま ${x.s}</span></li>`;
    if (x.gap)
      return html`<li class="gap"><div class="t">空き</div><div class="meta">${x.from}〜${x.e}（${dur(toM(x.e) - toM(x.from))}）${
        x.sug
          ? html`・<span class="sug" data-k="task" data-id="${x.sug.id}" tabindex="0" role="button">「${x.sug.title}」（締切 ${jd(x.sug.due)}）に使えます</span>`
          : ""
      }</div></li>`;
    const cur = x.kind !== "task" && !x.cancelled && !x.allday && isNow(ds, x.s, x.e),
      past = isT && x.s && !x.allday && (x.kind === "task" ? x.s : endOf(x.s, x.e)) <= n && !cur;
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
