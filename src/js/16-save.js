/* 編集ダイアログの操作（色・出欠・日付送り・複製）と保存 */
$("#md").addEventListener("click", (e) => {
  const c = e.target.closest("[data-col]");
  if (c) {
    $("#md").dataset.col = c.dataset.col;
    $("#md").dataset.picked = "1";
    $$("[data-col]").forEach((b) => b.setAttribute("aria-pressed", String(b === c)));
  }
  const a = e.target.closest("[data-att]");
  if (a && dlg.cur && dlg.cur.kind === "class") {
    const el = $("#att-" + a.dataset.att);
    if (el) {
      el.textContent = String(Math.max(0, (+el.textContent || 0) + +a.dataset.d));
      $("#md").dataset.attDirty = "1";
    }
    return;
  }
  const cl = e.target.closest("[data-clr]");
  if (cl) {
    const x = $("#" + cl.dataset.clr);
    if (x) {
      x.value = "";
      x.focus();
    }
    return;
  }
  const sh = e.target.closest("[data-shift]");
  if (sh) {
    const n = +sh.dataset.shift;
    ["f-date", "f-edate", "f-until", "f-plan"].forEach((i) => {
      const x = $("#" + i);
      if (x && reD.test(x.value)) x.value = addD(x.value, n);
    });
    const fd = $("#f-date"),
      ed = $("#f-edate"),
      ut = $("#f-until");
    if (fd) {
      if (ed) ed.min = dlg.cur && dlg.cur.kind === "event" && reD.test(fd.value) ? addD(fd.value, 1) : fd.value;
      if (ut) ut.min = fd.value;
    }
    toast("日付を" + n + "日後ろへずらしました（保存で確定）", false);
    return;
  }
  if (e.target.id === "f-x") closeMd();
  if (e.target.id === "f-edit" && dlg.cur) {
    openMd(dlg.cur.kind, dlg.cur.id, null, { ds: dlg.cur.ds, edit: true });
    return;
  }
  if (e.target.id === "f-done" && dlg.cur && dlg.cur.kind === "task") {
    const x = S.tasks.find((t) => t.id === dlg.cur.id);
    if (!x) return;
    snap();
    x.done = !x.done;
    save();
    openMd("task", x.id, null, { ds: dlg.cur.ds });
    toast(x.done ? "「" + x.title + "」を完了にしました" : "未完了に戻しました", true);
    return;
  }
  if (e.target.id === "f-del") del();
  if (e.target.id === "f-alt" && dlg.cur && dlg.cur.alt) {
    const f = dlg.cur.alt;
    closeMd(true);
    f();
  }
  if (e.target.id === "f-skip" && dlg.cur) {
    const ev = S.events.find((x) => x.id === dlg.cur.id),
      ds = dlg.cur.ds;
    if (!ev) return;
    snap();
    ev.skip = (ev.skip || []).concat(ds);
    closeMd();
    save();
    toast(jd(ds) + "の回を削除しました", true);
  }
  if (e.target.id === "f-dup-sc" && dlg.cur && dlg.cur.kind === "sched-item") {
    const [scId, itId] = String(dlg.cur.id || "").split("|"),
      sc = (S.schedules || []).find((x) => x.id === scId),
      it = sc && sc.items.find((x) => x.id === itId);
    if (!sc || !it) return;
    const nd = addD(it.date, 1);
    if (nd > sc.end && daysDiff(sc.start, nd) >= 31) {
      toast("イベントの期間（最大31日）を超えるため翌日に複製できません", false);
      return;
    }
    snap();
    sc.items.push(Object.assign({}, it, { id: "si" + uid(), date: nd }));
    if (nd > sc.end) sc.end = nd;
    closeMd();
    save();
    toast(jd(nd) + "に複製しました", true);
    return;
  }
  if (e.target.id === "f-dup" && dlg.cur) {
    const { kind, id } = dlg.cur;
    snap();
    let msg = "";
    if (kind === "task") {
      const t = S.tasks.find((x) => x.id === id);
      if (!t) return;
      const n = Object.assign({}, t, {
        id: uid(),
        due: addD(t.due, 7),
        plan: t.plan ? addD(t.plan, 7) : "",
        done: false,
        status: "",
      });
      S.tasks.push(n);
      msg = jd(n.due) + "締切で複製しました";
    }
    if (kind === "event") {
      const v = S.events.find((x) => x.id === id);
      if (!v) return;
      const n = fixEv(
        Object.assign({}, v, {
          id: uid(),
          date: addD(v.date, 7),
          endDate: v.endDate ? addD(v.endDate, 7) : "",
          until: v.repeat && v.until ? addD(v.until, 7) : v.until,
          skip: [],
        }),
      );
      S.events.push(n);
      msg = jd(n.date) + "に複製しました";
    }
    closeMd();
    save();
    toast(msg, true);
  }
});
$("#md").addEventListener("input", (e) => {
  if (e.target && e.target.id === "f-amax") $("#md").dataset.attDirty = "1";
  if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid"))
    e.target.removeAttribute("aria-invalid");
});
$("#md").addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "f-rep") {
    const r = !!t.value;
    $("#f-edw").hidden = r;
    $("#f-uw").hidden = !r;
    if ($("#f-exw")) $("#f-exw").hidden = r;
    if (r && $("#f-exam")) $("#f-exam").checked = false;
  }
  if (t.id === "f-e24") {
    const fe = $("#f-end");
    if (fe) {
      fe.disabled = t.checked;
      fe.required = !t.checked;
    }
  }
  if (t.id === "f-date") {
    const isEv = dlg.cur && dlg.cur.kind === "event",
      ed = $("#f-edate"),
      ut = $("#f-until");
    if (ed) {
      const minEd = isEv && reD.test(t.value) ? addD(t.value, 1) : t.value;
      ed.min = minEd;
      if (ed.value && (isEv ? ed.value <= t.value : ed.value < t.value))
        ed.value = dlg.cur && dlg.cur.kind === "sched-event" && reD.test(t.value) ? addD(t.value, 2) : "";
    }
    if (ut) {
      ut.min = t.value;
      if (ut.value && ut.value < t.value) ut.value = "";
    }
  }
});
$("#ov").addEventListener("click", (e) => {
  if (e.target.id === "ov") closeMd();
});
/* 編集ダイアログの保存処理（各 kind ごとに分離） */
const mdVal = (id) => ($("#" + id)?.value || "").trim();
const mdBadField = (fid, msg) => {
  const el = $("#" + fid);
  if (el) {
    el.setAttribute("aria-invalid", "true");
    el.focus();
  }
  toast(msg, false);
};
function saveTaskForm(id) {
  const old = S.tasks.find((t) => t.id === id) || {};
  const title = mdVal("f-title");
  const due = mdVal("f-date");
  const plan = mdVal("f-plan");
  const tmVal = mdVal("f-time");
  if (!title) {
    mdBadField("f-title", "内容が空欄です。課題の内容を入力してください");
    return false;
  }
  if (!reD.test(due)) {
    mdBadField("f-date", "締切日の形式が正しくありません。日付を選び直してください");
    return false;
  }
  if (tmVal && !reT.test(tmVal)) {
    mdBadField("f-time", "締切時刻の形式が正しくありません");
    return false;
  }
  if (plan && !reD.test(plan)) {
    mdBadField("f-plan", "作業予定日の形式が正しくありません。日付を選び直してください");
    return false;
  }
  snap();
  const o = {
    id: id || uid(),
    title,
    course: mdVal("f-course"),
    due,
    time: tmVal || cf("taskTime") || "23:59",
    note: mdVal("f-note"),
    status: mdVal("f-st") === "doing" ? "doing" : "",
    plan,
    done: old.done || false,
  };
  const i = S.tasks.findIndex((t) => t.id === o.id);
  i < 0 ? S.tasks.push(o) : (S.tasks[i] = o);
  return { ok: true };
}
function saveEventForm(id) {
  const old = S.events.find((x) => x.id === id) || {};
  const cand = {
    id: id || uid(),
    title: mdVal("f-title"),
    date: mdVal("f-date"),
    endDate: mdVal("f-edate"),
    repeat: mdVal("f-rep"),
    until: mdVal("f-until"),
    skip: old.skip || [],
    start: mdVal("f-start"),
    end: mdVal("f-end"),
    note: mdVal("f-note"),
    imp: $("#f-imp").checked,
    exam: !mdVal("f-rep") && $("#f-exam").checked,
  };
  const err = validateEv(cand);
  if (err) {
    mdBadField(err.fid, err.msg);
    return false;
  }
  snap();
  const o = fixEv(cand);
  const i = S.events.findIndex((x) => x.id === o.id);
  i < 0 ? S.events.push(o) : (S.events[i] = o);
  return { ok: true };
}
function saveClassForm(id) {
  const [tid, ck] = id.split("|");
  const tm = S.terms.find((t) => t.id === tid);
  if (!tm) return false;
  snap();
  const n = mdVal("f-title");
  const old = tm.classes[ck];
  const md = $("#md");
  const classRemoved = !n && !!(old && old.name);
  if (n) {
    let col = md.dataset.col || COLS[0];
    const same = sameCls(n, tm, ck);
    const pick = !!md.dataset.picked || (!!old && old.name === n && !!old.pick);
    /* 色を選び直したら同じ授業もすべてその色に（自分で選んだ色として、振り直しでも変えない）。
       新しく置いた授業は、色を選ばなければ同じ授業の色を引き継ぎ、初めての科目なら周りと見分けやすい色にする */
    if (md.dataset.picked)
      same.forEach((c) => {
        c.color = col;
        c.pick = true;
      });
    else if (same.length && (!old || old.name !== n)) col = same[0].color;
    else if (!old || old.name !== n) col = bestColor(tm, ck, n);
    tm.classes[ck] = { name: n, room: mdVal("f-room"), teacher: mdVal("f-teacher"), memo: mdVal("f-memo"), color: col };
    if (pick || (!md.dataset.picked && same.some((c) => c.pick))) tm.classes[ck].pick = true;
  } else delete tm.classes[ck];
  /* 科目名を変えたら、出欠の記録も新しい名前へ移す（同じ旧名の授業が残っていれば旧名の記録も残す） */
  if (dlg.cur.cls && safeKey(n) && $("#f-amax")) {
    const aVal = Math.max(0, parseInt($("#att-a")?.textContent || "0", 10) || 0);
    const lVal = Math.max(0, parseInt($("#att-l")?.textContent || "0", 10) || 0);
    const mx = parseInt(mdVal("f-amax"), 10);
    const mv = mx > 0 ? mx : 0;
    if (n === dlg.cur.cls || !hasOwn(S.att, n) || md.dataset.attDirty) {
      if (aVal > 0 || lVal > 0 || mv > 0) {
        const r = { a: aVal, l: lVal };
        if (mv > 0) r.max = mv;
        S.att[n] = r;
      } else delete S.att[n];
    }
    if (n !== dlg.cur.cls && hasOwn(S.att, dlg.cur.cls) && !sameCls(dlg.cur.cls).length) delete S.att[dlg.cur.cls];
  }
  /* 旧名の授業がどこにも残っていなければ、課題の「科目」も新しい名前に直す（時間割の課題数・授業の課題一覧から外れないように） */
  if (dlg.cur.cls && n && n !== dlg.cur.cls && !sameCls(dlg.cur.cls).length)
    S.tasks.forEach((t) => {
      if (t.course === dlg.cur.cls) t.course = n;
    });
  /* 授業を消したら、その升目の日ごとの変更（休講・教室）も消す */
  if (!n) pruneOvr();
  if (dlg.cur.okd) {
    const key = ovk(dlg.cur.ds, ck);
    const ov = {};
    if ($("#f-cx").checked) ov.cancel = true;
    if (mdVal("f-oroom")) ov.room = mdVal("f-oroom");
    if (n && Object.keys(ov).length) S.ovr[key] = ov;
    else delete S.ovr[key];
  }
  return { ok: true, msg: classRemoved ? "授業を削除しました" : "" };
}
function saveSchedEventForm(id) {
  const name = mdVal("f-title");
  const start = mdVal("f-date");
  const end = mdVal("f-edate");
  if (!name) {
    mdBadField("f-title", "イベント名が空欄です。名前を入力してください");
    return false;
  }
  if (!reD.test(start)) {
    mdBadField("f-date", "開始日の形式が正しくありません");
    return false;
  }
  if (!reD.test(end) || end < start) {
    mdBadField("f-edate", "終了日は開始日以降にしてください");
    return false;
  }
  if (daysDiff(start, end) + 1 > 31) {
    mdBadField("f-edate", "イベントの期間は31日以内にしてください");
    return false;
  }
  const ex = id ? (S.schedules || []).find((x) => x.id === id) : null;
  if (ex) {
    const out = ex.items.filter((it) => it.date < start || it.date > end);
    if (out.length) {
      mdBadField(
        out[0].date < start ? "f-date" : "f-edate",
        "期間外になる項目が " + out.length + "件あります（例：" + jd(out[0].date) + "）。先に項目を移動または削除してください",
      );
      return false;
    }
    snap();
    ex.name = name;
    ex.start = start;
    ex.end = end;
    S.schedules.sort((a, b) => a.start.localeCompare(b.start));
    return { ok: true, msg: "保存しました" };
  }
  snap();
  const sc = { id: "sc" + uid(), name, start, end, items: [] };
  S.schedules.push(sc);
  S.schedules.sort((a, b) => a.start.localeCompare(b.start));
  S.cfg = Object.assign({}, S.cfg, { schedId: sc.id });
  return { ok: true, msg: "「" + name + "」を作成しました" };
}
function saveSchedItemForm(id) {
  const sc = (S.schedules || []).find((x) => x.id === dlg.cur.scId) || curSched();
  if (!sc) return false;
  const title = mdVal("f-title");
  const date = mdVal("f-date");
  const start = mdVal("f-start");
  const rawEnd = mdVal("f-end");
  const place = mdVal("f-place");
  const note = mdVal("f-note");
  const color = $("#md").dataset.col || "";
  if (!title) {
    mdBadField("f-title", "内容が空欄です。予定の内容を入力してください");
    return false;
  }
  if (!reD.test(date)) {
    mdBadField("f-date", "日付の形式が正しくありません");
    return false;
  }
  if (!reT.test(start)) {
    mdBadField("f-start", "開始時刻を入力してください");
    return false;
  }
  const end = $("#f-e24")?.checked ? "24:00" : rawEnd ? rawEnd : fromM(Math.min(toM(start) + (+cf("evLen") || 60), 1440));
  if (!(end === "24:00" || reT.test(end)) || end <= start) {
    mdBadField("f-end", "終了時刻は開始時刻より後にしてください");
    return false;
  }
  const newStart = date < sc.start ? date : sc.start;
  const newEnd = date > sc.end ? date : sc.end;
  if (daysDiff(newStart, newEnd) + 1 > 31) {
    mdBadField("f-date", "イベントの期間（最大31日）に収まる日付にしてください");
    return false;
  }
  snap();
  const itId = id ? id.split("|")[1] : "si" + uid();
  const o = { id: itId, date, start, end, title, place, note, color };
  const idx = sc.items.findIndex((x) => x.id === itId);
  idx < 0 ? sc.items.push(o) : (sc.items[idx] = o);
  sc.start = newStart;
  sc.end = newEnd;
  return { ok: true };
}
const FORM_SAVERS = {
  task: saveTaskForm,
  event: saveEventForm,
  class: saveClassForm,
  "sched-event": saveSchedEventForm,
  "sched-item": saveSchedItemForm,
};
$("#md").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!dlg.cur || dlg.cur.kind === "search" || dlg.cur.kind === "info" || dlg.cur.view) return;
  if (dlg.cur.kind === "confirm") {
    const f = dlg.cur.fn;
    closeMd(true);
    f();
    return;
  }
  const saver = FORM_SAVERS[dlg.cur.kind];
  if (!saver) return;
  const res = saver(dlg.cur.id);
  if (!res) return;
  closeMd();
  save();
  if (res.msg) toast(res.msg, true);
});
