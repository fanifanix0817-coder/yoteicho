/* 画面：時間割とクオーター編集 */
function syncTTEditBtn() {
  const b = $("#tt-edit"),
    rc = $("#tt-recolor"),
    p = $("#tt-edit-panel"),
    ed = isEditOn() && view.ttEdit;
  if (b) {
    b.hidden = !isEditOn();
    b.textContent = ed ? "編集を終了" : "編集モード";
    b.setAttribute("aria-pressed", String(ed));
    b.classList.toggle("pri", ed);
  }
  if (rc) rc.hidden = !allNames().length;
  if (p) p.hidden = !ed;
}
function rTT() {
  syncTTEditBtn();
  const term = curTerm();
  $("#seg").innerHTML = html`${S.terms.map(
    (t) => html`<button data-term="${t.id}" aria-pressed="${String(t === term)}">${t.name}</button>`,
  )}`;
  $("#tt-r").textContent = term
    ? jd(term.start) + " 〜 " + jd(term.end) + (termOf(today()) === term ? "（今のクオーター）" : "")
    : "";
  if (!term) {
    $("#tt").innerHTML = html`<div class="empty">クオーターがありません。${
      isEditOn()
        ? view.ttEdit
          ? "下の「クオーターの期間」から追加してください。"
          : "「編集モード」から追加できます。"
        : ""
    }</div>`;
    rTerms();
    return;
  }
  const td = today(),
    cd = classDay(td),
    live = cd.term === term && cd.k,
    tk = termOf(td) === term ? cd.k || dayKey(new Date()) : null,
    n = nowHM();
  const cxd = (k) => !!(S.ovr[ovk(td, k)] || {}).cancel;
  let nowI = -1,
    nxI = -1;
  if (live) {
    S.periods.forEach((p, i) => {
      if (p.s <= n && n < p.e) nowI = i;
    });
    S.periods.forEach((p, i) => {
      const k = cd.k + "-" + (i + 1);
      if (nxI < 0 && p.s > n && term.classes[k] && !cxd(k)) nxI = i;
    });
    if (nowI >= 0 && term.classes[cd.k + "-" + (nowI + 1)] && !cxd(cd.k + "-" + (nowI + 1))) nxI = -1;
  }
  /* 土日に授業のないクオーターは平日5列（「土日」で切り替え） */
  const hasWE = Object.keys(term.classes).some((k) => /^(sat|sun)-/.test(k)),
    weOn = cf("we") === "always",
    DS = hasWE || weOn ? DAYS : DAYS.slice(0, 5);
  const wb = $("#we");
  wb.checked = hasWE || weOn;
  wb.disabled = hasWE;
  wb.parentElement.title = hasWE ? "このクオーターは土日に授業があるので常に表示します" : "";
  const head = html`<thead><tr><th class="p"></th>${DS.map((k) => {
    const i = DAYS.indexOf(k);
    return html`<th class="${(k === tk ? "today " : "") + (i === 5 ? "sat" : i === 6 ? "sun" : "")}"${
      k === tk ? raw(' aria-current="date"') : ""
    } aria-label="${DJ[i]}曜${k === tk ? "（今日）" : ""}"><span class="wd">${DJ[i]}</span>${
      k === tk ? html`<span class="tt-td">今日</span>` : ""
    }</th>`;
  })}</tr></thead>`;
  let L = 0;
  S.periods.forEach((p, i) => {
    if (DS.some((d) => term.classes[d + "-" + (i + 1)])) L = i + 1;
  });
  const ed = isEditOn() && view.ttEdit,
    baseN = Math.max(L, 1),
    showN = ed ? S.periods.length : baseN;
  const cell = (d, i) => {
    const k = d + "-" + (i + 1),
      c = term.classes[k],
      f = c && c.name,
      isT = d === tk && live,
      cx = isT && f && cxd(k);
    const st = cx ? " cx" : isT && i === nowI && f ? " now" : isT && i === nxI ? " nx" : "";
    /* 同じ授業が続くコマ（1-2限など）は上下をつなげて見せる */
    const pv = term.classes[d + "-" + i],
      nx2 = term.classes[d + "-" + (i + 2)],
      jt = !!(f && i > 0 && pv && pv.name === c.name),
      jb = !!(f && i + 1 < showN && nx2 && nx2.name === c.name),
      jn = (jt ? " jt" : "") + (jb ? " jb" : ""),
      ovRm = isT && f ? (S.ovr[ovk(td, k)] || {}).room : "",
      pvRm = isT && jt ? (S.ovr[ovk(td, d + "-" + i)] || {}).room || pv.room : pv && pv.room,
      rm = ovRm || (c && c.room);
    if (!ed && !f)
      return html`<td class="${d === tk ? "tcol" : ""}"><div class="cell emp" aria-hidden="true"></div></td>`;
    const tap = ed || isClassDetailOn(),
      cls = "cell" + (f ? " f" : "") + st + jn,
      col = (c && c.color) || "#888",
      inner = html`${
        st === " cx"
          ? html`<span class="bd">休講</span>`
          : st === " now"
            ? html`<span class="bd">授業中</span>`
            : st === " nx"
              ? html`<span class="bd">次</span>`
              : ""
      }${
        f
          ? html`${!jt ? html`<span class="n">${c.name}</span>` : ed ? html`<span class="n cont" aria-hidden="true">↓ 続き</span>` : ""}${
              /* 上のコマと同じ教室なら上にだけ出す（違う教室なら両方に出す） */
              rm && cf("room") && !(jt && pvRm === rm) ? html`<span class="r">${ovRm || sr(rm)}</span>` : ""
            }`
          : ""
      }`;
    return html`<td class="${(d === tk ? "tcol" : "") + (jb ? " jb" : "")}">${
      tap
        ? html`<button class="${cls}" data-cell="${term.id}|${k}"${ed ? raw(' data-edit="1"') : ""}${
            isT ? html` data-ds="${td}"` : ""
          } style="--c:${col}" aria-label="${DJ[DAYS.indexOf(d)]}曜${i + 1}限${f ? " " + c.name : " 空き（追加）"}${cx ? " 休講" : ""}">${inner}</button>`
        : html`<div class="${cls}" data-cell="${term.id}|${k}"${isT ? html` data-ds="${td}"` : ""} style="--c:${col}">${inner}</div>`
    }</td>`;
  };
  const rows = S.periods.slice(0, showN).map(
    (p, i) =>
      html`<tr><th class="p${live && i === nowI ? " nowp" : ""}"><b>${i + 1}</b><small>${p.s}</small><small>${p.e}</small></th>${DS.map((d) =>
        cell(d, i),
      )}</tr>`,
  );
  $("#tt").innerHTML = html`<table class="tt${(DS.length === 5 ? " c5" : "") + (ed ? " editing" : "")}">${head}<tbody>${rows}</tbody></table>${
    !ed && L === 0
      ? html`<div class="empty-act"><span>このクオーターにはまだ授業がありません。</span>${
          isEditOn()
            ? html`<button type="button" id="tt-go-edit">編集モードで授業を追加</button>`
            : html`<a class="empty-lk" href="#prefs">設定から読み込む・編集を有効にする</a>`
        }</div>`
      : ""
  }`;
  if (!$("#pt").contains(document.activeElement))
    $("#pt").innerHTML = html`${S.periods.map(
      (p, i) =>
        html`<label><span>${i + 1}限</span><input type="time" data-ps="${i}" value="${p.s}" aria-label="${i + 1}限の開始"><input type="time" data-pe="${i}" value="${p.e}" aria-label="${i + 1}限の終了"></label>`,
    )}`;
  rTerms();
}
function rTerms(force) {
  if (!force && $("#terms").contains(document.activeElement)) return;
  $("#terms").innerHTML = html`${S.terms.map(
    (t) =>
      html`<div class="trow" data-tid="${t.id}"><input data-tf="name" value="${t.name}" aria-label="名前"><input type="date" data-tf="start" value="${t.start}" aria-label="開始"><input type="date" data-tf="end" value="${t.end}" aria-label="終了"><button type="button" class="danger-btn" data-tdel aria-label="${t.name}を削除">✕</button></div>`,
  )}`;
  const ta = $("#days-off");
  if (document.activeElement !== ta)
    ta.value = Object.keys(S.off)
      .sort()
      .map((d) => d + " " + S.off[d])
      .join("\n");
  const te = $("#days-exam");
  if (document.activeElement !== te) te.value = [...S.exam].sort().join("\n");
  const tw = $("#days-swap");
  if (document.activeElement !== tw)
    tw.value = Object.keys(S.swap)
      .sort()
      .map((d) => d + " " + DJ[DAYS.indexOf(S.swap[d])])
      .join("\n");
}
