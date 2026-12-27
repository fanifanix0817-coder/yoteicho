/* 画面：カレンダーと、選んだ日の時間割 */
function shiftCalMonth(delta) {
  view.cm.setMonth(view.cm.getMonth() + delta);
  const y = view.cm.getFullYear(),
    m = view.cm.getMonth(),
    td = today();
  view.sel = y === +td.slice(0, 4) && m === +td.slice(5, 7) - 1 ? td : ymd(new Date(y, m, 1));
  keepFocus(rCal);
}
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
          html`<span class="chip${(!x.allday && isNow(ds, x.s, x.e) ? " now" : "") + (x.rng ? " band" + (x.fst ? " bs" : "") + (x.lst ? " be" : "") : "")}">${
            x.cs ? html`<span class="ct">${x.cs}</span>` : ""
          }${x.title}</span>`,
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
    const more = ch.length > 3 ? ch.length - 3 : 0,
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
      html`<button class="day${zone + (d.getMonth() !== m ? " o" : "") + (ds === td ? " td" : "") + (ds === view.sel ? " sel" : "")}" data-day="${ds}" aria-pressed="${String(ds === view.sel)}"${
        ds === td ? raw(' aria-current="date"') : ""
      } aria-label="${aria}"><span class="dh"><span class="d ${d.getDay() === 0 || hn ? "sun" : d.getDay() === 6 ? "sat" : ""}">${d.getDate()}</span>${
        more ? html`<span class="more-m">+${more}</span>` : ""
      }</span>${ch.slice(0, 3)}${more ? html`<span class="meta more">+${more}</span>` : ""}</button>`,
    );
  }
  $("#cal").innerHTML = html`${head}${days}`;
  $("#sel-t").textContent = jd(view.sel) + " の予定";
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
  let lastP = 0;
  S.periods.forEach((p, i) => {
    if (term.classes[k + "-" + (i + 1)]) lastP = i + 1;
  });
  if (!lastP) {
    box.innerHTML = html`<p class="dnote">この日は授業がありません</p>`;
    return;
  }
  const isT = ds === today(),
    n = nowHM(),
    tap = isClassDetailOn();
  box.innerHTML = html`<div class="dtt">${S.periods.slice(0, lastP).map(
    (p, i) => {
      const ck = k + "-" + (i + 1),
        c = term.classes[ck],
        f = c && c.name,
        ov = S.ovr[ovk(ds, ck)] || {},
        cx = f && ov.cancel,
        now = isT && p.s <= n && n < p.e && !cx;
      if (!f)
        return html`<div class="dtr${now ? " nowp" : ""}"><div class="dtp"><b>${i + 1}</b><small>${p.s}</small><small>${p.e}</small></div><div class="cell emp"><span class="e">空き</span></div></div>`;
      const cls = "cell f" + (now ? " now" : "") + (cx ? " cx" : ""),
        col = (c && c.color) || "#888",
        inner = html`${
          cx ? html`<span class="bd">休講</span>` : now ? html`<span class="bd">授業中</span>` : ""
        }<span class="n">${c.name}</span>${ov.room || c.room ? html`<span class="r">${ov.room ? ov.room + "（この日だけ）" : sr(c.room)}</span>` : ""}`;
      return html`<div class="dtr${now ? " nowp" : ""}"><div class="dtp"><b>${i + 1}</b><small>${p.s}</small><small>${p.e}</small></div>${
        tap
          ? html`<button class="${cls}" data-cell="${term.id}|${ck}" data-ds="${ds}" style="--c:${col}" aria-label="${i + 1}限 ${c.name}${cx ? " 休講" : ""}">${inner}</button>`
          : html`<div class="${cls}" data-cell="${term.id}|${ck}" data-ds="${ds}" style="--c:${col}">${inner}</div>`
      }</div>`;
    },
  )}</div>`;
}
