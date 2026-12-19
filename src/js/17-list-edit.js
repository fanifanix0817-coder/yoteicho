/* 一覧の表でのその場編集・削除・絞り込み */
document.addEventListener("change", (e) => {
  const t = e.target,
    tr = t.closest("#lt tr[data-id]");
  if (!tr) return;
  const isT = tr.dataset.lk === "task",
    o = (isT ? S.tasks : S.events).find((x) => x.id === tr.dataset.id);
  if (!o) return;
  if (t.matches("[data-lchk]")) {
    snap();
    o.done = t.checked;
    tr.classList.toggle("done", t.checked);
    save();
    toast(o.done ? "「" + o.title + "」を完了にしました" : "未完了に戻しました", true);
    return;
  }
  const f = t.dataset.f;
  if (!f) return;
  const v = t.value.trim();
  if (f === "ed") {
    const lb = o.repeat ? "くり返しの終わり" : "終了日";
    if (v === ((o.repeat ? o.until : o.endDate) || "")) return;
    /* モーダルと共通の検証（開始日との関係・400日上限）で不正値を拒否し、元の値に戻す */
    const cand = Object.assign({}, o, o.repeat ? { until: v } : { endDate: v });
    const err = validateEv(cand);
    if (err) {
      t.value = (o.repeat ? o.until : o.endDate) || "";
      toast(
        err.field === "endDate" && v && reD.test(v) && v <= o.date
          ? lb + "は開始日（" + jd(o.date) + "）より後の日にしてください"
          : err.field === "until" && v && reD.test(v) && v < o.date
            ? lb + "は開始日（" + jd(o.date) + "）以降の日にしてください"
            : err.msg,
        false,
      );
      return;
    }
    snap();
    if (o.repeat) o.until = v;
    else o.endDate = v;
    fixEv(o);
    t.value = o.repeat ? o.until || "" : o.endDate;
    save();
    toast(lb + "を変えました", true);
    return;
  }
  const key = {
    date: isT ? "due" : "date",
    s: isT ? "time" : "start",
    e: "end",
    title: "title",
    course: "course",
    note: "note",
  }[f];
  if ((f === "date" && !reD.test(v)) || (f === "title" && !v)) {
    t.value = o[key] || "";
    return;
  }
  if ((f === "s" || f === "e") && v && !reT.test(v)) {
    t.value = o[key] || "";
    return;
  }
  if ((o[key] || "") === v) return;
  if (!isT) {
    /* 開始日を後ろに動かしたときの終了日クリア、開始時刻を空にしたときの終了時刻クリア以外はモーダルと同一の検証を行う */
    const cand = Object.assign({}, o, { [key]: v });
    if (f === "date") {
      if (cand.repeat && cand.until && cand.until < v) cand.until = "";
      if (!cand.repeat && cand.endDate && cand.endDate <= v) cand.endDate = "";
    }
    if (f === "s" && !v && (cand.repeat || !(cand.endDate > cand.date))) cand.end = "";
    const err = validateEv(cand);
    if (err) {
      t.value = o[key] || "";
      toast(err.msg, false);
      return;
    }
  }
  snap();
  const hadEnd = !isT && (o.repeat ? o.until : o.endDate),
    hadEndT = !isT && o.end,
    defTkTime = cf("taskTime") || "23:59";
  o[key] = f === "s" && isT && !v ? defTkTime : v;
  if (f === "s" && isT && !v) t.value = defTkTime;
  if (!isT) {
    fixEv(o);
    const edEl = tr.querySelector('[data-f="ed"]');
    if (edEl) edEl.value = (o.repeat ? o.until : o.endDate) || "";
    const endEl = tr.querySelector('[data-f="e"]');
    if (endEl) endEl.value = o.end || "";
  }
  save();
  /* 開始日や開始時刻の変更に伴い、整合性のため終了日・終了時刻が消えた場合は明示的に知らせる */
  if (hadEnd && !(o.repeat ? o.until : o.endDate))
    toast("開始日が" + (o.repeat ? "くり返しの終わり" : "終了日") + "より後になったので、そちらを消しました", true);
  else if (hadEndT && !o.end && f === "s" && !v) toast("開始時刻を消したため終了時刻も消しました", true);
  else toast("「" + o.title + "」を変えました", true);
});
$("#lt").addEventListener("pointerdown", () => {
  view.ltDown = true;
});
addEventListener("pointerup", () => {
  if (!view.ltDown) return;
  setTimeout(() => {
    view.ltDown = false;
    if (view.ltPend && canRL()) {
      view.ltPend = false;
      rList();
    }
  }, 0);
});
addEventListener("pointercancel", () => {
  view.ltDown = false;
});
$("#lt").addEventListener("focusout", (e) => {
  if (!$("#lt").contains(e.relatedTarget))
    setTimeout(() => {
      if (canRL()) rList();
      else view.ltPend = true;
    }, 0);
});
$("#lt").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing && !view.imeComp && e.keyCode !== 229 && e.target.matches("input:not([type=checkbox])"))
    e.target.blur();
});
$("#lt").addEventListener("click", (e) => {
  const ae = e.target.closest("[data-addend]"),
    lc = e.target.closest("[data-lclr]");
  if (ae || lc) {
    const tr = (ae || lc).closest("tr"),
      o = S.events.find((x) => x.id === tr.dataset.id);
    if (!o) return;
    if (lc) {
      const lb = o.repeat ? "くり返しの終わり" : "終了日",
        id = tr.dataset.id;
      snap();
      if (o.repeat) o.until = "";
      else o.endDate = "";
      fixEv(o);
      lc.blur();
      view.ltDown = false;
      save();
      const nx = $('#lt tr[data-id="' + CSS.escape(id) + '"] [data-f="date"]');
      if (nx) nx.focus();
      toast(lb + "を消しました", true);
      return;
    }
    const lb = o.repeat ? "くり返しの終わり" : "終了日",
      x = document.createElement("input");
    x.type = "date";
    x.dataset.f = "ed";
    x.min = o.repeat || !reD.test(o.date) ? o.date : addD(o.date, 1);
    x.setAttribute("aria-label", lb);
    x.title = lb;
    ae.closest("td").appendChild(x);
    ae.remove();
    x.focus();
    try {
      x.showPicker();
    } catch (er) {}
    return;
  }
  const b = e.target.closest("[data-ldel]");
  if (!b) return;
  const tr = b.closest("tr"),
    rows = $$("#lt tr[data-id]"),
    ri = rows.indexOf(tr),
    /* 削除のあとは、次の行（なければ前の行）の削除ボタンへフォーカスを移す */
    nb = (rows[ri + 1] || rows[ri - 1] || {}).dataset;
  snap();
  if (tr.dataset.lk === "task") S.tasks = S.tasks.filter((x) => x.id !== tr.dataset.id);
  else S.events = S.events.filter((x) => x.id !== tr.dataset.id);
  b.blur();
  view.ltDown = false;
  save();
  const nx = nb && nb.id && $('#lt tr[data-id="' + CSS.escape(nb.id) + '"] [data-ldel]');
  (nx || $("#lq")).focus();
  toast("削除しました", true);
});
/* 絞り込み：日本語の変換中は描き直さない */
$("#lq").addEventListener("compositionstart", () => {
  view.lComp = true;
});
$("#lq").addEventListener("compositionend", () => {
  view.lComp = false;
  view.lMax = LSTEP;
  rList();
});
$("#lq").addEventListener("input", () => {
  if (view.lComp) return;
  clearTimeout(view.lqT);
  view.lMax = LSTEP;
  view.lqT = setTimeout(rList, 120);
});
["lk", "lc", "lo", "lp"].forEach((i) =>
  $("#" + i).addEventListener("change", () => {
    view.lMax = LSTEP;
    rList();
  }),
);
$("#l-edit").addEventListener("click", () => {
  view.lEdit = !view.lEdit;
  keepFocus(rList);
});
$("#lt").addEventListener("click", (e) => {
  if (e.target.id === "lmore") {
    view.lMax += LSTEP;
    keepFocus(rList);
    return;
  }
  if (e.target.id === "l-clear") {
    $("#lq").value = "";
    $("#lk").value = "";
    $("#lc").value = "";
    $("#lo").checked = false;
    view.lMax = LSTEP;
    rList();
    $("#lq").focus();
    return;
  }
  if (e.target.id === "l-past") {
    $("#lp").checked = true;
    view.lMax = LSTEP;
    rList();
  }
});
