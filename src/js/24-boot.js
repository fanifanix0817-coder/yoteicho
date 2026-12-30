/* 起動：読み込み、最初の描画、毎分の更新、テスト用の入口 */
localLoad();
{
  const ch = store.futureLock ? false : applyImports();
  if (!store.futureLock && ch) {
    S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
    localSave();
  }
}
dailySnap();
{
  const st0 = cf("start"),
    st = st0 === "timetable" && isSchedMode() ? "schedule" : st0 === "schedule" && !isSchedMode() ? "timetable" : st0;
  if (!location.hash && st !== "today" && allowedViews().includes(st)) {
    try {
      history.replaceState(null, "", "#" + st);
    } catch (e) {
      location.hash = st;
    }
  }
}
route();
/* 毎分00秒にそろえて描き直す */
gAutoPull(0);
/* 見えていない間（別のタブ・最小化）は描き直さず、戻ってきたときにまとめて描き直す */
let stale = false,
  lastDay = today();
/* 開いたまま日付が変わったら、昨日（とその週・月）を見ていた所だけ今日に合わせる。ほかの日を見ている所はそのまま */
function rollDay() {
  const td = today(),
    yd = lastDay;
  if (td === yd) return;
  lastDay = td;
  if (view.sel === yd) view.sel = td;
  if (view.cm.getFullYear() === pd(yd).getFullYear() && view.cm.getMonth() === pd(yd).getMonth()) {
    view.cm = pd(td);
    view.cm.setDate(1);
  }
  if (view.wk0 && ymd(view.wk0) === ymd(wkOf(pd(yd)))) view.wk0 = wkOf(new Date());
  const cl = $("#cl-d");
  if (cl.value === addD(yd, -180)) cl.value = addD(td, -180);
}
const tick = () => {
  if (document.hidden) {
    stale = true;
    return;
  }
  rollDay();
  render();
  dailySnap();
  gAutoPull(60000);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && stale) {
    stale = false;
    tick();
  }
});
setTimeout(
  () => {
    tick();
    setInterval(tick, 60000);
  },
  60000 - (Date.now() % 60000) + 300,
);
{
  const g = gget();
  if (store.futureLock)
    setSync("新しい版のデータのため自動保存を停止しています。ページを再読み込みしてください", "err");
  else if (!(g.auto && g.tok && g.id)) setSync("この端末に保存済み");
}
/* オフラインキャッシュ（Service Worker）：HTTPS または localhost で動いているときだけ登録する */
if (
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator &&
  (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
) {
  let swReg = null,
    swNotified = false;
  const hadCtrl = !!navigator.serviceWorker.controller;
  const regSw = () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        swReg = reg;
      })
      .catch(() => {});
  };
  if (document.readyState === "complete") regSw();
  else addEventListener("load", regSw, { once: true });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadCtrl || swNotified || store.undoBuf) return;
    swNotified = true;
    toast("新しい版を用意しました。再読み込みすると反映されます");
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && swReg && navigator.onLine !== false) swReg.update().catch(() => {});
  });
}
/* テスト用の入口（tests/test.js が window.__YT=true にしてから読み込む） */
if (window.__YT === true)
  window.__YT = {
    classDay,
    dayNote,
    holidays,
    hol,
    icsText,
    itemsOn,
    norm,
    fixEv,
    validateEv,
    endOf,
    evOn,
    isExam,
    DATA_V,
    store,
    view,
    dlg,
    isDarkNow,
    srch,
    openSearch,
    isEditingNow,
    gLocalEmpty,
    gAutoPull,
    pruneOvr,
    reD,
    reT,
    lk,
    save,
    localLoad,
    localSave,
    setSync,
    nextSchedSlot,
    render,
    html,
    raw,
    wkOf,
    rWeek,
    rTT,
    rSched,
    curSched,
    schedItemsOn,
    layoutDayBlocks,
    isSchedMode,
    isEditOn,
    isClassDetailOn,
    route,
    rList,
    agendaHTML,
    miniHTML,
    rNow,
    importJSON,
    openMd,
    closeMd,
    del,
    gPush,
    gPull,
    gapi,
    gset,
    gget,
    parseGistId,
    autoColor,
    recolorCycle,
    bestColor,
    colorGraph,
    cDist,
    COLS,
    get S() {
      return S;
    },
    set S(v) {
      S = v;
    },
  };
