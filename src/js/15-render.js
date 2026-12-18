/* 描き直しと画面の切り替え（#hash） */
let lastHdr = "";
function hdr() {
  const t = new Date(),
    s = t.getMonth() + 1 + "月" + t.getDate() + "日（" + WJ[t.getDay()] + "）";
  if (s === lastHdr) return;
  lastHdr = s;
  $("#today").innerHTML = html`<b>${s}</b>`;
}
/* 描き直しでフォーカスが消えないよう、フォーカスのある要素の「印」（data-* と id）を覚えて、描き直した後に同じ印の要素へ戻す */
const FATTR = ["id", "data-chk", "data-st", "data-lchk", "data-ldel", "data-f", "data-k", "data-id", "data-cell", "data-day", "data-term", "data-sc", "data-scitem", "data-jump", "data-slot", "data-new", "data-ds", "data-snap"];
function focusSel() {
  const a = document.activeElement;
  if (!a || a === document.body || a.closest("#ov")) return "";
  const one = (el) =>
    el.tagName.toLowerCase() +
    FATTR.filter((k) => el.hasAttribute(k))
      .map((k) => "[" + k + '="' + CSS.escape(el.getAttribute(k)) + '"]')
      .join("");
  const me = one(a);
  if (me === a.tagName.toLowerCase()) return "";
  /* 一覧の入力欄などは、どの行のものかも含める */
  const row = a.closest("tr[data-id]");
  return row && !a.matches("tr") ? one(row) + " " + me : me;
}
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])";
const canFocus = (el) => {
  if (!el || el.disabled || el.hidden || el.closest("[hidden],[inert]")) return false;
  const det = el.closest("details");
  if (det && !det.open && !el.closest("summary")) return false;
  return true;
};
let inKF = false;
function keepFocus(fn) {
  if (inKF) {
    fn();
    return;
  }
  inKF = true;
  try {
    const s = focusSel(),
      a = document.activeElement,
      box = s && a.parentElement && a.parentElement.closest("[id]"),
      boxId = box ? box.id : "",
      idx = box ? $$("#" + CSS.escape(boxId) + " :is(" + FOCUSABLE + ")").filter(canFocus).indexOf(a) : -1;
    fn();
    if (!s || (document.activeElement && document.activeElement !== document.body && canFocus(document.activeElement))) return;
    /* 同じ枠の中を優先して探し、なければ同じ枠の同じ順番の可視要素 → 同じ画面内の安定要素へ */
    const scope = boxId && $("#" + CSS.escape(boxId));
    let el = (scope && scope.querySelector(s)) || $(s);
    if (el && !canFocus(el)) el = null;
    if (!el && scope && idx >= 0) {
      const list = $$("#" + CSS.escape(boxId) + " :is(" + FOCUSABLE + ")").filter(canFocus);
      el = list[Math.min(idx, list.length - 1)];
    }
    if (!el && scope) {
      const sec = scope.closest("section[id]");
      if (sec) el = $$("#" + CSS.escape(sec.id) + " :is(" + FOCUSABLE + ")").find(canFocus) || null;
    }
    if (el)
      try {
        el.focus({ preventScroll: true });
      } catch (e) {}
  } finally {
    inKF = false;
  }
}
/* 表示中のタブと上の帯だけを描き直す（タブを切り替えたときに、そのタブを描く） */
function render() {
  keepFocus(renderNow);
}
const syncNav = (v) => {
  const act = !isSchedMode() && (v === "week" || v === "list") ? "calendar" : v;
  $$("#nav a").forEach((a) =>
    a.getAttribute("href") === "#" + act
      ? a.setAttribute("aria-current", "page")
      : a.removeAttribute("aria-current"),
  );
};
function renderNow() {
  applyLook();
  hdr();
  rNow();
  const v = curView();
  if (document.body.dataset.view !== v) {
    document.body.dataset.view = v;
    VIEWS.forEach((x) => ($("#v-" + x).hidden = x !== v));
    syncNav(v);
  }
  if (v === "prefs") {
    rPrefs();
    rSnaps();
    return;
  }
  if (v === "today") rToday();
  else if (v === "week") rWeek();
  else if (v === "timetable") rTT();
  else if (v === "schedule") rSched();
  else if (v === "tasks") rTasks();
  else if (v === "calendar") rCal();
  else if (v === "list") {
    if (canRL()) rList();
    else view.ltPend = true;
  }
}

/* ---------- 画面切替（#hash） ---------- */
const VIEWS = ["today", "week", "timetable", "schedule", "tasks", "calendar", "list", "prefs"];
const visibleViews = () =>
  isSchedMode()
    ? ["today", "week", "schedule", "prefs"]
    : ["today", "calendar", "timetable", "tasks", "prefs"];
const allowedViews = () =>
  isSchedMode()
    ? ["today", "week", "schedule", "prefs"]
    : ["today", "week", "calendar", "list", "timetable", "tasks", "prefs"];
const curView = () => {
  const h = location.hash.slice(1),
    ok = allowedViews();
  if (ok.includes(h)) return h;
  if (h === "timetable" && isSchedMode()) return "schedule";
  if (h === "schedule" && !isSchedMode()) return "timetable";
  return "today";
};
function route() {
  applyLook();
  const v = curView();
  if (v !== "list") view.lEdit = false;
  if (v !== "timetable") view.ttEdit = false;
  if (v !== "schedule") view.scEdit = false;
  document.body.dataset.view = v;
  VIEWS.forEach((x) => ($("#v-" + x).hidden = x !== v));
  syncNav(v);
  render();
}
addEventListener("hashchange", route);
