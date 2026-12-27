/* 設定画面、スマホの＋ボタンとスワイプ */
const START_OPTS = {
  timetable: [
    ["today", "今日"],
    ["week", "週"],
    ["timetable", "時間割"],
    ["calendar", "カレンダー"],
    ["list", "一覧"],
  ],
  schedule: [
    ["today", "今日"],
    ["week", "週"],
    ["schedule", "タイムスケジュール"],
  ],
};
function rPrefs() {
  const stEl = $('select[data-cfg="start"]');
  if (stEl) {
    const opts = isSchedMode() ? START_OPTS.schedule : START_OPTS.timetable;
    const key = opts.map(([v]) => v).join(",");
    if (stEl.dataset.opts !== key) {
      stEl.dataset.opts = key;
      stEl.innerHTML = html`${opts.map(([v, lb]) => html`<option value="${v}">${lb}</option>`)}`;
    }
  }
  $$("[data-cfg]").forEach((el) => {
    if (document.activeElement === el) return;
    let v = cf(el.dataset.cfg);
    if (el.dataset.cfg === "start") {
      if (v === "timetable" && isSchedMode()) v = "schedule";
      else if (v === "schedule" && !isSchedMode()) v = "timetable";
      if (!allowedViews().includes(v)) v = "today";
    }
    if (el.type === "checkbox") el.checked = !!v;
    else el.value = String(v);
  });
  $$("[data-loc]").forEach((el) => {
    el.value = loc(el.dataset.loc) || (el.dataset.loc === "fs" ? "m" : "");
  });
  rGist();
}
$("#v-prefs").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.loc) {
    try {
      localStorage.setItem(LK + "-" + t.dataset.loc, t.value);
    } catch (x) {}
    applyLook();
    toast("この端末の表示を変えました", false);
    return;
  }
  const k = t.dataset.cfg;
  if (!k) return;
  let v;
  if (t.type === "checkbox") v = t.checked;
  else if (t.type === "number") {
    const n = parseInt(t.value, 10),
      lo = +t.min,
      hi = +t.max;
    if (!(n >= lo && n <= hi)) {
      t.value = cf(k);
      toast(lo + "〜" + hi + "の数で入れてください", false);
      return;
    }
    v = n;
  } else if (t.type === "time") {
    if (!reT.test(t.value)) {
      t.value = cf(k);
      return;
    }
    v = t.value;
  } else v = t.value;
  S.cfg = Object.assign({}, S.cfg, { [k]: v });
  save();
  if (k === "mode") {
    route();
    toast(v === "schedule" ? "タイムスケジュールに切り替えました" : "時間割に切り替えました", false);
  } else toast("設定を保存しました", false);
});
$("#cfg-reset").onclick = () =>
  ask(
    "設定を初期値に戻しますか？",
    "予定・時間割はそのままで、共有設定とこの端末の表示設定（文字の大きさ・紙の色・詰め具合・明るさ）を初期値に戻します。",
    "初期値に戻す",
    () => {
      snap();
      const ul = {};
      ["theme", "fs", "paper", "dens"].forEach((k) => {
        ul[k] = loc(k);
        try {
          localStorage.removeItem(LK + "-" + k);
        } catch (e) {}
      });
      store.undoLoc = ul;
      S.cfg = {};
      lookKey = "";
      save();
      route();
      toast("設定を初期値に戻しました", true);
    },
    null,
    { danger: true },
  );
/* 授業の色を振り直す（自分で選んだ色は残す。すでに十分見分けやすければ別の配色へ切り替える） */
function doRecolor() {
  snap();
  const r = recolorCycle(S.terms);
  if (!r.n) {
    store.undoArm = false;
    store.undoBuf = null;
    toast(
      r.locked ? "自分で選んだ色は固定されているため変更できる授業がありません" : "今の色のままで見分けやすくなっています",
      false,
    );
    return;
  }
  save();
  toast(r.alt ? "別の配色に振り直しました（" + r.n + "科目）" : r.n + "科目の色を変えました", true);
}
$("#recolor").onclick = doRecolor;
if ($("#tt-recolor")) $("#tt-recolor").onclick = doRecolor;
/* スマホ：右下の＋で予定を追加する（カレンダーでは選んでいる日に。タイムスケジュールモードでは項目を追加） */
$("#fab").onclick = () => {
  if (!isEditOn()) return;
  if (isSchedMode()) {
    openMd("sched-item", null);
    return;
  }
  openMd("event", null);
};
/* スマホ：今日・週・カレンダーは左右のスワイプで前後へ（横スクロール領域内では奪わない） */
{
  let x0 = null,
    y0 = 0;
  const inHScroll = (node, stop) => {
    for (let cur = node instanceof Element ? node : node && node.parentElement; cur && cur !== stop; cur = cur.parentElement) {
      if (cur.matches("input, textarea, select")) return true;
      if (cur.matches(".vt-wrap, .sc-pills, .lw") && cur.scrollWidth > cur.clientWidth + 1) return true;
    }
    return false;
  };
  ["#v-today", "#v-week", "#v-calendar"].forEach((id) => {
    const el = $(id);
    el.addEventListener(
      "touchstart",
      (e) => {
        if (inHScroll(e.target, el)) {
          x0 = null;
          return;
        }
        const t = e.touches[0];
        x0 = t.clientX;
        y0 = t.clientY;
      },
      { passive: true },
    );
    el.addEventListener(
      "touchend",
      (e) => {
        if (x0 == null) return;
        const t = e.changedTouches[0],
          dx = t.clientX - x0,
          dy = t.clientY - y0;
        x0 = null;
        if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
        const s = dx < 0 ? 1 : -1,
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
      },
      { passive: true },
    );
  });
}
