/* 保存・読み込み・データの整形（norm）・元に戻す・サーバーとの同期 */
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
/* ---------- 保存データの版と移行 ----------
   保存データには版（v）を持たせ、古い版を読み込んだときは下の移行を古い順に一度だけ当てる。
   データの形や意味を変えるときは、ここに1行足して DATA_V を上げる（ほかの場所に移行の処理を散らさない）。
   v1 → v2（時間割をクオーターごとに分けた）だけは形が大きく違うので norm の中で扱う */
const eachClass = (o, f) => o.terms.forEach((t) => Object.values(t.classes || {}).forEach((c) => c && f(c)));
/* 移行 v4 で替えた3色：旧い色 → 新しい色 */
const OLDC2 = { "#3d5afe": "#3245b7", "#e0115f": "#a20a01", "#00a884": "#056f15" };
/* 移行 v3 より前の色（同じ位置の COLS の色へ置き換える） */
const OLDC = [
  "#e0452b",
  "#2f6fd6",
  "#2f9d68",
  "#c48a12",
  "#8a4fd1",
  "#d1478f",
  "#2a9bb0",
  "#6b7280",
  "#9c6b30",
  "#5a6acf",
  "#b8456b",
  "#3f8c6f",
];
/* 移行 v6 で替えた旧ネオン16色 → 落ち着いた顔料調の COLS へ */
const OLDC5 = [
  "#ff3b30",
  "#0a7cff",
  "#00b85c",
  "#ffb300",
  "#8e44ff",
  "#ff2d8a",
  "#00b4d8",
  "#6b7280",
  "#ff7a00",
  "#3245b7",
  "#a20a01",
  "#056f15",
  "#e38bfe",
  "#950891",
  "#9f7f12",
  "#c3929c",
];
/* 移行で利用者に知らせることがあれば入る（起動時に toast で出す） */
let migNote = null;
/** @type {[number, string, (o: any) => void][]} [版, 内容, 移行の処理] */
const MIGRATIONS = [
  [
    3,
    "2026-11-28 授業の色を鮮やかにした：旧い色を同じ位置の新しい色へ",
    (o) =>
      eachClass(o, (c) => {
        const i = OLDC.indexOf(String(c.color || "").toLowerCase());
        if (i >= 0) c.color = COLS[i];
      }),
  ],
  [
    4,
    "2026-11-30 見分けにくかった3色を替えた・文章入力をやめた",
    (o) => {
      eachClass(o, (c) => {
        const n = OLDC2[String(c.color || "").toLowerCase()];
        if (n) c.color = n;
      });
      delete o.cfg.ai;
      delete o.cfg.chips;
    },
  ],
  [
    5,
    "2026-11-30 授業の色の決め方を変えた：見分けにくい所だけ一度振り直す（元に戻せる）",
    (o) => {
      /* 版を持つ前にこの振り直しを済ませたデータ（applied に color-v2）は何もしない */
      if (o.applied.includes("color-v2")) return;
      const before = JSON.parse(JSON.stringify(o));
      before.v = DATA_V;
      before.applied = before.applied.concat("color-v2");
      const n = autoColor(o.terms);
      if (n) migNote = { text: "隣り合う授業が見分けやすいよう、" + n + "科目の色を変えました", undo: JSON.stringify(before) };
    },
  ],
  [
    6,
    "2026-12-06 授業の色を紙面に馴染む落ち着いたインク調パレットへ",
    (o) =>
      eachClass(o, (c) => {
        const i = OLDC5.indexOf(String(c.color || "").toLowerCase());
        if (i >= 0) c.color = COLS[i];
      }),
  ],
];
const DATA_V = MIGRATIONS[MIGRATIONS.length - 1][0];
/* 起動時：移行で知らせることがあれば、元に戻せる形で出す */
function showMigNote() {
  if (!migNote) return;
  const m = migNote;
  migNote = null;
  store.undoBuf = m.undo;
  store.undoArm = true;
  setTimeout(() => toast(m.text, true), 0);
}

/* ---------- 保存 ---------- */
/* 保存の状態 */
const store = {
  lsOk: true /* この端末に保存できているか */,
  undoBuf: null /* 元に戻すための直前の状態 */,
  undoArm: false /* 直後の save() では元に戻すを消さない */,
  ndT: null /* 締切通知を確かめるまでの待ちタイマー */,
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
        Array.isArray(j.tasks) ||
        Array.isArray(j.events) ||
        Array.isArray(j.terms) ||
        isObj(j.classes) ||
        Array.isArray(j.schedules) ||
        isObj(j.cfg) ||
        isObj(j.off) ||
        Array.isArray(j.exam) ||
        isObj(j.swap) ||
        Array.isArray(j.periods))
    )
      S = norm(j);
  } catch (e) {}
}
/* 読み込んだデータの日付は形だけ確かめる（実在しない日でも捨てずに残し、画面で直せるようにする） */
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const BADK = new Set(["__proto__", "constructor", "prototype"]);
const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const safeKey = (k) => typeof k === "string" && !!k && !BADK.has(k);
const safeRec = (x, ok, clone) => {
  const r = {};
  if (!isObj(x)) return r;
  for (const k of Object.keys(x))
    if (!BADK.has(k) && (!ok || ok(k, x[k]))) r[k] = clone && isObj(x[k]) ? Object.assign({}, x[k]) : x[k];
  return r;
};
const safeCol = (c) => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "")) ? String(c) : COLS[0]);
const reSlot = /^(?:mon|tue|wed|thu|fri|sat|sun)-\d+$/;
const reOvr = /^\d{4}-\d{2}-\d{2}\|(?:mon|tue|wed|thu|fri|sat|sun)-\d+$/;
function norm(j) {
  j = isObj(j) ? j : {};
  migNote = null;
  /* 版のないデータ：時間割を持っていれば v2 時代のもの、何もなければ（初めて開いたとき）今の版 */
  const from = +j.v || (Array.isArray(j.terms) || isObj(j.classes) ? 2 : DATA_V);
  const o = {
    v: DATA_V,
    updatedAt: +j.updatedAt || 0,
    periods: Array.isArray(j.periods) && j.periods.length ? j.periods : P0.map(([s, e]) => ({ s, e })),
    tasks: Array.isArray(j.tasks) ? j.tasks : [],
    events: Array.isArray(j.events) ? j.events : [],
    applied: Array.isArray(j.applied) ? j.applied.slice() : [],
  };
  if (Array.isArray(j.terms)) {
    o.terms = j.terms;
    o.off = isObj(j.off) ? j.off : {};
    o.exam = Array.isArray(j.exam) ? j.exam : [];
    o.swap = isObj(j.swap) ? j.swap : {};
  } else {
    Object.assign(o, preset());
    if (isObj(j.off)) o.off = Object.assign({}, o.off, j.off);
    if (Array.isArray(j.exam)) o.exam = o.exam.concat(j.exam);
    if (isObj(j.swap)) o.swap = Object.assign({}, o.swap, j.swap);
    const old = safeRec(j.classes, (k, v) => reSlot.test(k) && isObj(v), true),
      t = o.terms.find((x) => x.start <= today() && today() <= x.end) || o.terms[0];
    if (t) for (const k in old) if (!t.classes[k] && old[k] && old[k].name) t.classes[k] = old[k];
    if (
      +j.v > 0 ||
      isObj(j.classes) ||
      Array.isArray(j.tasks) ||
      Array.isArray(j.events) ||
      Array.isArray(j.schedules) ||
      isObj(j.cfg) ||
      isObj(j.off) ||
      Array.isArray(j.exam) ||
      isObj(j.swap)
    )
      o.migrated = true;
  }
  /* この日だけの授業の変更（休講・教室）と、科目ごとの出欠 */
  o.cfg = safeRec(j.cfg);
  o.ovr = safeRec(j.ovr, (k, v) => reOvr.test(k) && isObj(v), true);
  o.att = safeRec(j.att, (k, v) => isObj(v), true);
  /* 壊れた項目で描画全体が止まらないよう、日付のない項目は落とし、ID・時刻の書式をそろえる（元の引数は書き換えない） */
  const normId = (id) => (id != null && String(id).trim() ? String(id) : uid());
  const normStr = (s, fb) => (s != null && String(s) ? String(s) : fb);
  const toBool = (v) => v === true || v === "true" || v === 1;
  o.tasks = o.tasks
    .filter((t) => isObj(t) && isYmd(t.due || ""))
    .map((src) => {
      const t = Object.assign({}, src);
      t.id = normId(t.id);
      t.title = normStr(t.title, "（無題）");
      t.done = toBool(t.done);
      if (!reT.test(t.time || "")) t.time = "23:59";
      if (t.plan && !isYmd(t.plan)) t.plan = "";
      return t;
    });
  o.events = o.events
    .filter((e) => isObj(e) && isYmd(e.date || ""))
    .map((src) => {
      const e = Object.assign({}, src);
      e.id = normId(e.id);
      e.title = normStr(e.title, "（無題）");
      e.imp = toBool(e.imp);
      if (e.exam !== undefined && e.exam !== null) e.exam = toBool(e.exam);
      return fixEv(e);
    });
  o.periods = o.periods
    .filter((p) => isObj(p) && reT.test(p.s || "") && reT.test(p.e || ""))
    .map((p) => ({ s: p.s, e: p.e }));
  if (!o.periods.length) o.periods = P0.map(([s, e]) => ({ s, e }));
  o.terms = o.terms
    .filter((t) => isObj(t) && isYmd(t.start || "") && isYmd(t.end || ""))
    .map((src) => {
      const t = Object.assign({}, src);
      if (t.start > t.end) [t.start, t.end] = [t.end, t.start];
      const tid = t.id != null ? String(t.id) : "";
      t.id = !tid || tid.includes("|") ? "t" + uid() : tid;
      t.name = normStr(t.name, "Q");
      t.classes = safeRec(t.classes, (k, v) => reSlot.test(k) && isObj(v), true);
      Object.values(t.classes).forEach((c) => {
        if (c.name != null) c.name = String(c.name);
        c.color = safeCol(c.color);
      });
      return t;
    });
  o.off = safeRec(o.off, (k, v) => isYmd(k) && typeof v === "string" && !!v);
  o.exam = [...new Set((Array.isArray(o.exam) ? o.exam : []).filter((d) => isYmd(d)))];
  o.swap = safeRec(o.swap, (k, v) => isYmd(k) && DAYS.includes(v));
  const reOptCol = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
  o.schedules = (Array.isArray(j.schedules) ? j.schedules : [])
    .filter((sc) => isObj(sc) && isYmd(sc.start || "") && isYmd(sc.end || ""))
    .map((src) => {
      const sc = {
        id: (() => {
          const sid = src.id != null ? String(src.id).trim() : "";
          return !sid || sid.includes("|") ? "sc" + uid() : sid;
        })(),
        name: normStr(src.name, "イベント"),
        start: src.start,
        end: src.end,
        items: [],
      };
      if (sc.start > sc.end) [sc.start, sc.end] = [sc.end, sc.start];
      sc.items = (Array.isArray(src.items) ? src.items : [])
        .filter((it) => isObj(it) && isYmd(it.date || "") && reT.test(it.start || ""))
        .map((itSrc) => {
          const rawId = itSrc.id != null ? String(itSrc.id).trim() : "";
          const endRaw = String(itSrc.end || "");
          const end = endRaw === "24:00" || reT.test(endRaw) ? endRaw : "";
          const col = reOptCol.test(String(itSrc.color || "")) ? String(itSrc.color) : "";
          return {
            id: !rawId || rawId.includes("|") ? "si" + uid() : rawId,
            date: itSrc.date,
            start: itSrc.start,
            end,
            title: normStr(itSrc.title, "（無題）"),
            place: itSrc.place != null ? String(itSrc.place) : "",
            note: itSrc.note != null ? String(itSrc.note) : "",
            color: col,
          };
        });
      return sc;
    });
  MIGRATIONS.forEach(([v, , f]) => {
    if (from < v) f(o);
  });
  if (from < DATA_V) o.migrated = true; /* 新しい版で保存し直す */
  return o;
}
S = norm({});
/* 元に戻す：直前の1操作だけを戻す。別の操作が保存されたら戻せなくする */
function snap() {
  store.undoBuf = JSON.stringify(S);
  store.undoArm = true;
}
function save() {
  if (store.undoArm) store.undoArm = false;
  else if (store.undoBuf) {
    store.undoBuf = null;
    $("#undo").hidden = true;
  }
  if (typeof gget === "function" && gget().auto && gget().tok) {
    clearTimeout(gT);
    gT = setTimeout(() => {
      gT = null;
      gPush(false);
    }, 4000);
  }
  S.updatedAt = Date.now();
  localSave();
  render();
  notifySoon();
  setSync(
    store.lsOk
      ? "この端末に保存済み"
      : "この端末に保存できませんでした（容量の上限かプライベートモード）。JSONを書き出してください",
    store.lsOk ? "ok" : "err",
  );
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
    if ((+j.updatedAt || 0) <= (S.updatedAt || 0)) return;
    S = norm(j);
    delete S.migrated;
    store.undoBuf = null;
    $("#undo").hidden = true;
    render();
    setSync("ほかのタブの変更を読み込みました", "busy");
  } catch (x) {}
});
