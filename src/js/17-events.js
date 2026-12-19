/* 全体のクリック・キーボード操作と、今日・週の前後移動 */
/* ---------- クリック・キーボード操作 ---------- */
document.addEventListener("click", (e) => {
  const agLink = e.target.closest("#nowbar a[data-ag]");
  if (agLink) {
    view.agOff = +agLink.dataset.ag || 0;
    if (curView() === "today") {
      e.preventDefault();
      keepFocus(rToday);
    }
    return;
  }
  if (e.target.closest('a[href]:not([href^="#"])')) return;
  const n = e.target.closest("[data-new]");
  if (n) {
    openMd(n.dataset.new, null, n.dataset.ds || null, { course: n.dataset.course, push: !!n.closest("#md") });
    return;
  }
  const scb = e.target.closest("[data-sc]");
  if (scb) {
    S.cfg = Object.assign({}, S.cfg, { schedId: scb.dataset.sc });
    save();
    return;
  }
  const jp = e.target.closest("[data-jump]");
  if (jp && reD.test(jp.dataset.jump || "")) {
    view.agOff = Math.round((pd(jp.dataset.jump).getTime() - pd(today()).getTime()) / 864e5);
    keepFocus(rToday);
    return;
  }
  const sci = e.target.closest("[data-scitem]");
  if (sci) {
    openMd("sched-item", sci.dataset.scitem, null, { ds: sci.dataset.ds, edit: sci.dataset.edit === "1" });
    return;
  }
  const c = e.target.closest("[data-cell]");
  if (c) {
    openMd("class", c.dataset.cell, null, { ds: c.dataset.ds, edit: c.dataset.edit === "1" });
    return;
  }
  const d = e.target.closest("[data-day]");
  if (d) {
    if (d.dataset.day === view.sel) return;
    view.sel = d.dataset.day;
    const x = pd(view.sel);
    if (x.getMonth() !== view.cm.getMonth() || x.getFullYear() !== view.cm.getFullYear())
      view.cm = new Date(x.getFullYear(), x.getMonth(), 1);
    keepFocus(rCal);
    return;
  }
  if (e.target.id === "clr") {
    snap();
    S.tasks = S.tasks.filter((t) => !t.done);
    save();
    toast("完了済みを削除しました", true);
    return;
  }
  if (e.target.closest(".chk-w,[data-chk],[data-lchk]")) return;
  const sb = e.target.closest("[data-st]");
  if (sb) {
    const x = S.tasks.find((t) => t.id === sb.dataset.st);
    if (x) {
      x.status = x.status === "doing" ? "" : "doing";
      if (sb.closest("#md")) {
        sb.textContent = x.status === "doing" ? "作業中" : "未着手";
        sb.setAttribute("aria-pressed", String(x.status === "doing"));
      }
      save();
      toast("「" + x.title + "」を" + (x.status ? "作業中" : "未着手") + "にしました", false);
    }
    return;
  }
  const it = e.target.closest("[data-k]");
  if (it) openMd(it.dataset.k, it.dataset.id, null, { ds: it.dataset.ds, push: !!it.closest("#md") });
});
document.addEventListener("compositionstart", () => {
  view.imeComp = true;
});
document.addEventListener("compositionend", () => {
  view.imeComp = false;
});
document.addEventListener("focusout", () => {
  setTimeout(() => {
    if (!dlg.cur && !isEditingNow() && typeof applyPendStorage === "function") applyPendStorage();
  }, 0);
});
addEventListener("keydown", (e) => {
  if (e.isComposing || view.imeComp || e.keyCode === 229) return;
  if (e.key === "Escape" && dlg.cur) {
    closeMd();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (dlg.cur) closeMd(true);
    openSearch();
    return;
  }
  const t = e.target,
    typing = !!(t && t.matches && t.matches("input,textarea,select,[contenteditable]"));
  if ((e.key === "Enter" || e.key === " ") && !typing && t && t.matches && t.matches("[data-k][tabindex], [data-cell][tabindex], [data-scitem][tabindex]")) {
    e.preventDefault();
    t.click();
    return;
  }
  if (typing || dlg.cur || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "?") {
    e.preventDefault();
    keyHelp();
    return;
  }
  if (e.key === "e") {
    e.preventDefault();
    openMd(isSchedMode() ? "sched-item" : "event", null);
    return;
  }
  if (e.key === "t" && !isSchedMode()) {
    e.preventDefault();
    openMd("task", null);
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const s = e.key === "ArrowLeft" ? -1 : 1,
      v = curView();
    if (v === "today") {
      view.agOff += s;
      keepFocus(rToday);
    } else if (v === "week") {
      if (!view.wk0) view.wk0 = wkOf(new Date());
      view.wk0.setDate(view.wk0.getDate() + 7 * s);
      keepFocus(rWeek);
    } else if (v === "calendar") {
      shiftCalMonth(s);
    }
    return;
  }
  const n = +e.key,
    vis = visibleViews();
  if (n >= 1 && n <= vis.length) location.hash = vis[n - 1];
});
$("#agp").onclick = () => {
  view.agOff--;
  keepFocus(rToday);
};
$("#agn").onclick = () => {
  view.agOff++;
  keepFocus(rToday);
};
$("#agt").onclick = () => {
  view.agOff = 0;
  keepFocus(rToday);
};
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("[data-chk]")) {
    const x = S.tasks.find((a) => a.id === t.dataset.chk);
    if (x) {
      snap();
      x.done = t.checked;
      const li = t.closest("#md li");
      if (li) {
        const wasF = document.activeElement === t;
        li.outerHTML = String(taskRow(x));
        if (wasF) $('#md [data-chk="' + CSS.escape(x.id) + '"]')?.focus();
      }
      save();
      toast(x.done ? "「" + x.title + "」を完了にしました" : "未完了に戻しました", true);
    }
  }
  if (t instanceof HTMLInputElement && t.matches("[data-ps],[data-pe]")) {
    const i = +(t.dataset.ps ?? t.dataset.pe),
      p = S.periods[i],
      key = t.dataset.ps != null ? "s" : "e";
    if (!p) return;
    if (!reT.test(t.value)) {
      t.value = p[key];
      return;
    }
    const ns = key === "s" ? t.value : p.s,
      ne = key === "e" ? t.value : p.e;
    if (ns >= ne) {
      t.value = p[key];
      t.setAttribute("aria-invalid", "true");
      toast(i + 1 + "限の開始時刻は終了時刻より前にしてください", false);
      return;
    }
    t.removeAttribute("aria-invalid");
    if (p[key] === t.value) return;
    snap();
    p[key] = t.value;
    save();
  }
});
