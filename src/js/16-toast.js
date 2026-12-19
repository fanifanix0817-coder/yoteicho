/* 下に出る知らせ（toast）と、元に戻す・削除 */
function toast(t, undo) {
  $("#toast-t").textContent = t;
  $("#undo").hidden = !undo;
  $("#toast").classList.add("on");
  /* 操作した要素が消えてフォーカスの行き場がないときは、次にしそうな「元に戻す」へ */
  if (undo && (!document.activeElement || document.activeElement === document.body) && !dlg.cur)
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) $("#undo").focus();
    }, 0);
  clearTimeout(dlg.tt);
  dlg.tt = setTimeout(() => {
    $("#toast").classList.remove("on");
    if (undo) {
      store.undoBuf = null;
      store.undoLoc = null;
    }
  }, 6000);
}
function del() {
  if (!dlg.cur) return;
  const { kind, id } = dlg.cur;
  if (kind === "sched-event") {
    const sc = (S.schedules || []).find((x) => x.id === id);
    if (!sc) return;
    const go = (close) => {
      snap();
      S.schedules = S.schedules.filter((x) => x.id !== id);
      if (cf("schedId") === id) S.cfg = Object.assign({}, S.cfg, { schedId: "" });
      if (!S.schedules.length) view.scEdit = false;
      if (close) closeMd();
      save();
      toast("「" + sc.name + "」を削除しました", true);
    };
    if (sc.items.length) {
      ask(
        "「" + sc.name + "」を削除しますか？",
        "このイベントに含まれる " + sc.items.length + "件の項目もすべて削除されます。直後なら「元に戻す」で戻せます。",
        "削除する",
        () => go(false),
        null,
        { danger: true },
      );
      return;
    }
    go(true);
    return;
  }
  snap();
  if (kind === "task") S.tasks = S.tasks.filter((t) => t.id !== id);
  if (kind === "event") S.events = S.events.filter((x) => x.id !== id);
  if (kind === "class") {
    const tm = S.terms.find((t) => t.id === id.split("|")[0]);
    if (tm) delete tm.classes[id.split("|")[1]];
    pruneOvr();
  }
  if (kind === "sched-item") {
    const [scId, itId] = String(id || "").split("|"),
      sc = (S.schedules || []).find((x) => x.id === scId);
    if (sc) sc.items = sc.items.filter((x) => x.id !== itId);
  }
  closeMd();
  save();
  toast("削除しました", true);
}
$("#undo").onclick = () => {
  if (!store.undoBuf) return;
  const b = store.undoBuf,
    ul = store.undoLoc;
  store.undoBuf = null;
  store.undoLoc = null;
  /* Safariではボタンを押しても一覧の入力欄からフォーカスが外れないため、ここで外して一覧も描き直す */
  const ae = document.activeElement;
  if (ae instanceof HTMLElement && $("#lt").contains(ae)) ae.blur();
  if (ul) {
    Object.keys(ul).forEach((k) => {
      try {
        if (ul[k]) localStorage.setItem(LK + "-" + k, ul[k]);
        else localStorage.removeItem(LK + "-" + k);
      } catch (e) {}
    });
    lookKey = "";
  }
  S = norm(JSON.parse(b));
  delete S.migrated;
  store.futureLock = !!S.futureV;
  save();
  if (dlg.cur && dlg.cur.view) openMd(dlg.cur.kind, dlg.cur.id, null, { ds: dlg.cur.ds });
  $("#toast").classList.remove("on");
};
