/* 編集ダイアログの操作（色・出欠・日付送り・複製・削除の確認）と保存 */
$("#md").addEventListener("click", (e) => {
  const c = e.target.closest("[data-col]");
  if (c) {
    $("#md").dataset.col = c.dataset.col;
    $("#md").dataset.picked = "1";
    $$("[data-col]").forEach((b) => b.setAttribute("aria-pressed", String(b === c)));
  }
  const a = e.target.closest("[data-att]");
  if (a && dlg.cur && dlg.cur.cls && safeKey(dlg.cur.cls)) {
    const r = hasOwn(S.att, dlg.cur.cls) ? S.att[dlg.cur.cls] : (S.att[dlg.cur.cls] = { a: 0, l: 0 }),
      k = a.dataset.att;
    r[k] = Math.max(0, (+r[k] || 0) + +a.dataset.d);
    $("#att-" + k).textContent = r[k];
    save();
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
    const fd = $("#f-date");
    ["f-edate", "f-until"].forEach((i) => {
      const x = $("#" + i);
      if (x) x.min = fd.value;
    });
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
    closeMd();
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
    if (nd > sc.end && Math.round((pd(nd).getTime() - pd(sc.start).getTime()) / 864e5) >= 31) {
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
  if (e.target && e.target.getAttribute && e.target.getAttribute("aria-invalid"))
    e.target.removeAttribute("aria-invalid");
});
$("#md").addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "f-rep") {
    const r = !!t.value;
    $("#f-edw").hidden = r;
    $("#f-uw").hidden = !r;
  }
  if (t.id === "f-date") {
    ["f-edate", "f-until"].forEach((i) => {
      const x = $("#" + i);
      if (x) {
        x.min = t.value;
        if (x.value && x.value < t.value)
          x.value = dlg.cur && dlg.cur.kind === "sched-event" && reD.test(t.value) ? addD(t.value, 2) : "";
      }
    });
  }
});
$("#ov").addEventListener("click", (e) => {
  if (e.target.id === "ov") closeMd();
});
$("#md").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!dlg.cur || dlg.cur.kind === "search" || dlg.cur.kind === "info" || dlg.cur.view) return;
  if (dlg.cur.kind === "confirm") {
    const f = dlg.cur.fn;
    closeMd();
    f();
    return;
  }
  const v = (id) => ($("#" + id)?.value || "").trim();
  const { kind, id } = dlg.cur;
  const badField = (fid, msg) => {
    const el = $("#" + fid);
    if (el) {
      el.setAttribute("aria-invalid", "true");
      el.focus();
    }
    toast(msg, false);
  };
  if (kind === "task") {
    const old = S.tasks.find((t) => t.id === id) || {};
    const title = v("f-title"),
      due = v("f-date"),
      plan = v("f-plan"),
      tmVal = v("f-time");
    if (!title) {
      badField("f-title", "内容が空欄です。課題の内容を入力してください");
      return;
    }
    if (!reD.test(due)) {
      badField("f-date", "締切日の形式が正しくありません。日付を選び直してください");
      return;
    }
    if (tmVal && !reT.test(tmVal)) {
      badField("f-time", "締切時刻の形式が正しくありません");
      return;
    }
    if (plan && !reD.test(plan)) {
      badField("f-plan", "作業予定日の形式が正しくありません。日付を選び直してください");
      return;
    }
    snap();
    const o = {
      id: id || uid(),
      title,
      course: v("f-course"),
      due,
      time: tmVal || cf("taskTime") || "23:59",
      note: v("f-note"),
      status: v("f-st") === "doing" ? "doing" : "",
      plan,
      done: old.done || false,
    };
    const i = S.tasks.findIndex((t) => t.id === o.id);
    i < 0 ? S.tasks.push(o) : (S.tasks[i] = o);
  }
  if (kind === "event") {
    const old = S.events.find((x) => x.id === id) || {};
    const title = v("f-title"),
      date = v("f-date"),
      endDate = v("f-edate"),
      repeat = v("f-rep"),
      until = v("f-until"),
      start = v("f-start"),
      end = v("f-end");
    if (!title) {
      badField("f-title", "内容が空欄です。予定の内容を入力してください");
      return;
    }
    if (!reD.test(date)) {
      badField("f-date", "開始日の形式が正しくありません。日付を選び直してください");
      return;
    }
    if (!repeat && endDate && (!reD.test(endDate) || endDate <= date)) {
      badField("f-edate", "終了日は開始日より後の日にしてください");
      return;
    }
    if (repeat && until && (!reD.test(until) || until < date)) {
      badField("f-until", "くり返しの終わりは開始日以降にしてください");
      return;
    }
    if (start && !reT.test(start)) {
      badField("f-start", "開始時刻の形式が正しくありません");
      return;
    }
    if (end && !reT.test(end)) {
      badField("f-end", "終了時刻の形式が正しくありません");
      return;
    }
    if (!start && end && (repeat || !(endDate > date))) {
      badField("f-start", "終了時刻を入れるときは開始時刻も入力してください");
      return;
    }
    if (start && end && start === end && (repeat || !(endDate > date))) {
      badField("f-end", "終了時刻は開始時刻と異なる時刻にしてください（不要なら空欄にできます）");
      return;
    }
    snap();
    const o = fixEv({
      id: id || uid(),
      title,
      date,
      endDate,
      repeat,
      until,
      skip: old.skip || [],
      start,
      end,
      note: v("f-note"),
      imp: $("#f-imp").checked,
      exam: $("#f-exam").checked,
    });
    const i = S.events.findIndex((x) => x.id === o.id);
    i < 0 ? S.events.push(o) : (S.events[i] = o);
  }
  let classRemoved = false;
  if (kind === "class") {
    const tm = S.terms.find((t) => t.id === id.split("|")[0]),
      ck = id.split("|")[1];
    if (!tm) return;
    snap();
    const n = v("f-title"),
      old = tm.classes[ck],
      md = $("#md");
    if (!n && old && old.name) classRemoved = true;
    if (n) {
      let col = md.dataset.col || COLS[0];
      const same = sameCls(n, tm, ck),
        pick = !!md.dataset.picked || (!!old && old.name === n && !!old.pick);
      /* 色を選び直したら同じ授業もすべてその色に（自分で選んだ色として、振り直しでも変えない）。
         新しく置いた授業は、色を選ばなければ同じ授業の色を引き継ぎ、初めての科目なら周りと見分けやすい色にする */
      if (md.dataset.picked)
        same.forEach((c) => {
          c.color = col;
          c.pick = true;
        });
      else if (same.length && (!old || old.name !== n)) col = same[0].color;
      else if (!old || old.name !== n) col = bestColor(tm, ck, n);
      tm.classes[ck] = { name: n, room: v("f-room"), teacher: v("f-teacher"), memo: v("f-memo"), color: col };
      if (pick || (!md.dataset.picked && same.some((c) => c.pick))) tm.classes[ck].pick = true;
    } else delete tm.classes[ck];
    /* 科目名を変えたら、出欠の記録も新しい名前へ移す（同じ旧名の授業が残っていれば旧名の記録も残す） */
    if (dlg.cur.cls && safeKey(n) && n !== dlg.cur.cls && hasOwn(S.att, dlg.cur.cls) && !hasOwn(S.att, n)) {
      S.att[n] = Object.assign({}, S.att[dlg.cur.cls]);
      if (!sameCls(dlg.cur.cls).length) delete S.att[dlg.cur.cls];
    }
    /* 旧名の授業がどこにも残っていなければ、課題の「科目」も新しい名前に直す（時間割の課題数・授業の課題一覧から外れないように） */
    if (dlg.cur.cls && n && n !== dlg.cur.cls && !sameCls(dlg.cur.cls).length)
      S.tasks.forEach((t) => {
        if (t.course === dlg.cur.cls) t.course = n;
      });
    /* 授業を消したら、その升目の日ごとの変更（休講・教室）も消す */
    if (!n) pruneOvr();
    if (dlg.cur.cls && safeKey(n) && $("#f-amax")) {
      const mx = parseInt(v("f-amax"), 10),
        mv = mx > 0 ? mx : 0,
        cur = hasOwn(S.att, n) ? S.att[n] : null;
      if (mv > 0 || (cur && ((cur.a || 0) > 0 || (cur.l || 0) > 0))) {
        const r = (S.att[n] = cur || { a: 0, l: 0 });
        r.max = mv;
      } else delete S.att[n];
    }
    if (dlg.cur.okd) {
      const key = ovk(dlg.cur.ds, ck),
        ov = {};
      if ($("#f-cx").checked) ov.cancel = true;
      if (v("f-oroom")) ov.room = v("f-oroom");
      if (n && Object.keys(ov).length) S.ovr[key] = ov;
      else delete S.ovr[key];
    }
  }
  if (kind === "sched-event") {
    const name = v("f-title"),
      start = v("f-date"),
      end = v("f-edate");
    if (!name) {
      badField("f-title", "イベント名が空欄です。名前を入力してください");
      return;
    }
    if (!reD.test(start)) {
      badField("f-date", "開始日の形式が正しくありません");
      return;
    }
    if (!reD.test(end) || end < start) {
      badField("f-edate", "終了日は開始日以降にしてください");
      return;
    }
    const span = Math.round((pd(end).getTime() - pd(start).getTime()) / 864e5) + 1;
    if (span > 31) {
      badField("f-edate", "イベントの期間は31日以内にしてください");
      return;
    }
    const ex = id ? (S.schedules || []).find((x) => x.id === id) : null;
    if (ex) {
      const out = ex.items.filter((it) => it.date < start || it.date > end);
      if (out.length) {
        badField(
          out[0].date < start ? "f-date" : "f-edate",
          "期間外になる項目が " + out.length + "件あります（例：" + jd(out[0].date) + "）。先に項目を移動または削除してください",
        );
        return;
      }
      snap();
      ex.name = name;
      ex.start = start;
      ex.end = end;
      S.schedules.sort((a, b) => a.start.localeCompare(b.start));
      closeMd();
      save();
      toast("保存しました", true);
      return;
    }
    snap();
    const sc = { id: "sc" + uid(), name, start, end, items: [] };
    S.schedules.push(sc);
    S.schedules.sort((a, b) => a.start.localeCompare(b.start));
    S.cfg = Object.assign({}, S.cfg, { schedId: sc.id });
    closeMd();
    save();
    toast("「" + name + "」を作成しました", true);
    return;
  }
  if (kind === "sched-item") {
    const sc = (S.schedules || []).find((x) => x.id === dlg.cur.scId) || curSched();
    if (!sc) return;
    const title = v("f-title"),
      date = v("f-date"),
      start = v("f-start"),
      rawEnd = v("f-end"),
      place = v("f-place"),
      note = v("f-note"),
      color = $("#md").dataset.col || "";
    if (!title) {
      badField("f-title", "内容が空欄です。予定の内容を入力してください");
      return;
    }
    if (!reD.test(date)) {
      badField("f-date", "日付の形式が正しくありません");
      return;
    }
    if (!reT.test(start)) {
      badField("f-start", "開始時刻を入力してください");
      return;
    }
    const end = rawEnd ? rawEnd : fromM(Math.min(toM(start) + (+cf("evLen") || 60), 1440));
    if (!(end === "24:00" || reT.test(end)) || end <= start) {
      badField("f-end", "終了時刻は開始時刻より後にしてください");
      return;
    }
    const newStart = date < sc.start ? date : sc.start,
      newEnd = date > sc.end ? date : sc.end,
      span = Math.round((pd(newEnd).getTime() - pd(newStart).getTime()) / 864e5) + 1;
    if (span > 31) {
      badField("f-date", "イベントの期間（最大31日）に収まる日付にしてください");
      return;
    }
    snap();
    const itId = id ? id.split("|")[1] : "si" + uid(),
      o = { id: itId, date, start, end, title, place, note, color },
      idx = sc.items.findIndex((x) => x.id === itId);
    idx < 0 ? sc.items.push(o) : (sc.items[idx] = o);
    sc.start = newStart;
    sc.end = newEnd;
  }
  closeMd();
  save();
  if (classRemoved) toast("授業を削除しました", true);
});
