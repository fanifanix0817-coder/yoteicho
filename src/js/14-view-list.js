/* 画面：一覧（その場で編集できる表） */
/* 一覧：Safariではボタンを押してもフォーカスが移らないので、押している間は作り直さない */
/* 一覧で一度に作る行の数。件数が多いと入力欄だらけの表を作るのに時間がかかるので、残りは「さらに表示」で */
const LSTEP = 150;
const canRL = () => !view.lEdit || (!view.ltDown && !$("#lt").contains(document.activeElement));
function syncListEditBtn() {
  const b = $("#l-edit");
  if (!b) return;
  b.textContent = view.lEdit ? "編集を終了" : "編集モード";
  b.setAttribute("aria-pressed", String(view.lEdit));
  b.classList.toggle("pri", view.lEdit);
}
function rList() {
  view.ltPend = false;
  syncListEditBtn();
  const box = $("#lt");
  if (!box) return;
  const q = $("#lq").value.trim().toLowerCase(),
    kf = $("#lk").value,
    courseF = $("#lc").value,
    oo = $("#lo").checked,
    past = $("#lp").checked,
    td = today(),
    m0 = td.slice(0, 7);
  const names = [
    ...new Set(
      allNames()
        .concat(S.tasks.map((t) => t.course))
        .filter(Boolean),
    ),
  ];
  $("#clist").innerHTML = html`${names.map((n) => html`<option value="${n}">`)}`;
  const lc = $("#lc");
  if (document.activeElement !== lc) {
    lc.innerHTML = html`<option value="">すべての科目</option>${names.map((n) => html`<option value="${n}">${n}</option>`)}`;
    lc.value = names.includes(courseF) ? courseF : "";
  }
  const nowIds = new Set(
    itemsOn(td)
      .filter((x) => x.kind === "event" && !x.allday && isNow(td, x.s, x.e))
      .map((x) => x.id),
  );
  /* 過去の月の判定は「終わり」で見る（月をまたぐ複数日予定・続いているくり返し予定を隠さない） */
  const lastOf = (r) => (r.k === "task" ? r.date : r.o.repeat ? r.o.until || "9999-12-31" : evEnd(r.o));
  let rs = S.events
    .map((e) => ({ k: "event", id: e.id, date: e.date, s: e.start || "", o: e }))
    .concat(S.tasks.map((t) => ({ k: "task", id: t.id, date: t.due, s: t.time || "23:59", o: t })))
    .filter(
      (r) =>
        (!kf || r.k === kf) &&
        (past || lastOf(r).slice(0, 7) >= m0) &&
        (!q || [r.o.title, r.o.course, r.o.note].join(" ").toLowerCase().includes(q)) &&
        (!courseF || (r.k === "task" && r.o.course === courseF)) &&
        (!oo || r.k !== "task" || !r.o.done),
    );
  rs.forEach((r) => {
    r.g = !past && r.date.slice(0, 7) < m0 ? td : r.date;
  });
  rs.sort((a, b) => (a.g + (a.s || "00:00")).localeCompare(b.g + (b.s || "00:00")));
  if (!rs.length) {
    const hasAny = S.events.length + S.tasks.length > 0,
      filtered = !!(q || kf || courseF || oo);
    box.innerHTML = hasAny
      ? html`<div class="empty-act"><span>${filtered ? "条件に合う予定・課題はありません。" : "今月以降の予定・課題はありません。"}</span>${
          filtered
            ? html`<button type="button" id="l-clear">絞り込みを解除</button>`
            : !past
              ? html`<button type="button" id="l-past">過去の月も表示</button>`
              : ""
        }</div>`
      : html`<div class="empty-act"><span>まだ予定・課題がありません。</span><span class="empty-btns"><button type="button" data-new="event">＋予定を追加</button><button type="button" data-new="task">＋課題を追加</button></span></div>`;
    return;
  }
  const total = rs.length,
    cnt = {};
  rs.forEach((r) => {
    const m = r.g.slice(0, 7),
      c = (cnt[m] = cnt[m] || [0, 0]);
    c[r.k === "task" ? 1 : 0]++;
  });
  rs = rs.slice(0, view.lMax);
  const gs = {};
  rs.forEach((r) => (gs[r.g.slice(0, 7)] = gs[r.g.slice(0, 7)] || []).push(r));
  let head, row;
  if (!view.lEdit) {
    const showCourse = rs.some((r) => r.k === "task" && r.o.course);
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">時刻／締切</th><th>内容</th>${
      showCourse ? html`<th class="h-course">科目</th>` : ""
    }<th class="h-note">メモ</th></tr></thead>`;
    row = (r) => {
      const o = r.o,
        t = r.k === "task",
        on = t ? r.date === td : evOn(o, td),
        doing = o.status === "doing" && !o.done,
        multi = !t && !o.repeat && !!(o.endDate && o.endDate !== r.date);
      const dateStr = t
        ? jd(r.date)
        : o.repeat
          ? jd(r.date) + (o.until ? " 〜 " + jd(o.until) : "")
          : jd(r.date) + (multi ? " 〜 " + jd(o.endDate) : "");
      const timeCell = t
        ? (o.time || "23:59") + "締切"
        : multi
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
      return html`<tr tabindex="0" data-k="${r.k}" data-lk="${r.k}" data-id="${r.id}" class="${(t && o.done ? "done " : "") + (lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (!t && nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag">${
        t
          ? html`<span class="tag ${doing ? "doing" : "due"}">${doing ? "作業中" : "課題"}</span><label class="chk-w"><input type="checkbox" data-lchk ${o.done ? "checked" : ""} aria-label="「${o.title}」を${o.done ? "未完了に戻す" : "完了にする"}"></label>`
          : html`<span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span>`
      }</td><td class="c-date">${dateStr}</td><td class="c-s">${timeCell}</td><td class="c-title"${showCourse && !t ? raw(' colspan="2"') : ""}>${o.title}</td>${
        showCourse && t ? html`<td class="c-course">${o.course || ""}</td>` : ""
      }<td class="c-note">${o.note ? lk(o.note) : ""}</td></tr>`;
    };
  } else {
    head = html`<thead><tr><th class="h-tag">種別</th><th class="h-date">日付</th><th class="h-time">開始／締切</th><th class="h-time">終了</th><th>内容</th><th class="h-course">科目</th><th class="h-note">メモ</th><th class="h-del"></th></tr></thead>`;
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
        t = r.k === "task",
        on = t ? r.date === td : evOn(o, td),
        doing = o.status === "doing" && !o.done;
      return html`<tr data-lk="${r.k}" data-id="${r.id}" class="${(t && o.done ? "done " : "") + (lastOf(r) < td ? "pastrow" : "") + (on ? " todayrow" : "") + (!t && nowIds.has(o.id) ? " nowrow" : "")}"><td class="c-tag">${
        t
          ? html`<span class="tag ${doing ? "doing" : "due"}">${doing ? "作業中" : "課題"}</span><label class="chk-w"><input type="checkbox" data-lchk ${o.done ? "checked" : ""} aria-label="「${o.title}」を${o.done ? "未完了に戻す" : "完了にする"}"></label>`
          : html`<span class="tag">${o.repeat ? REP[o.repeat] : "予定"}</span>`
      }</td><td class="c-date"><div class="dc">${inp("date", r.date, "date", o.repeat ? "くり返しの開始日" : "日付", raw(" required"))}${t ? "" : addB(o)}</div>${
        t ? "" : edC(o)
      }</td><td class="c-s">${inp("s", t ? o.time || "23:59" : o.start || "", "time", t ? "締切時刻" : "開始")}</td><td class="c-e">${
        t ? "" : inp("e", o.end || "", "time", "終了")
      }</td><td class="c-title"${t ? "" : raw(' colspan="2"')}>${inp("title", o.title, "", "内容")}</td>${
        t ? html`<td class="c-course">${inp("course", o.course || "", "", "科目", raw(' list="clist"'))}</td>` : ""
      }<td class="c-note">${inp("note", o.note || "", "", "メモ")}</td><td class="c-del"><button type="button" class="danger-btn" data-ldel aria-label="「${o.title}」を削除">✕</button></td></tr>`;
    };
  }
  box.innerHTML = html`${Object.entries(gs).map(([m, a]) => {
    const [y, mm] = m.split("-"),
      sum = [cnt[m][0] ? "予定 " + cnt[m][0] + "件" : "", cnt[m][1] ? "課題 " + cnt[m][1] + "件" : ""]
        .filter(Boolean)
        .join("・");
    return html`<div class="mh${m === m0 ? " cur" : ""}">${y}年${+mm}月<small>${sum}</small></div><div class="lw"><table class="lt${view.lEdit ? "" : " ro"}">${head}<tbody>${a.map(
      row,
    )}</tbody></table></div>`;
  })}${
    total > rs.length
      ? html`<div class="lmore"><button type="button" id="lmore">さらに表示（残り ${total - rs.length}件）</button></div>`
      : ""
  }`;
}
