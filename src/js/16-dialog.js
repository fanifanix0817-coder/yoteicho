/* 編集ダイアログ（予定・課題・授業）の組み立て、確認ダイアログ、閉じる */
/* ---------- 編集ダイアログ ---------- */
/* ダイアログを見せる（後ろの画面は操作できなくする） */
const showOv = () => {
  $("#ov").classList.add("on");
  inertAround($("#ov"), true);
};
const attRow = (k, l, n) =>
  html`<div class="atr"><span>${l}</span><button type="button" data-att="${k}" data-d="-1" aria-label="${l}を1回減らす">−</button><b id="att-${k}">${n || 0}</b><span>回</span><button type="button" data-att="${k}" data-d="1" aria-label="${l}を1回増やす">＋</button></div>`;
/* 授業中か、終わって30分以内の授業（課題の科目の初期値に使う） */
function nearClass() {
  const n = toM(nowHM()),
    c = itemsOn(today()).filter(
      (x) => x.kind === "class" && !x.cancelled && toM(x.s) <= n && n <= toM(x.e) + 30,
    );
  return c.length ? c[c.length - 1].title : "";
}
const SHIFT = html`<button type="button" data-shift="1">＋1日</button><button type="button" data-shift="7">＋7日</button>`;
const DUP = html`<button type="button" id="f-dup">1週間後に複製</button>`;
/* 課題の入力欄 */
const taskForm = (o, names) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><label for="f-course">科目</label><input id="f-course" list="cl" value="${o.course}"><datalist id="cl">${names.map(
    (n) => html`<option value="${n}">`,
  )}</datalist><div class="row2"><div><label for="f-date">締切日<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.due}"></div><div><label for="f-time">締切時刻</label><input id="f-time" type="time" value="${o.time}"></div></div><label for="f-plan">作業予定日</label><input id="f-plan" type="date" value="${o.plan}"><p class="hint">設定した日の予定に「作業」として表示されます。</p><label for="f-st">状態</label><select id="f-st"><option value="">未着手</option><option value="doing">作業中</option></select><label for="f-note">メモ</label><textarea id="f-note" rows="2">${o.note}</textarea>`;
/* 予定の入力欄 */
const eventForm = (o, ex) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><div class="row2"><div><label for="f-date">${
    o.repeat ? "くり返しの開始日" : "開始日"
  }<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.date}"></div><div id="f-edw"${o.repeat ? raw(" hidden") : ""}><label for="f-edate">終了日</label><div class="dc"><input id="f-edate" type="date" min="${
    reD.test(o.date) ? addD(o.date, 1) : o.date
  }" value="${
    o.endDate
  }"><button type="button" class="clr" data-clr="f-edate" aria-label="終了日を消す">✕</button></div></div><div id="f-uw"${
    o.repeat ? "" : raw(" hidden")
  }><label for="f-until">くり返しの終わり</label><div class="dc"><input id="f-until" type="date" min="${o.date}" value="${
    o.until
  }"><button type="button" class="clr" data-clr="f-until" aria-label="くり返しの終わりを消す">✕</button></div></div></div><div class="row2"><div><label for="f-start">開始時刻</label><input id="f-start" type="time" value="${
    o.start
  }"></div><div><label for="f-end">終了時刻</label><input id="f-end" type="time" value="${
    o.end
  }"></div></div><label for="f-rep">くり返し</label><select id="f-rep"><option value="">なし</option><option value="weekly">毎週</option><option value="biweekly">隔週</option></select><label class="lp" id="f-exw"${
    o.repeat ? raw(" hidden") : ""
  }><input type="checkbox" id="f-exam"${
    !o.repeat && ex && isExam(ex) ? raw(" checked") : ""
  }> 試験<small class="lps">授業を休みにする</small></label><label class="lp"><input type="checkbox" id="f-imp"${
    o.imp ? raw(" checked") : ""
  }> 大事な予定<small class="lps">今日の画面に残り日数を表示</small></label><label for="f-note">場所・メモ</label><textarea id="f-note" rows="2" placeholder="URLを入れるとリンクになります">${o.note}</textarea>`;
/* 授業の入力欄（色の選択を含む） */
const classForm = (o, used) =>
  html`<label for="f-title">科目名</label><input id="f-title" value="${o.name}"><div class="row2"><div><label for="f-room">教室</label><input id="f-room" value="${
    o.room
  }"></div><div><label for="f-teacher">担当</label><input id="f-teacher" value="${
    o.teacher
  }"></div></div><label for="f-memo">メモ</label><input id="f-memo" value="${o.memo}" placeholder="持ち物など（今日の予定に表示）"><label>色</label><div class="cols">${COLS.map(
    (c) =>
      html`<button type="button" style="--c:${c}" data-col="${c}" title="${COLN[COLS.indexOf(c)] || c}"${used.has(c) ? raw(' class="used"') : ""} aria-pressed="${String(o.color === c)}" aria-label="${COLN[COLS.indexOf(c)] || c}${
        used.has(c) ? "（このクオーターのほかの科目で使用中）" : ""
      }"></button>`,
  )}</div><p class="hint">同じ科目名の授業も同じ色になります。点の付いた色は、このクオーターのほかの科目が使っています。</p>`;
/* タイムスケジュール項目の入力欄 */
const schedItemForm = (o) =>
  html`<label for="f-title">内容<span class="req">必須</span></label><input id="f-title" required value="${o.title}"><div class="row2"><div><label for="f-date">日付<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.date}"></div><div><label for="f-place">場所</label><input id="f-place" value="${o.place}" placeholder="会場・部屋など"></div></div><div class="row2"><div><label for="f-start">開始時刻<span class="req">必須</span></label><input id="f-start" type="time" required value="${o.start}"></div><div><label for="f-end">終了時刻<span class="req">必須</span></label><input id="f-end" type="time"${
    o.end24 ? raw(" disabled") : raw(" required")
  } value="${o.end}"></div></div><label class="lp"><input type="checkbox" id="f-e24"${
    o.end24 ? raw(" checked") : ""
  }> 24:00（日の終わり）まで</label><label for="f-note">メモ</label><textarea id="f-note" rows="2" placeholder="持ち物やURLなど（URLはリンクになります）">${o.note}</textarea><label>色</label><div class="cols"><button type="button" class="nocol" data-col="" title="色なし" aria-pressed="${String(!o.color)}" aria-label="色なし">／</button>${COLS.map(
    (c) =>
      html`<button type="button" style="--c:${c}" data-col="${c}" title="${COLN[COLS.indexOf(c)] || c}" aria-pressed="${String(o.color === c)}" aria-label="${COLN[COLS.indexOf(c)] || c}"></button>`,
  )}</div>`;
const STACKABLE_KINDS = new Set(["task", "event", "class", "sched-event", "sched-item"]);
function captureMd() {
  if (!dlg.cur || !STACKABLE_KINDS.has(dlg.cur.kind)) return null;
  const md = $("#md"),
    fields = {};
  if (!dlg.cur.view) {
    md.querySelectorAll("input[id], textarea[id], select[id]").forEach((el) => {
      fields[el.id] =
        el.type === "checkbox" || el.type === "radio"
          ? { chk: el.checked }
          : { val: el.value, dis: !!el.disabled };
    });
  }
  return {
    cur: Object.assign({}, dlg.cur),
    fields: dlg.cur.view ? null : fields,
    col: md.dataset.col || "",
    picked: md.dataset.picked || "",
    attDirty: md.dataset.attDirty || "",
    attA: !dlg.cur.view && $("#att-a") ? $("#att-a").textContent : null,
    attL: !dlg.cur.view && $("#att-l") ? $("#att-l").textContent : null,
  };
}
function restoreMd(st) {
  const c = st.cur;
  openMd(c.kind, c.id, null, { ds: c.ds, scId: c.scId, edit: !c.view, _restore: true });
  if (c.view || !st.fields || !dlg.cur) return;
  const md = $("#md");
  Object.keys(st.fields).forEach((fid) => {
    const el = $("#" + fid),
      fv = st.fields[fid];
    if (!el) return;
    if ("chk" in fv) el.checked = fv.chk;
    else {
      el.value = fv.val;
      if ("dis" in fv) el.disabled = fv.dis;
    }
  });
  md.dataset.col = st.col || "";
  md.dataset.picked = st.picked || "";
  md.dataset.attDirty = st.attDirty || "";
  if (st.attA != null && $("#att-a")) $("#att-a").textContent = st.attA;
  if (st.attL != null && $("#att-l")) $("#att-l").textContent = st.attL;
  $$("#md [data-col]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.col === (st.col || ""))));
  const rep = $("#f-rep");
  if (rep) {
    const r = !!rep.value;
    if ($("#f-edw")) $("#f-edw").hidden = r;
    if ($("#f-uw")) $("#f-uw").hidden = !r;
    if ($("#f-exw")) $("#f-exw").hidden = r;
  }
  const e24 = $("#f-e24"),
    fe = $("#f-end");
  if (e24 && fe) {
    fe.disabled = e24.checked;
    fe.required = !e24.checked;
  }
  const fd = $("#f-date");
  if (fd && fd.value) {
    const ed = $("#f-edate"),
      ut = $("#f-until");
    if (ed) ed.min = c.kind === "event" && reD.test(fd.value) ? addD(fd.value, 1) : fd.value;
    if (ut) ut.min = fd.value;
  }
}
/* タイムスケジュール（イベント）作成の入力欄 */
const schedEventForm = (o) =>
  html`<label for="f-title">イベント名<span class="req">必須</span></label><input id="f-title" required value="${o.name}" placeholder="例：夏合宿・学園祭・旅行"><div class="row2"><div><label for="f-date">開始日<span class="req">必須</span></label><input id="f-date" type="date" required value="${o.start}"></div><div><label for="f-edate">終了日<span class="req">必須</span></label><input id="f-edate" type="date" required min="${o.start}" value="${o.end}"></div></div><p class="hint">既定で3日間に設定しています。1日〜31日まで設定できます。</p>`;
/* 追加ダイアログの既定日付：カレンダー選択日・「今日」画面の移動日・「週」画面の別週初日を自動で引き継ぐ */
function defaultAddDate() {
  const cv = curView();
  if (cv === "calendar") return view.sel;
  if (cv === "today" && view.agOff) return addD(today(), view.agOff);
  if (cv === "week" && view.wk0) {
    const w0 = ymd(view.wk0),
      td = today();
    if (td < w0 || td > addD(w0, 6)) return w0;
  }
  return "";
}
function openMd(kind, id, preset, ctx) {
  ctx = ctx || {};
  if (kind === "sched-item" && !id) {
    const sc0 = (ctx.scId && (S.schedules || []).find((x) => x.id === ctx.scId)) || curSched();
    if (!sc0) {
      openMd("sched-event", null, null, { push: ctx.push });
      return;
    }
  }
  if (ctx.push) {
    const st = captureMd();
    if (st) dlg.stack.push(st);
  } else if (!ctx._restore && !dlg.cur) {
    dlg.stack = [];
  }
  if (!dlg.cur) dlg.lastF = document.activeElement;
  document.body.classList.add("mdopen");
  const md = $("#md");
  /* 既存の予定・課題・授業はまず閲覧モーダルで開き、「編集」ボタンから編集画面へ入る */
  if (!ctx.edit) {
    if (kind === "sched-item" && id) {
      const [scId, itId] = id.split("|"),
        sc0 = (S.schedules || []).find((x) => x.id === scId),
        ex = sc0 && sc0.items.find((x) => x.id === itId);
      if (ex) {
        const end = schedEnd(ex),
          dn = schedDayNum(sc0, ex.date),
          durM = Math.max(0, toM(end) - toM(ex.start));
        dlg.cur = { kind, id, scId, ds: ctx.ds || ex.date, view: true };
        md.innerHTML = html`<h3 id="md-h" class="dvh">${
          ex.color ? html`<i class="dot" style="--c:${ex.color}"></i>` : html`<span class="tag">予定</span>`
        }<span>${ex.title}</span></h3><dl class="dv"><div><dt>日時</dt><dd class="dvt">${jd(ex.date)}　${ex.start}〜${end}${
          durM ? "（" + dur(durM) + "）" : ""
        }</dd></div><div><dt>イベント</dt><dd>${sc0.name}${dn ? "・" + dn + "日目" : ""}</dd></div>${
          ex.place ? html`<div><dt>場所</dt><dd>${ex.place}</dd></div>` : ""
        }${ex.note ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""}</dl><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "task" && id) {
      const ex = S.tasks.find((t) => t.id === id);
      if (ex) {
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true };
        const stLabel = ex.done ? "完了" : ex.status === "doing" ? "作業中" : "未着手";
        md.innerHTML = html`<h3 id="md-h" class="dvh"><span class="tag ${ex.done ? "" : "due"}">課題</span><span>${ex.title}</span></h3><dl class="dv"><div><dt>締切</dt><dd class="dvt">${jd(ex.due)} ${ex.time || "23:59"} ${leftChip(ex)}</dd></div>${
          ex.course ? html`<div><dt>科目</dt><dd>${ex.course}</dd></div>` : ""
        }${ex.plan ? html`<div><dt>作業予定日</dt><dd>${jd(ex.plan)}</dd></div>` : ""}<div><dt>状態</dt><dd>${stLabel}</dd></div>${
          ex.note ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""
        }</dl><div class="acts"><button type="button" id="f-done">${ex.done ? "未完了に戻す" : "完了にする"}</button><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "event" && id) {
      const ex = S.events.find((e) => e.id === id);
      if (ex) {
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true };
        const dateStr =
          jd(ex.date) + (!ex.repeat && ex.endDate && ex.endDate !== ex.date ? " 〜 " + jd(ex.endDate) : "");
        const timeStr = ex.start ? ex.start + (ex.end ? "〜" + (overnight(ex) ? "翌" : "") + ex.end : "") : "終日";
        const flags = [isExam(ex) ? "試験" : "", ex.imp ? "大事な予定" : ""].filter(Boolean).join("・");
        md.innerHTML = html`<h3 id="md-h" class="dvh"><span class="tag">予定</span><span>${ex.title}</span></h3><dl class="dv"><div><dt>日時</dt><dd class="dvt">${dateStr}　${timeStr}</dd></div>${
          ex.repeat
            ? html`<div><dt>くり返し</dt><dd>${REP[ex.repeat]}${ex.until ? "（" + jd(ex.until) + "まで）" : ""}</dd></div>`
            : ""
        }${flags ? html`<div><dt>区分</dt><dd>${flags}</dd></div>` : ""}${
          ex.note ? html`<div><dt>場所・メモ</dt><dd class="dvn">${lk(ex.note)}</dd></div>` : ""
        }</dl><div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
    if (kind === "class" && id) {
      const [tid, ck0] = id.split("|"),
        tm0 = S.terms.find((t) => t.id === tid),
        ex = tm0 && tm0.classes[ck0];
      if (ex) {
        const [d, p] = ck0.split("-"),
          per = S.periods[+p - 1],
          cd = ctx.ds ? classDay(ctx.ds) : null,
          okd = !!(cd && cd.term === tm0 && cd.k === d),
          ov = okd ? S.ovr[ovk(ctx.ds, ck0)] || {} : {},
          ovText = [ov.cancel ? "休講" : "", ov.room ? "教室 " + ov.room : ""].filter(Boolean).join("・"),
          ts = ex.name ? S.tasks.filter((t) => !t.done && t.course === ex.name).sort(byDue) : [],
          at = ex.name && hasOwn(S.att, ex.name) ? S.att[ex.name] : {};
        dlg.cur = { kind, id, ds: ctx.ds || "", view: true, cls: ex.name || "" };
        md.innerHTML = html`<h3 id="md-h" class="dvh"><i class="dot" style="--c:${ex.color || "#888"}"></i><span>${ex.name}</span></h3><dl class="dv"><div><dt>時限</dt><dd class="dvt">${tm0.name}・${DJ[DAYS.indexOf(d)]}曜 ${p}限${per ? "（" + per.s + "〜" + per.e + "）" : ""}</dd></div>${
          ovText ? html`<div><dt>${jd(ctx.ds)}</dt><dd>${ovText}</dd></div>` : ""
        }${ex.room ? html`<div><dt>教室</dt><dd>${ex.room}</dd></div>` : ""}${
          ex.teacher ? html`<div><dt>担当</dt><dd>${ex.teacher}</dd></div>` : ""
        }${ex.memo ? html`<div><dt>メモ</dt><dd class="dvn">${lk(ex.memo)}</dd></div>` : ""}</dl>${
          ex.name
            ? html`<div class="ext"><h4>この科目の課題</h4>${
                ts.length ? html`<ul class="dl">${ts.map(taskRow)}</ul>` : html`<p class="meta">未完了の課題はありません。</p>`
              }</div><div class="ext"><h4>出欠の記録</h4><p class="dvt">欠席 ${at.a || 0}回・遅刻 ${at.l || 0}回${at.max ? "（上限 " + at.max + "回）" : ""}</p></div>`
            : ""
        }<div class="acts"><span class="sp"></span><button type="button" class="ghost" id="f-x">閉じる</button><button type="button" class="pri" id="f-edit">編集</button></div>`;
        showOv();
        setTimeout(() => $("#f-edit")?.focus(), 30);
        return;
      }
    }
  }
  dlg.cur = { kind, id, ds: ctx.ds || "" };
  let o = {},
    h = [],
    extra = "";
  const names = allNames();
  if (kind === "task") {
    const ex = S.tasks.find((t) => t.id === id),
      d0 = preset || defaultAddDate();
    o = ex || {
      due: d0 || today(),
      time: cf("taskTime"),
      course: ctx.course || (d0 && d0 !== today() ? "" : nearClass()),
    };
    h.push(html`<h3 id="md-h">${ex ? "課題を編集" : "課題を追加"}</h3>`, taskForm(o, names));
    extra = html`${SHIFT}${ex ? DUP : ""}`;
  }
  if (kind === "event") {
    const ex = S.events.find((e) => e.id === id),
      d0 = preset || defaultAddDate();
    o = ex || { date: d0 || today() };
    h.push(html`<h3 id="md-h">${ex ? "予定を編集" : "予定を追加"}</h3>`, eventForm(o, ex));
    extra = html`${SHIFT}${
      ex && ex.repeat && ctx.ds && evOn(ex, ctx.ds)
        ? html`<button type="button" id="f-skip">${jd(ctx.ds)}の回だけ削除</button>`
        : ex && !ex.repeat
          ? DUP
          : ""
    }`;
  }
  let tm = null,
    ck = "";
  if (kind === "class") {
    [tm, ck] = [S.terms.find((t) => t.id === id.split("|")[0]), id.split("|")[1]];
    if (!tm) {
      document.body.classList.remove("mdopen");
      dlg.cur = null;
      dlg.lastF = null;
      return;
    }
    const ex = tm.classes[ck];
    o = ex || { color: bestColor(tm, ck, "") };
    const used = usedColors(tm, o.name);
    const [d, p] = ck.split("-");
    h.push(html`<h3 id="md-h">${tm.name}　${DJ[DAYS.indexOf(d)]}曜 ${p}限</h3>`, classForm(o, used));
    const cd = ctx.ds ? classDay(ctx.ds) : null;
    dlg.cur.okd = !!(ex && cd && cd.term === tm && cd.k === d);
    if (dlg.cur.okd) {
      const ov = S.ovr[ovk(ctx.ds, ck)] || {};
      h.push(
        html`<div class="ext"><h4>${jd(ctx.ds)} だけの変更</h4><label class="lp"><input type="checkbox" id="f-cx"${
          ov.cancel ? raw(" checked") : ""
        }> 休講</label><label for="f-oroom">教室</label><input id="f-oroom" value="${ov.room}" placeholder="${o.room || ""}"></div>`,
      );
    }
    if (ex && ex.name) {
      dlg.cur.cls = ex.name;
      const ts = S.tasks.filter((t) => !t.done && t.course === ex.name).sort(byDue),
        at = hasOwn(S.att, ex.name) ? S.att[ex.name] : {};
      h.push(
        html`<div class="ext"><h4>この科目の課題</h4>${
          ts.length ? html`<ul class="dl">${ts.map(taskRow)}</ul>` : html`<p class="meta">未完了の課題はありません。</p>`
        }<div class="bar"><button type="button" data-new="task" data-course="${ex.name}">＋この科目の課題</button></div></div><div class="ext"><h4>出欠の記録</h4><div class="att">${attRow("a", "欠席", at.a)}${attRow(
          "l",
          "遅刻",
          at.l,
        )}</div><label for="f-amax">欠席の上限</label><input id="f-amax" type="number" min="0" max="99" inputmode="numeric" placeholder="回数（空欄で警告なし）" value="${
          at.max || ""
        }"><p class="hint">上限の1回手前から、今日の予定に警告を出します。</p></div>`,
      );
    }
  }
  if (kind === "sched-event") {
    const ex = id ? (S.schedules || []).find((x) => x.id === id) : null;
    const td = today(),
      last = (S.schedules || [])[(S.schedules || []).length - 1],
      st = last && last.end >= td ? addD(last.end, 1) : td;
    o = ex || { name: "", start: st, end: addD(st, 2) };
    h.push(html`<h3 id="md-h">${ex ? "イベントを編集" : "イベントを作成"}</h3>`, schedEventForm(o));
  }
  let scCur = null;
  if (kind === "sched-item") {
    const scId = id ? id.split("|")[0] : ctx.scId,
      itId = id ? id.split("|")[1] : null;
    scCur = (scId && (S.schedules || []).find((x) => x.id === scId)) || curSched();
    if (!scCur) {
      document.body.classList.remove("mdopen");
      dlg.cur = null;
      dlg.lastF = null;
      return;
    }
    dlg.cur.scId = scCur.id;
    const ex = itId ? scCur.items.find((x) => x.id === itId) : null;
    const wkDate = (() => {
      if (curView() !== "week" || !view.wk0) return "";
      const w0 = ymd(view.wk0),
        w6 = addD(w0, 6),
        td = today();
      if (td >= w0 && td <= w6 && td >= scCur.start && td <= scCur.end) return td;
      if (w6 >= scCur.start && w0 <= scCur.end) return w0 > scCur.start ? w0 : scCur.start;
      return "";
    })();
    const d0 =
      preset ||
      (curView() === "today"
        ? addD(today(), view.agOff)
        : wkDate || (today() >= scCur.start && today() <= scCur.end ? today() : scCur.start));
    const slot = nextSchedSlot(scCur, d0),
      rawEndVal = ex ? schedEnd(ex) : ctx.end || slot.end,
      end24 = rawEndVal === "24:00";
    o = ex
      ? Object.assign({}, ex, { end: end24 ? "23:59" : rawEndVal, end24 })
      : {
          title: "",
          date: d0,
          start: ctx.start || slot.start,
          end: end24 ? "23:59" : rawEndVal,
          end24,
          place: "",
          note: "",
          color: "",
        };
    h.push(html`<h3 id="md-h">${ex ? "項目を編集" : "項目を追加"}（${scCur.name}）</h3>`, schedItemForm(o));
    extra = html`<button type="button" data-shift="1">＋1日</button>${
      ex ? html`<button type="button" id="f-dup-sc">翌日に複製</button>` : ""
    }`;
  }
  const exists =
    kind === "class"
      ? !!tm.classes[ck]
      : kind === "sched-event"
        ? !!(id && (S.schedules || []).some((x) => x.id === id))
        : kind === "sched-item"
          ? !!(scCur && id && scCur.items.some((x) => x.id === id.split("|")[1]))
          : (kind === "task" ? S.tasks : S.events).some((x) => x.id === id);
  h.push(
    html`${extra ? html`<div class="bar">${extra}</div>` : ""}<div class="acts">${
      exists ? html`<button type="button" class="del" id="f-del">削除</button>` : html`<span class="sp"></span>`
    }<button type="button" class="ghost" id="f-x">閉じる</button><button class="pri">保存</button></div>`,
  );
  md.innerHTML = html`${h}`;
  md.dataset.col = o.color || "";
  md.dataset.picked = "";
  md.dataset.attDirty = "";
  if (kind === "task") $("#f-st").value = o.status === "doing" ? "doing" : "";
  if (kind === "event") $("#f-rep").value = o.repeat || "";
  showOv();
  setTimeout(() => $("#f-title")?.focus(), 30);
}
/* 確認ダイアログ（破壊的操作は注意色にし、誤操作防止のため安全な「キャンセル」へ初期フォーカス） */
function ask(title, body, ok, fn, alt, opt) {
  opt = opt || {};
  if (!dlg.cur) dlg.lastF = document.activeElement;
  else {
    const st = captureMd();
    if (st) dlg.stack.push(st);
  }
  document.body.classList.add("mdopen");
  dlg.cur = { kind: "confirm", fn, alt: alt && alt.fn };
  $("#md").innerHTML = html`<h3 id="md-h">${title}</h3><p>${body}</p><div class="acts"><button type="button" class="ghost sp" id="f-x">キャンセル</button>${
    alt ? html`<button type="button" id="f-alt">${alt.label}</button>` : ""
  }<button class="pri${opt.danger ? " danger" : ""}">${ok}</button></div>`;
  showOv();
  setTimeout(() => $(opt.danger ? "#f-x" : "#md .pri")?.focus(), 30);
}
const closeMd = (all) => {
  if (!all && dlg.stack.length) {
    const prev = dlg.stack.pop();
    restoreMd(prev);
    return;
  }
  dlg.stack = [];
  $("#ov").classList.remove("on");
  inertAround($("#ov"), false);
  document.body.classList.remove("mdopen");
  dlg.cur = null;
  if (dlg.lastF && dlg.lastF.isConnected)
    try {
      dlg.lastF.focus();
    } catch (e) {}
  dlg.lastF = null;
  if (typeof applyPendStorage === "function") applyPendStorage();
  if (typeof gAutoPull === "function") gAutoPull(5000);
};
