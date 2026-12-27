/* 保存・読み込み・データの整形（norm）・元に戻す・他タブとの同期 */
function applyImports() {
  let ch = false;
  IMPORTS.forEach((im) => {
    if (S.applied.includes(im.id)) return;
    im.events.forEach((e) => S.events.push(Object.assign({ id: uid() }, e)));
    S.applied.push(im.id);
    ch = true;
  });
  return ch;
}
/* 保存データの版（将来の形変更に備えて持つ。既存データは v6 以下もそのまま読み込める） */
const DATA_V = 7;

/* ---------- 保存 ---------- */
/* 保存の状態 */
const store = {
  lsOk: true /* この端末に保存できているか */,
  undoBuf: null /* 元に戻すための直前の状態 */,
  undoLoc: null /* 元に戻すための端末表示設定の控え */,
  undoArm: false /* 直後の save() では元に戻すを消さない */,
  futureLock: false /* この版より新しいデータを読んだため自動上書きを抑止中か */,
  pendStorage: null /* 編集中のため保留した他タブからの最新データ */,
};
/* ヘッダーの同期状態は平常時は黙り、同期中・エラー・競合など注意が必要なときだけ静かに出す */
const setSync = (t, state) => {
  const el = $("#sync");
  if (!el) return;
  const s = String(t || "");
  el.textContent = s;
  const err =
    state === "err" ||
    (state !== "ok" &&
      state !== "busy" &&
      /失敗|競合|できません|ませんでした|使えません|容量|読み込め|見つかりません|正しくありません|上限|中断|更新されています/.test(s));
  const busy = state === "busy" || (!err && state !== "ok" && /中…|ほかのタブ/.test(s));
  el.classList.toggle("err", err);
  el.hidden = !err && !busy;
};
const byteLen = (s) => (typeof Blob !== "undefined" ? new Blob([s]).size : s.length);
function localSave() {
  const rawS = JSON.stringify(S);
  try {
    localStorage.setItem(LK, rawS);
    store.lsOk = true;
    return;
  } catch (e) {}
  /* 容量不足のときは古い自動の控えを削って本体保存を優先する（全部削っても本体が入らなければ控えを戻す） */
  try {
    const sk = LK + "-snaps",
      origSnaps = localStorage.getItem(sk),
      a = JSON.parse(origSnaps || "[]");
    if (Array.isArray(a) && a.length) {
      while (a.length) {
        a.pop();
        try {
          if (a.length) localStorage.setItem(sk, JSON.stringify(a));
          else localStorage.removeItem(sk);
          localStorage.setItem(LK, rawS);
          store.lsOk = true;
          return;
        } catch (e2) {}
      }
      if (origSnaps != null) {
        try {
          localStorage.setItem(sk, origSnaps);
        } catch (e4) {}
      }
    }
  } catch (e3) {}
  store.lsOk = false;
}
function localLoad() {
  try {
    const j = JSON.parse(localStorage.getItem(LK) || "null");
    if (
      isObj(j) &&
      (j.v ||
        Array.isArray(j.events) ||
        Array.isArray(j.terms) ||
        Array.isArray(j.schedules) ||
        isObj(j.cfg) ||
        isObj(j.off) ||
        Array.isArray(j.exam) ||
        isObj(j.swap) ||
        Array.isArray(j.periods))
    ) {
      const loaded = norm(j);
      store.futureLock = !!loaded.futureV;
      S = loaded;
    }
  } catch (e) {}
}
/* 読み込んだデータの日付は形だけ確かめる（実在しない日でも捨てずに残し、画面で直せるようにする） */
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const BADK = new Set(["__proto__", "constructor", "prototype"]);
const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const cleanVal = (v) => {
  if (Array.isArray(v)) return v.map(cleanVal);
  if (!isObj(v)) return v;
  const r = {};
  for (const k of Object.keys(v)) if (!BADK.has(k)) r[k] = cleanVal(v[k]);
  return r;
};
const safeRec = (x, ok, clone) => {
  const r = {};
  if (!isObj(x)) return r;
  for (const k of Object.keys(x))
    if (!BADK.has(k) && (!ok || ok(k, x[k]))) r[k] = clone ? cleanVal(x[k]) : x[k];
  return r;
};
const safeStr = (s, fb = "") =>
  typeof s === "string" ? s : typeof s === "number" && Number.isFinite(s) ? String(s) : fb;
const safeCol = (c) => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "")) ? String(c).toLowerCase() : COLS[0]);
const reSlot = /^(?:mon|tue|wed|thu|fri|sat|sun)-[1-9]\d*$/;
const reOvr = /^\d{4}-\d{2}-\d{2}\|(?:mon|tue|wed|thu|fri|sat|sun)-[1-9]\d*$/;
/* 正規化用の小道具 */
const uniqId = (rawId, seen, prefix = "", noPipe = false) => {
  const s = safeStr(rawId).trim();
  let id = !s || (noPipe && s.includes("|")) || seen.has(s) ? prefix + uid() : s;
  while (seen.has(id)) id = prefix + uid();
  seen.add(id);
  return id;
};
const normStr = (s, fb) => {
  const v = safeStr(s);
  return v ? v : fb;
};
const toBool = (v) => v === true || v === "true" || v === 1;
const reOptCol = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function normOvr(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const k of Object.keys(raw)) {
    if (BADK.has(k) || !reOvr.test(k) || !isObj(raw[k])) continue;
    const ov = {};
    if (toBool(raw[k].cancel)) ov.cancel = true;
    const rm = safeStr(raw[k].room).trim();
    if (rm) ov.room = rm;
    if (Object.keys(ov).length) out[k] = ov;
  }
  return out;
}

function normEvents(list) {
  const seen = new Set();
  return list
    .filter((e) => isObj(e) && isYmd(e.date || ""))
    .map((src) => {
      const e = cleanVal(src);
      e.id = uniqId(e.id, seen);
      e.title = normStr(e.title, "（無題）");
      e.note = safeStr(e.note);
      delete e.imp;
      if (e.exam !== undefined && e.exam !== null) e.exam = toBool(e.exam);
      return fixEv(e);
    });
}

function normTerms(list) {
  const seen = new Set();
  return list
    .filter((t) => isObj(t) && isYmd(t.start || "") && isYmd(t.end || ""))
    .map((src) => {
      const t = cleanVal(src);
      if (t.start > t.end) [t.start, t.end] = [t.end, t.start];
      t.id = uniqId(t.id, seen, "t", true);
      t.name = normStr(t.name, "Q");
      t.classes = safeRec(t.classes, (k, v) => reSlot.test(k) && isObj(v) && !!safeStr(v.name).trim(), true);
      Object.values(t.classes).forEach((c) => {
        c.name = safeStr(c.name).trim();
        if (c.room !== undefined) c.room = safeStr(c.room);
        if (c.teacher !== undefined) c.teacher = safeStr(c.teacher);
        if (c.memo !== undefined) c.memo = safeStr(c.memo);
        if (c.pick !== undefined) {
          if (toBool(c.pick)) c.pick = true;
          else delete c.pick;
        }
        c.color = safeCol(c.color);
      });
      return t;
    });
}

function normSchedules(list) {
  const seenSc = new Set();
  return (Array.isArray(list) ? list : [])
    .filter((sc) => isObj(sc) && isYmd(sc.start || "") && isYmd(sc.end || ""))
    .map((src) => {
      const sc = {
        id: uniqId(src.id, seenSc, "sc", true),
        name: normStr(src.name, "イベント"),
        start: src.start,
        end: src.end,
        items: [],
      };
      if (sc.start > sc.end) [sc.start, sc.end] = [sc.end, sc.start];
      const seenIt = new Set();
      sc.items = (Array.isArray(src.items) ? src.items : [])
        .filter((it) => isObj(it) && isYmd(it.date || "") && reT.test(it.start || ""))
        .map((itSrc) => {
          const endRaw = safeStr(itSrc.end);
          const end = endRaw === "24:00" || (reT.test(endRaw) && endRaw > itSrc.start) ? endRaw : "";
          const col = reOptCol.test(safeStr(itSrc.color)) ? safeStr(itSrc.color).toLowerCase() : "";
          const ns = itSrc.date < sc.start ? itSrc.date : sc.start;
          const ne = itSrc.date > sc.end ? itSrc.date : sc.end;
          if ((ns !== sc.start || ne !== sc.end) && daysDiff(ns, ne) + 1 <= 31) {
            sc.start = ns;
            sc.end = ne;
          }
          return {
            id: uniqId(itSrc.id, seenIt, "si", true),
            date: itSrc.date,
            start: itSrc.start,
            end,
            title: normStr(itSrc.title, "（無題）"),
            place: safeStr(itSrc.place),
            note: safeStr(itSrc.note),
            color: col,
          };
        });
      return sc;
    });
}

function norm(j) {
  j = isObj(j) ? j : {};
  const rawV = +j.v || 0;
  const isFuture = rawV > DATA_V;
  const base = Array.isArray(j.terms) ? null : preset();
  const o = {
    v: isFuture ? rawV : DATA_V,
    updatedAt: Number.isFinite(+j.updatedAt) && +j.updatedAt > 0 ? +j.updatedAt : 0,
    periods: Array.isArray(j.periods) && j.periods.length ? j.periods : P0.map(([s, e]) => ({ s, e })),
    events: Array.isArray(j.events) ? j.events : [],
    applied: Array.isArray(j.applied) ? j.applied.filter((x) => typeof x === "string") : [],
    terms: base ? base.terms : j.terms,
    off: base ? Object.assign({}, base.off, isObj(j.off) ? j.off : {}) : isObj(j.off) ? j.off : {},
    exam: base ? base.exam.concat(Array.isArray(j.exam) ? j.exam : []) : Array.isArray(j.exam) ? j.exam : [],
    swap: base ? Object.assign({}, base.swap, isObj(j.swap) ? j.swap : {}) : isObj(j.swap) ? j.swap : {},
  };
  if (isFuture) o.futureV = true;
  /* 共有設定、この日だけの授業の変更（休講・教室） */
  const VALID_START = new Set(["today", "week", "timetable", "schedule", "calendar", "list"]);
  o.cfg = safeRec(
    j.cfg,
    (k, v) =>
      hasOwn(CFG0, k) &&
      (typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))),
  );
  if ("start" in o.cfg && !VALID_START.has(o.cfg.start)) delete o.cfg.start;
  o.ovr = normOvr(j.ovr);
  /* 壊れた項目で描画全体が止まらないよう、日付のない項目は落とし、ID の重複・時刻の書式をそろえる（元の引数は書き換えない） */
  o.events = normEvents(o.events);
  o.periods = o.periods
    .filter((p) => isObj(p) && reT.test(p.s || "") && reT.test(p.e || "") && p.s < p.e)
    .map((p) => ({ s: p.s, e: p.e }));
  if (!o.periods.length) o.periods = P0.map(([s, e]) => ({ s, e }));
  o.terms = normTerms(o.terms);
  o.off = safeRec(o.off, (k, v) => isYmd(k) && typeof v === "string" && !!v);
  o.exam = [...new Set((Array.isArray(o.exam) ? o.exam : []).filter((d) => isYmd(d)))];
  o.swap = safeRec(o.swap, (k, v) => isYmd(k) && DAYS.includes(v));
  o.schedules = normSchedules(j.schedules);
  return o;
}
S = norm({});
/* 元に戻す：直前の1操作だけを戻す。別の操作が保存されたら戻せなくする */
function snap() {
  store.undoBuf = JSON.stringify(S);
  store.undoLoc = null;
  store.undoArm = true;
}
function save() {
  if (store.futureLock || (+S.v || 0) > DATA_V) {
    setSync("新しい版のデータのため自動保存を停止しています。ページを再読み込みしてください", "err");
    return;
  }
  if (store.undoArm) store.undoArm = false;
  else if (store.undoBuf) {
    store.undoBuf = null;
    store.undoLoc = null;
    $("#undo").hidden = true;
  }
  if (typeof gget === "function" && gget().auto && gget().tok) {
    clearTimeout(gT);
    gT = setTimeout(() => {
      gT = null;
      gPush(false);
    }, 4000);
  }
  S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
  localSave();
  render();
  setSync(
    store.lsOk
      ? "この端末に保存済み"
      : "この端末に保存できませんでした（容量の上限かプライベートモード）。JSONを書き出してください",
    store.lsOk ? "ok" : "err",
  );
}
/* 編集中のため保留していた他タブからの更新を反映する */
function applyPendStorage() {
  if (!store.pendStorage) return;
  const j = store.pendStorage;
  store.pendStorage = null;
  if ((+j.v || 0) > DATA_V) {
    setSync("新しい版で保存されたデータです。ページを再読み込みしてください", "err");
    return;
  }
  if ((+j.updatedAt || 0) <= (S.updatedAt || 0)) return;
  S = norm(j);
  store.futureLock = !!S.futureV;
  store.undoBuf = null;
  $("#undo").hidden = true;
  render();
  setSync("ほかのタブの変更を読み込みました", "busy");
}
/* タブを閉じる・別のアプリへ切り替えるときは、待ち時間を待たずにすぐ送る */
function flushNow() {
  if (gT && gget().auto && gget().tok) {
    clearTimeout(gT);
    gT = null;
    gPush(false);
  }
}
addEventListener("pagehide", flushNow);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushNow();
});
/* 複数のタブで開いているとき：ほかのタブが保存したら、こちらも読み込み直す（古い内容で上書きしないように） */
addEventListener("storage", (e) => {
  if (e.key !== LK || !e.newValue) return;
  try {
    const j = JSON.parse(e.newValue);
    if ((+j.v || 0) > DATA_V) {
      setSync("新しい版で保存されたデータです。ページを再読み込みしてください", "err");
      return;
    }
    if ((+j.updatedAt || 0) <= (S.updatedAt || 0)) return;
    if (dlg.cur || isEditingNow()) {
      store.pendStorage = j;
      setSync("ほかのタブで更新されました（編集後に反映）", "busy");
      return;
    }
    store.pendStorage = j;
    applyPendStorage();
  } catch (x) {}
});
