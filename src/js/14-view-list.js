/* 画面：一覧（予定の一覧。編集モードでその場編集できる表） */
/* 一度に追加表示する行数（入力欄の多い表を一度に作りすぎないため、残りは「さらに表示」で） */
const LSTEP = 150;
/* Safariではボタンを押してもフォーカスが移らないので、押している間は作り直さない */
const canRL = () => !isEditOn() || !view.lEdit || (!view.ltDown && !$("#lt").contains(document.activeElement));
function syncListEditBtn() {
  const b = $("#l-edit"),
    ed = isEditOn() && view.lEdit;
  if (!b) return;
  b.hidden = !isEditOn();
  b.textContent = ed ? "編集を終了" : "編集モード";
  b.setAttribute("aria-pressed", String(ed));
  b.classList.toggle("pri", ed);
}
function rList() {
  view.ltPend = false;
  syncListEditBtn();
  const box = $("#lt");
  if (!box) return;
  const q = $("#lq").value.trim().toLowerCase(),
    past = $("#lp").checked,
    td = today(),
    m0 = td.slice(0, 7),
    ed = isEditOn() && view.lEdit;
  const nowIds = new Set(
    itemsOn(td)
      .filter((x) => x.kind === "event" && !x.allday && isNow(td, x.s, x.e))
      .map((x) => x.id),
  );
  /* 過去の月の判定は「終わり」で見る（月をまたぐ複数日予定・続いているくり返し予定を隠さない） */
  const lastOf = (r) => (r.o.repeat ? r.o.until || "9999-12-31" : evEnd(r.o));
  let rs = S.events
    .map((e) => ({ k: "event", id: e.id, date: e.date, s: e.start || "", o: e }))
    .filter(
      (r) =>
        (past || lastOf(r).slice(0, 7) >= m0) &&
        (!q || [r.o.title, r.o.note].join(" ").toLowerCase().includes(q)),
    );
  rs.forEach((r) => {
    r.g = !past && r.date.slice(0, 7) < m0 ? td : r.date;
  });
  rs.sort((a, b) => (a.g + (a.s || "00:00")).localeCompare(b.g + (b.s || "00:00")));
  if (!rs.length) {
    const hasAny = S.events.length > 0,
      filtered = !!q;
    box.innerHTML = hasAny
      ? html`<div class="empty-act"><span>${filtered ? "条件に合う予定はありません。" : "今月以降の予定はありません。"}</span>${
          filtered
            ? html`<button type="button" id="l-clear">絞り込みを解除</button>`
            : !past
              ? html`<button type="button" id="l-past">過去の月も表示</button>`
              : ""
        }</div>`
      : html`<div class="empty-act"><span>まだ予定がありません。</span>${
          isEditOn()
            ? html`<button type="button" data-new="event">＋予定を追加</button>`
            : html`<a class="empty-lk" href="#prefs">設定から読み込む・編集を有効にする</a>`
        }</div>`;
    return;
  }
  const total = rs.length,
    cnt = {};
  rs.forEach((r) => {
    const m = r.g.slice(0, 7);
    cnt[m] = (cnt[m] || 0) + 1;
  });
  rs = rs.slice(0, view.lMax);
  const gs = {};
  rs.forEach((r) => (gs[r.g.slice(0, 7)] = gs[r.g.slice(0, 7)] || []).push(r));
  let head, row;
  if (!ed) {
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">時刻</th><th>内容</th><th class="h-note">メモ</th></tr></thead>`;
    row = (r) => {
      const o = r.o,
        on = evOn(o, td),
        multi = !o.repeat && !!(o.endDate && o.endDate !== r.date);
      const dateStr = o.repeat
        ? jd(r.date) + (o.until ? " 〜 " + jd(o.until) : "")
        : jd(r.date) + (multi ? " 〜 " + jd(o.endDate) : "");
      const timeCell = multi
        ? o.start && o.end
          ? html`${o.start}<small>から</small><span class="tm-br">〜${o.end}<small>まで</small></span>`
          : o.start
            ? html`${o.start}<small>から</small>`
            : o.end
              ? html`〜${o.end}<small>まで</small>`
              : "終日"
        : o.start
          ? o.start + (o.end ? "〜" + (overnight(o) ? "翌" : "") + o.end : "")
          : "終日";
      return html`<tr tabindex="0" data-k="event" data-id="${r.id}" class="${(lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag"><span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span></td><td class="c-date">${dateStr}</td><td class="c-s">${timeCell}</td><td class="c-title">${o.title}</td><td class="c-note">${o.note ? lk(o.note) : ""}</td></tr>`;
    };
  } else {
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">開始</th><th class="h-time">終了</th><th>内容</th><th class="h-note">メモ</th><th class="h-del"></th></tr></thead>`;
    const inp = (f, v, type, ph, extra) =>
      html`<input data-f="${f}"${type ? html` type="${type}"` : ""} value="${v}"${v ? html` title="${v}"` : ""}${
        ph ? html` placeholder="${ph}" aria-label="${ph}"` : ""
      }${extra || ""}>`;
    /* 終了日（くり返しの終わり）は値があるときだけ欄を出す */
    const edC = (o) => {
      const rp = !!o.repeat,
        v = rp ? o.until : o.endDate,
        lb = rp ? "くり返しの終わり" : "終了日";
      return v
        ? html`<div class="dc">${inp("ed", v, "date", lb, html` min="${rp ? o.date : addD(o.date, 1)}"`)}<button type="button" class="clr" data-lclr aria-label="${lb}を消す">✕</button></div>`
        : "";
    };
    const addB = (o) => {
      const lb = o.repeat ? "くり返しの終わり" : "終了日";
      return (o.repeat ? o.until : o.endDate)
        ? ""
        : html`<button type="button" class="addend" data-addend title="${lb}を入れる" aria-label="${lb}を入れる">〜</button>`;
    };
    row = (r) => {
      const o = r.o,
        on = evOn(o, td);
      return html`<tr data-id="${r.id}" class="${(lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag"><span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span></td><td class="c-date"><div class="dc">${inp("date", r.date, "date", o.repeat ? "くり返しの開始日" : "日付", raw(" required"))}${addB(o)}</div>${edC(o)}</td><td class="c-s">${inp("s", o.start || "", "time", "開始")}</td><td class="c-e">${inp("e", o.end || "", "time", "終了")}</td><td class="c-title">${inp("title", o.title, "", "内容")}</td><td class="c-note">${inp("note", o.note || "", "", "メモ")}</td><td class="c-del"><button type="button" class="danger-btn" data-ldel aria-label="「${o.title}」を削除">✕</button></td></tr>`;
    };
  }
  box.innerHTML = html`${Object.entries(gs).map(([m, a]) => {
    const [y, mm] = m.split("-");
    return html`<div class="mh${m === m0 ? " cur" : ""}">${y}年${+mm}月<small>予定 ${cnt[m]}件</small></div><div class="lw"><table class="lt${ed ? "" : " ro"}">${head}<tbody>${a.map(
      row,
    )}</tbody></table></div>`;
  })}${
    total > rs.length
      ? html`<div class="lmore"><button type="button" id="lmore">さらに表示（残り ${total - rs.length}件）</button></div>`
      : ""
  }`;
}
