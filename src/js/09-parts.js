/* 画面の部品：日の注記、予定の行、小さな一覧 */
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
    const hasCur = it.some((x) => !x.cancelled && !x.allday && isNow(ds, x.s, x.e)),
      hasNext = it.some((x) => !x.cancelled && x.s && !x.allday && x.s > n);
    if (hasCur || hasNext) return "";
    const tm = addD(ds, 1),
      f = firstOf(tm, ix);
    if (!f) return "";
    const tap = f.kind !== "class" || isClassDetailOn();
    return html`<li class="nextday"${tap ? raw(' tabindex="0" role="button"') : ""} data-k="${f.kind}" data-id="${f.id || f.key}" data-ds="${tm}"><div class="t">明日<small>${f.s}から</small></div><div><div class="ti">${tagOf(f)}${f.title}</div><div class="meta">開始まで${dur(minsToNextDay(f.s))}</div></div></li>`;
  };
  const ndRow = nextDayRow();
  if (!it.length) return html`${nh}<div class="empty">予定はありません。</div>${ndRow}`;
  let rows = it;
  /* 今日の空き時間（設定の最小分数以上、これから来るもの） */
  const rowOrd = (x) => (x.gap ? 2 : x.nowl ? 1 : 0);
  const byRow = (a, b) => (a.s || "00:00").localeCompare(b.s || "00:00") || rowOrd(a) - rowOrd(b);
  if (opt.gaps && isT && cf("gaps")) {
    const tl = it
        .filter((x) => !x.cancelled && x.s && !x.allday)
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
    if (gaps.length) rows = it.concat(gaps).sort(byRow);
  }
  if (opt.gaps && isT && !it.some((x) => !x.cancelled && !x.allday && isNow(ds, x.s, x.e)))
    rows = rows.concat([{ nowl: true, s: n }]).sort(byRow);
  return html`${nh}${rows.map((x) => {
    if (x.nowl) return html`<li class="nowl" aria-label="現在時刻 ${x.s}"><span>いま ${x.s}</span></li>`;
    if (x.gap)
      return html`<li class="gap"><div class="t">空き</div><div class="meta">${x.from}〜${x.e}（${dur(toM(x.e) - toM(x.from))}）</div></li>`;
    const cur = !x.cancelled && !x.allday && isNow(ds, x.s, x.e),
      past = isT && x.s && !x.allday && endOf(x.s, x.e) <= n && !cur,
      tap = x.kind !== "class" || isClassDetailOn();
    return html`<li${tap ? raw(' tabindex="0" role="button"') : ""} class="${(cur ? "now" : past ? "past" : "") + (x.cancelled ? " cx" : "")}" data-k="${x.kind}" data-id="${x.id || x.key}" data-ds="${ds}"><div class="t">${timeCell(x)}</div><div class="ag-b">${
      cur ? html`<div class="live"><i class="ldot" aria-hidden="true"></i>${x.rng ? "進行中" : "進行中・終了まで" + dur(leftEndM(x))}</div>` : ""
    }<div class="ti">${tagOf(x)}${x.title}</div>${
      x.meta ? html`<div class="meta">${lk(x.meta)}</div>` : ""
    }</div></li>`;
  })}${ndRow}`;
}
/* 週ビュー用の小さな一覧 */
function miniHTML(ds, ix) {
  const it = itemsOn(ds, ix);
  if (!it.length) return html`<li class="none">予定なし</li>`;
  return html`${it.map((x) => {
    const tap = x.kind !== "class" || isClassDetailOn();
    return html`<li${tap ? raw(' tabindex="0" role="button"') : ""} class="${x.cancelled ? "cx" : ""}" data-k="${x.kind}" data-id="${x.id || x.key}" data-ds="${ds}"><span class="mt">${
      x.allday
        ? "終日"
        : x.lst && x.s === "00:00" && x.e && x.e !== "24:00"
          ? "〜" + x.e
          : x.s || "終日"
    }</span><span class="mn">${x.kind === "class" ? html`<i class="dot" style="--c:${x.c || "#888"}"></i>` : ""}${
      x.cancelled ? "休講 " : ""
    }${x.title}</span></li>`;
  })}`;
}
